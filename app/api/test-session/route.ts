import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getSessionInfo, isSessionValid } from '../../lib/session';

export async function GET(request: NextRequest) {
  try {
    console.log('=== Test Session API Called ===');
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('db-session')?.value;
    
    console.log('Session ID from cookie:', sessionId);
    console.log('All cookies:', Array.from(cookieStore.getAll()).map(c => `${c.name}=${c.value}`));

    const sessionInfo = getSessionInfo();
    console.log('Session info:', sessionInfo);

    if (!sessionId) {
      return NextResponse.json({
        error: 'No session ID found',
        sessionInfo
      });
    }

    const isValid = isSessionValid(sessionId);
    console.log('Session valid:', isValid);

    return NextResponse.json({
      sessionId,
      isValid,
      sessionInfo,
      message: isValid ? 'Session is valid' : 'Session is invalid'
    });
  } catch (error) {
    console.error('Test session error:', error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Unknown error',
      sessionInfo: getSessionInfo()
    });
  }
}
