import crypto from 'node:crypto';
import config from '../config/env.js';
import CoinPurchase from '../models/CoinPurchase.js';
import CoinTransaction from '../models/CoinTransaction.js';
import Gift from '../models/Gift.js';
import Wallet from '../models/Wallet.js';
import { AppError } from '../utils/AppError.js';
import { COIN_PACKAGES, findCoinPackage } from '../utils/constants.js';
import {
  initializePaystackTransaction,
  paymentStatusPayload,
  verifyPaystackTransaction,
} from './paystackService.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function serializeWallet(wallet) {
  return {
    balance: Number(wallet?.balance || 0),
    totalPurchased: Number(wallet?.totalPurchased || 0),
    totalSpent: Number(wallet?.totalSpent || 0),
    updatedAt: wallet?.updatedAt || null,
    lastActivityAt: wallet?.lastActivityAt || null,
  };
}

export function serializePurchase(purchase) {
  return {
    id: String(purchase._id),
    reference: purchase.reference,
    packageKey: purchase.packageKey,
    packageName: purchase.packageName || findCoinPackage(purchase.packageKey)?.name || 'Coin pack',
    coins: purchase.coins,
    amountNgn: purchase.amountNgn,
    currency: purchase.currency,
    status: purchase.status,
    provider: purchase.provider,
    channel: purchase.channel || null,
    sandbox: Boolean(purchase.sandbox),
    failureReason: purchase.failureReason || null,
    paidAt: purchase.paidAt || null,
    creditedAt: purchase.creditedAt || null,
    createdAt: purchase.createdAt,
  };
}

export function serializeCoinTransaction(transaction) {
  return {
    id: String(transaction._id),
    type: transaction.type,
    amount: transaction.amount,
    balanceAfter: transaction.balanceAfter,
    description: transaction.description,
    purchaseId: transaction.purchase ? String(transaction.purchase) : null,
    giftId: transaction.gift ? String(transaction.gift) : null,
    counterpartyId: transaction.counterparty ? String(transaction.counterparty) : null,
    createdAt: transaction.createdAt,
  };
}

export function coinSystemPayload() {
  return {
    currencyName: config.coins.currencyName,
    currencySymbol: config.coins.currencySymbol,
    shortName: config.coins.shortName,
    packages: COIN_PACKAGES.map((item) => ({ ...item })),
    payments: paymentStatusPayload(),
  };
}

export async function ensureWallet(userId) {
  return Wallet.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

/**
 * Applies a signed wallet change exactly once.
 *
 * The balance guard, the minimum-balance check and the idempotency key are all
 * part of a single atomic MongoDB update. A retried webhook, double-click or
 * concurrent request therefore cannot debit or credit the same coins twice.
 */
export async function changeWalletBalance({
  userId,
  amount,
  type,
  description = '',
  idempotencyKey,
  purchase = null,
  gift = null,
  counterparty = null,
  metadata = null,
}) {
  const coins = Number(amount);
  if (!Number.isInteger(coins) || coins === 0) {
    throw new AppError('The coin amount must be a non-zero whole number.', 422, 'INVALID_COIN_AMOUNT');
  }
  if (!idempotencyKey) {
    throw new AppError('A transaction key is required.', 422, 'TRANSACTION_KEY_REQUIRED');
  }

  await ensureWallet(userId);
  const existing = await CoinTransaction.findOne({ idempotencyKey });
  if (existing) {
    return { wallet: await ensureWallet(userId), transaction: existing, duplicate: true };
  }

  const debit = coins < 0;
  const filter = { user: userId, appliedKeys: { $ne: idempotencyKey } };
  if (debit) filter.balance = { $gte: Math.abs(coins) };

  const increment = { balance: coins };
  if (debit) increment.totalSpent = Math.abs(coins);
  if (!debit && type === 'purchase') increment.totalPurchased = coins;

  const wallet = await Wallet.findOneAndUpdate(
    filter,
    {
      $inc: increment,
      $addToSet: { appliedKeys: idempotencyKey },
      $set: { lastActivityAt: new Date() },
    },
    { new: true }
  );

  if (!wallet) {
    let duplicate = await CoinTransaction.findOne({ idempotencyKey });
    if (!duplicate && debit) {
      // A concurrent duplicate may still be writing its ledger row. A short
      // retry distinguishes that honest race from a genuinely low balance.
      await wait(60);
      duplicate = await CoinTransaction.findOne({ idempotencyKey });
    }
    if (duplicate) {
      return { wallet: await ensureWallet(userId), transaction: duplicate, duplicate: true };
    }
    if (debit) {
      throw new AppError(
        `You do not have enough ${config.coins.currencyName} for this. Top up your wallet and try again.`,
        402,
        'INSUFFICIENT_COINS'
      );
    }
    throw new AppError('The wallet could not be updated. Please try again.', 409, 'WALLET_UPDATE_FAILED');
  }

  let transaction;
  try {
    transaction = await CoinTransaction.create({
      user: userId,
      idempotencyKey,
      type,
      amount: coins,
      balanceAfter: wallet.balance,
      description,
      purchase,
      gift,
      counterparty,
      metadata,
    });
  } catch (error) {
    if (error?.code === 11000) {
      transaction = await CoinTransaction.findOne({ idempotencyKey });
    } else {
      console.error('[wallet] transaction ledger write failed', error.message);
    }
  }

  return { wallet, transaction, duplicate: false };
}

export async function getWalletOverview(userId) {
  const [wallet, sentGifts, receivedGifts] = await Promise.all([
    ensureWallet(userId),
    Gift.countDocuments({ sender: userId, status: 'sent' }),
    Gift.countDocuments({ recipientUser: userId, status: 'sent' }),
  ]);
  return {
    wallet: serializeWallet(wallet),
    coins: coinSystemPayload(),
    gifts: { sent: sentGifts, received: receivedGifts },
  };
}

export async function listWalletTransactions(userId, { limit = 30 } = {}) {
  const safeLimit = Math.min(60, Math.max(1, Number(limit) || 30));
  const transactions = await CoinTransaction.find({ user: userId })
    .sort({ createdAt: -1 })
    .limit(safeLimit);
  return transactions.map(serializeCoinTransaction);
}

export async function listCoinPurchases(userId, { limit = 30 } = {}) {
  const safeLimit = Math.min(60, Math.max(1, Number(limit) || 30));
  const purchases = await CoinPurchase.find({ user: userId })
    .sort({ createdAt: -1 })
    .limit(safeLimit);
  return purchases.map(serializePurchase);
}

export async function initializeCoinPurchase({ user, packageKey }) {
  const packageDetails = findCoinPackage(packageKey);
  if (!packageDetails) {
    throw new AppError('Choose a valid coin package.', 422, 'INVALID_COIN_PACKAGE');
  }
  if (!config.paystack.enabled && !config.paystack.sandbox) {
    throw new AppError(
      'Coin purchases are not available yet. Paystack has not been configured on this server.',
      503,
      'PAYMENTS_NOT_CONFIGURED'
    );
  }

  const reference = `ekoracoins_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
  const purchase = await CoinPurchase.create({
    user: user._id,
    reference,
    packageKey: packageDetails.key,
    packageName: packageDetails.name,
    coins: packageDetails.coins,
    amountNgn: packageDetails.priceNgn,
    currency: 'NGN',
    status: 'pending',
    provider: config.paystack.enabled ? 'paystack' : 'sandbox',
    sandbox: !config.paystack.enabled || config.paystack.sandbox,
  });

  if (!config.paystack.enabled) {
    return {
      purchase: serializePurchase(purchase),
      checkout: {
        mode: 'sandbox',
        authorizationUrl: null,
        reference: purchase.reference,
        note: 'Sandbox purchases must be completed with the explicit development-only action.',
      },
    };
  }

  try {
    const data = await initializePaystackTransaction({
      user,
      amountNgn: packageDetails.priceNgn,
      reference,
      metadata: {
        packageKey: packageDetails.key,
        packageName: packageDetails.name,
        coins: packageDetails.coins,
        purpose: 'coin_purchase',
      },
    });
    purchase.providerReference = data.reference || reference;
    purchase.authorizationUrl = data.authorization_url || null;
    purchase.accessCode = data.access_code || null;
    await purchase.save();
    return {
      purchase: serializePurchase(purchase),
      checkout: {
        mode: 'paystack',
        authorizationUrl: purchase.authorizationUrl,
        accessCode: purchase.accessCode,
        reference: purchase.reference,
      },
    };
  } catch (error) {
    purchase.status = 'failed';
    purchase.failureReason = error.message;
    await purchase.save();
    throw error;
  }
}

async function finalizePurchase(purchase, providerData) {
  if (String(providerData?.reference || '') !== String(purchase.reference)) {
    throw new AppError('That payment reference does not match this purchase.', 400, 'PAYMENT_REFERENCE_MISMATCH');
  }
  const expectedKobo = Math.round(Number(purchase.amountNgn) * 100);
  if (Number(providerData.amount) !== expectedKobo) {
    throw new AppError('The amount paid did not match this coin package.', 400, 'PAYMENT_AMOUNT_MISMATCH');
  }
  if ((providerData.currency || 'NGN') !== 'NGN') {
    throw new AppError('This purchase must be settled in Nigerian naira.', 400, 'PAYMENT_CURRENCY_MISMATCH');
  }
  if (providerData.status !== 'success') {
    await CoinPurchase.updateOne(
      { _id: purchase._id, status: { $in: ['pending', 'processing'] } },
      {
        $set: {
          status: providerData.status === 'abandoned' ? 'abandoned' : 'failed',
          failureReason: providerData.gateway_response || 'Paystack did not confirm this payment.',
          verifiedAt: new Date(),
        },
      }
    );
    throw new AppError(
      providerData.status === 'abandoned'
        ? 'That checkout was abandoned before payment completed.'
        : 'This payment was not successful. No coins were added.',
      402,
      'PAYMENT_NOT_SUCCESSFUL'
    );
  }

  const now = new Date();
  const claimed = await CoinPurchase.findOneAndUpdate(
    { _id: purchase._id, status: { $in: ['pending', 'processing'] } },
    {
      $set: {
        status: 'processing',
        providerReference: providerData.reference,
        verifiedAt: now,
        channel: providerData.channel || null,
      },
    },
    { new: true }
  );

  if (!claimed) {
    const current = await CoinPurchase.findById(purchase._id);
    if (current?.status === 'completed') {
      return {
        purchase: current,
        wallet: await ensureWallet(current.user),
        alreadyProcessed: true,
      };
    }
    throw new AppError('This purchase can no longer be completed.', 409, 'PURCHASE_NOT_COMPLETABLE');
  }

  try {
    const { wallet, duplicate } = await changeWalletBalance({
      userId: purchase.user,
      amount: purchase.coins,
      type: 'purchase',
      description: `${purchase.coins} ${config.coins.currencyName} from ${purchase.packageName || purchase.packageKey}`,
      idempotencyKey: `purchase:${purchase.reference}`,
      purchase: purchase._id,
      metadata: {
        provider: purchase.provider,
        packageKey: purchase.packageKey,
        amountNgn: purchase.amountNgn,
      },
    });

    const completed = await CoinPurchase.findByIdAndUpdate(
      purchase._id,
      {
        $set: {
          status: 'completed',
          creditedAt: new Date(),
          paidAt: providerData.paid_at ? new Date(providerData.paid_at) : new Date(),
          channel: providerData.channel || purchase.channel || null,
        },
      },
      { new: true }
    );

    return { purchase: completed, wallet, alreadyProcessed: duplicate };
  } catch (error) {
    await CoinPurchase.updateOne(
      { _id: purchase._id, status: 'processing' },
      { $set: { status: 'pending', failureReason: error.message } }
    );
    throw error;
  }
}

export async function verifyCoinPurchase({ userId, reference }) {
  const purchase = await CoinPurchase.findOne({ user: userId, reference });
  if (!purchase) throw new AppError('Purchase not found.', 404, 'PURCHASE_NOT_FOUND');
  if (purchase.status === 'completed') {
    return { purchase: serializePurchase(purchase), wallet: serializeWallet(await ensureWallet(userId)), alreadyProcessed: true };
  }
  if (purchase.sandbox) {
    throw new AppError(
      'This is a sandbox purchase. Use the development-only completion action instead.',
      409,
      'SANDBOX_PURCHASE'
    );
  }
  if (!config.paystack.enabled) {
    throw new AppError('Paystack is not configured on this server.', 503, 'PAYMENTS_NOT_CONFIGURED');
  }
  const providerData = await verifyPaystackTransaction(purchase.reference);
  const result = await finalizePurchase(purchase, providerData);
  return {
    purchase: serializePurchase(result.purchase),
    wallet: serializeWallet(result.wallet),
    alreadyProcessed: Boolean(result.alreadyProcessed),
  };
}

export async function completeSandboxPurchase({ userId, reference }) {
  if (config.isProduction || !config.paystack.sandbox) {
    throw new AppError('Sandbox payments are disabled.', 403, 'SANDBOX_DISABLED');
  }
  const purchase = await CoinPurchase.findOne({ user: userId, reference });
  if (!purchase) throw new AppError('Purchase not found.', 404, 'PURCHASE_NOT_FOUND');
  if (!purchase.sandbox) {
    throw new AppError('Only sandbox purchases can be completed this way.', 403, 'NOT_A_SANDBOX_PURCHASE');
  }
  if (purchase.status === 'completed') {
    return {
      purchase: serializePurchase(purchase),
      wallet: serializeWallet(await ensureWallet(userId)),
      alreadyProcessed: true,
    };
  }
  const providerData = {
    status: 'success',
    reference: purchase.reference,
    amount: Math.round(purchase.amountNgn * 100),
    currency: 'NGN',
    channel: 'sandbox',
    paid_at: new Date().toISOString(),
    gateway_response: 'Development sandbox completion',
  };
  const result = await finalizePurchase(purchase, providerData);
  return {
    purchase: serializePurchase(result.purchase),
    wallet: serializeWallet(result.wallet),
    alreadyProcessed: Boolean(result.alreadyProcessed),
  };
}

export async function processPaystackWebhookEvent(event) {
  if (!config.paystack.enabled) {
    throw new AppError('Paystack is not configured on this server.', 503, 'PAYMENTS_NOT_CONFIGURED');
  }
  const reference = event?.data?.reference;
  if (!reference) return { ignored: true, reason: 'missing-reference' };
  const purchase = await CoinPurchase.findOne({ reference });
  if (!purchase) return { ignored: true, reason: 'unknown-reference' };
  if (purchase.status === 'completed') return { ignored: true, reason: 'already-completed' };

  if (event.event === 'charge.failed') {
    await CoinPurchase.updateOne(
      { _id: purchase._id, status: { $in: ['pending', 'processing'] } },
      {
        $set: {
          status: 'failed',
          failureReason: event.data?.gateway_response || 'Paystack reported a failed charge.',
          verifiedAt: new Date(),
        },
      }
    );
    return { purchase, failed: true };
  }

  if (event.event !== 'charge.success') {
    return { ignored: true, reason: 'unsupported-event' };
  }

  // Re-verify with Paystack rather than trusting the webhook body alone. The
  // signature check proves authenticity; this check proves the transaction and
  // amount are still exactly what we expect.
  const providerData = await verifyPaystackTransaction(reference);
  const result = await finalizePurchase(purchase, providerData);
  return {
    purchase: result.purchase,
    wallet: result.wallet,
    alreadyProcessed: Boolean(result.alreadyProcessed),
  };
}
