import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

const connectDB = async () => {
  try {
    let mongoUri = process.env.MONGO_URI;

    // Try connecting to the provided URI
    try {
      const conn = await mongoose.connect(mongoUri || 'mongodb://localhost:27017/treechat', {
        serverSelectionTimeoutMS: 5000, // Fail fast if no local DB
      });
      console.log(`MongoDB Connected: ${conn.connection.host}`);
    } catch (err) {
      console.log('Failed to connect to local/provided MongoDB. Falling back to In-Memory Database...');
      
      const mongod = await MongoMemoryServer.create();
      mongoUri = mongod.getUri();
      
      const conn = await mongoose.connect(mongoUri || '');
      console.log(`In-Memory MongoDB Connected: ${conn.connection.host}`);
      console.log('NOTE: Data will be lost when the server restarts.');
    }

  } catch (error) {
    console.error(`Error: ${(error as Error).message}`);
    process.exit(1);
  }
};

export default connectDB;
