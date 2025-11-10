import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';

const execAsync = promisify(exec);

export interface DiskInfo {
  total: number;
  free: number;
  used: number;
  percentage: number;
}

export async function getDiskSpace(drivePath: string): Promise<DiskInfo | null> {
  if (process.platform === 'win32') {
    try {
      // Use PowerShell on Windows (works on Windows 11 where wmic is deprecated)
      const drive = drivePath.charAt(0);
      const psCommand = `Get-PSDrive -Name ${drive} | Select-Object -Property Used,Free | ConvertTo-Json`;
      const { stdout } = await execAsync(`powershell -Command "${psCommand}"`);
      
      try {
        const data = JSON.parse(stdout.trim());
        const freeSpace = parseInt(data.Free) || 0;
        const usedSpace = parseInt(data.Used) || 0;
        const totalSpace = freeSpace + usedSpace;
        
        if (totalSpace === 0) return null;
        
        const used = usedSpace;
        const percentage = (used / totalSpace) * 100;
        
        return {
          total: totalSpace,
          free: freeSpace,
          used: used,
          percentage: Math.round(percentage * 100) / 100,
        };
      } catch {
        // Fallback: try using Get-Volume
        const fallbackCmd = `(Get-Volume -DriveLetter ${drive}).SizeRemaining, (Get-Volume -DriveLetter ${drive}).Size`;
        const { stdout: fallbackOut } = await execAsync(`powershell -Command "${fallbackCmd}"`);
        const values = fallbackOut.trim().split('\n').map(v => parseInt(v.trim())).filter(v => !isNaN(v));
        
        if (values.length >= 2) {
          const freeSpace = values[0];
          const totalSpace = values[1];
          const used = totalSpace - freeSpace;
          const percentage = (used / totalSpace) * 100;
          
          return {
            total: totalSpace,
            free: freeSpace,
            used: used,
            percentage: Math.round(percentage * 100) / 100,
          };
        }
        return null;
      }
    } catch (error) {
      console.error('Error getting disk space:', error);
      return null;
    }
  } else {
    // Unix/Linux - use df command
    try {
      const { stdout } = await execAsync(`df -k "${drivePath}"`);
      const lines = stdout.trim().split('\n');
      if (lines.length < 2) return null;
      
      const values = lines[1].trim().split(/\s+/);
      const total = parseInt(values[1]) * 1024; // Convert from KB to bytes
      const used = parseInt(values[2]) * 1024;
      const free = parseInt(values[3]) * 1024;
      const percentage = (used / total) * 100;
      
      return {
        total,
        free,
        used,
        percentage: Math.round(percentage * 100) / 100,
      };
    } catch (error) {
      console.error('Error getting disk space:', error);
      return null;
    }
  }
}

export async function getFolderSize(folderPath: string): Promise<number> {
  try {
    let totalSize = 0;
    const maxDepth = 3; // Limit depth to avoid performance issues
    let currentDepth = 0;
    
    async function calculateSize(currentPath: string, depth: number = 0): Promise<void> {
      if (depth > maxDepth) return; // Limit recursion depth
      
      try {
        const entries = await fs.readdir(currentPath, { withFileTypes: true });
        
        for (const entry of entries) {
          const entryPath = path.join(currentPath, entry.name);
          
          try {
            if (entry.isDirectory()) {
              // For directories, just add a small overhead and continue recursively
              await calculateSize(entryPath, depth + 1);
            } else {
              const stats = await fs.stat(entryPath);
              totalSize += stats.size;
            }
          } catch {
            // Ignore permission errors
          }
        }
      } catch {
        // Ignore errors
      }
    }
    
    await calculateSize(folderPath, 0);
    return totalSize;
  } catch (error) {
    console.error('Error calculating folder size:', error);
    return 0;
  }
}

