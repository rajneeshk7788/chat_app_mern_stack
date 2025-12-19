import express from 'express';
import multer from 'multer';
import { protect } from '../middlewares/auth';
import { sendMessage, fetchMessages, uploadFile, deleteMessage } from '../controllers/chatController';

const router = express.Router();

// Configure multer for memory storage
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
});

router.route('/').post(protect, sendMessage);
router.route('/upload').post(protect, upload.single('file'), uploadFile);
router.route('/delete/:messageId').delete(protect, deleteMessage);
router.route('/:chatId').get(protect, fetchMessages);

export default router;
