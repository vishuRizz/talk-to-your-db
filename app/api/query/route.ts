import { NextRequest, NextResponse } from 'next/server';
import { executeQuery, isConnected } from '../../lib/database';
import { executeMongoQuery } from '../../lib/mongodb';
import { validateApiSession } from '../../lib/server-session-middleware';

/**
 * POST /api/query
 * Execute custom SQL query
 */
export async function POST(request: NextRequest) {
  try {
    // Validate session using middleware
    const sessionValidation = await validateApiSession();
    
    if (!sessionValidation.valid) {
      console.log('Query endpoint - No valid session found:', sessionValidation.error);
      return NextResponse.json(
        { error: 'Database not connected. Please connect to a database first.' },
        { status: 401 }
      );
    }

    const sessionId = sessionValidation.sessionId!;
    console.log('Query endpoint - Session ID:', sessionId);

    // Check if connection is still valid
    if (!isConnected(sessionId)) {
      return NextResponse.json(
        { error: 'Database connection lost. Please reconnect.' },
        { status: 401 }
      );
    }

    const { sql, params = [] } = await request.json();
    console.log('Query endpoint - Executing query:', sql);

    // Get session to determine database type
    const { getSession } = await import('../../lib/session');
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 401 }
      );
    }

    let result;
    
    if (session.databaseType === 'mongodb') {
      console.log('Query endpoint - Executing MongoDB query');
      // For MongoDB, we'll need to parse the query differently
      // For now, let's use a simple approach
      result = await executeMongoQuery(sql, sessionId);
    } else {
      console.log('Query endpoint - Executing PostgreSQL query');
      
      // Basic SQL injection prevention - only allow SELECT queries
      const trimmedSql = sql.trim().toLowerCase();
      if (!trimmedSql.startsWith('select')) {
        return NextResponse.json(
          { error: 'Only SELECT queries are allowed for security reasons.' },
          { status: 400 }
        );
      }

      // Block dangerous keywords
      const dangerousKeywords = ['drop', 'delete', 'insert', 'update', 'create', 'alter', 'truncate'];
      if (dangerousKeywords.some(keyword => trimmedSql.includes(keyword))) {
        return NextResponse.json(
          { error: 'Query contains forbidden keywords for security reasons.' },
          { status: 400 }
        );
      }

      console.log('Query endpoint - SQL validation passed, executing query...');
      result = await executeQuery(sql, params, sessionId);
    }
    
    console.log('Query endpoint - Query executed successfully');

    const response = NextResponse.json(result);
    
    // Refresh session cookie
    if (sessionId) {
      response.cookies.set('db-session', sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 // 7 days in seconds
      });
      console.log('Query endpoint - Session cookie refreshed');
    }
    
    return response;
  } catch (error) {
    console.error('Query endpoint error:', error);
    
    // Check if it's a connection error
    if (error instanceof Error && error.message.includes('Database connection not initialized')) {
      return NextResponse.json(
        { error: 'Database not connected. Please connect to a database first.' },
        { status: 401 }
      );
    }
    
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Query execution failed' },
      { status: 500 }
    );
  }
}
