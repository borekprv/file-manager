import express from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { getRedisClient } from '../db/redis.js';

const router = express.Router();

// Get all operations for user
router.get('/', async (req: AuthRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const redis = getRedisClient();
    const key = `operations:${req.user.id}`;
    const operationsJson = await redis.get(key);
    
    if (!operationsJson) {
      return res.json({ operations: [] });
    }

    const operations = JSON.parse(operationsJson);
    res.json({ operations });
  } catch (error) {
    console.error('Get operations error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Save operation
router.post('/', async (req: AuthRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const operation = req.body;
    const redis = getRedisClient();
    const key = `operations:${req.user.id}`;
    
    // Get existing operations
    const operationsJson = await redis.get(key);
    let operations = operationsJson ? JSON.parse(operationsJson) : [];
    
    // Add or update operation
    const existingIndex = operations.findIndex((op: any) => op.id === operation.id);
    if (existingIndex >= 0) {
      operations[existingIndex] = operation;
    } else {
      operations.push(operation);
    }

    // Keep only last 100 operations
    if (operations.length > 100) {
      operations = operations.slice(-100);
    }

    await redis.set(key, JSON.stringify(operations));
    res.json({ success: true });
  } catch (error) {
    console.error('Save operation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update operation
router.put('/:id', async (req: AuthRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id } = req.params;
    const operation = req.body;
    const redis = getRedisClient();
    const key = `operations:${req.user.id}`;
    
    const operationsJson = await redis.get(key);
    if (!operationsJson) {
      return res.status(404).json({ error: 'Operation not found' });
    }

    let operations = JSON.parse(operationsJson);
    const index = operations.findIndex((op: any) => op.id === id);
    
    if (index < 0) {
      return res.status(404).json({ error: 'Operation not found' });
    }

    operations[index] = { ...operations[index], ...operation };
    await redis.set(key, JSON.stringify(operations));
    res.json({ success: true });
  } catch (error) {
    console.error('Update operation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete operation
router.delete('/:id', async (req: AuthRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id } = req.params;
    const redis = getRedisClient();
    const key = `operations:${req.user.id}`;
    
    const operationsJson = await redis.get(key);
    if (!operationsJson) {
      return res.json({ success: true });
    }

    let operations = JSON.parse(operationsJson);
    operations = operations.filter((op: any) => op.id !== id);
    await redis.set(key, JSON.stringify(operations));
    res.json({ success: true });
  } catch (error) {
    console.error('Delete operation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Clear completed operations
router.delete('/', async (req: AuthRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const redis = getRedisClient();
    const key = `operations:${req.user.id}`;
    
    const operationsJson = await redis.get(key);
    if (!operationsJson) {
      return res.json({ success: true });
    }

    let operations = JSON.parse(operationsJson);
    operations = operations.filter((op: any) => 
      op.status === 'running' || op.status === 'pending'
    );
    await redis.set(key, JSON.stringify(operations));
    res.json({ success: true });
  } catch (error) {
    console.error('Clear operations error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;









