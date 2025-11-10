'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  Tabs,
  Tab,
  Box,
  Typography,
  LinearProgress,
  Button,
  Chip,
  Paper,
  List,
  ListItem,
  ListItemText,
  Alert,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import CancelIcon from '@mui/icons-material/Cancel';

export interface Operation {
  id: string;
  type: 'upload' | 'copy' | 'move' | 'delete';
  status: 'pending' | 'running' | 'completed' | 'error' | 'cancelled';
  progress: number;
  files: Array<{
    name: string;
    path: string;
    size: number;
    progress?: number;
    status?: 'pending' | 'running' | 'completed' | 'error';
  }>;
  source?: string;
  destination?: string;
  error?: string;
  startTime?: number;
  endTime?: number;
  createdAt: number;
}

interface OperationsManagerProps {
  operations: Operation[];
  open: boolean;
  onClose: () => void;
  onCancel: (operationId: string) => void;
  onClearHistory: () => void;
}

export default function OperationsManager({
  operations,
  open,
  onClose,
  onCancel,
  onClearHistory,
}: OperationsManagerProps) {
  const [activeTab, setActiveTab] = useState<'active' | 'history'>('active');

  const activeOperations = operations.filter(
    (op) => op.status === 'pending' || op.status === 'running'
  );

  const historyOperations = operations
    .filter((op) => op.status === 'completed' || op.status === 'error' || op.status === 'cancelled')
    .sort((a, b) => b.createdAt - a.createdAt);

  const formatSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const formatTime = (timestamp: number): string => {
    const date = new Date(timestamp);
    return date.toLocaleString('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const getOperationTypeLabel = (type: string): string => {
    const labels: { [key: string]: string } = {
      upload: 'Wysyłanie',
      copy: 'Kopiowanie',
      move: 'Przenoszenie',
      delete: 'Usuwanie',
    };
    return labels[type] || type;
  };

  const getStatusLabel = (status: string): string => {
    const labels: { [key: string]: string } = {
      pending: 'Oczekuje',
      running: 'W trakcie',
      completed: 'Zakończono',
      error: 'Błąd',
      cancelled: 'Anulowano',
    };
    return labels[status] || status;
  };

  const getStatusColor = (status: string): 'default' | 'primary' | 'success' | 'error' | 'warning' => {
    switch (status) {
      case 'completed':
        return 'success';
      case 'error':
        return 'error';
      case 'running':
        return 'primary';
      case 'pending':
        return 'warning';
      default:
        return 'default';
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6">Menedżer Operacji</Typography>
        <IconButton onClick={onClose} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ mb: 2 }}>
          <Tab label={`Aktywne (${activeOperations.length})`} value="active" />
          <Tab label={`Historia (${historyOperations.length})`} value="history" />
        </Tabs>

        <Box>
          {activeTab === 'active' ? (
            <Box>
              {activeOperations.length === 0 ? (
                <Typography color="text.secondary" textAlign="center" sx={{ py: 4 }}>
                  Brak aktywnych operacji
                </Typography>
              ) : (
                <List>
                  {activeOperations.map((op) => (
                    <Paper key={op.id} sx={{ mb: 2, p: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Box>
                          <Typography variant="subtitle1">{getOperationTypeLabel(op.type)}</Typography>
                          <Chip
                            label={getStatusLabel(op.status)}
                            color={getStatusColor(op.status)}
                            size="small"
                            sx={{ mt: 0.5 }}
                          />
                        </Box>
                        {op.status === 'running' && (
                          <Button
                            startIcon={<CancelIcon />}
                            onClick={() => onCancel(op.id)}
                            size="small"
                            color="error"
                          >
                            Anuluj
                          </Button>
                        )}
                      </Box>
                      <LinearProgress variant="determinate" value={op.progress} sx={{ mb: 1 }} />
                      <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                        {op.progress}% • {op.files.length} plik{op.files.length !== 1 ? 'ów' : ''}
                        {op.source && ` • Z: ${op.source}`}
                        {op.destination && ` • Do: ${op.destination}`}
                      </Typography>
                      <Box sx={{ maxHeight: 200, overflow: 'auto' }}>
                        <List dense>
                          {op.files.map((file, idx) => (
                            <ListItem key={idx} sx={{ py: 0.5 }}>
                              <ListItemText
                                primary={
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <Typography variant="body2">{file.name}</Typography>
                                    {file.size > 0 && (
                                      <Typography variant="caption" color="text.secondary">
                                        ({formatSize(file.size)})
                                      </Typography>
                                    )}
                                  </Box>
                                }
                                secondary={
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                                    {file.progress !== undefined && (
                                      <LinearProgress 
                                        variant="determinate" 
                                        value={file.progress} 
                                        sx={{ flex: 1, height: 4, borderRadius: 1 }}
                                      />
                                    )}
                                    <Typography variant="caption" color="text.secondary" sx={{ minWidth: 40 }}>
                                      {file.progress !== undefined ? `${file.progress}%` : getStatusLabel(file.status || 'pending')}
                                    </Typography>
                                  </Box>
                                }
                              />
                            </ListItem>
                          ))}
                        </List>
                      </Box>
                      {op.error && (
                        <Alert severity="error" sx={{ mt: 1 }}>
                          {op.error}
                        </Alert>
                      )}
                    </Paper>
                  ))}
                </List>
              )}
            </Box>
          ) : (
            <Box>
              {historyOperations.length === 0 ? (
                <Typography color="text.secondary" textAlign="center" sx={{ py: 4 }}>
                  Brak historii operacji
                </Typography>
              ) : (
                <>
                  {historyOperations.length > 0 && (
                    <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
                      <Button onClick={onClearHistory} size="small" color="error">
                        Wyczyść historię
                      </Button>
                    </Box>
                  )}
                  <List>
                    {historyOperations.map((op) => (
                      <Paper key={op.id} sx={{ mb: 2, p: 2 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                          <Box>
                            <Typography variant="subtitle1">{getOperationTypeLabel(op.type)}</Typography>
                            <Chip
                              label={getStatusLabel(op.status)}
                              color={getStatusColor(op.status)}
                              size="small"
                              sx={{ mt: 0.5 }}
                            />
                          </Box>
                          {op.startTime && (
                            <Typography variant="caption" color="text.secondary">
                              {formatTime(op.startTime)}
                            </Typography>
                          )}
                        </Box>
                        <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                          {op.files.length} plik{op.files.length !== 1 ? 'ów' : ''}
                          {op.source && ` • Z: ${op.source}`}
                          {op.destination && ` • Do: ${op.destination}`}
                        </Typography>
                        <Box sx={{ maxHeight: 150, overflow: 'auto' }}>
                          <List dense>
                            {op.files.map((file, idx) => (
                              <ListItem key={idx} sx={{ py: 0.5 }}>
                                <ListItemText
                                  primary={
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                      <Typography variant="body2" fontSize="0.75rem">{file.name}</Typography>
                                      {file.size > 0 && (
                                        <Typography variant="caption" color="text.secondary" fontSize="0.7rem">
                                          ({formatSize(file.size)})
                                        </Typography>
                                      )}
                                    </Box>
                                  }
                                  secondary={
                                    <Typography variant="caption" color="text.secondary" fontSize="0.7rem">
                                      {getStatusLabel(file.status || 'completed')}
                                    </Typography>
                                  }
                                />
                              </ListItem>
                            ))}
                          </List>
                        </Box>
                        {op.error && (
                          <Alert severity="error" sx={{ mt: 1 }}>
                            {op.error}
                          </Alert>
                        )}
                      </Paper>
                    ))}
                  </List>
                </>
              )}
            </Box>
          )}
        </Box>
      </DialogContent>
    </Dialog>
  );
}

