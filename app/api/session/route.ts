import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getSessionInfo, getSession } from '../../lib/session';

/**
 * GET /api/session
 * Debug endpoint to check session status
 */
export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('db-session')?.value;
    
    const sessionInfo = getSessionInfo();
    const currentSession = sessionId ? getSession(sessionId) : null;
    
    return NextResponse.json({
      currentSessionId: sessionId,
      isConnected: !!currentSession,
      sessionInfo,
      cookieExists: !!sessionId
    });
    
  } catch (error) {
    console.error('Session debug error:', error);
    return NextResponse.json(
      { error: 'Failed to get session info' },
      { status: 500 }
    );
  }
}
