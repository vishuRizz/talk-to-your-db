import { Pool, PoolClient } from 'pg';
import { DatabaseConnection, QueryResult, TableInfo, ColumnInfo } from '../types/database';
import { createSession, getSession, deleteSession } from './session';

/**
 * Parse PostgreSQL connection string into connection object
 * Supports both standard and URL formats
 */
export function parseConnectionString(connectionString: string): DatabaseConnection {
  try {
    // Handle URL format (postgresql://user:password@host:port/database)
    if (connectionString.startsWith('postgresql://') || connectionString.startsWith('postgres://')) {
      const url = new URL(connectionString);
      const sslMode = url.searchParams.get('sslmode');
      
      // Determine SSL configuration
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
    }

    // Handle standard format (host=localhost port=5432 dbname=mydb user=myuser password=mypass)
    const params = new URLSearchParams(connectionString);
    const sslMode = params.get('sslmode');
    
    let ssl: boolean | { rejectUnauthorized: boolean } = false;
    if (sslMode === 'require' || sslMode === 'prefer') {
      ssl = { rejectUnauthorized: false };
    } else if (params.get('host')?.includes('supabase.com') || 
               params.get('host')?.includes('railway.app') || 
               params.get('host')?.includes('heroku.com') ||
               params.get('host')?.includes('aws-0-')) {
      // Auto-enable SSL for known cloud providers
      ssl = { rejectUnauthorized: false };
    }

    return {
      host: params.get('host') || 'localhost',
      port: parseInt(params.get('port') || '5432'),
      database: params.get('dbname') || params.get('database') || '',
      user: params.get('user') || '',
      password: params.get('password') || '',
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

    // Test connection
    const client = await connectionPool.connect();
    await client.query('SELECT 1');
    client.release();

    // Store in session
    createSession(sessionId, connectionString, connectionPool);
  } catch (error) {
    throw new Error(`Failed to initialize database connection: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Check if database is connected for a session
 */
export function isConnected(sessionId: string): boolean {
  return getSession(sessionId) !== null;
}

/**
 * Get database client from pool for a session
 */
export async function getClient(sessionId: string): Promise<PoolClient> {
  const session = getSession(sessionId);
  if (!session) {
    throw new Error('Database connection not initialized');
  }
  return await session.connectionPool.connect();
}

/**
 * Execute SQL query safely
 */
export async function executeQuery(sql: string, params: unknown[] = [], sessionId: string): Promise<QueryResult> {
  const startTime = Date.now();
  const client = await getClient(sessionId);
  
  try {
    // Basic SQL injection prevention - only allow SELECT queries
    const trimmedSql = sql.trim().toLowerCase();
    if (!trimmedSql.startsWith('select ')) {
      throw new Error('Only SELECT queries are allowed for security reasons');
    }

    const result = await client.query(sql, params);
    const executionTime = Date.now() - startTime;

    return {
      columns: result.fields.map(field => field.name),
      rows: result.rows,
      rowCount: result.rowCount || 0,
      executionTime
    };
  } catch (error) {
    throw new Error(`Query execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  } finally {
    client.release();
  }
}

/**
 * Get list of all tables with their schemas
 */
export async function getTables(sessionId: string): Promise<TableInfo[]> {
  const sql = `
    SELECT 
      t.table_name,
      t.table_schema,
      COUNT(c.column_name) as column_count,
      COALESCE(pg_total_relation_size(quote_ident(t.table_schema)||'.'||quote_ident(t.table_name)), 0) as row_count
    FROM information_schema.tables t
    LEFT JOIN information_schema.columns c 
      ON t.table_name = c.table_name 
      AND t.table_schema = c.table_schema
    WHERE t.table_schema NOT IN ('information_schema', 'pg_catalog')
      AND t.table_type = 'BASE TABLE'
    GROUP BY t.table_name, t.table_schema
    ORDER BY t.table_schema, t.table_name
  `;

  const result = await executeQuery(sql, [], sessionId);
  return result.rows.map(row => ({
    table_name: row.table_name as string,
    table_schema: row.table_schema as string,
    column_count: parseInt(row.column_count as string),
    row_count: parseInt(row.row_count as string)
  }));
}

/**
 * Get column information for a specific table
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
  return result.rows.map(row => ({
    column_name: row.column_name as string,
    data_type: row.data_type as string,
    is_nullable: row.is_nullable as string,
    column_default: row.column_default as string | null,
    character_maximum_length: (row.character_maximum_length as number | null) ?? null
  }));
}

/**
 * Get sample data from a table
 */
export async function getTableData(schema: string, tableName: string, limit: number = 100, sessionId: string): Promise<QueryResult> {
  const sql = `SELECT * FROM ${schema}.${tableName} LIMIT $1`;
  return await executeQuery(sql, [limit], sessionId);
}

/**
 * Close database connection pool for a session
 */
export async function closeConnection(sessionId: string): Promise<void> {
  deleteSession(sessionId);
}
