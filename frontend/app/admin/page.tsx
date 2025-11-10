'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import axios from 'axios';
import {
  Container,
  AppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  Box,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControlLabel,
  Checkbox,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  Grid,
  Card,
  CardContent,
  Divider,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Logout as LogoutIcon,
  PersonAdd as PersonAddIcon,
  Delete as DeleteIcon,
  Add as AddIcon,
  AdminPanelSettings as AdminIcon,
} from '@mui/icons-material';

interface User {
  id: number;
  username: string;
  role: string;
  created_at: string;
}

interface Permission {
  id: number;
  path: string;
  can_read: boolean;
  can_write: boolean;
  created_at: string;
}

export default function AdminPanelPage() {
  const router = useRouter();
  const { user, token, logout } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showUserForm, setShowUserForm] = useState(false);
  const [showPermissionForm, setShowPermissionForm] = useState(false);
  const [newUser, setNewUser] = useState({ username: '', password: '', role: 'user' });
  const [newPermission, setNewPermission] = useState({ path: '', can_read: false, can_write: false });

  useEffect(() => {
    if (!user || !token) {
      router.push('/login');
    } else if (user.role !== 'head_admin' && user.role !== 'admin') {
      router.push('/');
    } else {
      loadUsers();
    }
  }, [user, token, router]);

  useEffect(() => {
    if (selectedUser) {
      loadPermissions(selectedUser.id);
    }
  }, [selectedUser]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const response = await axios.get('/api/admin/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setUsers(response.data.users);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const loadPermissions = async (userId: number) => {
    try {
      const response = await axios.get(`/api/admin/users/${userId}/permissions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setPermissions(response.data.permissions);
    } catch (err: any) {
      console.error('Failed to load permissions:', err);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post('/api/admin/users', newUser, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setShowUserForm(false);
      setNewUser({ username: '', password: '', role: 'user' });
      loadUsers();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create user');
    }
  };

  const handleDeleteUser = async (userId: number) => {
    if (!window.confirm('Czy na pewno chcesz usunąć tego użytkownika?')) return;

    try {
      await axios.delete(`/api/admin/users/${userId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      loadUsers();
      if (selectedUser?.id === userId) {
        setSelectedUser(null);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to delete user');
    }
  };

  const handleCreatePermission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;

    try {
      await axios.post(`/api/admin/users/${selectedUser.id}/permissions`, newPermission, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setShowPermissionForm(false);
      setNewPermission({ path: '', can_read: false, can_write: false });
      loadPermissions(selectedUser.id);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create permission');
    }
  };

  const handleDeletePermission = async (permissionId: number) => {
    if (!selectedUser) return;

    try {
      await axios.delete(`/api/admin/users/${selectedUser.id}/permissions/${permissionId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      loadPermissions(selectedUser.id);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to delete permission');
    }
  };

  if (!user || !token) {
    return null;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <AppBar position="static" elevation={2}>
        <Toolbar>
          <IconButton edge="start" color="inherit" onClick={() => router.push('/')} sx={{ mr: 2 }}>
            <ArrowBackIcon />
          </IconButton>
          <AdminIcon sx={{ mr: 2 }} />
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            Panel Administracyjny
          </Typography>
          <IconButton color="inherit" onClick={logout}>
            <LogoutIcon />
          </IconButton>
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ mt: 4, mb: 4, flex: 1 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h5">Użytkownicy</Typography>
                  <Button
                    variant="contained"
                    startIcon={<PersonAddIcon />}
                    onClick={() => setShowUserForm(true)}
                  >
                    Dodaj użytkownika
                  </Button>
                </Box>

                {loading ? (
                  <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                    <CircularProgress />
                  </Box>
                ) : (
                  <List>
                    {users.map((u) => (
                      <ListItem
                        key={u.id}
                        button
                        selected={selectedUser?.id === u.id}
                        onClick={() => setSelectedUser(u)}
                        sx={{
                          borderRadius: 1,
                          mb: 1,
                          '&.Mui-selected': {
                            backgroundColor: 'primary.main',
                            color: 'primary.contrastText',
                            '&:hover': {
                              backgroundColor: 'primary.dark',
                            },
                          },
                        }}
                      >
                        <ListItemText
                          primary={u.username}
                          secondary={
                            <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                              <Chip
                                label={u.role}
                                size="small"
                                color={u.role === 'head_admin' ? 'error' : u.role === 'admin' ? 'warning' : 'default'}
                              />
                            </Box>
                          }
                        />
                        {u.role !== 'head_admin' && (
                          <ListItemSecondaryAction>
                            <IconButton
                              edge="end"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteUser(u.id);
                              }}
                              color="error"
                            >
                              <DeleteIcon />
                            </IconButton>
                          </ListItemSecondaryAction>
                        )}
                      </ListItem>
                    ))}
                  </List>
                )}
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={6}>
            {selectedUser && (
              <Card>
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h5">Uprawnienia: {selectedUser.username}</Typography>
                    {selectedUser.role !== 'head_admin' && (
                      <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => setShowPermissionForm(true)}
                      >
                        Dodaj uprawnienie
                      </Button>
                    )}
                  </Box>

                  {selectedUser.role === 'head_admin' && (
                    <Alert severity="info" sx={{ mb: 2 }}>
                      Head admin ma pełny dostęp do całego systemu. Uprawnienia nie mogą być zmienione.
                    </Alert>
                  )}

                  <List>
                    {permissions.map((perm) => (
                      <ListItem
                        key={perm.id}
                        sx={{
                          borderRadius: 1,
                          mb: 1,
                          border: 1,
                          borderColor: 'divider',
                        }}
                      >
                        <ListItemText
                          primary={perm.path}
                          secondary={
                            <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                              {perm.can_read && <Chip label="Read" size="small" color="primary" />}
                              {perm.can_write && <Chip label="Write" size="small" color="secondary" />}
                            </Box>
                          }
                        />
                        {selectedUser.role !== 'head_admin' && (
                          <ListItemSecondaryAction>
                            <IconButton
                              edge="end"
                              onClick={() => handleDeletePermission(perm.id)}
                              color="error"
                            >
                              <DeleteIcon />
                            </IconButton>
                          </ListItemSecondaryAction>
                        )}
                      </ListItem>
                    ))}
                    {permissions.length === 0 && (
                      <Typography color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                        Brak uprawnień
                      </Typography>
                    )}
                  </List>
                </CardContent>
              </Card>
            )}
          </Grid>
        </Grid>
      </Container>

      <Dialog open={showUserForm} onClose={() => setShowUserForm(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Nowy użytkownik</DialogTitle>
        <form onSubmit={handleCreateUser}>
          <DialogContent>
            <TextField
              fullWidth
              label="Nazwa użytkownika"
              value={newUser.username}
              onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              required
              margin="normal"
            />
            <TextField
              fullWidth
              label="Hasło"
              type="password"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              required
              margin="normal"
            />
            <FormControl fullWidth margin="normal">
              <InputLabel>Rola</InputLabel>
              <Select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                label="Rola"
              >
                <MenuItem value="user">User</MenuItem>
                <MenuItem value="admin">Admin</MenuItem>
              </Select>
            </FormControl>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setShowUserForm(false)}>Anuluj</Button>
            <Button type="submit" variant="contained">
              Utwórz
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={showPermissionForm} onClose={() => setShowPermissionForm(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Nowe uprawnienie</DialogTitle>
        <form onSubmit={handleCreatePermission}>
          <DialogContent>
            <TextField
              fullWidth
              label="Ścieżka"
              value={newPermission.path}
              onChange={(e) => setNewPermission({ ...newPermission, path: e.target.value })}
              placeholder="/path/to/directory"
              required
              margin="normal"
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={newPermission.can_read}
                  onChange={(e) =>
                    setNewPermission({ ...newPermission, can_read: e.target.checked })
                  }
                />
              }
              label="Może czytać"
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={newPermission.can_write}
                  onChange={(e) =>
                    setNewPermission({ ...newPermission, can_write: e.target.checked })
                  }
                />
              }
              label="Może pisać"
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setShowPermissionForm(false)}>Anuluj</Button>
            <Button type="submit" variant="contained">
              Utwórz
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}

