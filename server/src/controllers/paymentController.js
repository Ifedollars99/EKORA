import { asyncHandler, AppError } from '../utils/AppError.js';
import { isValidPaystackSignature } from '../services/paystackService.js';
import { processPaystackWebhookEvent } from '../services/walletService.js';

export const paystackWebhook = asyncHandler(async (req, res) => {
  const signature = req.get('x-paystack-signature');
  if (!isValidPaystackSignature(req.rawBody, signature)) {
    throw new AppError('Invalid Paystack webhook signature.', 401, 'INVALID_WEBHOOK_SIGNATURE');
  }

  const event = req.body;
  if (!event || typeof event !== 'object') {
    throw new AppError('Invalid webhook payload.', 422, 'INVALID_WEBHOOK_PAYLOAD');
  }

  try {
    await processPaystackWebhookEvent(event);
  } catch (error) {
    // Returning an error lets Paystack retry. Crediting is idempotent, so a
    // retry can never add the same coins twice.
    console.error('[paystack] webhook processing failed:', error.message);
    throw error;
  }

  res.json({ success: true, received: true });
});
