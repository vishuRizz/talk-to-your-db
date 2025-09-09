import { NextRequest, NextResponse } from 'next/server';
import { validateApiSession } from '../../lib/server-session-middleware';

/**
 * GET /api/test-session
 * Test endpoint to verify session middleware
 */
export async function GET(request: NextRequest) {
  try {
    const sessionValidation = await validateApiSession();
    
    return NextResponse.json({
      success: true,
      sessionValid: sessionValidation.valid,
      sessionId: sessionValidation.sessionId,
      error: sessionValidation.error,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Test session error:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: 'Session test failed',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}
