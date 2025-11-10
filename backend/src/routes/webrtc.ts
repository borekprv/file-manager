import express from 'express';
import fs from 'fs';
import path from 'path';
import { AuthRequest } from '../middleware/auth.js';
import { checkFilePermission } from '../utils/permissions.js';
import { isVideoFile, isAudioFile, getMimeType } from '../utils/mime.js';

const router = express.Router();

// Stream video/audio file
router.get('/stream', async (req: AuthRequest, res) => {
  try {
    const filePath = req.query.path as string;
    
    if (!req.user || !filePath) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const hasAccess = await checkFilePermission(req.user.id, filePath, 'read');
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const fullPath = path.resolve(filePath);
    
    if (!isVideoFile(fullPath) && !isAudioFile(fullPath)) {
      return res.status(400).json({ error: 'File is not a video or audio file' });
    }

    const stat = fs.statSync(fullPath);
    const fileSize = stat.size;
    const range = req.headers.range;
    const mimeType = getMimeType(fullPath);

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = end - start + 1;
      const file = fs.createReadStream(fullPath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': mimeType,
      };
      res.writeHead(206, head);
      file.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': mimeType,
      };
      res.writeHead(200, head);
      fs.createReadStream(fullPath).pipe(res);
    }
  } catch (error) {
    console.error('Stream error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

