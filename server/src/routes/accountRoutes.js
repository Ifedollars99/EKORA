import express from 'express';
import { deleteAccount } from '../controllers/accountController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticate);
router.delete('/', deleteAccount);

export default router;
