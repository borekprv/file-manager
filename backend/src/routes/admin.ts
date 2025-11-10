import express from 'express';
import { AuthRequest, requireRole } from '../middleware/auth.js';
import { pool } from '../db/init.js';
import bcrypt from 'bcrypt';

const router = express.Router();

// Only admins and head admin can access admin routes
router.use(requireRole(['head_admin', 'admin']));

// Get all users
router.get('/users', async (req: AuthRequest, res) => {
  try {
    const result = await pool.query(
      'SELECT id, username, role, created_at FROM users ORDER BY created_at DESC'
    );
    res.json({ users: result.rows });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create user (only admins, not head admin creation)
router.post('/users', async (req: AuthRequest, res) => {
  try {
    const { username, password, role } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    // Prevent creating another head_admin
    if (role === 'head_admin') {
      return res.status(403).json({ error: 'Cannot create head admin' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userRole = role || 'user';

    const result = await pool.query(
      'INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3) RETURNING id, username, role, created_at',
      [username, passwordHash, userRole]
    );

    res.status(201).json({ user: result.rows[0] });
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Username already exists' });
    }
    console.error('Create user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete user
router.delete('/users/:id', async (req: AuthRequest, res) => {
  try {
    const userId = parseInt(req.params.id);

    // Prevent deleting head admin
    const userCheck = await pool.query('SELECT role FROM users WHERE id = $1', [userId]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (userCheck.rows[0].role === 'head_admin') {
      return res.status(403).json({ error: 'Cannot delete head admin' });
    }

    await pool.query('DELETE FROM users WHERE id = $1', [userId]);
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get permissions for a user
router.get('/users/:id/permissions', async (req: AuthRequest, res) => {
  try {
    const userId = parseInt(req.params.id);
    const result = await pool.query(
      'SELECT id, path, can_read, can_write, created_at FROM file_permissions WHERE user_id = $1 ORDER BY path',
      [userId]
    );
    res.json({ permissions: result.rows });
  } catch (error) {
    console.error('Get permissions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Set permission for a user
router.post('/users/:id/permissions', async (req: AuthRequest, res) => {
  try {
    const userId = parseInt(req.params.id);
    const { path, can_read, can_write } = req.body;

    if (!path) {
      return res.status(400).json({ error: 'Path is required' });
    }

    await pool.query(
      `INSERT INTO file_permissions (user_id, path, can_read, can_write)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, path)
       DO UPDATE SET can_read = $3, can_write = $4`,
      [userId, path, can_read || false, can_write || false]
    );

    res.json({ message: 'Permission set successfully' });
  } catch (error) {
    console.error('Set permission error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete permission
router.delete('/users/:id/permissions/:permissionId', async (req: AuthRequest, res) => {
  try {
    const permissionId = parseInt(req.params.permissionId);
    await pool.query('DELETE FROM file_permissions WHERE id = $1', [permissionId]);
    res.json({ message: 'Permission deleted successfully' });
  } catch (error) {
    console.error('Delete permission error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

