import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDatabase } from './db/init.js';
import { initRedis } from './db/redis.js';
import authRoutes from './routes/auth.js';
import fileRoutes from './routes/files.js';
import adminRoutes from './routes/admin.js';
import webrtcRoutes from './routes/webrtc.js';
import operationsRoutes from './routes/operations.js';
import { setupSocketIO } from './socket/socket.js';
import { authenticateToken } from './middleware/auth.js';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || ["http://localhost:3000", "http://localhost:5173"],
    credentials: true
  }
});

app.use(cors({
  origin: process.env.FRONTEND_URL || ["http://localhost:3000", "http://localhost:5173"],
  credentials: true
}));
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/files', authenticateToken, fileRoutes);
app.use('/api/admin', authenticateToken, adminRoutes);
app.use('/api/stream', authenticateToken, webrtcRoutes);
app.use('/api/operations', authenticateToken, operationsRoutes);

// Setup Socket.IO
setupSocketIO(io);

// Initialize database and start server
async function startServer() {
  try {
    await initDatabase();
    await initRedis();
    
    const PORT = process.env.PORT || 3001;
    httpServer.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

