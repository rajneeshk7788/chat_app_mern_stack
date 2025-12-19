import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { generateToken } from '../utils/token';

export const registerUser = async (req: Request, res: Response) => {
  const { username, email, password } = req.body;

  try {
    const userExists = await User.findOne({ email });

    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    
    const user = await User.create({
      username,
      email,
      password: hashedPassword,
    });

    if (user) {
      const token = generateToken(user._id.toString());
      res.status(201).json({
        user: {
          _id: user._id,
          username: user.username,
          email: user.email,
        },
        token: token,
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: (error as Error).message });
  }
};

export const loginUser = async (req: Request, res: Response) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email }).select('+password');

    if (user && (await bcrypt.compare(password, user.password!))) {
      const token = generateToken(user._id.toString());
      res.json({
        user: {
          _id: user._id,
          username: user.username,
          email: user.email,
        },
        token: token,
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: (error as Error).message });
  }
};

export const getAllUsers = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const searchTerm = typeof req.query.search === 'string' ? req.query.search : undefined;
    let keyword: any = { _id: { $ne: req.user._id } };

    if (searchTerm) {
      // Check if search term is a valid MongoDB ObjectId
      const isValidObjectId = /^[0-9a-fA-F]{24}$/.test(searchTerm);
      
      keyword = {
        $and: [
          { _id: { $ne: req.user._id } },
          {
            $or: [
              { username: { $regex: searchTerm, $options: 'i' } },
              { email: { $regex: searchTerm, $options: 'i' } },
              ...(isValidObjectId ? [{ _id: searchTerm }] : []),
            ],
          },
        ],
      };
    }

    const users = await User.find(keyword);
    res.send(users);
  } catch (error) {
    res.status(500).json({ message: (error as Error).message });
  }
};
