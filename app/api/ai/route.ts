import { NextRequest, NextResponse } from 'next/server';
import { generateSQLFromQuestion } from '../../lib/openai';
import { validateGeneratedSQL } from '../../lib/ai-providers';
import { getTables, getTableColumns, executeQuery, isConnected } from '../../lib/database';
import { ColumnInfo } from '../../types/database';
import { cookies } from 'next/headers';
import { refreshSession } from '../../lib/session';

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

    // Get database schema information
    const tables = await getTables(sessionId);
    const tableColumns: Record<string, ColumnInfo[]> = {};
    
    for (const table of tables) {
      try {
        const columns = await getTableColumns(table.table_schema, table.table_name, sessionId);
        tableColumns[`${table.table_schema}.${table.table_name}`] = columns;
      } catch (error) {
        console.error(`Failed to get columns for ${table.table_schema}.${table.table_name}:`, error);
        tableColumns[`${table.table_schema}.${table.table_name}`] = [];
      }
    }

    // Generate SQL from question
    const aiResponse = await generateSQLFromQuestion(question, tables, tableColumns);

    // Validate generated SQL
    if (!validateGeneratedSQL(aiResponse.sql)) {
      return NextResponse.json(
        { error: 'Generated SQL query is not safe to execute' },
        { status: 400 }
      );
    }

    // Execute the generated SQL
    const queryResult = await executeQuery(aiResponse.sql, [], sessionId);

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
