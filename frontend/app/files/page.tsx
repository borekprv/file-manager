'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import axios from 'axios';
import TextEditor from '@/components/TextEditor';
import FileIcon from '@/components/FileIcon';
import OperationsManager, { Operation } from '@/components/OperationsManager';
import {
  Box,
  Container,
  AppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  Paper,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Checkbox,
  Breadcrumbs,
  Link as MuiLink,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  LinearProgress,
  Chip,
  Menu,
  MenuItem,
  Divider,
  Tooltip,
  Grid,
  Card,
  CardContent,
} from '@mui/material';
import {
  Home as HomeIcon,
  ArrowBack as ArrowBackIcon,
  ArrowForward as ArrowForwardIcon,
  Refresh as RefreshIcon,
  CreateNewFolder as CreateFolderIcon,
  InsertDriveFile as CreateFileIcon,
  CloudUpload as UploadIcon,
  Download as DownloadIcon,
  ContentCopy as CopyIcon,
  DriveFileMove as MoveIcon,
  Delete as DeleteIcon,
  Folder as FolderIcon,
  CheckBox as CheckBoxIcon,
  CheckBoxOutlineBlank as CheckBoxOutlineBlankIcon,
  MoreVert as MoreVertIcon,
  AdminPanelSettings as AdminIcon,
  Logout as LogoutIcon,
  Close as CloseIcon,
} from '@mui/icons-material';
interface FileItem {
  name: string;
  path: string;
  isDirectory: boolean;
  isDrive?: boolean;
  size: number;
  totalSize?: number;
  freeSize?: number;
  diskPercentage?: number;
  modified: string;
  mimeType: string | null;
}

export default function FileManagerPage() {
  const router = useRouter();
  const { user, token, socket, logout } = useAuth();
  const [currentPath, setCurrentPath] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('fileManager_currentPath');
      return saved || '';
    }
    return '';
  });
  const [pathHistory, setPathHistory] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('fileManager_pathHistory');
      return saved ? JSON.parse(saved) : [];
    }
    return [];
  });
  const [historyIndex, setHistoryIndex] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('fileManager_historyIndex');
      return saved ? parseInt(saved) : -1;
    }
    return -1;
  });
  const [files, setFiles] = useState<FileItem[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedFile, setSelectedFile] = useState<FileItem | null>(null);
  const [contextMenu, setContextMenu] = useState<{ mouseX: number; mouseY: number; file: FileItem } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<FileItem | FileItem[] | null>(null);
  const [showRenameDialog, setShowRenameDialog] = useState<FileItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [showCreateDialog, setShowCreateDialog] = useState<'file' | 'folder' | null>(null);
  const [createValue, setCreateValue] = useState('');
  const [showMoveDialog, setShowMoveDialog] = useState<FileItem[] | null>(null);
  const [showCopyDialog, setShowCopyDialog] = useState<FileItem[] | null>(null);
  const [moveCopyPath, setMoveCopyPath] = useState('');
  
  // Load files for navigation dialog - separate state
  const [navDialogFiles, setNavDialogFiles] = useState<FileItem[]>([]);
  const [navDialogLoading, setNavDialogLoading] = useState(false);
  
  useEffect(() => {
    if (showCopyDialog !== null || showMoveDialog !== null) {
      const loadNavFiles = async () => {
        setNavDialogLoading(true);
        try {
          const response = await axios.get('/api/files/list', {
            params: { path: moveCopyPath },
            headers: { Authorization: `Bearer ${token}` },
          });
          setNavDialogFiles(response.data.files);
        } catch (err) {
          console.error('Failed to load nav files:', err);
        } finally {
          setNavDialogLoading(false);
        }
      };
      loadNavFiles();
    }
  }, [showCopyDialog, showMoveDialog, moveCopyPath, token]);
  const [operations, setOperations] = useState<Operation[]>([]);
  const [showOperationsManager, setShowOperationsManager] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user || !token) {
      router.push('/login');
    }
  }, [user, token, router]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('fileManager_currentPath', currentPath);
      localStorage.setItem('fileManager_pathHistory', JSON.stringify(pathHistory));
      localStorage.setItem('fileManager_historyIndex', historyIndex.toString());
      localStorage.setItem('fileManager_files', JSON.stringify(files));
    }
  }, [currentPath, pathHistory, historyIndex, files]);

  useEffect(() => {
    const loadOperations = async () => {
      try {
        const response = await axios.get('/api/operations', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setOperations(response.data.operations || []);
      } catch (err) {
        console.error('Failed to load operations:', err);
      }
    };
    if (token) {
      loadOperations();
    }
  }, [token]);

  useEffect(() => {
    if (!token || operations.length === 0) return;
    
    const saveOperations = async () => {
      try {
        for (const op of operations) {
          await axios.post('/api/operations', op, {
            headers: { Authorization: `Bearer ${token}` },
          });
        }
      } catch (err) {
        console.error('Failed to save operations:', err);
      }
    };
    
    const timeoutId = setTimeout(saveOperations, 500);
    return () => clearTimeout(timeoutId);
  }, [operations, token]);

  useEffect(() => {
    loadFiles(currentPath);
    
    if (socket) {
      socket.on('file:added', handleFileAdded);
      socket.on('file:removed', handleFileRemoved);
      socket.on('file:renamed', handleFileRenamed);
      socket.on('file:changed', handleFileChanged);
      
      if (currentPath && currentPath !== '' && !currentPath.endsWith('\\')) {
        socket.emit('watch:directory', currentPath);
      }

      return () => {
        socket.off('file:added');
        socket.off('file:removed');
        socket.off('file:renamed');
        socket.off('file:changed');
        if (currentPath && currentPath !== '' && !currentPath.endsWith('\\')) {
          socket.emit('unwatch:directory', currentPath);
        }
      };
    }
  }, [currentPath, socket]);

  const loadFiles = async (path: string) => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.get('/api/files/list', {
        params: { path },
        headers: { Authorization: `Bearer ${token}` },
      });
      const filesData = response.data.files;
      
      // Load folder sizes for directories
      const filesWithSizes = await Promise.all(
        filesData.map(async (file: FileItem) => {
          if (file.isDirectory && !file.isDrive) {
            try {
              const sizeResponse = await axios.get('/api/files/folder-size', {
                params: { path: file.path },
                headers: { Authorization: `Bearer ${token}` },
              });
              return { ...file, size: sizeResponse.data.size || 0 };
            } catch {
              return file;
            }
          }
          return file;
        })
      );
      
      setFiles(filesWithSizes);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load files');
    } finally {
      setLoading(false);
    }
  };

  const handleFileAdded = () => loadFiles(currentPath);
  const handleFileRemoved = (data: { path: string; relativePath: string }) => {
    setFiles((prev) => prev.filter((f) => f.path !== data.relativePath));
  };
  const handleFileRenamed = () => loadFiles(currentPath);
  const handleFileChanged = () => loadFiles(currentPath);

  const handleFileClick = (file: FileItem, event?: React.MouseEvent) => {
    if (file.isDrive) {
      if (file.isDirectory) {
        navigateToPath(file.path);
      }
      return;
    }

    if ((event?.target as HTMLElement)?.closest('.MuiCheckbox-root')) {
      toggleFileSelection(file.path);
      return;
    }

    if (event?.ctrlKey || event?.metaKey) {
      toggleFileSelection(file.path);
      return;
    }

    if (event?.shiftKey && selectedFiles.size > 0) {
      const fileIndex = files.findIndex((f) => f.path === file.path);
      const selectedIndices = Array.from(selectedFiles)
        .map((path) => files.findIndex((f) => f.path === path))
        .filter((i) => i !== -1);
      const minIndex = Math.min(...selectedIndices, fileIndex);
      const maxIndex = Math.max(...selectedIndices, fileIndex);

      const newSet = new Set(selectedFiles);
      for (let i = minIndex; i <= maxIndex; i++) {
        if (!files[i].isDrive) {
          newSet.add(files[i].path);
        }
      }
      setSelectedFiles(newSet);
      return;
    }

    if (file.isDirectory) {
      navigateToPath(file.path);
    } else {
      setSelectedFile(file);
    }
  };

  const toggleFileSelection = (path: string) => {
    setSelectedFiles((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(path)) {
        newSet.delete(path);
      } else {
        newSet.add(path);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    const nonDriveFiles = files.filter((f) => !f.isDrive);
    const allSelected = nonDriveFiles.length > 0 && selectedFiles.size === nonDriveFiles.length;
    if (allSelected) {
      setSelectedFiles(new Set());
    } else {
      setSelectedFiles(new Set(nonDriveFiles.map((f) => f.path)));
    }
  };

  const navigateToPath = (newPath: string) => {
    const newHistory = pathHistory.slice(0, historyIndex + 1);
    newHistory.push(newPath);
    setPathHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setCurrentPath(newPath);
  };

  const handleBack = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setCurrentPath(pathHistory[newIndex]);
    } else {
      setCurrentPath('');
      setPathHistory([]);
      setHistoryIndex(-1);
    }
    setSelectedFiles(new Set());
  };

  const handleForward = () => {
    if (historyIndex < pathHistory.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setCurrentPath(pathHistory[newIndex]);
    }
    setSelectedFiles(new Set());
  };

  const handleHome = () => {
    setCurrentPath('');
    setPathHistory([]);
    setHistoryIndex(-1);
    setSelectedFiles(new Set());
  };

  const formatSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleString('pl-PL', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleDownload = async (file: FileItem) => {
    try {
      const response = await axios.get('/api/files/download', {
        params: { path: file.path },
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob',
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', file.name);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Download failed:', err);
      setError('Failed to download file');
    }
  };

  const handleDownloadMultiple = async () => {
    const filesToDownload = files.filter((f) => selectedFiles.has(f.path));
    for (const file of filesToDownload) {
      await handleDownload(file);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  };

  const handleDelete = async (fileOrFiles: FileItem | FileItem[]) => {
    const filesToDelete = Array.isArray(fileOrFiles) ? fileOrFiles : [fileOrFiles];
    const operationId = `delete_${Date.now()}`;
    const operationFiles = filesToDelete.map((file) => ({
      name: file.name,
      path: file.path,
      size: file.size,
      progress: 0,
      status: 'pending' as const,
    }));

    const newOperation: Operation = {
      id: operationId,
      type: 'delete',
      status: 'pending',
      progress: 0,
      files: operationFiles,
      source: currentPath,
      createdAt: Date.now(),
      startTime: Date.now(),
    };

    setOperations((prev) => [...prev, newOperation]);
    setShowDeleteConfirm(null);
    setShowOperationsManager(true);

    let completedFiles = 0;
    for (let i = 0; i < filesToDelete.length; i++) {
      const file = filesToDelete[i];
      try {
        setOperations((prev) =>
          prev.map((op) =>
            op.id === operationId
              ? {
                  ...op,
                  status: 'running' as const,
                  files: op.files.map((f, idx) =>
                    idx === i ? { ...f, status: 'running' as const, progress: 0 } : f
                  ),
                }
              : op
          )
        );

        if (filesToDelete.length === 1) {
          await axios.delete('/api/files/delete', {
            params: { path: file.path },
            headers: { Authorization: `Bearer ${token}` },
          });
        } else {
          await axios.post(
            '/api/files/delete-multiple',
            { paths: [file.path] },
            { headers: { Authorization: `Bearer ${token}` } }
          );
        }

        completedFiles++;
        setOperations((prev) =>
          prev.map((op) =>
            op.id === operationId
              ? {
                  ...op,
                  files: op.files.map((f, idx) =>
                    idx === i ? { ...f, progress: 100, status: 'completed' as const } : f
                  ),
                  progress: Math.round((completedFiles * 100) / filesToDelete.length),
                }
              : op
          )
        );
      } catch (err) {
        setOperations((prev) =>
          prev.map((op) =>
            op.id === operationId
              ? {
                  ...op,
                  files: op.files.map((f, idx) =>
                    idx === i ? { ...f, status: 'error' as const } : f
                  ),
                  status: 'error' as const,
                  error: 'Delete failed',
                }
              : op
          )
        );
      }
    }

    setOperations((prev) =>
      prev.map((op) => (op.id === operationId ? { ...op, status: 'completed' as const, endTime: Date.now() } : op))
    );

    setSelectedFiles(new Set());
    loadFiles(currentPath);
  };

  const handleRename = async (file: FileItem, newName: string) => {
    try {
      await axios.post(
        '/api/files/rename',
        { path: file.path, newName },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setShowRenameDialog(null);
      setRenameValue('');
      setSelectedFiles(new Set());
      loadFiles(currentPath);
    } catch (err) {
      console.error('Rename failed:', err);
      setError('Failed to rename file');
    }
  };

  const handleCopy = async (filesToCopy: FileItem[], destination: string) => {
    const operationId = `copy_${Date.now()}`;
    const operationFiles = filesToCopy.map((file) => ({
      name: file.name,
      path: file.path,
      size: file.size,
      progress: 0,
      status: 'pending' as const,
    }));

    const newOperation: Operation = {
      id: operationId,
      type: 'copy',
      status: 'pending',
      progress: 0,
      files: operationFiles,
      source: currentPath,
      destination,
      createdAt: Date.now(),
      startTime: Date.now(),
    };

    setOperations((prev) => [...prev, newOperation]);
    setShowCopyDialog(null);
    setShowOperationsManager(true);

    let completedFiles = 0;
    for (let i = 0; i < filesToCopy.length; i++) {
      const file = filesToCopy[i];
      try {
        setOperations((prev) =>
          prev.map((op) =>
            op.id === operationId
              ? {
                  ...op,
                  status: 'running' as const,
                  files: op.files.map((f, idx) =>
                    idx === i ? { ...f, status: 'running' as const, progress: 0 } : f
                  ),
                }
              : op
          )
        );

        await axios.post('/api/files/copy', { path: file.path, destination }, { headers: { Authorization: `Bearer ${token}` } });

        completedFiles++;
        setOperations((prev) =>
          prev.map((op) =>
            op.id === operationId
              ? {
                  ...op,
                  files: op.files.map((f, idx) =>
                    idx === i ? { ...f, progress: 100, status: 'completed' as const } : f
                  ),
                  progress: Math.round((completedFiles * 100) / filesToCopy.length),
                }
              : op
          )
        );
      } catch (err) {
        setOperations((prev) =>
          prev.map((op) =>
            op.id === operationId
              ? {
                  ...op,
                  files: op.files.map((f, idx) =>
                    idx === i ? { ...f, status: 'error' as const } : f
                  ),
                  status: 'error' as const,
                  error: 'Copy failed',
                }
              : op
          )
        );
      }
    }

    setOperations((prev) =>
      prev.map((op) => (op.id === operationId ? { ...op, status: 'completed' as const, endTime: Date.now() } : op))
    );

    setSelectedFiles(new Set());
    loadFiles(currentPath);
  };

  const handleMove = async (filesToMove: FileItem[], destination: string) => {
    const operationId = `move_${Date.now()}`;
    const operationFiles = filesToMove.map((file) => ({
      name: file.name,
      path: file.path,
      size: file.size,
      progress: 0,
      status: 'pending' as const,
    }));

    const newOperation: Operation = {
      id: operationId,
      type: 'move',
      status: 'pending',
      progress: 0,
      files: operationFiles,
      source: currentPath,
      destination,
      createdAt: Date.now(),
      startTime: Date.now(),
    };

    setOperations((prev) => [...prev, newOperation]);
    setShowMoveDialog(null);
    setShowOperationsManager(true);

    let completedFiles = 0;
    for (let i = 0; i < filesToMove.length; i++) {
      const file = filesToMove[i];
      try {
        setOperations((prev) =>
          prev.map((op) =>
            op.id === operationId
              ? {
                  ...op,
                  status: 'running' as const,
                  files: op.files.map((f, idx) =>
                    idx === i ? { ...f, status: 'running' as const, progress: 0 } : f
                  ),
                }
              : op
          )
        );

        await axios.post('/api/files/move', { path: file.path, destination }, { headers: { Authorization: `Bearer ${token}` } });

        completedFiles++;
        setOperations((prev) =>
          prev.map((op) =>
            op.id === operationId
              ? {
                  ...op,
                  files: op.files.map((f, idx) =>
                    idx === i ? { ...f, progress: 100, status: 'completed' as const } : f
                  ),
                  progress: Math.round((completedFiles * 100) / filesToMove.length),
                }
              : op
          )
        );
      } catch (err) {
        setOperations((prev) =>
          prev.map((op) =>
            op.id === operationId
              ? {
                  ...op,
                  files: op.files.map((f, idx) =>
                    idx === i ? { ...f, status: 'error' as const } : f
                  ),
                  status: 'error' as const,
                  error: 'Move failed',
                }
              : op
          )
        );
      }
    }

    setOperations((prev) =>
      prev.map((op) => (op.id === operationId ? { ...op, status: 'completed' as const, endTime: Date.now() } : op))
    );

    setSelectedFiles(new Set());
    loadFiles(currentPath);
  };

  const handleCreate = async (type: 'file' | 'folder', name: string) => {
    try {
      if (type === 'folder') {
        await axios.post('/api/files/mkdir', { path: currentPath, name }, { headers: { Authorization: `Bearer ${token}` } });
      } else {
        await axios.post('/api/files/mkfile', { path: currentPath, name, content: '' }, { headers: { Authorization: `Bearer ${token}` } });
      }
      setShowCreateDialog(null);
      setCreateValue('');
      loadFiles(currentPath);
    } catch (err) {
      console.error('Create failed:', err);
      setError(`Failed to create ${type}`);
    }
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const filesToUpload = event.target.files;
    if (!filesToUpload || filesToUpload.length === 0) return;

    const operationId = `upload_${Date.now()}`;
    const operationFiles = Array.from(filesToUpload).map((file) => ({
      name: file.name,
      path: '',
      size: file.size,
      progress: 0,
      status: 'pending' as const,
    }));

    const newOperation: Operation = {
      id: operationId,
      type: 'upload',
      status: 'pending',
      progress: 0,
      files: operationFiles,
      source: currentPath,
      createdAt: Date.now(),
      startTime: Date.now(),
    };

    setOperations((prev) => [...prev, newOperation]);
    setShowOperationsManager(true);

    let completedFiles = 0;
    for (let i = 0; i < filesToUpload.length; i++) {
      const file = filesToUpload[i];
      const formData = new FormData();
      formData.append('path', currentPath);
      formData.append('files', file);

      try {
        setOperations((prev) =>
          prev.map((op) =>
            op.id === operationId
              ? {
                  ...op,
                  status: 'running' as const,
                  files: op.files.map((f, idx) => (idx === i ? { ...f, status: 'running' as const } : f)),
                }
              : op
          )
        );

        await axios.post('/api/files/upload', formData, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data',
          },
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
              setOperations((prev) =>
                prev.map((op) =>
                  op.id === operationId
                    ? {
                        ...op,
                        files: op.files.map((f, idx) =>
                          idx === i ? { ...f, progress: percent, status: 'running' as const } : f
                        ),
                        progress: Math.round((completedFiles * 100 + percent) / filesToUpload.length),
                      }
                    : op
                )
              );
            }
          },
        });

        completedFiles++;
        setOperations((prev) =>
          prev.map((op) =>
            op.id === operationId
              ? {
                  ...op,
                  files: op.files.map((f, idx) =>
                    idx === i ? { ...f, progress: 100, status: 'completed' as const } : f
                  ),
                  progress: Math.round((completedFiles * 100) / filesToUpload.length),
                }
              : op
          )
        );
      } catch (err) {
        setOperations((prev) =>
          prev.map((op) =>
            op.id === operationId
              ? {
                  ...op,
                  files: op.files.map((f, idx) => (idx === i ? { ...f, status: 'error' as const } : f)),
                  status: 'error' as const,
                  error: 'Upload failed',
                }
              : op
          )
        );
      }
    }

    setOperations((prev) =>
      prev.map((op) => (op.id === operationId ? { ...op, status: 'completed' as const, endTime: Date.now() } : op))
    );

    loadFiles(currentPath);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const isVideoOrAudio = (mimeType: string | null) => {
    return mimeType?.startsWith('video/') || mimeType?.startsWith('audio/');
  };

  const isTextFile = (mimeType: string | null, filename: string) => {
    if (!mimeType) return false;
    return (
      mimeType.startsWith('text/') ||
      ['application/json', 'application/javascript', 'application/xml'].includes(mimeType) ||
      ['.txt', '.js', '.ts', '.jsx', '.tsx', '.json', '.css', '.html', '.xml', '.md'].some((ext) =>
        filename.toLowerCase().endsWith(ext)
      )
    );
  };

  const selectedFilesArray = files.filter((f) => selectedFiles.has(f.path));
  const hasSelection = selectedFiles.size > 0;

  const handleContextMenu = (event: React.MouseEvent, file: FileItem) => {
    event.preventDefault();
    setContextMenu(
      contextMenu === null
        ? {
            mouseX: event.clientX + 2,
            mouseY: event.clientY - 6,
            file,
          }
        : null
    );
  };

  const handleCloseContextMenu = () => {
    setContextMenu(null);
  };

  if (!user || !token) {
    return null;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <AppBar position="static" elevation={2}>
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            File Manager
          </Typography>
          <Typography variant="body2" sx={{ mr: 2 }}>
            {user?.username} ({user?.role})
          </Typography>
          {(user?.role === 'head_admin' || user?.role === 'admin') && (
            <Button color="inherit" startIcon={<AdminIcon />} onClick={() => router.push('/admin')} sx={{ mr: 1 }}>
              Panel Administracyjny
            </Button>
          )}
          <IconButton color="inherit" onClick={logout}>
            <LogoutIcon />
          </IconButton>
        </Toolbar>
      </AppBar>

      <Box sx={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Paper sx={{ p: 2, borderRadius: 0 }}>
            <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
              <Tooltip title="Strona główna">
                <IconButton onClick={handleHome} size="small">
                  <HomeIcon />
                </IconButton>
              </Tooltip>
              <Tooltip title="Wstecz">
                <IconButton onClick={handleBack} disabled={historyIndex < 0} size="small">
                  <ArrowBackIcon />
                </IconButton>
              </Tooltip>
              <Tooltip title="Dalej">
                <IconButton onClick={handleForward} disabled={historyIndex >= pathHistory.length - 1} size="small">
                  <ArrowForwardIcon />
                </IconButton>
              </Tooltip>
              <Tooltip title="Odśwież">
                <IconButton 
                  onClick={(e) => {
                    e.preventDefault();
                    loadFiles(currentPath);
                  }} 
                  size="small"
                >
                  <RefreshIcon />
                </IconButton>
              </Tooltip>
              {currentPath !== '' && (
                <>
                  <Divider orientation="vertical" flexItem />
                  <Button
                    startIcon={selectedFiles.size > 0 && selectedFiles.size === files.filter((f) => !f.isDrive).length ? <CheckBoxIcon /> : <CheckBoxOutlineBlankIcon />}
                    onClick={handleSelectAll}
                    size="small"
                  >
                    {selectedFiles.size > 0 && selectedFiles.size === files.filter((f) => !f.isDrive).length
                      ? 'Odznacz wszystko'
                      : 'Zaznacz wszystko'}
                  </Button>
                  {hasSelection && (
                    <>
                      <Button startIcon={<DownloadIcon />} onClick={handleDownloadMultiple} size="small">
                        Pobierz ({selectedFiles.size})
                      </Button>
          <Button startIcon={<CopyIcon />} onClick={() => {
            setShowCopyDialog(selectedFilesArray);
            setMoveCopyPath(currentPath);
          }} size="small">
            Kopiuj ({selectedFiles.size})
          </Button>
          <Button startIcon={<MoveIcon />} onClick={() => {
            setShowMoveDialog(selectedFilesArray);
            setMoveCopyPath(currentPath);
          }} size="small">
            Przenieś ({selectedFiles.size})
          </Button>
                      <Button
                        startIcon={<DeleteIcon />}
                        onClick={() => setShowDeleteConfirm(selectedFilesArray)}
                        size="small"
                        color="error"
                      >
                        Usuń ({selectedFiles.size})
                      </Button>
                    </>
                  )}
                  <Divider orientation="vertical" flexItem />
                  <Button startIcon={<CreateFolderIcon />} onClick={() => setShowCreateDialog('folder')} size="small">
                    Folder
                  </Button>
                  <Button startIcon={<CreateFileIcon />} onClick={() => setShowCreateDialog('file')} size="small">
                    Plik
                  </Button>
                  <Button startIcon={<UploadIcon />} onClick={() => fileInputRef.current?.click()} size="small">
                    Upload
                  </Button>
                </>
              )}
              {operations.length > 0 && (
                <Button
                  onClick={() => setShowOperationsManager(true)}
                  size="small"
                  color="primary"
                  variant="outlined"
                >
                  Operacje ({operations.filter((op) => op.status === 'running' || op.status === 'pending').length})
                </Button>
              )}
              <input ref={fileInputRef} type="file" multiple style={{ display: 'none' }} onChange={handleUpload} />
            </Box>
            <Breadcrumbs>
              <MuiLink component="button" variant="body1" onClick={handleHome} sx={{ cursor: 'pointer' }}>
                Komputer
              </MuiLink>
              {currentPath && <Typography color="text.primary">{currentPath}</Typography>}
            </Breadcrumbs>
          </Paper>

          {error && (
            <Alert severity="error" sx={{ m: 2 }} onClose={() => setError('')}>
              {error}
            </Alert>
          )}

          <Box sx={{ flex: 1, overflow: 'auto', p: 2 }}>
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                <CircularProgress />
              </Box>
            ) : (
              <Grid container spacing={2}>
                {files.map((file) => (
                  <Grid item xs={12} sm={6} md={4} lg={3} xl={2} key={file.path}>
                    <Card
                      sx={{
                        cursor: 'pointer',
                        border: selectedFiles.has(file.path) ? 2 : 1,
                        borderColor: selectedFiles.has(file.path) ? 'primary.main' : 'divider',
                        '&:hover': { boxShadow: 4 },
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                      onClick={(e) => handleFileClick(file, e)}
                      onDoubleClick={() => !file.isDirectory && handleDownload(file)}
                      onContextMenu={(e) => !file.isDrive && currentPath !== '' && handleContextMenu(e, file)}
                    >
                      <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 1, minHeight: 120 }}>
                          {!file.isDrive && currentPath !== '' && (
                            <Checkbox
                              checked={selectedFiles.has(file.path)}
                              onClick={(e) => e.stopPropagation()}
                              onChange={() => toggleFileSelection(file.path)}
                              size="small"
                              sx={{ position: 'absolute', top: 8, left: 8 }}
                            />
                          )}
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1, flex: 1 }}>
                            <FileIcon file={file} size="large" showThumbnail={true} token={token} />
                          </Box>
                          <Typography 
                            variant="body2" 
                            sx={{ 
                              textAlign: 'center',
                              wordBreak: 'break-word',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              width: '100%',
                            }} 
                            title={file.name}
                          >
                            {file.name}
                          </Typography>
                        </Box>
                        {file.isDrive ? (
                          <Box sx={{ width: '100%' }}>
                            <LinearProgress
                              variant="determinate"
                              value={file.diskPercentage || 0}
                              color={
                                (file.diskPercentage || 0) > 90
                                  ? 'error'
                                  : (file.diskPercentage || 0) > 70
                                  ? 'warning'
                                  : 'success'
                              }
                              sx={{ mb: 0.5 }}
                            />
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                              {formatSize(file.freeSize || 0)} wolne z {formatSize(file.totalSize || 0)}
                            </Typography>
                          </Box>
                        ) : (
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', textAlign: 'center' }}>
                            {file.isDirectory ? 'Folder' : formatSize(file.size)} • {formatDate(file.modified)}
                          </Typography>
                        )}
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            )}
          </Box>
        </Box>

        {selectedFile && (
          <Box sx={{ width: '50%', borderLeft: 1, borderColor: 'divider', display: 'flex', flexDirection: 'column' }}>
            {isTextFile(selectedFile.mimeType, selectedFile.name) ? (
              <TextEditor
                filePath={selectedFile.path}
                token={token}
                onClose={() => setSelectedFile(null)}
                onSave={() => loadFiles(currentPath)}
              />
            ) : isVideoOrAudio(selectedFile.mimeType) ? (
              <Box sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h6">{selectedFile.name}</Typography>
                  <IconButton onClick={() => setSelectedFile(null)} size="small">
                    <CloseIcon />
                  </IconButton>
                </Box>
                <video controls crossOrigin="anonymous" style={{ width: '100%', maxHeight: '80vh' }}>
                  <source
                    src={`/api/stream/stream?path=${encodeURIComponent(selectedFile.path)}`}
                    type={selectedFile.mimeType || 'video/mp4'}
                  />
                </video>
              </Box>
            ) : selectedFile.mimeType === 'application/pdf' ? (
              <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: 1, borderColor: 'divider' }}>
                  <Typography variant="h6">{selectedFile.name}</Typography>
                  <IconButton onClick={() => setSelectedFile(null)} size="small">
                    <CloseIcon />
                  </IconButton>
                </Box>
                <Box sx={{ flex: 1, overflow: 'hidden' }}>
                  <iframe
                    src={`/api/files/download?path=${encodeURIComponent(selectedFile.path)}&token=${encodeURIComponent(token || '')}`}
                    style={{ width: '100%', height: '100%', border: 'none' }}
                    title={selectedFile.name}
                  />
                </Box>
              </Box>
            ) : (selectedFile.mimeType?.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp'].some(ext => selectedFile.name.toLowerCase().endsWith('.' + ext))) ? (
              <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: 1, borderColor: 'divider' }}>
                  <Typography variant="h6">{selectedFile.name}</Typography>
                  <IconButton onClick={() => setSelectedFile(null)} size="small">
                    <CloseIcon />
                  </IconButton>
                </Box>
                <Box sx={{ flex: 1, overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
                  <img
                    src={`/api/files/download?path=${encodeURIComponent(selectedFile.path)}&token=${encodeURIComponent(token || '')}`}
                    alt={selectedFile.name}
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    crossOrigin="anonymous"
                  />
                </Box>
              </Box>
            ) : (
              <Box sx={{ p: 4, textAlign: 'center' }}>
                <Typography variant="h6" gutterBottom>
                  {selectedFile.name}
                </Typography>
                <Typography color="text.secondary" sx={{ mb: 2 }}>
                  Podgląd niedostępny dla tego typu pliku
                </Typography>
                <Button variant="contained" onClick={() => handleDownload(selectedFile)}>
                  Pobierz plik
                </Button>
              </Box>
            )}
          </Box>
        )}
      </Box>

      <OperationsManager
        operations={operations}
        open={showOperationsManager}
        onClose={() => setShowOperationsManager(false)}
        onCancel={(id) => {
          setOperations((prev) => prev.map((op) => (op.id === id ? { ...op, status: 'cancelled' as const } : op)));
        }}
        onClearHistory={async () => {
          try {
            await axios.delete('/api/operations', {
              headers: { Authorization: `Bearer ${token}` },
            });
            setOperations((prev) => prev.filter((op) => op.status === 'running' || op.status === 'pending'));
          } catch (err) {
            console.error('Failed to clear history:', err);
          }
        }}
      />

      <Menu
        open={contextMenu !== null}
        onClose={handleCloseContextMenu}
        anchorReference="anchorPosition"
        anchorPosition={contextMenu !== null ? { top: contextMenu.mouseY, left: contextMenu.mouseX } : undefined}
      >
        {contextMenu && !contextMenu.file.isDirectory && (
          <MenuItem
            onClick={() => {
              handleDownload(contextMenu.file);
              handleCloseContextMenu();
            }}
          >
            <DownloadIcon sx={{ mr: 1 }} /> Pobierz
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            setShowRenameDialog(contextMenu?.file || null);
            setRenameValue(contextMenu?.file.name || '');
            handleCloseContextMenu();
          }}
        >
          Zmień nazwę
        </MenuItem>
        <MenuItem
          onClick={() => {
            setShowCopyDialog(contextMenu ? [contextMenu.file] : null);
            setMoveCopyPath(currentPath);
            handleCloseContextMenu();
          }}
        >
          <CopyIcon sx={{ mr: 1 }} /> Kopiuj
        </MenuItem>
        <MenuItem
          onClick={() => {
            setShowMoveDialog(contextMenu ? [contextMenu.file] : null);
            setMoveCopyPath(currentPath);
            handleCloseContextMenu();
          }}
        >
          <MoveIcon sx={{ mr: 1 }} /> Przenieś
        </MenuItem>
        <MenuItem
          onClick={() => {
            setShowDeleteConfirm(contextMenu?.file || null);
            handleCloseContextMenu();
          }}
          sx={{ color: 'error.main' }}
        >
          <DeleteIcon sx={{ mr: 1 }} /> Usuń
        </MenuItem>
      </Menu>

      <Dialog open={showDeleteConfirm !== null} onClose={() => setShowDeleteConfirm(null)}>
        <DialogTitle>Potwierdź usunięcie</DialogTitle>
        <DialogContent>
          <Typography>
            Czy na pewno chcesz usunąć{' '}
            {Array.isArray(showDeleteConfirm)
              ? `${showDeleteConfirm.length} element(ów)?`
              : `"${showDeleteConfirm?.name}"?`}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowDeleteConfirm(null)}>Anuluj</Button>
          <Button onClick={() => showDeleteConfirm && handleDelete(showDeleteConfirm)} color="error" variant="contained">
            Usuń
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={showRenameDialog !== null} onClose={() => setShowRenameDialog(null)}>
        <DialogTitle>Zmień nazwę</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && showRenameDialog) {
                handleRename(showRenameDialog, renameValue);
              } else if (e.key === 'Escape') {
                setShowRenameDialog(null);
              }
            }}
            margin="normal"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowRenameDialog(null)}>Anuluj</Button>
          <Button
            onClick={() => showRenameDialog && handleRename(showRenameDialog, renameValue)}
            variant="contained"
          >
            Zmień
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog 
        open={showCopyDialog !== null || showMoveDialog !== null} 
        onClose={() => {
          setShowCopyDialog(null);
          setShowMoveDialog(null);
        }}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>{showCopyDialog ? 'Kopiuj' : 'Przenieś'} {showCopyDialog?.length || showMoveDialog?.length} element(ów)</DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 2 }}>
            <Breadcrumbs sx={{ mb: 2 }}>
              <MuiLink 
                component="button" 
                variant="body2" 
                onClick={() => setMoveCopyPath('')} 
                sx={{ cursor: 'pointer' }}
              >
                Komputer
              </MuiLink>
              {moveCopyPath && <Typography variant="body2" color="text.primary">{moveCopyPath}</Typography>}
            </Breadcrumbs>
            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1, maxHeight: 300, overflow: 'auto' }}>
              {navDialogLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                  <CircularProgress size={24} />
                </Box>
              ) : (() => {
                const navFiles = navDialogFiles.filter(f => f.isDirectory || f.isDrive);
                return navFiles.length > 0 ? (
                  <List dense>
                    {navFiles.map((file) => (
                      <ListItem
                        key={file.path}
                        button
                        onClick={() => {
                          if (file.isDirectory || file.isDrive) {
                            setMoveCopyPath(file.path);
                          }
                        }}
                      >
                        <ListItemIcon>
                          <FileIcon file={file} size="small" />
                        </ListItemIcon>
                        <ListItemText primary={file.name} />
                      </ListItem>
                    ))}
                  </List>
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: 'center' }}>
                    Brak folderów
                  </Typography>
                );
              })()}
            </Box>
          </Box>
          <TextField
            fullWidth
            label="Ścieżka docelowa"
            value={moveCopyPath}
            onChange={(e) => setMoveCopyPath(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (showCopyDialog) {
                  handleCopy(showCopyDialog, moveCopyPath);
                } else if (showMoveDialog) {
                  handleMove(showMoveDialog, moveCopyPath);
                }
              } else if (e.key === 'Escape') {
                setShowCopyDialog(null);
                setShowMoveDialog(null);
              }
            }}
            margin="normal"
            placeholder="Lub wpisz ścieżkę ręcznie"
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setShowCopyDialog(null);
              setShowMoveDialog(null);
            }}
          >
            Anuluj
          </Button>
          <Button
            onClick={() => {
              if (showCopyDialog) {
                handleCopy(showCopyDialog, moveCopyPath);
              } else if (showMoveDialog) {
                handleMove(showMoveDialog, moveCopyPath);
              }
            }}
            variant="contained"
          >
            {showCopyDialog ? 'Kopiuj' : 'Przenieś'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={showCreateDialog !== null} onClose={() => setShowCreateDialog(null)}>
        <DialogTitle>Utwórz {showCreateDialog === 'folder' ? 'folder' : 'plik'}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            label={`Nazwa ${showCreateDialog === 'folder' ? 'folderu' : 'pliku'}`}
            value={createValue}
            onChange={(e) => setCreateValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && showCreateDialog) {
                handleCreate(showCreateDialog, createValue);
              } else if (e.key === 'Escape') {
                setShowCreateDialog(null);
              }
            }}
            margin="normal"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowCreateDialog(null)}>Anuluj</Button>
          <Button
            onClick={() => showCreateDialog && handleCreate(showCreateDialog, createValue)}
            variant="contained"
          >
            Utwórz
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

