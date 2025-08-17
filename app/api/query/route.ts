import { NextRequest, NextResponse } from 'next/server';
import { executeQuery, isConnected } from '../../lib/database';
import { cookies } from 'next/headers';

/**
 * POST /api/query
 * Execute custom SQL query
 */
export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('db-session')?.value;

    console.log('Query endpoint - Session ID:', sessionId);

    if (!sessionId || !isConnected(sessionId)) {
      console.log('Query endpoint - Session not valid');
      return NextResponse.json(
        { error: 'Database not connected. Please connect to a database first.' },
        { status: 401 }
      );
    }

    const { sql, params = [] } = await request.json();

    if (!sql || typeof sql !== 'string') {
      return NextResponse.json(
        { error: 'SQL query is required' },
        { status: 400 }
      );
    }

    console.log('Query endpoint - Executing SQL:', sql);

    // Basic SQL injection prevention - only allow SELECT queries
    const trimmedSql = sql.trim().toLowerCase();
    if (!trimmedSql.startsWith('select')) {
      return NextResponse.json(
        { error: 'Only SELECT queries are allowed for security reasons' },
        { status: 400 }
      );
    }

    // Block dangerous keywords
    const dangerousKeywords = ['drop', 'delete', 'insert', 'update', 'create', 'alter', 'truncate'];
    if (dangerousKeywords.some(keyword => trimmedSql.includes(keyword))) {
      return NextResponse.json(
        { error: 'Query contains forbidden keywords for security reasons' },
        { status: 400 }
      );
    }

    console.log('Query endpoint - SQL validation passed, executing query...');

    const result = await executeQuery(sql, params, sessionId);

    console.log('Query endpoint - Query executed successfully');

    // Create response with session refresh
    const response = NextResponse.json(result);

    // Refresh session cookie to extend lifetime
    if (sessionId) {
      response.cookies.set('db-session', sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 24 * 60 * 60 // 24 hours in seconds
      });
      console.log('Query endpoint - Session cookie refreshed');
    }

    return response;

  } catch (error) {
    console.error('Query execution error:', error);
    
    // Check if it's a connection error
    if (error instanceof Error && error.message.includes('Database connection not initialized')) {
      return NextResponse.json(
        { error: 'Database not connected. Please connect to a database first.' },
        { status: 401 }
      );
    }
    
    return NextResponse.json(
      { error: 'Query execution failed' },
      { status: 500 }
    );
  }
}
