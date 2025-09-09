import { NextRequest, NextResponse } from 'next/server';
import { validateConnection, initializeConnection } from '../../lib/database';
import { validateMongoConnection, initializeMongoConnection } from '../../lib/mongodb';
import { cookies } from 'next/headers';
import { DatabaseType } from '../../types/database';

/**
 * Retry function with exponential backoff
 */
async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.log(`Attempt ${attempt} failed:`, lastError.message);
      
      if (attempt === maxRetries) {
        throw lastError;
      }
      
      // Exponential backoff: 1s, 2s, 4s
      const delay = baseDelay * Math.pow(2, attempt - 1);
      console.log(`Retrying in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError!;
}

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

    console.log(`Validating ${databaseType} connection string with retry mechanism...`);
    
    // Generate session ID
    const sessionId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    console.log('Generated session ID:', sessionId);

    // Retry connection validation and initialization
    await retryWithBackoff(async () => {
      console.log(`Initializing ${databaseType} connection...`);
      
      if (databaseType === 'mongodb') {
        // Validate MongoDB connection
        const isValid = await validateMongoConnection(connectionString);
        if (!isValid) {
          throw new Error('MongoDB connection validation failed');
        }
        
        // Initialize MongoDB connection
        await initializeMongoConnection(connectionString, sessionId);
      } else {
        // Validate PostgreSQL connection
        const isValid = await validateConnection(connectionString);
        if (!isValid) {
          throw new Error('PostgreSQL connection validation failed');
        }
        
        // Initialize PostgreSQL connection
        await initializeConnection(connectionString, sessionId);
      }
      
      console.log(`${databaseType} connection initialized for session:`, sessionId);
    }, 3, 1000);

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
