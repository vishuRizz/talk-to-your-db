import { NextRequest, NextResponse } from 'next/server';
import { validateConnection, initializeConnection } from '../../lib/database';
import { cookies } from 'next/headers';

/**
 * POST /api/connect
 * Validates and stores database connection string
 */
export async function POST(request: NextRequest) {
  try {
    const { connectionString } = await request.json();

    if (!connectionString) {
      return NextResponse.json(
        { error: 'Connection string is required' },
        { status: 400 }
      );
    }

    // Validate connection string format and test connection
    const isValid = await validateConnection(connectionString);
    
    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid connection string or unable to connect to database' },
        { status: 400 }
      );
    }

    // Generate session ID
    const sessionId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);

    // Initialize connection pool
    await initializeConnection(connectionString, sessionId);

    // Store connection info in session (in production, use proper session management)
    // For now, we'll use a simple approach - in production, use Redis or database sessions
    const response = NextResponse.json(
      { message: 'Database connected successfully' },
      { status: 200 }
    );

    // Set a secure cookie with session ID
    response.cookies.set('db-session', sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 1800 // 30 minutes
    });

    return response;

  } catch (error) {
    console.error('Connection error:', error);
    return NextResponse.json(
      { error: 'Failed to connect to database' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/connect
 * Disconnects from database and clears session
 */
export async function DELETE() {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('db-session')?.value;
    
    if (sessionId) {
      // Close connection for this session
      const { closeConnection } = await import('../../lib/database');
      await closeConnection(sessionId);
    }

    // Clear connection cookie
    const response = NextResponse.json(
      { message: 'Disconnected from database' },
      { status: 200 }
    );

    response.cookies.delete('db-session');
    
    return response;

  } catch (error) {
    console.error('Disconnect error:', error);
    return NextResponse.json(
      { error: 'Failed to disconnect' },
      { status: 500 }
    );
  }
}
