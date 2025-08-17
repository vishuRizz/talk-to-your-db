import OpenAI from 'openai';

export type AIProvider = 'openai' | 'mistral';

export interface AIResponse {
  sql: string;
  explanation: string;
  confidence: number;
  provider: AIProvider;
}

export interface AIConfig {
  provider: AIProvider;
  openaiApiKey?: string;
  mistralApiKey?: string;
}

// OpenAI Client
const createOpenAIClient = (apiKey: string) => {
  return new OpenAI({
    apiKey: apiKey,
  });
};

// Mistral API Client (using fetch since Mistral doesn't have an official Node.js SDK)
const createMistralClient = (apiKey: string) => {
  return {
    chat: {
      completions: {
        create: async (params: any) => {
          const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(params),
          });

          if (!response.ok) {
            throw new Error(`Mistral API error: ${response.status} ${response.statusText}`);
          }

          return response.json();
        },
      },
    },
  };
};

export async function generateSQLWithAI(
  question: string,
  tables: any[],
  tableColumns: Record<string, any[]>,
  config: AIConfig
): Promise<AIResponse> {
  const { provider, openaiApiKey, mistralApiKey } = config;

  if (provider === 'openai' && !openaiApiKey) {
    throw new Error('OpenAI API key is required');
  }

  if (provider === 'mistral' && !mistralApiKey) {
    throw new Error('Mistral API key is required');
  }

  // Prepare the context with table schemas
  const schemaContext = tables.map(table => {
    const columns = tableColumns[`${table.table_schema}.${table.table_name}`] || [];
    const columnInfo = columns.map((col: any) => 
      `${col.column_name} (${col.data_type})`
    ).join(', ');
    
    return `Table: ${table.table_name} (${table.table_schema})
Columns: ${columnInfo}
Description: ${table.description || 'No description available'}`;
  }).join('\n\n');

  const prompt = `You are a SQL expert. Given the following database schema and a question, generate a safe SELECT query.

Database Schema:
${schemaContext}

Question: "${question}"

Requirements:
1. Generate ONLY a SELECT query (no INSERT, UPDATE, DELETE, DROP, etc.)
2. Use proper SQL syntax
3. Include comments explaining your logic
4. Be specific about table and column names
5. If the question is unclear, ask for clarification

Generate the SQL query:`;

  try {
    if (provider === 'openai') {
      const openai = createOpenAIClient(openaiApiKey!);
      const completion = await openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a SQL expert. Generate only SELECT queries with explanations.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 500,
      });

      const response = completion.choices[0]?.message?.content || '';
      const sql = extractSQLFromResponse(response);
      
      return {
        sql,
        explanation: response.replace(sql, '').trim(),
        confidence: 0.9,
        provider: 'openai'
      };
    } else if (provider === 'mistral') {
      const mistral = createMistralClient(mistralApiKey!);
      const completion = await mistral.chat.completions.create({
        model: 'mistral-medium',
        messages: [
          {
            role: 'system',
            content: 'You are a SQL expert. Generate only SELECT queries with explanations.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 500,
      });

      const response = completion.choices[0]?.message?.content || '';
      const sql = extractSQLFromResponse(response);
      
      return {
        sql,
        explanation: response.replace(sql, '').trim(),
        confidence: 0.9,
        provider: 'mistral'
      };
    }

    throw new Error(`Unsupported AI provider: ${provider}`);
  } catch (error) {
    console.error(`AI API error (${provider}):`, error);
    throw new Error(`Failed to generate SQL with ${provider}: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

function extractSQLFromResponse(response: string): string {
  // Try to extract SQL from code blocks
  const codeBlockMatch = response.match(/```sql\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch) {
    return codeBlockMatch[1].trim();
  }

  // Try to extract SQL from backticks
  const backtickMatch = response.match(/`([\s\S]*?)`/);
  if (backtickMatch) {
    return backtickMatch[1].trim();
  }

  // Look for SELECT statement
  const selectMatch = response.match(/SELECT[\s\S]*?;/i);
  if (selectMatch) {
    return selectMatch[0].trim();
  }

  // If no SQL found, return the entire response
  return response.trim();
}

export function validateGeneratedSQL(sql: string): boolean {
  const trimmedSql = sql.trim().toLowerCase();
  
  console.log('🔍 AI Providers - Validating SQL:', trimmedSql);
  
  // Must start with SELECT
  if (!trimmedSql.startsWith('select')) {
    console.log('❌ AI Providers - SQL validation failed: Not a SELECT query');
    return false;
  }

  // Block dangerous keywords (only the most dangerous ones)
  const dangerousKeywords = ['drop', 'delete', 'insert', 'update', 'create', 'alter', 'truncate', 'exec', 'execute'];
  
  for (const keyword of dangerousKeywords) {
    if (trimmedSql.includes(keyword)) {
      console.log(`❌ AI Providers - SQL validation failed: Contains dangerous keyword '${keyword}'`);
      return false;
    }
  }

  console.log('✅ AI Providers - SQL validation passed');
  return true;
}
