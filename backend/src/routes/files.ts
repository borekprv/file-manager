import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import { AuthRequest } from '../middleware/auth.js';
import { pool } from '../db/init.js';
import { checkFilePermission } from '../utils/permissions.js';
import { getMimeType } from '../utils/mime.js';
import { getDiskSpace, getFolderSize } from '../utils/diskSpace.js';

const upload = multer({ dest: 'uploads/' });

const router = express.Router();

// Get folder size (on demand)
router.get('/folder-size', async (req: AuthRequest, res) => {
  try {
    const folderPath = req.query.path as string;
    
    if (!req.user || !folderPath) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const hasAccess = await checkFilePermission(req.user.id, folderPath, 'read');
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const fullPath = path.resolve(folderPath);
    const size = await getFolderSize(fullPath);
    
    res.json({ size, path: folderPath });
  } catch (error) {
    console.error('Folder size error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get file list for a directory
router.get('/list', async (req: AuthRequest, res) => {
  try {
    const dirPath = (req.query.path as string) || '';
    
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Head admin has access to entire computer
    let fullPath = '';
    if (req.user.role === 'head_admin') {
      // On Windows, list drives at root, or navigate to specific path
      if (!dirPath || dirPath === '/' || dirPath === '') {
          if (process.platform === 'win32') {
          // List available drives on Windows
          const drives = [];
          for (let i = 65; i <= 90; i++) {
            const drive = String.fromCharCode(i) + ':';
            try {
              await fs.access(drive + '\\');
              const diskInfo = await getDiskSpace(drive + '\\');
              drives.push({
                name: drive + '\\',
                path: drive + '\\',
                isDirectory: true,
                isDrive: true,
                size: diskInfo?.used || 0,
                totalSize: diskInfo?.total || 0,
                freeSize: diskInfo?.free || 0,
                diskPercentage: diskInfo?.percentage || 0,
                modified: new Date().toISOString(),
                mimeType: null,
              });
            } catch {
              // Drive doesn't exist
            }
          }
          return res.json({ files: drives, path: '' });
        } else {
          fullPath = '/';
        }
      } else {
        fullPath = path.resolve(dirPath);
      }
    } else {
      // For other users, check permissions
      const hasAccess = await checkFilePermission(req.user.id, dirPath, 'read');
      if (!hasAccess) {
        return res.status(403).json({ error: 'Access denied' });
      }
      fullPath = path.resolve(dirPath);
    }
    
    try {
      const stats = await fs.stat(fullPath);
      if (!stats.isDirectory()) {
        return res.status(400).json({ error: 'Path is not a directory' });
      }

      const entries = await fs.readdir(fullPath, { withFileTypes: true });
      const files = await Promise.all(
        entries.map(async (entry) => {
          try {
            const entryPath = path.join(fullPath, entry.name);
            
            // Skip system files/folders that we can't access
            const entryName = entry.name.toLowerCase();
            const entryStats = await fs.stat(entryPath);
            
            // Check for hidden/system files more thoroughly
            if (
              entryName === 'dumplog.tmp' ||
              entryName === 'dumpstack.log.tmp' ||
              entryName.startsWith('$') ||
              entryName === 'system volume information' ||
              entryName === 'recycle.bin' ||
              entryName === 'recovery' ||
              entryName.startsWith('.') ||
              entryName === 'thumbs.db' ||
              entryName === 'desktop.ini' ||
              entryName === '$recycle.bin' ||
              entryName.startsWith('~$') ||
              (process.platform === 'win32' && entryStats.mode && (entryStats.mode & 0o200) === 0) // Check if file is system/hidden on Windows
            ) {
              return null;
            }
            
            const relativePath = req.user?.role === 'head_admin' 
              ? entryPath 
              : path.join(dirPath || '', entry.name);
            
            // For directories, don't calculate size immediately (too slow)
            // Size will be calculated on demand if needed
            return {
              name: entry.name,
              path: relativePath,
              isDirectory: entry.isDirectory(),
              size: entry.isDirectory() ? 0 : entryStats.size, // Calculate folder size on demand
              modified: entryStats.mtime.toISOString(),
              mimeType: entry.isDirectory() ? null : getMimeType(entry.name),
            };
          } catch (error: any) {
            // Ignore permission errors for system files
            if (error.code === 'EPERM' || error.code === 'EACCES' || error.code === 'ENOENT') {
              return null;
            }
            // Re-throw other errors
            throw error;
          }
        })
      );
      
      // Filter out null entries (files we couldn't access)
      const validFiles = files.filter((file): file is NonNullable<typeof file> => file !== null);
      
      // Sort: directories first, then files, both alphabetically
      validFiles.sort((a, b) => {
        if (a.isDirectory && !b.isDirectory) return -1;
        if (!a.isDirectory && b.isDirectory) return 1;
        return a.name.localeCompare(b.name);
      });

      res.json({ files: validFiles, path: dirPath });
    } catch (error: any) {
      if (error.code === 'EACCES') {
        return res.status(403).json({ error: 'Access denied' });
      }
      if (error.code === 'ENOENT') {
        return res.status(404).json({ error: 'Directory not found' });
      }
      throw error;
    }
  } catch (error) {
    console.error('File list error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get file content (for text files)
router.get('/content', async (req: AuthRequest, res) => {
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
    const content = await fs.readFile(fullPath, 'utf-8');
    
    res.json({ content, path: filePath });
  } catch (error) {
    console.error('File content error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Save file content (for text files)
router.post('/content', async (req: AuthRequest, res) => {
  try {
    const { path: filePath, content } = req.body;
    
    if (!req.user || !filePath || content === undefined) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const hasAccess = await checkFilePermission(req.user.id, filePath, 'write');
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const fullPath = path.resolve(filePath);
    await fs.writeFile(fullPath, content, 'utf-8');
    
    res.json({ message: 'File saved successfully', path: filePath });
  } catch (error) {
    console.error('File save error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Download file
router.get('/download', async (req: AuthRequest, res) => {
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
    res.download(fullPath);
  } catch (error) {
    console.error('File download error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete file or directory
router.delete('/delete', async (req: AuthRequest, res) => {
  try {
    const filePath = req.query.path as string;
    
    if (!req.user || !filePath) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const hasAccess = await checkFilePermission(req.user.id, filePath, 'write');
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const fullPath = path.resolve(filePath);
    const stats = await fs.stat(fullPath);
    
    if (stats.isDirectory()) {
      await fs.rm(fullPath, { recursive: true, force: true });
    } else {
      await fs.unlink(fullPath);
    }
    
    res.json({ message: 'Deleted successfully' });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Rename file or directory
router.post('/rename', async (req: AuthRequest, res) => {
  try {
    const { path: filePath, newName } = req.body;
    
    if (!req.user || !filePath || !newName) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const hasAccess = await checkFilePermission(req.user.id, filePath, 'write');
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const fullPath = path.resolve(filePath);
    const dir = path.dirname(fullPath);
    const newPath = path.join(dir, newName);
    
    await fs.rename(fullPath, newPath);
    
    res.json({ message: 'Renamed successfully', newPath });
  } catch (error) {
    console.error('Rename error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create directory
router.post('/mkdir', async (req: AuthRequest, res) => {
  try {
    const { path: dirPath, name } = req.body;
    
    if (!req.user || !dirPath || !name) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const hasAccess = await checkFilePermission(req.user.id, dirPath, 'write');
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const fullPath = path.resolve(dirPath);
    const newDirPath = path.join(fullPath, name);
    
    await fs.mkdir(newDirPath, { recursive: true });
    
    res.json({ message: 'Directory created successfully', path: newDirPath });
  } catch (error) {
    console.error('Create directory error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create file
router.post('/mkfile', async (req: AuthRequest, res) => {
  try {
    const { path: dirPath, name, content } = req.body;
    
    if (!req.user || !dirPath || !name) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const hasAccess = await checkFilePermission(req.user.id, dirPath, 'write');
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const fullPath = path.resolve(dirPath);
    const newFilePath = path.join(fullPath, name);
    
    await fs.writeFile(newFilePath, content || '', 'utf-8');
    
    res.json({ message: 'File created successfully', path: newFilePath });
  } catch (error) {
    console.error('Create file error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Copy file or directory
router.post('/copy', async (req: AuthRequest, res) => {
  try {
    const { path: sourcePath, destination } = req.body;
    
    if (!req.user || !sourcePath || !destination) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const hasReadAccess = await checkFilePermission(req.user.id, sourcePath, 'read');
    const hasWriteAccess = await checkFilePermission(req.user.id, destination, 'write');
    
    if (!hasReadAccess || !hasWriteAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const fullSourcePath = path.resolve(sourcePath);
    const fullDestPath = path.resolve(destination);
    const sourceName = path.basename(fullSourcePath);
    let destPath = path.join(fullDestPath, sourceName);
    
    // Check if destination already exists, add index like Windows
    let counter = 1;
    while (true) {
      try {
        await fs.access(destPath);
        // File exists, add index
        const ext = path.extname(sourceName);
        const nameWithoutExt = path.basename(sourceName, ext);
        const newName = `${nameWithoutExt} (${counter})${ext}`;
        destPath = path.join(fullDestPath, newName);
        counter++;
      } catch {
        // File doesn't exist, we can use this path
        break;
      }
    }
    
    const stats = await fs.stat(fullSourcePath);
    
    if (stats.isDirectory()) {
      // Copy directory recursively
      await fs.cp(fullSourcePath, destPath, { recursive: true });
    } else {
      await fs.copyFile(fullSourcePath, destPath);
    }
    
    res.json({ message: 'Copied successfully', path: destPath });
  } catch (error) {
    console.error('Copy error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Move file or directory
router.post('/move', async (req: AuthRequest, res) => {
  try {
    const { path: sourcePath, destination } = req.body;
    
    if (!req.user || !sourcePath || !destination) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const hasWriteAccessSource = await checkFilePermission(req.user.id, sourcePath, 'write');
    const hasWriteAccessDest = await checkFilePermission(req.user.id, destination, 'write');
    
    if (!hasWriteAccessSource || !hasWriteAccessDest) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const fullSourcePath = path.resolve(sourcePath);
    const fullDestPath = path.resolve(destination);
    const sourceDir = path.dirname(fullSourcePath);
    
    // Check if moving to the same location
    if (path.resolve(sourceDir) === path.resolve(fullDestPath)) {
      return res.status(400).json({ error: 'Cannot move to the same location' });
    }
    
    const sourceName = path.basename(fullSourcePath);
    const destPath = path.join(fullDestPath, sourceName);
    
    try {
      await fs.rename(fullSourcePath, destPath);
    } catch (error: any) {
      // If cross-device, use copy + delete
      if (error.code === 'EXDEV') {
        const stats = await fs.stat(fullSourcePath);
        if (stats.isDirectory()) {
          await fs.cp(fullSourcePath, destPath, { recursive: true });
        } else {
          await fs.copyFile(fullSourcePath, destPath);
        }
        await fs.rm(fullSourcePath, { recursive: true, force: true });
      } else {
        throw error;
      }
    }
    
    res.json({ message: 'Moved successfully', path: destPath });
  } catch (error) {
    console.error('Move error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete multiple files
router.post('/delete-multiple', async (req: AuthRequest, res) => {
  try {
    const { paths } = req.body;
    
    if (!req.user || !Array.isArray(paths)) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const results = [];
    for (const filePath of paths) {
      try {
        const hasAccess = await checkFilePermission(req.user.id, filePath, 'write');
        if (!hasAccess) {
          results.push({ path: filePath, success: false, error: 'Access denied' });
          continue;
        }

        const fullPath = path.resolve(filePath);
        const stats = await fs.stat(fullPath);
        
        if (stats.isDirectory()) {
          await fs.rm(fullPath, { recursive: true, force: true });
        } else {
          await fs.unlink(fullPath);
        }
        
        results.push({ path: filePath, success: true });
      } catch (error: any) {
        results.push({ path: filePath, success: false, error: error.message });
      }
    }
    
    res.json({ message: 'Deletion completed', results });
  } catch (error) {
    console.error('Delete multiple error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Upload files
router.post('/upload', upload.array('files'), async (req: AuthRequest, res) => {
  try {
    const targetPath = req.body.path as string;
    
    if (!req.user || !targetPath) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const hasAccess = await checkFilePermission(req.user.id, targetPath, 'write');
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const fullPath = path.resolve(targetPath);
    const uploadedFiles: string[] = [];
    
    if (req.files && Array.isArray(req.files)) {
      for (const file of req.files) {
        const destPath = path.join(fullPath, file.originalname);
        try {
          // Try rename first (faster for same device)
          await fs.rename(file.path, destPath);
        } catch (error: any) {
          // If cross-device error, use copy instead
          if (error.code === 'EXDEV') {
            await fs.copyFile(file.path, destPath);
            await fs.unlink(file.path); // Delete temp file
          } else {
            throw error;
          }
        }
        uploadedFiles.push(destPath);
      }
    }
    
    res.json({ message: 'Files uploaded successfully', files: uploadedFiles });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

