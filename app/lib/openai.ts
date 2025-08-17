import OpenAI from 'openai';
import { AIChatResponse, TableInfo, ColumnInfo } from '../types/database';

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Generate SQL query from natural language using OpenAI
 */
export async function generateSQLFromQuestion(
  question: string,
  tables: TableInfo[],
  tableColumns: Record<string, ColumnInfo[]>
): Promise<AIChatResponse> {
  try {
    // Build context about available tables and columns
    const tableContext = tables.map(table => {
      const columns = tableColumns[`${table.table_schema}.${table.table_name}`] || [];
      const columnInfo = columns.map(col => 
        `${col.column_name} (${col.data_type}${col.is_nullable === 'NO' ? ', NOT NULL' : ''})`
      ).join(', ');
      
      return `Table: ${table.table_schema}.${table.table_name}
Columns: ${columnInfo}
Row count: ${table.row_count}`;
    }).join('\n\n');

    const prompt = `You are a SQL expert. Given the following database schema and a user question, generate a PostgreSQL SELECT query.

Database Schema:
${tableContext}

User Question: "${question}"

Instructions:
1. Generate ONLY a valid PostgreSQL SELECT query
2. Use proper table and column names from the schema
3. Include appropriate JOINs if needed
4. Add LIMIT 100 if the query might return many rows
5. Use proper SQL syntax and formatting

SQL Query:`;

    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: "You are a SQL expert. Generate only valid PostgreSQL SELECT queries based on the provided schema and user questions. Do not include any explanations in your response, only the SQL query."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.1,
      max_tokens: 500
    });

    const sql = completion.choices[0]?.message?.content?.trim();
    
    if (!sql) {
      throw new Error('Failed to generate SQL query');
    }

    // Generate explanation
    const explanationPrompt = `Explain this SQL query in simple terms:

Query: ${sql}

Question: "${question}"

Provide a brief explanation of what this query does:`;

    const explanationCompletion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "user",
          content: explanationPrompt
        }
      ],
      temperature: 0.3,
      max_tokens: 200
    });

    const explanation = explanationCompletion.choices[0]?.message?.content?.trim() || 'No explanation available';

    return {
      sql,
      explanation,
      confidence: 0.9 // High confidence for GPT-3.5-turbo
    };

  } catch (error) {
    console.error('OpenAI API error:', error);
    throw new Error(`Failed to generate SQL: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Validate if the generated SQL is safe to execute
 */
export function validateGeneratedSQL(sql: string): boolean {
  const trimmedSql = sql.trim().toLowerCase();
  
  console.log('🔍 Validating SQL:', trimmedSql);
  
  // Only allow SELECT queries
  if (!trimmedSql.startsWith('select ')) {
    console.log('❌ SQL validation failed: Not a SELECT query');
    return false;
  }

  // Block potentially dangerous keywords (only the most dangerous ones)
  const dangerousKeywords = [
    'drop', 'delete', 'update', 'insert', 'create', 'alter', 'truncate',
    'grant', 'revoke', 'execute', 'copy', 'backup', 'restore'
  ];

  for (const keyword of dangerousKeywords) {
    if (trimmedSql.includes(keyword)) {
      console.log(`❌ SQL validation failed: Contains dangerous keyword '${keyword}'`);
      return false;
    }
  }

  console.log('✅ SQL validation passed');
  return true;
}
