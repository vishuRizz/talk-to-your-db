import { Pool } from 'pg';
import { DatabaseConnection } from '../types/database';

// Simple in-memory session store
// In production, use Redis or database for session storage
const sessions = new Map<string, {
  connectionPool: Pool;
  connectionString: string;
  lastActivity: number;
}>();

const SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutes

/**
 * Create a new session with database connection
 */
export function createSession(sessionId: string, connectionString: string, connectionPool: Pool): void {
  sessions.set(sessionId, {
    connectionPool,
    connectionString,
    lastActivity: Date.now()
  });
}

/**
 * Get session by ID
 */
export function getSession(sessionId: string): { connectionPool: Pool; connectionString: string } | null {
  const session = sessions.get(sessionId);
  if (!session) {
    return null;
  }

  // Check if session has expired
  if (Date.now() - session.lastActivity > SESSION_TIMEOUT) {
    deleteSession(sessionId);
    return null;
  }

  // Update last activity
  session.lastActivity = Date.now();
  return session;
}

/**
 * Delete session
 */
export function deleteSession(sessionId: string): void {
  const session = sessions.get(sessionId);
  if (session) {
    session.connectionPool.end().catch(console.error);
    sessions.delete(sessionId);
  }
}

/**
 * Clean up expired sessions
 */
export function cleanupExpiredSessions(): void {
  const now = Date.now();
  for (const [sessionId, session] of sessions.entries()) {
    if (now - session.lastActivity > SESSION_TIMEOUT) {
      deleteSession(sessionId);
    }
  }
}

// Clean up expired sessions every 5 minutes
setInterval(cleanupExpiredSessions, 5 * 60 * 1000);
