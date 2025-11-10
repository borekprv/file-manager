import { Server } from 'socket.io';
import { Server as HTTPServer } from 'http';
import chokidar from 'chokidar';
import path from 'path';
import { authenticateSocket } from '../middleware/socketAuth.js';
import { checkFilePermission } from '../utils/permissions.js';

interface SocketUser {
  userId: number;
  username: string;
  role: string;
}

const watchers = new Map<string, chokidar.FSWatcher>();
const userWatchers = new Map<number, Set<string>>();

export function setupSocketIO(io: Server) {
  // Socket authentication middleware
  io.use(async (socket, next) => {
    try {
      const user = await authenticateSocket(socket);
      if (user) {
        socket.data.user = user;
        next();
      } else {
        next(new Error('Authentication failed'));
      }
    } catch (error) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as SocketUser;
    console.log(`User connected: ${user.username} (${user.role})`);

    // Watch directory
    socket.on('watch:directory', async (dirPath: string) => {
      try {
        // Check permissions
        if (user.role !== 'head_admin') {
          const hasAccess = await checkFilePermission(user.userId, dirPath, 'read');
          if (!hasAccess) {
            socket.emit('error', { message: 'Access denied to directory' });
            return;
          }
        }

        const watchKey = `${user.userId}:${dirPath}`;
        
        // If already watching, skip
        if (watchers.has(watchKey)) {
          return;
        }

        // Determine full path
        let fullPath = '';
        if (user.role === 'head_admin') {
          fullPath = dirPath ? path.resolve(dirPath) : (process.platform === 'win32' ? 'C:\\' : '/');
        } else {
          fullPath = path.resolve(dirPath);
        }

        // Create ignored patterns for Windows system folders
        const ignoredPatterns = [
          /(^|[\/\\])\../, // ignore dotfiles
          /(^|[\/\\])System Volume Information/i,
          /(^|[\/\\])\$Recycle\.Bin/i,
          /(^|[\/\\])Recovery/i,
          /(^|[\/\\])Windows/i,
          /(^|[\/\\])Program Files/i,
          /(^|[\/\\])Program Files \(x86\)/i,
          /(^|[\/\\])ProgramData/i,
        ];

        // Create watcher
        const watcher = chokidar.watch(fullPath, {
          ignored: (path: string) => {
            // Check if path matches any ignored pattern
            return ignoredPatterns.some(pattern => pattern.test(path));
          },
          persistent: true,
          ignoreInitial: true,
          depth: 1, // Only watch immediate children for efficiency
          ignorePermissionErrors: true, // Ignore permission errors on Windows
        });

        watcher
          .on('add', (filePath) => {
            socket.emit('file:added', { path: filePath, relativePath: path.relative(fullPath, filePath) });
          })
          .on('change', (filePath) => {
            socket.emit('file:changed', { path: filePath, relativePath: path.relative(fullPath, filePath) });
          })
          .on('unlink', (filePath) => {
            socket.emit('file:removed', { path: filePath, relativePath: path.relative(fullPath, filePath) });
          })
          .on('rename', (oldPath, newPath) => {
            socket.emit('file:renamed', {
              oldPath,
              newPath,
              oldRelativePath: path.relative(fullPath, oldPath),
              newRelativePath: path.relative(fullPath, newPath),
            });
          })
          .on('error', (error) => {
            // Silently ignore permission errors for system folders
            if (error.code !== 'EPERM' && error.code !== 'EACCES') {
              console.error('Watcher error:', error);
            }
          });

        watchers.set(watchKey, watcher);
        
        if (!userWatchers.has(user.userId)) {
          userWatchers.set(user.userId, new Set());
        }
        userWatchers.get(user.userId)!.add(watchKey);

        socket.emit('watch:started', { path: dirPath });
      } catch (error) {
        console.error('Watch directory error:', error);
        socket.emit('error', { message: 'Failed to watch directory' });
      }
    });

    // Unwatch directory
    socket.on('unwatch:directory', (dirPath: string) => {
      const watchKey = `${user.userId}:${dirPath}`;
      const watcher = watchers.get(watchKey);
      
      if (watcher) {
        watcher.close();
        watchers.delete(watchKey);
        userWatchers.get(user.userId)?.delete(watchKey);
        socket.emit('watch:stopped', { path: dirPath });
      }
    });

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${user.username}`);
      
      // Clean up watchers for this user
      const userWatchKeys = userWatchers.get(user.userId);
      if (userWatchKeys) {
        userWatchKeys.forEach((watchKey) => {
          const watcher = watchers.get(watchKey);
          if (watcher) {
            watcher.close();
            watchers.delete(watchKey);
          }
        });
        userWatchers.delete(user.userId);
      }
    });
  });
}

