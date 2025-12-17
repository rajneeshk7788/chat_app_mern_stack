import express from 'express';
import { protect } from '../middlewares/auth';
import {
  accessConversation,
  fetchConversations,
  createGroupChat,
} from '../controllers/chatController';

const router = express.Router();

router.route('/').post(protect, accessConversation);
router.route('/').get(protect, fetchConversations);
router.route('/group').post(protect, createGroupChat);

export default router;
