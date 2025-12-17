import express from 'express';
import { protect } from '../middlewares/auth';
import { sendMessage, fetchMessages } from '../controllers/chatController';

const router = express.Router();

router.route('/').post(protect, sendMessage);
router.route('/:chatId').get(protect, fetchMessages);

export default router;
