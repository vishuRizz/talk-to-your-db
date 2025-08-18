import { NextRequest, NextResponse } from 'next/server';
import { validateConnection, initializeConnection } from '../../lib/database';
import { validateMongoConnection, initializeMongoConnection } from '../../lib/mongodb';
import { cookies } from 'next/headers';
import { DatabaseType } from '../../types/database';

/**
 * POST /api/connect
 * Validates and stores database connection string
 */
export async function POST(request: NextRequest) {
  try {
    const { connectionString, databaseType = 'postgresql' } = await request.json();

    if (!connectionString) {
      return NextResponse.json(
        { error: 'Connection string is required' },
        { status: 400 }
      );
    }

    console.log(`Validating ${databaseType} connection string...`);
    
    // Generate session ID
    const sessionId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    console.log('Generated session ID:', sessionId);

    console.log(`Initializing ${databaseType} connection...`);
    // Initialize connection based on database type (validation is done during initialization)
    if (databaseType === 'mongodb') {
      await initializeMongoConnection(connectionString, sessionId);
    } else {
      await initializeConnection(connectionString, sessionId);
    }
    console.log(`${databaseType} connection initialized for session:`, sessionId);

    // Store connection info in session (in production, use proper session management)
    // For now, we'll use a simple approach - in production, use Redis or database sessions
    const response = NextResponse.json(
      { message: 'Database connected successfully', sessionId },
      { status: 200 }
    );

    // Set a secure cookie with session ID - 7 days expiration
    response.cookies.set('db-session', sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 // 7 days in seconds
    });

    console.log('Cookie set for session:', sessionId);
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
    
    console.log('Disconnecting session:', sessionId);
    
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
