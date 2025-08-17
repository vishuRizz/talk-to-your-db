import { Pool } from 'pg';
import { DatabaseConnection } from '../types/database';

// Simple in-memory session store
// In production, use Redis or database for session storage
const sessions = new Map<string, {
  connectionPool: Pool;
  connectionString: string;
  lastActivity: number;
  createdAt: number;
  accessCount: number;
  isPersistent: boolean; // Add persistence flag
}>();

const SESSION_TIMEOUT = 24 * 60 * 60 * 1000; // 24 hours
const CLEANUP_INTERVAL = 60 * 60 * 1000; // Clean up every hour
const MAX_SESSIONS = 100; // Maximum number of sessions to keep in memory

// Track if cleanup is running to prevent concurrent cleanup
let cleanupRunning = false;

/**
 * Create a new session with database connection
 */
export function createSession(sessionId: string, connectionString: string, connectionPool: Pool): void {
  console.log(`Creating session: ${sessionId}, current sessions: ${sessions.size}`);
  
  // Clean up old sessions if we're at capacity
  if (sessions.size >= MAX_SESSIONS) {
    cleanupOldestSessions(Math.floor(MAX_SESSIONS * 0.2)); // Remove 20% of oldest sessions
  }

  sessions.set(sessionId, {
    connectionPool,
    connectionString,
    lastActivity: Date.now(),
    createdAt: Date.now(),
    accessCount: 0,
    isPersistent: true // Mark as persistent
  });
  console.log(`Session created: ${sessionId}, total sessions: ${sessions.size}`);
}

/**
 * Get session by ID
 */
export function getSession(sessionId: string): { connectionPool: Pool; connectionString: string } | null {
  const session = sessions.get(sessionId);
  if (!session) {
    console.log(`Session not found: ${sessionId}`);
    return null;
  }

  // Check if session has expired
  if (Date.now() - session.lastActivity > SESSION_TIMEOUT) {
    console.log(`Session expired: ${sessionId}`);
    deleteSession(sessionId);
    return null;
  }

  // Update last activity and access count
  session.lastActivity = Date.now();
  session.accessCount++;
  console.log(`Session accessed: ${sessionId}, accessCount: ${session.accessCount}`);
  return session;
}

/**
 * Delete session
 */
export function deleteSession(sessionId: string): void {
  const session = sessions.get(sessionId);
  if (session) {
    console.log(`Deleting session: ${sessionId}, reason: manual deletion`);
    try {
      session.connectionPool.end().catch(console.error);
    } catch (error) {
      console.error('Error closing connection pool:', error);
    }
    sessions.delete(sessionId);
    console.log(`Session deleted: ${sessionId}, remaining sessions: ${sessions.size}`);
  } else {
    console.log(`Attempted to delete non-existent session: ${sessionId}`);
  }
}

/**
 * Clean up expired sessions
 */
export function cleanupExpiredSessions(): void {
  if (cleanupRunning) {
    console.log('Cleanup already running, skipping...');
    return;
  }
  
  cleanupRunning = true;
  try {
    const now = Date.now();
    let cleanedCount = 0;
    
    for (const [sessionId, session] of sessions.entries()) {
      // Don't clean up persistent sessions immediately
      if (session.isPersistent && (now - session.lastActivity) < (SESSION_TIMEOUT / 2)) {
        console.log(`Skipping cleanup for persistent session: ${sessionId}`);
        continue;
      }
      
      if (now - session.lastActivity > SESSION_TIMEOUT) {
        console.log(`Cleaning up expired session: ${sessionId}, age: ${now - session.lastActivity}ms`);
        deleteSession(sessionId);
        cleanedCount++;
      }
    }
    
    if (cleanedCount > 0) {
      console.log(`Cleaned up ${cleanedCount} expired sessions`);
    }
  } finally {
    cleanupRunning = false;
  }
}

/**
 * Clean up oldest sessions (for memory management)
 */
export function cleanupOldestSessions(count: number): void {
  const sessionArray = Array.from(sessions.entries())
    .sort((a, b) => a[1].lastActivity - b[1].lastActivity);
  
  const toDelete = sessionArray.slice(0, count);
  for (const [sessionId] of toDelete) {
    deleteSession(sessionId);
  }
  
  console.log(`Cleaned up ${toDelete.length} oldest sessions for memory management`);
}

/**
 * Get session info for debugging
 */
export function getSessionInfo(): { totalSessions: number; sessions: Array<{ id: string; age: number; lastActivity: number; accessCount: number }> } {
  const now = Date.now();
  const sessionList = Array.from(sessions.entries()).map(([id, session]) => ({
    id,
    age: now - session.createdAt,
    lastActivity: now - session.lastActivity,
    accessCount: session.accessCount
  }));
  
  return {
    totalSessions: sessions.size,
    sessions: sessionList
  };
}

/**
 * Check if session exists and is valid
 */
export function isSessionValid(sessionId: string): boolean {
  const session = sessions.get(sessionId);
  if (!session) {
    console.log(`Session validation failed - session not found: ${sessionId}`);
    return false;
  }
  
  const isValid = (Date.now() - session.lastActivity) <= SESSION_TIMEOUT;
  if (!isValid) {
    console.log(`Session validation failed - session expired: ${sessionId}`);
  } else {
    console.log(`Session validation successful: ${sessionId}`);
  }
  return isValid;
}

// Clean up expired sessions every hour, but only if not already running
setInterval(() => {
  if (!cleanupRunning) {
    cleanupExpiredSessions();
  }
}, CLEANUP_INTERVAL);
