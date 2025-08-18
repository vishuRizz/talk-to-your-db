import { NextRequest, NextResponse } from 'next/server';
import { generateSQLWithAI, validateGeneratedSQL } from '../../lib/ai-providers';
import { getTables, getTableColumns, executeQuery, isConnected } from '../../lib/database';
import { getMongoCollections, getMongoCollectionStructure, executeMongoQuery } from '../../lib/mongodb';
import { ColumnInfo } from '../../types/database';
import { cookies } from 'next/headers';
import { refreshSession, getSession } from '../../lib/session';

/**
 * POST /api/ai
 * Generate and execute SQL from natural language question
 */
export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('db-session')?.value;

    console.log('AI API - Session ID:', sessionId);
    console.log('AI API - isConnected check:', sessionId ? isConnected(sessionId) : false);

    if (!sessionId || !isConnected(sessionId)) {
      console.log('AI API - Session validation failed');
      return NextResponse.json(
        { error: 'Database not connected. Please connect to a database first.' },
        { status: 401 }
      );
    }

    // Refresh session activity
    refreshSession(sessionId);

    const { question } = await request.json();

    if (!question || typeof question !== 'string') {
      return NextResponse.json(
        { error: 'Question is required' },
        { status: 400 }
      );
    }

    // Get session to determine database type
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 401 }
      );
    }

    // Get database schema information based on database type
    let tables;
    let tableColumns: Record<string, ColumnInfo[]> = {};
    
    if (session.databaseType === 'mongodb') {
      console.log('AI API - Loading MongoDB collections');
      tables = await getMongoCollections(sessionId);
      
      // Get collection structure for MongoDB
      for (const table of tables) {
        try {
          const columns = await getMongoCollectionStructure(table.table_name, sessionId);
          tableColumns[`${table.table_schema}.${table.table_name}`] = columns;
        } catch (error) {
          console.error(`Failed to get structure for collection ${table.table_name}:`, error);
          tableColumns[`${table.table_schema}.${table.table_name}`] = [];
        }
      }
    } else {
      console.log('AI API - Loading PostgreSQL tables');
      tables = await getTables(sessionId);
      
      // Get column information for PostgreSQL tables
      for (const table of tables) {
        try {
          const columns = await getTableColumns(table.table_schema, table.table_name, sessionId);
          tableColumns[`${table.table_schema}.${table.table_name}`] = columns;
        } catch (error) {
          console.error(`Failed to get columns for ${table.table_schema}.${table.table_name}:`, error);
          tableColumns[`${table.table_schema}.${table.table_name}`] = [];
        }
      }
    }

    // Generate query from question using Mistral AI only
    const aiResponse = await generateSQLWithAI(question, tables, tableColumns, {
      provider: 'mistral',
      mistralApiKey: process.env.MISTRAL_API_KEY
    });

    // Validate generated query
    if (!validateGeneratedSQL(aiResponse.sql)) {
      return NextResponse.json(
        { error: 'Generated query is not safe to execute' },
        { status: 400 }
      );
    }

    // Execute the generated query based on database type
    let queryResult;
    if (session.databaseType === 'mongodb') {
      console.log('AI API - Executing MongoDB query');
      queryResult = await executeMongoQuery(aiResponse.sql, sessionId);
    } else {
      console.log('AI API - Executing PostgreSQL query');
      queryResult = await executeQuery(aiResponse.sql, [], sessionId);
    }

    // Create response with session refresh
    const response = NextResponse.json({
      question,
      aiResponse,
      queryResult
    });

    // Refresh session cookie to extend lifetime
    if (sessionId) {
      response.cookies.set('db-session', sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 // 7 days in seconds
      });
    }

    return response;

  } catch (error) {
    console.error('AI query error:', error);
    
    // Check if it's a connection error
    if (error instanceof Error && error.message.includes('Database connection not initialized')) {
      return NextResponse.json(
        { error: 'Database not connected. Please connect to a database first.' },
        { status: 401 }
      );
    }
    
    return NextResponse.json(
      { error: 'Failed to process AI query' },
      { status: 500 }
    );
  }
}
