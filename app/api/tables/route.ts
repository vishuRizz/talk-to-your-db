import { NextRequest, NextResponse } from 'next/server';
import { getTables, getTableColumns, isConnected } from '../../lib/database';
import { categorizeTables } from '../../lib/table-categorizer';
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
    
    // Categorize tables
    const categorizedTables = categorizeTables(tables);
    
    // Get column information for each table
    const tableColumns: Record<string, unknown[]> = {};
    
    for (const table of categorizedTables) {
      try {
        const columns = await getTableColumns(table.table_schema, table.table_name, sessionId);
        tableColumns[`${table.table_schema}.${table.table_name}`] = columns;
      } catch (error) {
        console.error(`Failed to get columns for ${table.table_schema}.${table.table_name}:`, error);
        tableColumns[`${table.table_schema}.${table.table_name}`] = [];
      }
    }

    // Group tables by category
    const tablesByCategory = categorizedTables.reduce((acc, table) => {
      const category = table.category || 'unknown';
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(table);
      return acc;
    }, {} as Record<string, typeof categorizedTables>);

    // Get summary statistics
    const summary = {
      totalTables: categorizedTables.length,
      userTables: categorizedTables.filter(t => t.is_user_table).length,
      systemTables: categorizedTables.filter(t => !t.is_user_table).length,
      totalRows: categorizedTables.reduce((sum, t) => sum + t.row_count, 0),
      categories: Object.keys(tablesByCategory).map(category => ({
        category,
        count: tablesByCategory[category].length,
        tables: tablesByCategory[category]
      }))
    };

    // Create response with session refresh
    const response = NextResponse.json({
      tables: categorizedTables,
      tableColumns,
      tablesByCategory,
      summary
    });

    // Refresh session cookie to extend lifetime
    if (sessionId) {
      response.cookies.set('db-session', sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 24 * 60 * 60 // 24 hours in seconds
      });
    }

    return response;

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
