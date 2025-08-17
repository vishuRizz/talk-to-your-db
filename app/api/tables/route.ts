import { NextRequest, NextResponse } from 'next/server';
import { getTables, getTableColumns, isConnected } from '../../lib/database';
import { cookies } from 'next/headers';

/**
 * GET /api/tables
 * Returns list of all tables with their schemas and column information
 */
export async function GET(request: NextRequest) {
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

    // Get tables
    const tables = await getTables(sessionId);
    
    // Get column information for each table
    const tableColumns: Record<string, unknown[]> = {};
    
    for (const table of tables) {
      try {
        const columns = await getTableColumns(table.table_schema, table.table_name, sessionId);
        tableColumns[`${table.table_schema}.${table.table_name}`] = columns;
      } catch (error) {
        console.error(`Failed to get columns for ${table.table_schema}.${table.table_name}:`, error);
        tableColumns[`${table.table_schema}.${table.table_name}`] = [];
      }
    }

    return NextResponse.json({
      tables,
      tableColumns
    });

  } catch (error) {
    console.error('Error fetching tables:', error);
    
    // Check if it's a connection error
    if (error instanceof Error && error.message.includes('Database connection not initialized')) {
      return NextResponse.json(
        { error: 'Database not connected. Please connect to a database first.' },
        { status: 401 }
      );
    }
    
    return NextResponse.json(
      { error: 'Failed to fetch tables' },
      { status: 500 }
    );
  }
}
