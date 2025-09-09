import { cookies } from 'next/headers';
import { isSessionValid, refreshSession } from './session';

/**
 * Middleware to validate session in API routes
 */
export async function validateApiSession(): Promise<{ valid: boolean; sessionId?: string; error?: string }> {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('db-session')?.value;

    if (!sessionId) {
      return { valid: false, error: 'No session found' };
    }

    // Check if session is valid
    const isValid = isSessionValid(sessionId);
    
    if (!isValid) {
      return { valid: false, error: 'Session expired or invalid' };
    }

    // Refresh session activity
    const refreshed = refreshSession(sessionId);
    
    if (!refreshed) {
      return { valid: false, error: 'Failed to refresh session' };
    }

    return { valid: true, sessionId };
  } catch (error) {
    console.error('Session validation error:', error);
    return { valid: false, error: 'Session validation failed' };
  }
}
