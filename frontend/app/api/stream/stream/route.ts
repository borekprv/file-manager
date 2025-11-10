import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const path = searchParams.get('path');
  const token = searchParams.get('token');
  const authHeader = request.headers.get('authorization') || (token ? `Bearer ${token}` : null);
  const range = request.headers.get('range');

  if (!path) {
    return NextResponse.json({ error: 'Path is required' }, { status: 400 });
  }

  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';
    const headers: HeadersInit = {
      Authorization: authHeader,
    };
    
    if (range) {
      headers['Range'] = range;
    }

    const response = await fetch(`${backendUrl}/api/stream/stream?path=${encodeURIComponent(path)}`, {
      headers,
    });

    if (!response.ok) {
      return NextResponse.json({ error: 'Failed to stream file' }, { status: response.status });
    }

    const blob = await response.blob();
    const contentType = response.headers.get('content-type') || 'video/mp4';
    const contentRange = response.headers.get('content-range');
    const contentLength = response.headers.get('content-length');
    const acceptRanges = response.headers.get('accept-ranges');

    const responseHeaders: HeadersInit = {
      'Content-Type': contentType,
    };

    if (contentRange) {
      responseHeaders['Content-Range'] = contentRange;
    }
    if (contentLength) {
      responseHeaders['Content-Length'] = contentLength;
    }
    if (acceptRanges) {
      responseHeaders['Accept-Ranges'] = acceptRanges;
    }

    return new NextResponse(blob, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error('Stream proxy error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

