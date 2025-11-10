'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  IconButton,
  CircularProgress,
  Alert,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SaveIcon from '@mui/icons-material/Save';

interface TextEditorProps {
  filePath: string;
  token: string | null;
  onClose: () => void;
  onSave?: () => void;
}

export default function TextEditor({ filePath, token, onClose, onSave }: TextEditorProps) {
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadFile();
  }, [filePath]);

  const loadFile = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.get('/api/files/content', {
        params: { path: filePath },
        headers: { Authorization: `Bearer ${token}` },
      });
      setContent(response.data.content);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load file');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      await axios.post(
        '/api/files/content',
        { path: filePath, content },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (onSave) onSave();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to save file');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Paper sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">{filePath.split(/[/\\]/).pop()}</Typography>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1 }}>
          <CircularProgress />
        </Box>
      </Paper>
    );
  }

  return (
    <Paper sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6">{filePath.split(/[/\\]/).pop()}</Typography>
        <Box>
          <Button
            startIcon={saving ? <CircularProgress size={16} /> : <SaveIcon />}
            onClick={handleSave}
            disabled={saving}
            variant="contained"
            size="small"
            sx={{ mr: 1 }}
          >
            {saving ? 'Zapisywanie...' : 'Zapisz'}
          </Button>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </Box>
      </Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <TextField
        multiline
        fullWidth
        value={content}
        onChange={(e) => setContent(e.target.value)}
        spellCheck={false}
        sx={{
          flex: 1,
          '& .MuiInputBase-root': {
            height: '100%',
            alignItems: 'flex-start',
          },
          '& textarea': {
            height: '100% !important',
            overflow: 'auto !important',
            fontFamily: 'monospace',
          },
        }}
      />
    </Paper>
  );
}

