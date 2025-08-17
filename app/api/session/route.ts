import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { isSessionValid, refreshSession, getSessionInfo } from '../../lib/session';

/**
 * GET /api/session
 * Check if current session is valid and refresh it
 */
export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('db-session')?.value;

    if (!sessionId) {
      return NextResponse.json(
        { valid: false, error: 'No session found' },
        { status: 401 }
      );
    }

    // Check if session is valid
    const isValid = isSessionValid(sessionId);
    
    if (!isValid) {
      return NextResponse.json(
        { valid: false, error: 'Session expired or invalid' },
        { status: 401 }
      );
    }

    // Refresh session activity
    const refreshed = refreshSession(sessionId);
    
    if (!refreshed) {
      return NextResponse.json(
        { valid: false, error: 'Failed to refresh session' },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      valid: true,
      sessionId,
      message: 'Session is valid and refreshed'
    });

    // Refresh session cookie
    response.cookies.set('db-session', sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 // 7 days in seconds
    });

    return response;

  } catch (error) {
    console.error('Session check error:', error);
    return NextResponse.json(
      { valid: false, error: 'Session check failed' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/session
 * Debug endpoint to get detailed session information
 */
export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('db-session')?.value;
    
    const sessionInfo = getSessionInfo();
    const isValid = sessionId ? isSessionValid(sessionId) : false;
    
    return NextResponse.json({
      currentSessionId: sessionId,
      isValid,
      sessionInfo,
      cookieExists: !!sessionId,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Session debug error:', error);
    return NextResponse.json(
      { error: 'Failed to get session info' },
      { status: 500 }
    );
  }
}
