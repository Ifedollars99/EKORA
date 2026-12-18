import express from 'express';
import { paystackWebhook } from '../controllers/paymentController.js';

const router = express.Router();

// Paystack calls this endpoint directly. Authentication is the HMAC signature
// over the raw request body, not a member session.
router.post('/paystack/webhook', paystackWebhook);

export default router;
