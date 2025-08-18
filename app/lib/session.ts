import { Pool } from 'pg';
import { DatabaseConnection } from '../types/database';

const sessions = new Map<string, {
  connectionPool?: Pool;
  mongoClient?: any; // MongoDB client
  connectionString: string;
  databaseType: 'postgresql' | 'mongodb';
  lastActivity: number;
  createdAt: number;
  accessCount: number;
  isPersistent: boolean;
}>();

const SESSION_TIMEOUT = 7 * 24 * 60 * 60 * 1000; // 7 days instead of 24 hours
const CLEANUP_INTERVAL = 6 * 60 * 60 * 1000; // Clean up every 6 hours instead of every hour
const MAX_SESSIONS = 100; // Maximum number of sessions to keep in memory

let cleanupRunning = false;

export function createSession(sessionId: string, connectionString: string, connectionPool?: Pool, mongoClient?: any, databaseType: 'postgresql' | 'mongodb' = 'postgresql'): void {
  console.log(`🔄 Creating session: ${sessionId}, current sessions: ${sessions.size}, database type: ${databaseType}`);

  // Only clean up if we're at capacity
  if (sessions.size >= MAX_SESSIONS) {
    cleanupOldestSessions(Math.floor(MAX_SESSIONS * 0.2));
  }

  const now = Date.now();
  const sessionData = {
    connectionPool,
    mongoClient,
    connectionString,
    databaseType,
    lastActivity: now,
    createdAt: now,
    accessCount: 0,
    isPersistent: true
  };
  
  console.log(`📊 Session data for ${sessionId}:`, {
    hasConnectionPool: !!connectionPool,
    hasMongoClient: !!mongoClient,
    databaseType,
    mongoClientType: typeof mongoClient,
    lastActivity: now,
    createdAt: now,
    timestamp: new Date(now).toISOString()
  });
  
  sessions.set(sessionId, sessionData);
  console.log(`✅ Session created: ${sessionId}, total sessions: ${sessions.size}`);
  console.log(`📋 All session IDs after creation: ${Array.from(sessions.keys()).join(', ')}`);
}

export function getSession(sessionId: string): { connectionPool?: Pool; mongoClient?: any; connectionString: string; databaseType: 'postgresql' | 'mongodb' } | null {
  console.log(`🔍 getSession called for: ${sessionId}`);
  console.log(`📊 Total sessions before getSession: ${sessions.size}`);
  console.log(`📋 Available session IDs before getSession: ${Array.from(sessions.keys()).join(', ')}`);
  
  const session = sessions.get(sessionId);
  if (!session) {
    console.log(`❌ Session not found: ${sessionId}`);
    return null;
  }

  // Check if session has expired
  const now = Date.now();
  const sessionAge = now - session.lastActivity;
  console.log(`Session age check: ${sessionId}`);
  console.log(`  - Current time: ${now} (${new Date(now).toISOString()})`);
  console.log(`  - Last activity: ${session.lastActivity} (${new Date(session.lastActivity).toISOString()})`);
  console.log(`  - Session age: ${sessionAge}ms, timeout: ${SESSION_TIMEOUT}ms`);
  
  if (sessionAge > SESSION_TIMEOUT) {
    console.log(`❌ Session expired: ${sessionId}, age: ${sessionAge}ms`);
    deleteSession(sessionId);
    return null;
  }

  // Update last activity and access count
  session.lastActivity = Date.now();
  session.accessCount++;
  console.log(`✅ Session accessed: ${sessionId}, accessCount: ${session.accessCount}, database type: ${session.databaseType}`);
  console.log(`📊 Total sessions after getSession: ${sessions.size}`);
  return session;
}

export function deleteSession(sessionId: string): void {
  const session = sessions.get(sessionId);
  if (session) {
    console.log(`Deleting session: ${sessionId}, reason: manual deletion, database type: ${session.databaseType}`);
    try {
      if (session.connectionPool) {
        session.connectionPool.end().catch(console.error);
      }
      if (session.mongoClient) {
        session.mongoClient.close().catch(console.error);
      }
    } catch (error) {
      console.error('Error closing connection:', error);
    }
    sessions.delete(sessionId);
    console.log(`Session deleted: ${sessionId}, remaining sessions: ${sessions.size}`);
  } else {
    console.log(`Attempted to delete non-existent session: ${sessionId}`);
  }
}

export function cleanupExpiredSessions(): void {
  if (cleanupRunning) {
    console.log('Cleanup already running, skipping...');
    return;
  }

  cleanupRunning = true;
  try {
    console.log('🧹 Starting session cleanup...');
    console.log(`📊 Total sessions before cleanup: ${sessions.size}`);
    console.log(`📋 Session IDs before cleanup: ${Array.from(sessions.keys()).join(', ')}`);
    
    const now = Date.now();
    let cleanedCount = 0;

    for (const [sessionId, session] of sessions.entries()) {
      // Only clean up sessions that are truly expired (more than 7 days old)
      // Don't clean up persistent sessions unless they're very old (more than 14 days)
      const sessionAge = now - session.lastActivity;
      const isVeryOld = sessionAge > (SESSION_TIMEOUT * 2); // 14 days
      
      if (session.isPersistent && !isVeryOld) {
        console.log(`Skipping cleanup for persistent session: ${sessionId}, age: ${sessionAge}ms`);
        continue;
      }

      if (sessionAge > SESSION_TIMEOUT) {
        console.log(`🧹 Cleaning up expired session: ${sessionId}, age: ${sessionAge}ms`);
        deleteSession(sessionId);
        cleanedCount++;
      }
    }

    console.log(`📊 Total sessions after cleanup: ${sessions.size}`);
    console.log(`📋 Session IDs after cleanup: ${Array.from(sessions.keys()).join(', ')}`);
    
    if (cleanedCount > 0) {
      console.log(`🧹 Cleaned up ${cleanedCount} expired sessions`);
    } else {
      console.log('🧹 No expired sessions to clean up');
    }
  } finally {
    cleanupRunning = false;
  }
}

export function cleanupOldestSessions(count: number): void {
  const sessionArray = Array.from(sessions.entries())
    .sort((a, b) => a[1].lastActivity - b[1].lastActivity);

  const toDelete = sessionArray.slice(0, count);
  for (const [sessionId] of toDelete) {
    deleteSession(sessionId);
  }

  console.log(`Cleaned up ${toDelete.length} oldest sessions for memory management`);
}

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

export function isSessionValid(sessionId: string): boolean {
  console.log(`🔍 Validating session: ${sessionId}`);
  console.log(`📊 Total sessions in memory: ${sessions.size}`);
  console.log(`📋 Available session IDs: ${Array.from(sessions.keys()).join(', ')}`);
  
  const session = sessions.get(sessionId);
  if (!session) {
    console.log(`❌ Session validation failed - session not found: ${sessionId}`);
    return false;
  }
  
  const sessionAge = Date.now() - session.lastActivity;
  const isValid = sessionAge <= SESSION_TIMEOUT;
  
  if (!isValid) {
    console.log(`❌ Session validation failed - session expired: ${sessionId}, age: ${sessionAge}ms`);
  } else {
    console.log(`✅ Session validation successful: ${sessionId}, age: ${sessionAge}ms`);
    // Update last activity when session is valid (similar to getSession)
    session.lastActivity = Date.now();
  }
  return isValid;
}

export function refreshSession(sessionId: string): boolean {
  const session = sessions.get(sessionId);
  if (!session) {
    console.log(`Cannot refresh session - session not found: ${sessionId}`);
    return false;
  }
  
  const oldActivity = session.lastActivity;
  session.lastActivity = Date.now();
  console.log(`Session refreshed: ${sessionId}, old activity: ${oldActivity}, new activity: ${session.lastActivity}`);
  return true;
}

// Temporarily disable cleanup to debug session persistence
// setTimeout(() => {
//   setInterval(() => {
//     if (!cleanupRunning) {
//       console.log('Running scheduled session cleanup...');
//       cleanupExpiredSessions();
//     }
//   }, CLEANUP_INTERVAL);
// }, 5 * 60 * 1000); // Start cleanup after 5 minutes
console.log('🧹 Session cleanup temporarily disabled for debugging');
