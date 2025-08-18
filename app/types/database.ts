// Database types
export type DatabaseType = 'postgresql' | 'mongodb';

// Database connection and query types
export interface DatabaseConnection {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl?: boolean | { rejectUnauthorized: boolean };
  type?: DatabaseType;
}

export interface TableInfo {
  table_name: string;
  table_schema: string;
  column_count: number;
  row_count: number;
  category?: TableCategory;
  description?: string;
  is_user_table?: boolean;
}

export type TableCategory = 
  | 'user_data'           // Your actual application data
  | 'auth_system'         // Supabase auth tables
  | 'storage_system'      // Supabase storage tables
  | 'realtime_system'     // Supabase realtime tables
  | 'migration_system'    // Database migration tables
  | 'system'              // Other system tables
  | 'unknown';            // Uncategorized

export interface ColumnInfo {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
  character_maximum_length: number | null;
}

export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  executionTime: number;
}

export interface AIChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export interface AIChatResponse {
  sql: string;
  explanation: string;
  confidence: number;
}

// Error types
export interface DatabaseError {
  code: string;
  message: string;
  detail?: string;
}

export interface ValidationError {
  field: string;
  message: string;
}
