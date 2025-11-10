import { pool } from '../db/init.js';

export async function checkFilePermission(
  userId: number,
  filePath: string,
  operation: 'read' | 'write'
): Promise<boolean> {
  // Get user role
  const userResult = await pool.query(
    'SELECT role FROM users WHERE id = $1',
    [userId]
  );

  if (userResult.rows.length === 0) {
    return false;
  }

  const role = userResult.rows[0].role;

  // Head admin has full access
  if (role === 'head_admin') {
    return true;
  }

  // Check specific permissions
  const permissionField = operation === 'read' ? 'can_read' : 'can_write';
  
  // Check exact path match
  let result = await pool.query(
    `SELECT ${permissionField} FROM file_permissions 
     WHERE user_id = $1 AND path = $2`,
    [userId, filePath]
  );

  if (result.rows.length > 0) {
    return result.rows[0][permissionField];
  }

  // Check parent path permissions (for nested files)
  const pathParts = filePath.split(/[/\\]/).filter(p => p);
  for (let i = pathParts.length; i > 0; i--) {
    const parentPath = '/' + pathParts.slice(0, i).join('/');
    result = await pool.query(
      `SELECT ${permissionField} FROM file_permissions 
       WHERE user_id = $1 AND path = $2`,
      [userId, parentPath]
    );

    if (result.rows.length > 0) {
      return result.rows[0][permissionField];
    }
  }

  return false;
}

