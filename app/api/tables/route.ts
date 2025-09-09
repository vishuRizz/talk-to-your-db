import { NextRequest, NextResponse } from 'next/server';
import { getTables, getTableColumns, isConnected } from '../../lib/database';
import { getMongoCollections, getMongoCollectionStructure } from '../../lib/mongodb';
import { categorizeTables } from '../../lib/table-categorizer';
import { ColumnInfo } from '../../types/database';
import { validateApiSession } from '../../lib/server-session-middleware';

export async function GET(request: NextRequest) {
  try {
    // Validate session using middleware
    const sessionValidation = await validateApiSession();
    
    if (!sessionValidation.valid) {
      console.log('Tables API - No valid session found:', sessionValidation.error);
      return NextResponse.json(
        { error: 'Database not connected. Please connect to a database first.' },
        { status: 401 }
      );
    }

    const sessionId = sessionValidation.sessionId!;
    console.log('Tables API - Loading tables for session:', sessionId);
    
    // Check if connection is still valid
    if (!isConnected(sessionId)) {
      return NextResponse.json(
        { error: 'Database connection lost. Please reconnect.' },
        { status: 401 }
      );
    }
    
    let tables;
    let tableColumns: Record<string, ColumnInfo[]> = {};
    
    // Get session to determine database type
    const { getSession } = await import('../../lib/session');
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 401 }
      );
    }
    
    if (session.databaseType === 'mongodb') {
      console.log('Tables API - Loading MongoDB collections');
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
      console.log('Tables API - Loading PostgreSQL tables');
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
    
    const categorizedTables = categorizeTables(tables);

    // Group tables by category
    const tablesByCategory = categorizedTables.reduce((acc, table) => {
      const category = table.category || 'unknown';
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(table);
      return acc;
    }, {} as Record<string, typeof categorizedTables>);

    // Calculate summary statistics
    const summary = {
      totalTables: categorizedTables.length,
      userTables: categorizedTables.filter(t => t.is_user_table).length,
      systemTables: categorizedTables.filter(t => !t.is_user_table).length,
      totalRows: categorizedTables.reduce((sum, t) => sum + t.row_count, 0),
      categories: Object.entries(tablesByCategory).map(([category, tables]) => ({
        category,
        count: tables.length,
        tables
      }))
    };

    const response = NextResponse.json({
      tables: categorizedTables,
      tableColumns,
      tablesByCategory,
      summary
    });

    // Refresh session cookie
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
    console.error('Tables API error:', error);
    return NextResponse.json(
      { error: 'Failed to load tables' },
      { status: 500 }
    );
  }
}
