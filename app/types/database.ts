// Database connection and query types
export interface DatabaseConnection {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl?: boolean | { rejectUnauthorized: boolean };
}

export interface TableInfo {
  table_name: string;
  table_schema: string;
  column_count: number;
  row_count: number;
}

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
