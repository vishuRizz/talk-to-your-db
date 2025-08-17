import { NextRequest, NextResponse } from 'next/server';
import { executeQuery, isConnected } from '../../lib/database';
import { cookies } from 'next/headers';

/**
 * POST /api/query
 * Executes SQL query safely and returns results
 */
export async function POST(request: NextRequest) {
  try {
    // Get session ID from cookies
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('db-session')?.value;

    if (!sessionId || !isConnected(sessionId)) {
      return NextResponse.json(
        { error: 'Database not connected. Please connect to a database first.' },
        { status: 401 }
      );
    }

    const { sql, params = [] } = await request.json();

    if (!sql) {
      return NextResponse.json(
        { error: 'SQL query is required' },
        { status: 400 }
      );
    }

    // Execute query
    const result = await executeQuery(sql, params, sessionId);

    return NextResponse.json(result);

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
      { error: error instanceof Error ? error.message : 'Query execution failed' },
      { status: 500 }
    );
  }
}
