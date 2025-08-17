'use client';

import { useState, useMemo } from 'react';
import { 
  Code, Play, Copy, BookOpen, TrendingUp, Users, 
  Database, Table, BarChart3, Calendar, Search,
  Zap, Lightbulb, ArrowRight, CheckCircle, Clock, Loader2
} from 'lucide-react';
import { TableInfo, ColumnInfo, QueryResult } from '../types/database';
import DataTable from './DataTable';

interface EnhancedQueryEditorProps {
  tables: TableInfo[];
  tableColumns: Record<string, ColumnInfo[]>;
  onExecuteQuery: (sql: string) => Promise<QueryResult>;
  isExecuting: boolean;
  queryResult: QueryResult | null;
}

interface QuerySuggestion {
  id: string;
  title: string;
  description: string;
  sql: string;
  category: 'basic' | 'analytics' | 'relationships' | 'performance' | 'insights';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedTime: string;
}

export default function EnhancedQueryEditor({ 
  tables, 
  tableColumns, 
  onExecuteQuery, 
  isExecuting, 
  queryResult 
}: EnhancedQueryEditorProps) {
  const [customQuery, setCustomQuery] = useState('');
  const [selectedSuggestion, setSelectedSuggestion] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(true);

  // Generate intelligent query suggestions based on the database schema
  const querySuggestions = useMemo(() => {
    const userTables = tables.filter(t => t.is_user_table);
    const suggestions: QuerySuggestion[] = [];

    if (userTables.length === 0) {
      return suggestions;
    }

    // Basic queries
    userTables.forEach(table => {
      const tableKey = `${table.table_schema}.${table.table_name}`;
      const columns = tableColumns[tableKey] || [];
      
      // Count all records
      suggestions.push({
        id: `count-${table.table_name}`,
        title: `Count all ${table.table_name}`,
        description: `Get the total number of records in the ${table.table_name} table`,
        sql: `SELECT COUNT(*) as total_count FROM ${table.table_schema}.${table.table_name}`,
        category: 'basic',
        difficulty: 'beginner',
        estimatedTime: '< 1s'
      });

      // Sample data
      suggestions.push({
        id: `sample-${table.table_name}`,
        title: `Sample ${table.table_name} data`,
        description: `View the first 10 records from ${table.table_name}`,
        sql: `SELECT * FROM ${table.table_schema}.${table.table_name} LIMIT 10`,
        category: 'basic',
        difficulty: 'beginner',
        estimatedTime: '< 1s'
      });

      // Find columns that might be foreign keys
      const foreignKeyColumns = columns.filter(col => 
        col.column_name.toLowerCase().endsWith('_id') || 
        col.column_name.toLowerCase().includes('user') ||
        col.column_name.toLowerCase().includes('customer') ||
        col.column_name.toLowerCase().includes('order')
      );

      foreignKeyColumns.forEach(col => {
        suggestions.push({
          id: `distinct-${table.table_name}-${col.column_name}`,
          title: `Unique ${col.column_name} values`,
          description: `Find all unique values in the ${col.column_name} column`,
          sql: `SELECT DISTINCT ${col.column_name}, COUNT(*) as count FROM ${table.table_schema}.${table.table_name} GROUP BY ${col.column_name} ORDER BY count DESC`,
          category: 'analytics',
          difficulty: 'intermediate',
          estimatedTime: '1-5s'
        });
      });

      // Date/time columns
      const dateColumns = columns.filter(col => 
        col.data_type.includes('date') || 
        col.data_type.includes('time') ||
        col.column_name.toLowerCase().includes('created') ||
        col.column_name.toLowerCase().includes('updated')
      );

      dateColumns.forEach(col => {
        suggestions.push({
          id: `recent-${table.table_name}-${col.column_name}`,
          title: `Recent ${table.table_name} by ${col.column_name}`,
          description: `Get the most recent records ordered by ${col.column_name}`,
          sql: `SELECT * FROM ${table.table_schema}.${table.table_name} ORDER BY ${col.column_name} DESC LIMIT 20`,
          category: 'analytics',
          difficulty: 'beginner',
          estimatedTime: '1-3s'
        });
      });
    });

    // Cross-table relationships
    if (userTables.length > 1) {
      const table1 = userTables[0];
      const table2 = userTables[1];
      
      suggestions.push({
        id: `join-${table1.table_name}-${table2.table_name}`,
        title: `Join ${table1.table_name} and ${table2.table_name}`,
        description: `Combine data from both tables (you may need to adjust the join condition)`,
        sql: `SELECT t1.*, t2.* 
FROM ${table1.table_schema}.${table1.table_name} t1
LEFT JOIN ${table2.table_schema}.${table2.table_name} t2 
  ON t1.id = t2.${table1.table_name}_id
LIMIT 20`,
        category: 'relationships',
        difficulty: 'intermediate',
        estimatedTime: '2-10s'
      });
    }

    // Analytics queries
    userTables.forEach(table => {
      const tableKey = `${table.table_schema}.${table.table_name}`;
      const columns = tableColumns[tableKey] || [];
      
      // Numeric columns for aggregations
      const numericColumns = columns.filter(col => 
        col.data_type.includes('int') || 
        col.data_type.includes('decimal') ||
        col.data_type.includes('float') ||
        col.data_type.includes('numeric')
      );

      if (numericColumns.length > 0) {
        const col = numericColumns[0];
        suggestions.push({
          id: `stats-${table.table_name}-${col.column_name}`,
          title: `Statistics for ${col.column_name}`,
          description: `Get min, max, average, and sum of ${col.column_name}`,
          sql: `SELECT 
  MIN(${col.column_name}) as min_value,
  MAX(${col.column_name}) as max_value,
  AVG(${col.column_name}) as avg_value,
  SUM(${col.column_name}) as total_sum,
  COUNT(${col.column_name}) as count
FROM ${table.table_schema}.${table.table_name}`,
          category: 'analytics',
          difficulty: 'intermediate',
          estimatedTime: '1-5s'
        });
      }
    });

    // Performance insights
    suggestions.push({
      id: 'table-sizes',
      title: 'Table sizes and row counts',
      description: 'Get information about table sizes and record counts',
      sql: `SELECT 
  schemaname,
  tablename,
  attname,
  n_distinct,
  correlation
FROM pg_stats 
WHERE schemaname NOT IN ('information_schema', 'pg_catalog')
ORDER BY schemaname, tablename`,
      category: 'performance',
      difficulty: 'advanced',
      estimatedTime: '2-5s'
    });

    // Data quality checks
    userTables.forEach(table => {
      const tableKey = `${table.table_schema}.${table.table_name}`;
      const columns = tableColumns[tableKey] || [];
      
      const nullableColumns = columns.filter(col => col.is_nullable === 'YES');
      
      if (nullableColumns.length > 0) {
        const col = nullableColumns[0];
        suggestions.push({
          id: `nulls-${table.table_name}-${col.column_name}`,
          title: `Check for NULL values in ${col.column_name}`,
          description: `Find records with NULL values in ${col.column_name}`,
          sql: `SELECT COUNT(*) as null_count, 
       COUNT(*) * 100.0 / (SELECT COUNT(*) FROM ${table.table_schema}.${table.table_name}) as null_percentage
FROM ${table.table_schema}.${table.table_name} 
WHERE ${col.column_name} IS NULL`,
          category: 'insights',
          difficulty: 'intermediate',
          estimatedTime: '1-3s'
        });
      }
    });

    return suggestions;
  }, [tables, tableColumns]);

  const handleSuggestionClick = (suggestion: QuerySuggestion) => {
    setCustomQuery(suggestion.sql);
    setSelectedSuggestion(suggestion.id);
  };

  const handleExecuteSuggestion = async (suggestion: QuerySuggestion) => {
    setCustomQuery(suggestion.sql);
    setSelectedSuggestion(suggestion.id);
    await onExecuteQuery(suggestion.sql);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'basic': return <Database className="w-4 h-4" />;
      case 'analytics': return <BarChart3 className="w-4 h-4" />;
      case 'relationships': return <Table className="w-4 h-4" />;
      case 'performance': return <Zap className="w-4 h-4" />;
      case 'insights': return <Lightbulb className="w-4 h-4" />;
      default: return <Code className="w-4 h-4" />;
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner': return 'bg-green-100 text-green-800';
      case 'intermediate': return 'bg-yellow-100 text-yellow-800';
      case 'advanced': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const groupedSuggestions = useMemo(() => {
    const grouped = querySuggestions.reduce((acc, suggestion) => {
      if (!acc[suggestion.category]) {
        acc[suggestion.category] = [];
      }
      acc[suggestion.category].push(suggestion);
      return acc;
    }, {} as Record<string, QuerySuggestion[]>);

    return grouped;
  }, [querySuggestions]);

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">SQL Query Editor</h3>
          <p className="text-sm text-gray-600">Write and execute SQL queries with intelligent suggestions</p>
        </div>
        <button
          onClick={() => setShowSuggestions(!showSuggestions)}
          className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
        >
          {showSuggestions ? <BookOpen className="w-4 h-4" /> : <Code className="w-4 h-4" />}
          {showSuggestions ? 'Hide Suggestions' : 'Show Suggestions'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Query Editor */}
        <div className="lg:col-span-2 space-y-4">
          <div className="space-y-4">
            <textarea
              value={customQuery}
              onChange={(e) => setCustomQuery(e.target.value)}
              placeholder="Enter your SELECT query here...&#10;&#10;Example:&#10;SELECT * FROM public.users LIMIT 10;"
              className="w-full h-48 px-4 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm resize-none"
            />
            <div className="flex items-center gap-3">
              <button
                onClick={() => onExecuteQuery(customQuery)}
                disabled={isExecuting || !customQuery.trim()}
                className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {isExecuting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Executing...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Execute Query
                  </>
                )}
              </button>
              <button
                onClick={() => copyToClipboard(customQuery)}
                disabled={!customQuery.trim()}
                className="flex items-center gap-2 px-4 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50 transition-colors"
              >
                <Copy className="w-4 h-4" />
                Copy
              </button>
            </div>
          </div>

          {/* Query Results */}
          {queryResult && (
            <div className="mt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Query Results</h3>
                <div className="flex items-center gap-4 text-sm text-gray-600">
                  <span className="flex items-center gap-1">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    {queryResult.rowCount} rows
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-4 h-4 text-blue-500" />
                    {queryResult.executionTime}ms
                  </span>
                </div>
              </div>
              <DataTable
                columns={queryResult.columns}
                rows={queryResult.rows}
                rowCount={queryResult.rowCount}
                executionTime={queryResult.executionTime}
              />
            </div>
          )}
        </div>

        {/* Query Suggestions */}
        {showSuggestions && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <Lightbulb className="w-5 h-5 text-yellow-500" />
              <h4 className="font-semibold text-gray-900">Smart Suggestions</h4>
            </div>
            
            <div className="space-y-4 max-h-[600px] overflow-y-auto">
              {Object.entries(groupedSuggestions).map(([category, suggestions]) => (
                <div key={category} className="space-y-3">
                  <div className="flex items-center gap-2">
                    {getCategoryIcon(category)}
                    <h5 className="font-medium text-gray-700 capitalize">{category}</h5>
                  </div>
                  
                  <div className="space-y-2">
                    {suggestions.map((suggestion) => (
                      <div
                        key={suggestion.id}
                        className={`p-3 border rounded-lg cursor-pointer transition-all hover:shadow-md ${
                          selectedSuggestion === suggestion.id
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => handleSuggestionClick(suggestion)}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <h6 className="font-medium text-gray-900 text-sm">{suggestion.title}</h6>
                          <span className={`px-2 py-1 text-xs rounded-full ${getDifficultyColor(suggestion.difficulty)}`}>
                            {suggestion.difficulty}
                          </span>
                        </div>
                        
                        <p className="text-xs text-gray-600 mb-3">{suggestion.description}</p>
                        
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-gray-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {suggestion.estimatedTime}
                          </span>
                          
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleExecuteSuggestion(suggestion);
                            }}
                            disabled={isExecuting}
                            className="flex items-center gap-1 px-2 py-1 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200 transition-colors disabled:opacity-50"
                          >
                            <Play className="w-3 h-3" />
                            Run
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
