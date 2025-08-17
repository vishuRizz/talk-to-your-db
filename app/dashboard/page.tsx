'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Database, Table, MessageSquare, Code, LogOut, Loader2, AlertCircle, ArrowLeft, Link } from 'lucide-react';
import DataTable from '../components/DataTable';
import AIChat from '../components/AIChat';
import DatabaseOverview from '../components/DatabaseOverview';
import TableRelationships from '../components/TableRelationships';
import { QueryResult, TableInfo } from '../types/database';

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState('tables');
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [tableColumns, setTableColumns] = useState<Record<string, any[]>>({});
  const [summary, setSummary] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [customQuery, setCustomQuery] = useState('');
  const [queryResult, setQueryResult] = useState<QueryResult | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [error, setError] = useState('');
  const [selectedTable, setSelectedTable] = useState<TableInfo | null>(null);
  const [tableData, setTableData] = useState<QueryResult | null>(null);
  const router = useRouter();

  useEffect(() => {
    checkConnection();
  }, []);

  const checkConnection = async () => {
    try {
      const response = await fetch('/api/tables');
      if (response.status === 401) {
        // Not connected, redirect to connect page
        console.log('Session expired or not found, redirecting to connect page');
        router.push('/connect');
        return;
      }
      if (response.ok) {
        setIsConnected(true);
        const data = await response.json();
        setTables(data.tables);
        setTableColumns(data.tableColumns);
        setSummary(data.summary);
      } else {
        setError('Failed to load database information');
      }
    } catch (error) {
      console.error('Connection check error:', error);
      setError('Failed to connect to database');
    } finally {
      setIsLoading(false);
    }
  };

  const loadTables = async () => {
    try {
      const response = await fetch('/api/tables');
      if (response.status === 401) {
        console.log('Session expired during table load, redirecting to connect page');
        router.push('/connect');
        return;
      }
      if (response.ok) {
        const data = await response.json();
        setTables(data.tables);
        setTableColumns(data.tableColumns);
        setSummary(data.summary);
        setError('');
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to load tables');
      }
    } catch (error) {
      console.error('Load tables error:', error);
      setError('Failed to load tables');
    } finally {
      setIsLoading(false);
    }
  };

  const executeCustomQuery = async () => {
    if (!customQuery.trim()) return;
    
    setIsExecuting(true);
    setError('');
    try {
      const response = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: customQuery }),
      });

      if (response.status === 401) {
        router.push('/connect');
        return;
      }

      if (response.ok) {
        const result = await response.json();
        setQueryResult(result);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Query failed');
      }
    } catch {
      setError('Query failed');
    } finally {
      setIsExecuting(false);
    }
  };

  const handleViewTable = async (table: TableInfo) => {
    setSelectedTable(table);
    setIsExecuting(true);
    setError('');
    
    try {
      console.log('Viewing table:', table.table_schema, table.table_name);
      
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
        // Don't redirect on query errors, just show the error
      }
    } catch (error) {
      console.error('Table view exception:', error);
      setError('Failed to load table data');
      // Don't redirect on exceptions, just show the error
    } finally {
      setIsExecuting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await fetch('/api/connect', { method: 'DELETE' });
      router.push('/connect');
    } catch {
      console.error('Disconnect error');
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-blue-600" />
          <p className="text-gray-600">Loading database schema...</p>
        </div>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 mx-auto mb-4 text-red-600" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Database Not Connected</h2>
          <p className="text-gray-600 mb-4">{error || 'Please connect to a database first.'}</p>
          <button
            onClick={() => router.push('/connect')}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Connect to Database
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <Database className="w-8 h-8 text-blue-600" />
              <h1 className="text-xl font-semibold text-gray-900">Database Dashboard</h1>
            </div>
            <button
              onClick={handleDisconnect}
              className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md"
            >
              <LogOut className="w-4 h-4" />
              Disconnect
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4">
          <nav className="flex space-x-8">
            {[
              { id: 'tables', label: 'Database Overview', icon: Table },
              { id: 'relationships', label: 'Relationships', icon: Link },
              { id: 'query', label: 'SQL Query', icon: Code },
              { id: 'ai', label: 'AI Assistant', icon: MessageSquare },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <span className="text-red-700">{error}</span>
            </div>
          </div>
        )}

        {activeTab === 'tables' && (
          <div>
            {selectedTable ? (
              <div>
                <div className="flex items-center gap-3 mb-6">
                  <button
                    onClick={() => setSelectedTable(null)}
                    className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-md"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Overview
                  </button>
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900">
                      {selectedTable.table_name}
                    </h2>
                    <p className="text-sm text-gray-600">
                      {selectedTable.table_schema} • {selectedTable.description}
                    </p>
                  </div>
                </div>

                {isExecuting ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                    <span className="ml-2 text-gray-600">Loading table data...</span>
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
            ) : (
              <DatabaseOverview
                tables={tables}
                summary={summary}
                onViewTable={handleViewTable}
              />
            )}
          </div>
        )}

        {activeTab === 'relationships' && (
          <TableRelationships
            tables={tables}
            tableColumns={tableColumns}
            onViewTable={handleViewTable}
          />
        )}

        {activeTab === 'query' && (
          <div className="space-y-6">
            <h2 className="text-lg font-medium text-gray-900">Custom SQL Query</h2>
            <div className="space-y-4">
              <textarea
                value={customQuery}
                onChange={(e) => setCustomQuery(e.target.value)}
                placeholder="Enter your SELECT query here..."
                className="w-full h-32 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
              />
              <button
                onClick={executeCustomQuery}
                disabled={isExecuting || !customQuery.trim()}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
              >
                {isExecuting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Executing...
                  </>
                ) : (
                  <>
                    <Code className="w-4 h-4" />
                    Execute Query
                  </>
                )}
              </button>
            </div>

            {queryResult && (
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Query Results</h3>
                <DataTable
                  columns={queryResult.columns}
                  rows={queryResult.rows}
                  rowCount={queryResult.rowCount}
                  executionTime={queryResult.executionTime}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="h-[calc(100vh-200px)]">
            <AIChat />
          </div>
        )}
      </div>
    </div>
  );
}
