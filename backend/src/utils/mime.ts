import mimeTypes from 'mime-types';

export function getMimeType(filename: string): string {
  const mime = mimeTypes.lookup(filename);
  return mime || 'application/octet-stream';
}

export function isVideoFile(filename: string): boolean {
  const mime = getMimeType(filename);
  return mime.startsWith('video/');
}

export function isAudioFile(filename: string): boolean {
  const mime = getMimeType(filename);
  return mime.startsWith('audio/');
}

export function isTextFile(filename: string): boolean {
  const mime = getMimeType(filename);
  return mime.startsWith('text/') || 
         ['application/json', 'application/javascript', 'application/xml'].includes(mime);
}

