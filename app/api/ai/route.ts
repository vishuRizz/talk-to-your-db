import { NextRequest, NextResponse } from 'next/server';
import { generateSQLFromQuestion, validateGeneratedSQL } from '../../lib/openai';
import { getTables, getTableColumns, executeQuery, isConnected } from '../../lib/database';
import { ColumnInfo } from '../../types/database';
import { cookies } from 'next/headers';

/**
 * POST /api/ai
 * Converts natural language question to SQL and executes it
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

    const { question } = await request.json();

    if (!question) {
      return NextResponse.json(
        { error: 'Question is required' },
        { status: 400 }
      );
    }

    // Get database schema for context
    const tables = await getTables(sessionId);
    
    // Get column information for each table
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

    return NextResponse.json({
      question,
      aiResponse,
      queryResult
    });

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
      { error: error instanceof Error ? error.message : 'Failed to process AI query' },
      { status: 500 }
    );
  }
}
