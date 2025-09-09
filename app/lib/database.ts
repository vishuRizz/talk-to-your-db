import { Pool, PoolClient } from 'pg';
import { DatabaseConnection, QueryResult, TableInfo, ColumnInfo } from '../types/database';
import { createSession, getSession, deleteSession, isSessionValid, refreshSession } from './session';

/**
 * Parse PostgreSQL connection string
 */
export function parseConnectionString(connectionString: string): DatabaseConnection {
  try {
    const url = new URL(connectionString);
    const params = url.searchParams;
    
    // Handle SSL configuration
    const sslMode = params.get('sslmode');
    
    let ssl: boolean | { rejectUnauthorized: boolean } = false;
    if (sslMode === 'require' || sslMode === 'prefer') {
      ssl = { rejectUnauthorized: false };
    } else if (url.hostname.includes('supabase.com') || 
               url.hostname.includes('railway.app') || 
               url.hostname.includes('heroku.com') ||
               url.hostname.includes('aws-0-')) {
      // Auto-enable SSL for known cloud providers
      ssl = { rejectUnauthorized: false };
    }

    return {
      host: url.hostname,
      port: parseInt(url.port) || 5432,
      database: url.pathname.slice(1), // Remove leading slash
      user: url.username,
      password: url.password,
      ssl
    };
  } catch (error) {
    throw new Error('Invalid connection string format');
  }
}

/**
 * Validate connection string format and test connection
 */
export async function validateConnection(connectionString: string): Promise<boolean> {
  try {
    const config = parseConnectionString(connectionString);
    
    // Validate required fields
    if (!config.host || !config.database || !config.user || !config.password) {
      throw new Error('Missing required connection parameters');
    }

    console.log('Testing connection with config:', {
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.user,
      ssl: config.ssl
    });

    // Test connection
    const testPool = new Pool({
      ...config,
      max: 1,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 10000
    });

    const client = await testPool.connect();
    await client.query('SELECT 1');
    client.release();
    await testPool.end();

    return true;
  } catch (error) {
    console.error('Connection validation failed:', error);
    return false;
  }
}

/**
 * Initialize database connection pool
 */
export async function initializeConnection(connectionString: string, sessionId: string): Promise<void> {
  try {
    console.log(`Initializing connection for session: ${sessionId}`);
    const config = parseConnectionString(connectionString);
    
    console.log('Initializing connection pool with config:', {
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.user,
      ssl: config.ssl
    });

    // Create new pool with SSL support for cloud databases
    const connectionPool = new Pool({
      ...config,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      ssl: config.ssl || false
    });

    console.log(`Testing connection for session: ${sessionId}`);
    // Test connection
    const client = await connectionPool.connect();
    await client.query('SELECT 1');
    client.release();
    console.log(`Connection test successful for session: ${sessionId}`);

    // Store in session
    console.log(`Storing connection in session: ${sessionId}`);
    createSession(sessionId, connectionPool, null, connectionString, 'postgresql');
    console.log(`Connection initialization completed for session: ${sessionId}`);
  } catch (error) {
    console.error(`Connection initialization failed for session ${sessionId}:`, error);
    throw new Error(`Failed to initialize database connection: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Check if database is connected
 */
export function isConnected(sessionId: string): boolean {
  const session = getSession(sessionId);
  if (!session) {
    return false;
  }
  
  // For MongoDB, we just need to check if the session exists
  // For PostgreSQL, we need to check if the connection pool exists
  if (session.databaseType === 'mongodb') {
    return session.mongoClient !== undefined;
  } else {
    return session.connectionPool !== undefined;
  }
}

/**
 * Get database client
 */
export async function getClient(sessionId: string): Promise<PoolClient> {
  // Refresh session activity
  refreshSession(sessionId);
  
  const session = getSession(sessionId);
  if (!session || !session.connectionPool) {
    throw new Error('PostgreSQL connection not initialized or session expired');
  }
  
  try {
    return await session.connectionPool.connect();
  } catch (error) {
    console.error('Error getting database client:', error);
    // Don't clear the session on connection errors, just throw the error
    throw new Error(`Database connection error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Execute SQL query
 */
export async function executeQuery(sql: string, params: unknown[] = [], sessionId: string): Promise<QueryResult> {
  const startTime = Date.now();
  let client: PoolClient | null = null;
  
  try {
    // Refresh session activity before query
    refreshSession(sessionId);
    
    client = await getClient(sessionId);
    const result = await client.query(sql, params);
    const executionTime = Date.now() - startTime;
    
    return {
      columns: result.fields.map(field => field.name),
      rows: result.rows,
      rowCount: result.rowCount || 0,
      executionTime
    };
  } catch (error) {
    console.error('Query execution error:', error);
    throw error;
  } finally {
    if (client) {
      try {
        client.release();
      } catch (releaseError) {
        console.error('Error releasing client:', releaseError);
      }
    }
  }
}

/**
 * Get all tables in the database
 */
export async function getTables(sessionId: string): Promise<TableInfo[]> {
  const sql = `
    SELECT 
      t.table_name,
      t.table_schema,
      COUNT(c.column_name) as column_count,
      COALESCE(pg_total_relation_size(quote_ident(t.table_schema)||'.'||quote_ident(t.table_name)), 0) as table_size
    FROM information_schema.tables t
    LEFT JOIN information_schema.columns c 
      ON t.table_name = c.table_name 
      AND t.table_schema = c.table_schema
    WHERE t.table_schema NOT IN ('information_schema', 'pg_catalog')
    GROUP BY t.table_name, t.table_schema
    ORDER BY t.table_schema, t.table_name
  `;
  
  const result = await executeQuery(sql, [], sessionId);
  
  // Get row counts for each table
  const tablesWithRowCounts = await Promise.all(
    result.rows.map(async (row: any) => {
      try {
        const countSql = `SELECT COUNT(*) as row_count FROM ${row.table_schema}.${row.table_name}`;
        const countResult = await executeQuery(countSql, [], sessionId);
        return {
          table_name: row.table_name as string,
          table_schema: row.table_schema as string,
          column_count: parseInt(row.column_count as string),
          row_count: parseInt(countResult.rows[0].row_count as string)
        };
      } catch (error) {
        console.error(`Failed to get row count for ${row.table_schema}.${row.table_name}:`, error);
        return {
          table_name: row.table_name as string,
          table_schema: row.table_schema as string,
          column_count: parseInt(row.column_count as string),
          row_count: 0
        };
      }
    })
  );
  
  return tablesWithRowCounts;
}

/**
 * Get columns for a specific table
 */
export async function getTableColumns(schema: string, tableName: string, sessionId: string): Promise<ColumnInfo[]> {
  const sql = `
    SELECT 
      column_name,
      data_type,
      is_nullable,
      column_default,
      character_maximum_length
    FROM information_schema.columns
    WHERE table_schema = $1 AND table_name = $2
    ORDER BY ordinal_position
  `;
  
  const result = await executeQuery(sql, [schema, tableName], sessionId);
  
  return result.rows.map((row: any) => ({
    column_name: row.column_name,
    data_type: row.data_type,
    is_nullable: row.is_nullable,
    column_default: row.column_default,
    character_maximum_length: row.character_maximum_length as number | null
  }));
}

/**
 * Get table data with limit
 */
export async function getTableData(schema: string, tableName: string, limit: number = 100, sessionId: string): Promise<QueryResult> {
  const sql = `SELECT * FROM ${schema}.${tableName} LIMIT $1`;
  return await executeQuery(sql, [limit], sessionId);
}

/**
 * Close database connection
 */
export async function closeConnection(sessionId: string): Promise<void> {
  deleteSession(sessionId);
}
