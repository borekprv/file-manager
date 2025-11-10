import { Box } from '@mui/material';

interface FileIconProps {
  file: {
    isDrive?: boolean;
    isDirectory: boolean;
    name: string;
    mimeType: string | null;
    path?: string;
  };
  size?: 'small' | 'medium' | 'large';
  showThumbnail?: boolean;
  token?: string | null;
}

const iconSizes = {
  small: 24,
  medium: 40,
  large: 64,
};

export default function FileIcon({ file, size = 'medium', showThumbnail = false, token }: FileIconProps) {
  const iconSize = iconSizes[size];
  
  // Show thumbnail for images if enabled (lazy loading)
  if (showThumbnail && file.path && !file.isDirectory && !file.isDrive) {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const mime = file.mimeType || '';
    if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp'].includes(ext)) {
      return (
        <Box
          sx={{
            width: iconSize * 1.5,
            height: iconSize * 1.5,
            borderRadius: 1,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: 'grey.100',
            position: 'relative',
          }}
        >
          <img
            src={`/api/files/download?path=${encodeURIComponent(file.path)}&token=${encodeURIComponent(token || '')}`}
            alt={file.name}
            loading="lazy"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
            crossOrigin="anonymous"
            onError={(e) => {
              // Fallback to icon on error
              const target = e.target as HTMLImageElement;
              target.style.display = 'none';
            }}
          />
        </Box>
      );
    }
  }
  
  if (file.isDrive) {
    return (
      <Box sx={{ width: iconSize, height: iconSize, color: '#0078d4' }}>
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width={iconSize} height={iconSize}>
          <rect x="3" y="3" width="18" height="18" rx="2" fill="#0078d4" stroke="#005a9e" strokeWidth="1.5"/>
          <rect x="5" y="5" width="14" height="14" rx="1" fill="#ffffff" opacity="0.1"/>
          <path d="M7 8h10M7 11h10M7 14h8" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round"/>
          <circle cx="6" cy="8" r="0.8" fill="#ffffff"/>
          <circle cx="6" cy="11" r="0.8" fill="#ffffff"/>
          <circle cx="6" cy="14" r="0.8" fill="#ffffff"/>
        </svg>
      </Box>
    );
  }
  
  if (file.isDirectory) {
    return (
      <Box sx={{ width: iconSize, height: iconSize, color: '#ffa726' }}>
        <svg viewBox="0 0 24 24" fill="currentColor" width={iconSize} height={iconSize}>
          <path d="M10 4H4c-1.11 0-2 .89-2 2v12c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2h-8l-2-2z"/>
        </svg>
      </Box>
    );
  }
  
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const mime = file.mimeType || '';
  
  // Image files
  if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp'].includes(ext)) {
    return (
      <Box sx={{ width: iconSize, height: iconSize, color: '#4caf50' }}>
        <svg viewBox="0 0 24 24" fill="currentColor" width={iconSize} height={iconSize}>
          <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/>
        </svg>
      </Box>
    );
  }
  
  // Video files
  if (mime.startsWith('video/') || ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm'].includes(ext)) {
    return (
      <Box sx={{ width: iconSize, height: iconSize, color: '#f44336' }}>
        <svg viewBox="0 0 24 24" fill="currentColor" width={iconSize} height={iconSize}>
          <path d="M8 5v14l11-7z"/>
        </svg>
      </Box>
    );
  }
  
  // Audio files
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'flac', 'aac'].includes(ext)) {
    return (
      <Box sx={{ width: iconSize, height: iconSize, color: '#9c27b0' }}>
        <svg viewBox="0 0 24 24" fill="currentColor" width={iconSize} height={iconSize}>
          <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
        </svg>
      </Box>
    );
  }
  
  // PDF
  if (ext === 'pdf' || mime === 'application/pdf') {
    return (
      <Box sx={{ width: iconSize, height: iconSize, color: '#e91e63' }}>
        <svg viewBox="0 0 24 24" fill="currentColor" width={iconSize} height={iconSize}>
          <path d="M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8.5 7.5c0 .83-.67 1.5-1.5 1.5H9v2H7.5V7H10c.83 0 1.5.67 1.5 1.5v1zm5 2c0 .83-.67 1.5-1.5 1.5h-2.5V7H15c.83 0 1.5.67 1.5 1.5v3zm4-3H19v1h1.5V11H19v2h-1.5V7h3v1.5zM9 9.5h1v-1H9v1zM4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6z"/>
        </svg>
      </Box>
    );
  }
  
  // Archive files
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
    return (
      <Box sx={{ width: iconSize, height: iconSize, color: '#ff9800' }}>
        <svg viewBox="0 0 24 24" fill="currentColor" width={iconSize} height={iconSize}>
          <path d="M20 6h-2.18c.11-.31.18-.65.18-1a2.996 2.996 0 0 0-5.5-1.65l-.5.67-.5-.68C10.96 2.54 10 2 9 2 7.34 2 6 3.34 6 5c0 .35.07.69.18 1H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-5-2c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zM9 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm11 15H4v-2h16v2zm0-5H4V8h5.08L7 10.83 8.62 12 11 8.76l1-1.36 1 1.36L15.38 12 17 10.83 14.92 8H20v6z"/>
        </svg>
      </Box>
    );
  }
  
  // Text files
  if (mime.startsWith('text/') || ['txt', 'md', 'log', 'csv'].includes(ext)) {
    return (
      <Box sx={{ width: iconSize, height: iconSize, color: '#2196f3' }}>
        <svg viewBox="0 0 24 24" fill="currentColor" width={iconSize} height={iconSize}>
          <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/>
        </svg>
      </Box>
    );
  }
  
  // Code files
  if (['js', 'ts', 'jsx', 'tsx', 'html', 'css', 'json', 'xml', 'py', 'java', 'cpp', 'c'].includes(ext)) {
    return (
      <Box sx={{ width: iconSize, height: iconSize, color: '#673ab7' }}>
        <svg viewBox="0 0 24 24" fill="currentColor" width={iconSize} height={iconSize}>
          <path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0L19.2 12l-4.6-4.6L16 6l6 6-6 6-1.4-1.4z"/>
        </svg>
      </Box>
    );
  }
  
  // Default file icon
  return (
    <Box sx={{ width: iconSize, height: iconSize, color: '#757575' }}>
      <svg viewBox="0 0 24 24" fill="currentColor" width={iconSize} height={iconSize}>
        <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/>
      </svg>
    </Box>
  );
}

