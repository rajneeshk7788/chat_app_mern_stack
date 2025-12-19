import { Request, Response } from 'express';
import { Conversation } from '../models/Conversation';
import { Message } from '../models/Message';
import { User } from '../models/User';

// @desc    Access or create 1-1 conversation
// @route   POST /api/chat
export const accessConversation = async (req: Request, res: Response) => {
  const { userId } = req.body; // Target user ID

  if (!userId) {
    return res.status(400).json({ message: 'UserId param not sent with request' });
  }

  // Check if conversation exists
  let isChat = await Conversation.find({
    isGroup: false,
    $and: [
      { participants: { $elemMatch: { $eq: req.user!._id } } },
      { participants: { $elemMatch: { $eq: userId } } },
    ],
  })
    .populate('participants', '-password')
    .populate('lastMessage');

  isChat = await Conversation.populate(isChat, {
    path: 'lastMessage.sender',
    select: 'username avatar email',
  });

  if (isChat.length > 0) {
    res.send(isChat[0]);
  } else {
    // Create new conversation
    const chatData = {
      groupName: 'sender',
      isGroup: false,
      participants: [req.user!._id, userId],
    };

    try {
      const createdChat = await Conversation.create(chatData);
      const fullChat = await Conversation.findOne({ _id: createdChat._id }).populate(
        'participants',
        '-password'
      );
      res.status(200).json(fullChat);
    } catch (error) {
      res.status(400).json({ message: (error as Error).message });
    }
  }
};

// @desc    Fetch all conversations for user
// @route   GET /api/chat
export const fetchConversations = async (req: Request, res: Response) => {
  try {
    Conversation.find({ participants: { $elemMatch: { $eq: req.user!._id } } })
      .populate('participants', '-password')
      .populate('groupAdmins', '-password')
      .populate('lastMessage')
      .sort({ updatedAt: -1 })
      .then(async (results) => {
        results = await Conversation.populate(results, {
          path: 'lastMessage.sender',
          select: 'username avatar email',
        });
        res.status(200).send(results);
      });
  } catch (error) {
    res.status(400).json({ message: (error as Error).message });
  }
};

// @desc    Create Group Chat
// @route   POST /api/chat/group
export const createGroupChat = async (req: Request, res: Response) => {
  if (!req.body.users || !req.body.name) {
    return res.status(400).send({ message: 'Please Fill all the fields' });
  }

  let users = JSON.parse(req.body.users);

  if (users.length < 2) {
    return res.status(400).send('More than 2 users are required to form a group chat');
  }

  users.push(req.user);

  try {
    const groupChat = await Conversation.create({
      groupName: req.body.name,
      participants: users,
      isGroup: true,
      groupAdmins: [req.user],
    });

    const fullGroupChat = await Conversation.findOne({ _id: groupChat._id })
      .populate('participants', '-password')
      .populate('groupAdmins', '-password');

    res.status(200).json(fullGroupChat);
  } catch (error) {
    res.status(400).json({ message: (error as Error).message });
  }
};

// @desc    Send Message
// @route   POST /api/message
export const sendMessage = async (req: Request, res: Response) => {
  const { content, chatId, type, metadata } = req.body;

  if (!content || !chatId) {
    return res.status(400).json({ message: 'Invalid data passed into request' });
  }

  const newMessage: any = {
    sender: req.user!._id,
    content: content,
    conversation: chatId,
    type: type || 'text',
    readBy: [req.user!._id], // Read by sender initially
  };

  if (metadata) {
    newMessage.metadata = metadata;
  }

  try {
    let message = await Message.create(newMessage);

    message = await message.populate('sender', 'username avatar');
    message = await message.populate('conversation');
    message = await Message.populate(message, {
      path: 'conversation.participants',
      select: 'username avatar email',
    });

    await Conversation.findByIdAndUpdate(chatId, {
      lastMessage: message,
    });

    res.json(message);
  } catch (error) {
    res.status(400).json({ message: (error as Error).message });
  }
};

// @desc    Upload File and Send Message
// @route   POST /api/message/upload
export const uploadFile = async (req: Request, res: Response) => {
  try {
    const { chatId, type, content: caption } = req.body;
    const file = req.file as Express.Multer.File;

    if (!file || !chatId || !type) {
      return res.status(400).json({ message: 'File, chatId, and type are required' });
    }

    // Convert file to base64
    const fileBuffer = file.buffer;
    const base64File = fileBuffer.toString('base64');
    const dataUrl = `data:${file.mimetype};base64,${base64File}`;

    const metadata: any = {
      fileName: file.originalname,
      fileSize: file.size,
      mimeType: file.mimetype,
    };

    if (caption) {
      metadata.caption = caption;
    }

    const newMessage: any = {
      sender: req.user!._id,
      content: dataUrl, // Store base64 data URL
      conversation: chatId,
      type: type,
      readBy: [req.user!._id],
      metadata: metadata,
    };

    let message = await Message.create(newMessage);

    message = await message.populate('sender', 'username avatar');
    message = await message.populate('conversation');
    message = await Message.populate(message, {
      path: 'conversation.participants',
      select: 'username avatar email',
    });

    await Conversation.findByIdAndUpdate(chatId, {
      lastMessage: message,
    });

    res.json(message);
  } catch (error) {
    res.status(400).json({ message: (error as Error).message });
  }
};

// @desc    Fetch Messages
// @route   GET /api/message/:chatId
export const fetchMessages = async (req: Request, res: Response) => {
  try {
    const messages = await Message.find({ conversation: req.params.chatId })
      .populate('sender', 'username avatar email')
      .populate('conversation');

    res.json(messages);
  } catch (error) {
    res.status(400).json({ message: (error as Error).message });
  }
};

// @desc    Delete Message
// @route   DELETE /api/message/:messageId
export const deleteMessage = async (req: Request, res: Response) => {
  try {
    const message = await Message.findById(req.params.messageId);

    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    // Check if the user is the sender of the message
    if (message.sender.toString() !== req.user!._id.toString()) {
      return res.status(403).json({ message: 'You can only delete your own messages' });
    }

    // Delete the message
    await Message.findByIdAndDelete(req.params.messageId);

    // Update conversation's lastMessage if this was the last message
    const conversation = await Conversation.findById(message.conversation);
    if (conversation && conversation.lastMessage?.toString() === message._id.toString()) {
      // Find the most recent message in the conversation
      const lastMessage = await Message.findOne({ conversation: message.conversation })
        .sort({ createdAt: -1 });
      
      await Conversation.findByIdAndUpdate(message.conversation, {
        lastMessage: lastMessage || null,
      });
    }

    res.json({ message: 'Message deleted successfully', messageId: req.params.messageId });
  } catch (error) {
    res.status(400).json({ message: (error as Error).message });
  }
};
