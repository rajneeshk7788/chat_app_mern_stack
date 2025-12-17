import { createServer } from 'http';
import { Server } from 'socket.io';
import app from './app';
import connectDB from './config/db';
import { User } from './models/User';

const PORT = process.env.PORT || 3002;

const startServer = async () => {
  await connectDB();

  const httpServer = createServer(app);

  const io = new Server(httpServer, {
    pingTimeout: 60000,
    cors: {
      origin: process.env.CORS_ORIGIN,
      methods: ['GET', 'POST'],
    },
  });

  const onlineUsers = new Map<string, string>();

  io.on('connection', (socket) => {
    console.log('Connected to socket.io');

    socket.on('setup', async (userData: any) => {
      socket.join(userData._id);
      onlineUsers.set(socket.id, userData._id);
      socket.emit('connected');
      
      // Update user status to online
      await User.findByIdAndUpdate(userData._id, { status: 'online' });
    });

    socket.on('join chat', (room: string) => {
      socket.join(room);
      console.log('User Joined Room: ' + room);
    });

    socket.on('typing', (room: string) => socket.in(room).emit('typing'));
    socket.on('stop typing', (room: string) => socket.in(room).emit('stop typing'));

    socket.on('new message', (newMessageRecieved: any) => {
      var chat = newMessageRecieved.conversation;

      if (!chat.participants) return console.log('chat.participants not defined');

      chat.participants.forEach((user: any) => {
        if (user._id == newMessageRecieved.sender._id) return;

        socket.in(user._id).emit('message received', newMessageRecieved);
      });
    });

    socket.on('disconnect', async () => {
      const userId = onlineUsers.get(socket.id);
      if (userId) {
        await User.findByIdAndUpdate(userId, { status: 'offline', lastSeen: new Date() });
        onlineUsers.delete(socket.id);
      }
      console.log('USER DISCONNECTED');
    });
  });

  httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();
