import { MongoClient, Db } from 'mongodb';
import { DatabaseConnection, QueryResult, TableInfo, ColumnInfo } from '../types/database';

/**
 * Parse MongoDB connection string
 */
export function parseMongoConnectionString(connectionString: string): DatabaseConnection {
  try {
    const url = new URL(connectionString);
    
    return {
      host: url.hostname,
      port: parseInt(url.port) || 27017,
      database: url.pathname.slice(1), // Remove leading slash
      user: url.username,
      password: url.password,
      ssl: false, // MongoDB handles SSL differently
      type: 'mongodb'
    };
  } catch (error) {
    throw new Error('Invalid MongoDB connection string format');
  }
}

/**
 * Validate and suggest fixes for MongoDB connection string
 */
export function validateMongoConnectionString(connectionString: string): {
  isValid: boolean;
  suggestions: string[];
  error?: string;
} {
  const suggestions: string[] = [];
  let error: string | undefined;

  try {
    // Basic format validation
    if (!connectionString.startsWith('mongodb://') && !connectionString.startsWith('mongodb+srv://')) {
      return {
        isValid: false,
        suggestions: [
          'Connection string must start with mongodb:// or mongodb+srv://',
          'Example: mongodb+srv://username:password@cluster.mongodb.net/'
        ],
        error: 'Invalid protocol'
      };
    }

    // Check for common issues
    if (connectionString.includes('cluster-main.nd18g.mongodb.net')) {
      suggestions.push('⚠️  The cluster name "cluster-main" might be incorrect');
      suggestions.push('💡 Check your MongoDB Atlas dashboard for the correct cluster name');
      suggestions.push('💡 Cluster names are usually like: "Cluster0", "my-cluster", etc.');
    }

    // Check if it's an SRV connection string
    if (connectionString.startsWith('mongodb+srv://')) {
      suggestions.push('🔍 SRV connection detected - if DNS resolution fails, try the direct connection string');
      suggestions.push('💡 Get the direct connection string from MongoDB Atlas Connect button');
    }

    // Check for missing credentials
    if (connectionString.includes('@') && !connectionString.includes('://') || 
        connectionString.includes('://') && !connectionString.includes('@')) {
      suggestions.push('⚠️  Make sure to include username and password in the connection string');
      suggestions.push('💡 Format: mongodb+srv://username:password@cluster.mongodb.net/');
    }

    return {
      isValid: true,
      suggestions
    };

  } catch (err) {
    error = err instanceof Error ? err.message : 'Unknown validation error';
    return {
      isValid: false,
      suggestions: [
        'Check the connection string format',
        'Make sure it starts with mongodb:// or mongodb+srv://',
        'Verify username, password, and cluster name are correct'
      ],
      error
    };
  }
}

/**
 * Validate MongoDB connection string and test connection
 */
export async function validateMongoConnection(connectionString: string): Promise<boolean> {
  try {
    console.log('🔍 Validating MongoDB connection string:', connectionString.substring(0, 20) + '...');
    
    // First, validate the connection string format
    const validation = validateMongoConnectionString(connectionString);
    if (!validation.isValid) {
      console.error('❌ Connection string validation failed:', validation.error);
      console.error('💡 Suggestions:');
      validation.suggestions.forEach(suggestion => console.error('   ', suggestion));
      return false;
    }
    
    // Show suggestions if any
    if (validation.suggestions.length > 0) {
      console.log('💡 Connection string suggestions:');
      validation.suggestions.forEach(suggestion => console.log('   ', suggestion));
    }
    
    // Parse the connection string to extract database name
    let dbName = 'test'; // Default database name
    let hostname = 'localhost';
    let port = '27017';
    
    try {
      const url = new URL(connectionString);
      hostname = url.hostname;
      port = url.port || '27017';
      
      // Handle database name extraction - support URIs without database names
      const pathname = url.pathname;
      if (pathname && pathname.length > 1) {
        dbName = pathname.slice(1); // Remove leading slash
      } else {
        // No database specified in URI, we'll use 'admin' for connection testing
        dbName = 'admin';
      }
    } catch (urlError) {
      console.log('⚠️ Could not parse as URL, using default values');
      // If URL parsing fails, we'll still try to connect with defaults
    }
    
    console.log('📊 Database name:', dbName);
    console.log('🌐 Host:', hostname);
    console.log('🔌 Port:', port);
    
    const client = new MongoClient(connectionString, {
      serverSelectionTimeoutMS: 30000, // Increased timeout
      connectTimeoutMS: 30000,
      socketTimeoutMS: 30000,
      maxPoolSize: 1,
      minPoolSize: 0,
      retryWrites: true,
      w: 'majority',
      // Add DNS resolution options for better debugging
      directConnection: false,
      retryReads: true,
      // Add more detailed error information
      monitorCommands: true
    });

    console.log('🔗 Attempting to connect to MongoDB...');
    await client.connect();
    console.log('✅ MongoDB client connected successfully');
    
    console.log('🏓 Testing ping...');
    await client.db().admin().ping();
    console.log('✅ MongoDB ping successful');
    
    // Test database access - use admin database for testing if no specific database
    console.log('📊 Testing database access...');
    const testDb = client.db(dbName);
    const collections = await testDb.listCollections().toArray();
    console.log('✅ Database access successful, collections found:', collections.length);
    
    // If no database was specified in URI, list available databases
    if (dbName === 'admin') {
      console.log('📋 Listing available databases...');
      const adminDb = client.db().admin();
      const dbList = await adminDb.listDatabases();
      console.log('📋 Available databases:', dbList.databases.map(db => db.name));
    }
    
    await client.close();
    console.log('✅ MongoDB connection validation completed successfully');
    
    return true;
  } catch (error) {
    console.error('❌ MongoDB connection validation failed:', error);
    if (error instanceof Error) {
      console.error('❌ Error details:', {
        name: error.name,
        message: error.message,
        code: (error as any).code,
        errno: (error as any).errno,
        syscall: (error as any).syscall,
        hostname: (error as any).hostname
      });
      
      // Provide specific guidance based on error type
      if (error.message.includes('ENOTFOUND') && error.message.includes('_mongodb._tcp')) {
        console.error('🔍 DNS Resolution Issue Detected:');
        console.error('   • The SRV record for your MongoDB Atlas cluster cannot be resolved');
        console.error('   • This could be due to:');
        console.error('     - Incorrect cluster name in the connection string');
        console.error('     - Network/DNS issues');
        console.error('     - Firewall blocking DNS queries');
        console.error('   • Try using the direct connection string instead of SRV');
        console.error('   • Example: mongodb://username:password@cluster-shard-00-00.xxxxx.mongodb.net:27017,cluster-shard-00-01.xxxxx.mongodb.net:27017,cluster-shard-00-02.xxxxx.mongodb.net:27017/database?ssl=true&replicaSet=atlas-xxxxx-shard-0&authSource=admin&retryWrites=true&w=majority');
      } else if (error.message.includes('ENOTFOUND')) {
        console.error('🔍 DNS Resolution Issue:');
        console.error('   • Cannot resolve the hostname');
        console.error('   • Check your internet connection and DNS settings');
      } else if (error.message.includes('ECONNREFUSED')) {
        console.error('🔍 Connection Refused:');
        console.error('   • The MongoDB server is not accepting connections');
        console.error('   • Check if the server is running and accessible');
      } else if (error.message.includes('ETIMEDOUT')) {
        console.error('🔍 Connection Timeout:');
        console.error('   • The connection attempt timed out');
        console.error('   • Check your network connection and firewall settings');
      }
    }
    return false;
  }
}

/**
 * Initialize MongoDB connection
 */
export async function initializeMongoConnection(connectionString: string, sessionId: string): Promise<void> {
  try {
    console.log(`Initializing MongoDB connection for session: ${sessionId}`);
    
    // Parse the connection string to extract database name
    let dbName = 'test'; // Default database name
    let hostname = 'localhost';
    let port = '27017';
    
    try {
      const url = new URL(connectionString);
      hostname = url.hostname;
      port = url.port || '27017';
      
      // Handle database name extraction - support URIs without database names
      const pathname = url.pathname;
      if (pathname && pathname.length > 1) {
        dbName = pathname.slice(1); // Remove leading slash
      } else {
        // No database specified in URI, we'll use 'admin' for connection testing
        dbName = 'admin';
      }
    } catch (urlError) {
      console.log('⚠️ Could not parse as URL, using default values');
      // If URL parsing fails, we'll still try to connect with defaults
    }
    
    console.log('📊 Database name:', dbName);
    console.log('🌐 Host:', hostname);
    console.log('🔌 Port:', port);
    
    // Check if there's an existing session and close it first
    const { getSession } = await import('./session');
    const existingSession = getSession(sessionId);
    if (existingSession && existingSession.mongoClient) {
      console.log(`Closing existing MongoDB connection for session: ${sessionId}`);
      try {
        await existingSession.mongoClient.close();
      } catch (error) {
        console.log('Error closing existing connection:', error);
      }
    }
    
    // Create a single client with conservative settings to avoid pool issues
    const client = new MongoClient(connectionString, {
      serverSelectionTimeoutMS: 30000,
      connectTimeoutMS: 30000,
      socketTimeoutMS: 30000,
      maxPoolSize: 1, // Single connection
      minPoolSize: 0,
      retryWrites: false, // Disable retry writes to reduce complexity
      w: 1, // Use simple write concern
      maxIdleTimeMS: 30000,
      waitQueueTimeoutMS: 30000,
      maxConnecting: 1,
      directConnection: false, // Allow connection to replica set
      readPreference: 'primary'
    });

    // Single connection attempt with all validation
    console.log(`🔗 Connecting to MongoDB for session: ${sessionId}`);
    console.log(`🔗 Connection string (masked): ${connectionString.replace(/\/\/[^:]+:[^@]+@/, '//***:***@')}`);
    
    try {
      await client.connect();
      console.log('✅ MongoDB client connected successfully');
    } catch (connectError) {
      console.error('❌ MongoDB connection failed:', connectError);
      throw connectError;
    }
    
    // Quick validation
    try {
      await client.db().admin().ping();
      console.log('✅ MongoDB ping successful');
    } catch (pingError) {
      console.error('❌ MongoDB ping failed:', pingError);
      throw pingError;
    }
    
    // Test database access
    try {
      const db = client.db(dbName);
      const collections = await db.listCollections().toArray();
      console.log('✅ Database access successful, collections found:', collections.length);
      
      // If no database was specified in URI, list available databases
      if (dbName === 'admin') {
        console.log('📋 Listing available databases...');
        const adminDb = client.db().admin();
        const dbList = await adminDb.listDatabases();
        console.log('📋 Available databases:', dbList.databases.map(db => db.name));
      }
    } catch (dbError) {
      console.error('❌ Database access failed:', dbError);
      throw dbError;
    }
    
    // Store in session immediately after successful connection
    console.log(`Storing MongoDB connection in session: ${sessionId}`);
    const { createSession } = await import('./session');
    createSession(sessionId, null, client, connectionString, 'mongodb');
    
    console.log(`MongoDB connection initialization completed for session: ${sessionId}`);
  } catch (error) {
    console.error(`MongoDB connection initialization failed for session ${sessionId}:`, error);
    if (error instanceof Error) {
      console.error('❌ Error details:', {
        name: error.name,
        message: error.message,
        code: (error as any).code
      });
    }
    throw new Error(`Failed to initialize MongoDB connection: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Get MongoDB client
 */
export async function getMongoClient(sessionId: string): Promise<MongoClient> {
  const { getSession } = await import('./session');
  const session = getSession(sessionId);
  
  if (!session || !session.mongoClient) {
    throw new Error('MongoDB connection not initialized or session expired');
  }
  
  return session.mongoClient;
}

/**
 * Execute MongoDB query
 */
export async function executeMongoQuery(query: string, sessionId: string): Promise<QueryResult> {
  const startTime = Date.now();
  
  try {
    console.log('🔍 Executing MongoDB query:', query);
    
    const client = await getMongoClient(sessionId);
    const db = client.db();
    
    // Parse the query to extract collection name and find criteria
    // For now, we'll support basic find operations
    // Example: "db.collection_name.find({})" or "collection_name.find({})"
    
    let collectionName = 'test'; // default
    let findCriteria = {};
    let limit = 100;
    
    // Simple parsing for common MongoDB query patterns
    const collectionMatch = query.match(/(?:db\.)?(\w+)\.find/);
    if (collectionMatch) {
      collectionName = collectionMatch[1];
    }
    
    // Extract find criteria if present
    const findMatch = query.match(/\.find\((\{[^}]*\})\)/);
    if (findMatch) {
      try {
        findCriteria = JSON.parse(findMatch[1]);
      } catch (e) {
        console.log('Could not parse find criteria, using empty object');
      }
    }
    
    // Extract limit if present
    const limitMatch = query.match(/\.limit\((\d+)\)/);
    if (limitMatch) {
      limit = parseInt(limitMatch[1]);
    }
    
    console.log(`📊 Executing: collection=${collectionName}, criteria=${JSON.stringify(findCriteria)}, limit=${limit}`);
    
    const collection = db.collection(collectionName);
    const result = await collection.find(findCriteria).limit(limit).toArray();
    
    const executionTime = Date.now() - startTime;
    
    console.log(`✅ MongoDB query executed successfully, returned ${result.length} documents`);
    
    return {
      columns: result.length > 0 ? Object.keys(result[0]) : [],
      rows: result,
      rowCount: result.length,
      executionTime
    };
  } catch (error) {
    console.error('MongoDB query execution error:', error);
    throw error;
  }
}

/**
 * Get available databases in MongoDB
 */
export async function getMongoDatabases(sessionId: string): Promise<string[]> {
  try {
    const client = await getMongoClient(sessionId);
    const adminDb = client.db().admin();
    const dbList = await adminDb.listDatabases();
    
    return dbList.databases.map(db => db.name);
  } catch (error) {
    console.error('Error getting MongoDB databases:', error);
    throw error;
  }
}

/**
 * Get all collections in MongoDB database
 */
export async function getMongoCollections(sessionId: string, databaseName?: string): Promise<TableInfo[]> {
  try {
    const client = await getMongoClient(sessionId);
    const db = databaseName ? client.db(databaseName) : client.db();
    
    const collections = await db.listCollections().toArray();
    
    return collections.map(collection => ({
      table_name: collection.name,
      table_schema: databaseName || 'default',
      row_count: 0, // MongoDB doesn't provide this easily
      column_count: 0, // MongoDB is schema-less
      table_size: 0,
      description: collection.type || 'collection',
      is_user_table: true
    }));
  } catch (error) {
    console.error('Error getting MongoDB collections:', error);
    throw error;
  }
}

/**
 * Get collection structure (sample documents)
 */
export async function getMongoCollectionStructure(collectionName: string, sessionId: string): Promise<ColumnInfo[]> {
  try {
    const client = await getMongoClient(sessionId);
    const db = client.db();
    
    const sample = await db.collection(collectionName).findOne({});
    
    if (!sample) {
      return [];
    }
    
    // Convert MongoDB document to column info
    return Object.keys(sample).map(key => ({
      column_name: key,
      data_type: typeof sample[key],
      is_nullable: 'YES', // MongoDB is flexible
      column_default: null,
      character_maximum_length: null,
      description: `Field: ${key}`
    }));
  } catch (error) {
    console.error('Error getting MongoDB collection structure:', error);
    throw error;
  }
}

/**
 * Close MongoDB connection
 */
export async function closeMongoConnection(sessionId: string): Promise<void> {
  try {
    const client = await getMongoClient(sessionId);
    await client.close();
    console.log(`MongoDB connection closed for session: ${sessionId}`);
  } catch (error) {
    console.error('Error closing MongoDB connection:', error);
  }
}
