'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Database, 
  Users, 
  FileText, 
  BarChart3, 
  Eye, 
  EyeOff,
  ChevronDown,
  ChevronRight,
  Info,
  TrendingUp,
  ArrowLeft
} from 'lucide-react';
import { getCategoryInfo } from '../lib/table-categorizer';
import { TableInfo, QueryResult } from '../types/database';
import DataTable from './DataTable';

interface DatabaseOverviewProps {
  tables: TableInfo[];
  summary: {
    totalTables: number;
    userTables: number;
    systemTables: number;
    totalRows: number;
    categories: Array<{
      category: string;
      count: number;
      tables: TableInfo[];
    }>;
  };
  onViewTable: (table: TableInfo) => void;
}

export default function DatabaseOverview({ tables, summary, onViewTable }: DatabaseOverviewProps) {
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(['user_data']));
  const [showSystemTables, setShowSystemTables] = useState(false);
  const [selectedTable, setSelectedTable] = useState<TableInfo | null>(null);
  const [tableData, setTableData] = useState<QueryResult | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const toggleCategory = (category: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(category)) {
      newExpanded.delete(category);
    } else {
      newExpanded.add(category);
    }
    setExpandedCategories(newExpanded);
  };

  const userTables = tables.filter(t => t.is_user_table);
  const systemTables = tables.filter(t => !t.is_user_table);

  const handleViewTable = async (table: TableInfo) => {
    setSelectedTable(table);
    setIsExecuting(true);
    setError('');
    
    try {
      console.log('Viewing table from overview:', table.table_schema, table.table_name);
      
      // First check session status
      const sessionResponse = await fetch('/api/session');
      if (sessionResponse.status === 401) {
        console.log('Session expired during table view, redirecting to connect');
        router.push('/connect');
        return;
      }
      
      const response = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          sql: `SELECT * FROM ${table.table_schema}.${table.table_name} LIMIT 100` 
        }),
      });

      console.log('Table view response status:', response.status);

      if (response.status === 401) {
        console.log('Session expired during table view, redirecting to connect');
        router.push('/connect');
        return;
      }

      if (response.ok) {
        const result = await response.json();
        setTableData(result);
        console.log('Table data loaded successfully');
      } else {
        const errorData = await response.json();
        const errorMessage = errorData.error || 'Failed to load table data';
        console.error('Table view error:', errorMessage);
        setError(errorMessage);
      }
    } catch (error) {
      console.error('Table view exception:', error);
      setError('Failed to load table data');
    } finally {
      setIsExecuting(false);
    }
  };

  const handleBackToOverview = () => {
    setSelectedTable(null);
    setTableData(null);
    setError('');
  };

  if (selectedTable) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={handleBackToOverview}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Overview
          </button>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              {selectedTable.table_name}
            </h2>
            <p className="text-gray-600">
              {selectedTable.table_schema} • {selectedTable.description}
            </p>
          </div>
        </div>

        {isExecuting ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <span className="text-gray-600">Loading table data...</span>
            </div>
          </div>
        ) : tableData ? (
          <DataTable
            columns={tableData.columns}
            rows={tableData.rows}
            rowCount={tableData.rowCount}
            executionTime={tableData.executionTime}
          />
        ) : (
          <div className="text-center py-12 text-gray-500">
            No data available for this table
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Database Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg shadow border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Database className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Tables</p>
              <p className="text-2xl font-bold text-gray-900">{summary.totalTables}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg shadow border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <Users className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Your Tables</p>
              <p className="text-2xl font-bold text-gray-900">{summary.userTables}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg shadow border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-lg">
              <FileText className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">System Tables</p>
              <p className="text-2xl font-bold text-gray-900">{summary.systemTables}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg shadow border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-100 rounded-lg">
              <TrendingUp className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Rows</p>
              <p className="text-2xl font-bold text-gray-900">{summary.totalRows.toLocaleString()}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Your Data Section */}
      {userTables.length > 0 && (
        <div className="bg-white rounded-lg shadow border border-gray-200">
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-2xl">📊</span>
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">Your Data</h2>
                  <p className="text-sm text-gray-600">Tables containing your application data</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">{userTables.length} tables</span>
                <button
                  onClick={() => toggleCategory('user_data')}
                  className="p-1 hover:bg-gray-100 rounded"
                >
                  {expandedCategories.has('user_data') ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {expandedCategories.has('user_data') && (
            <div className="p-6">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {userTables.map((table) => (
                  <div
                    key={`${table.table_schema}.${table.table_name}`}
                    className="p-4 border border-gray-200 rounded-lg hover:border-blue-300 hover:shadow-md transition-all cursor-pointer"
                    onClick={() => handleViewTable(table)}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="font-medium text-gray-900">{table.table_name}</h3>
                      <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                        {table.table_schema}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">{table.description}</p>
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      <span>{table.column_count} columns</span>
                      <span>{table.row_count.toLocaleString()} rows</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* System Tables Toggle */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSystemTables(!showSystemTables)}
            className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            {showSystemTables ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {showSystemTables ? 'Hide' : 'Show'} System Tables
          </button>
          <div className="flex items-center gap-1 text-sm text-gray-500">
            <Info className="w-4 h-4" />
            <span>System tables are managed by Supabase</span>
          </div>
        </div>
      </div>

      {/* System Tables */}
      {showSystemTables && (
        <div className="space-y-4">
          {summary.categories
            .filter(cat => cat.category !== 'user_data')
            .map(({ category, count, tables }) => {
              const categoryInfo = getCategoryInfo(category as any);
              const isExpanded = expandedCategories.has(category);

              return (
                <div key={category} className="bg-white rounded-lg shadow border border-gray-200">
                  <div className="p-4 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{categoryInfo.icon}</span>
                        <div>
                          <h3 className="font-medium text-gray-900">{categoryInfo.name}</h3>
                          <p className="text-sm text-gray-600">{categoryInfo.description}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-500">{count} tables</span>
                        <button
                          onClick={() => toggleCategory(category)}
                          className="p-1 hover:bg-gray-100 rounded"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="p-4">
                      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                        {tables.map((table) => (
                          <div
                            key={`${table.table_schema}.${table.table_name}`}
                            className="p-3 border border-gray-200 rounded-lg hover:border-gray-300 transition-all cursor-pointer"
                            onClick={() => handleViewTable(table)}
                          >
                            <div className="flex items-start justify-between mb-2">
                              <h4 className="font-medium text-gray-900 text-sm">{table.table_name}</h4>
                              <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                                {table.table_schema}
                              </span>
                            </div>
                            <p className="text-xs text-gray-600 mb-2">{table.description}</p>
                            <div className="flex items-center gap-3 text-xs text-gray-500">
                              <span>{table.column_count} cols</span>
                              <span>{table.row_count.toLocaleString()} rows</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      )}

      {/* Quick Actions */}
      {userTables.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="font-medium text-blue-900 mb-2">Quick Actions</h3>
          <div className="flex flex-wrap gap-2">
            {userTables.map((table) => (
              <button
                key={`${table.table_schema}.${table.table_name}`}
                onClick={() => handleViewTable(table)}
                className="px-3 py-1 bg-blue-100 text-blue-700 rounded-md text-sm hover:bg-blue-200 transition-colors"
              >
                View {table.table_name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
