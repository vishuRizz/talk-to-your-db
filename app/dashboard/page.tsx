'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Database, Table, MessageSquare, Code, LogOut, Loader2, AlertCircle, ArrowLeft, Link, BarChart3, PieChart, Network } from 'lucide-react';
import DataTable from '../components/DataTable';
import AIChat from '../components/AIChat';
import DatabaseOverview from '../components/DatabaseOverview';
import TableExplorer from '../components/TableExplorer';
import EnhancedRelationshipGraph from '../components/EnhancedRelationshipGraph';
import DatabaseAnalytics from '../components/DatabaseAnalytics';
import { QueryResult, TableInfo } from '../types/database';

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState('overview');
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
    
    // Set up periodic session check every 5 minutes
    const sessionCheckInterval = setInterval(async () => {
      try {
        const response = await fetch('/api/session');
        if (response.status === 401) {
          console.log('Session expired during periodic check, redirecting to connect page');
          router.push('/connect');
        }
      } catch (error) {
        console.error('Periodic session check error:', error);
      }
    }, 5 * 60 * 1000); // Check every 5 minutes

    return () => {
      clearInterval(sessionCheckInterval);
    };
  }, [router]);

  const checkConnection = async () => {
    try {
      // First check session status
      const sessionResponse = await fetch('/api/session');
      if (sessionResponse.status === 401) {
        console.log('Session expired or not found, redirecting to connect page');
        router.push('/connect');
        return;
      }

      // Then load tables
      const response = await fetch('/api/tables');
      if (response.status === 401) {
        console.log('Session expired during table load, redirecting to connect page');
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
      }
    } catch (error) {
      console.error('Table view exception:', error);
      setError('Failed to load table data');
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
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <Database className="w-16 h-16 mx-auto mb-4 text-blue-600 animate-pulse" />
            <Loader2 className="w-8 h-8 animate-spin absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-blue-600" />
          </div>
          <p className="text-gray-600 text-lg">Loading your database...</p>
        </div>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-pink-100 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-16 h-16 mx-auto mb-4 text-red-600" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Database Not Connected</h2>
          <p className="text-gray-600 mb-6">{error || 'Please connect to a database first.'}</p>
          <button
            onClick={() => router.push('/connect')}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-lg"
          >
            Connect to Database
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      {/* Header */}
      <div className="bg-white shadow-lg border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg">
                <Database className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Database Analytics</h1>
                <p className="text-sm text-gray-600">Your PostgreSQL database insights</p>
              </div>
            </div>
            <button
              onClick={handleDisconnect}
              className="flex items-center gap-2 px-4 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Disconnect
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4">
          <nav className="flex space-x-8">
            {[
              { id: 'overview', label: 'Overview', icon: BarChart3 },
              { id: 'tables', label: 'Tables', icon: Table },
              { id: 'relationships', label: 'Relationships', icon: Network },
              { id: 'analytics', label: 'Analytics', icon: PieChart },
              { id: 'query', label: 'SQL Query', icon: Code },
              { id: 'ai', label: 'AI Assistant', icon: MessageSquare },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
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
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <span className="text-red-700">{error}</span>
            </div>
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-2">Database Overview</h2>
              <p className="text-gray-600">Get insights into your database structure and relationships</p>
            </div>
            <DatabaseOverview
              tables={tables}
              summary={summary}
              onViewTable={handleViewTable}
            />
          </div>
        )}

        {activeTab === 'tables' && (
          <div>
            <TableExplorer
              tables={tables}
              tableColumns={tableColumns}
              onViewTable={handleViewTable}
            />
          </div>
        )}

        {activeTab === 'relationships' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-2">Table Relationships</h2>
              <p className="text-gray-600">Interactive visualization of table connections</p>
            </div>
            <EnhancedRelationshipGraph
              tables={tables}
              tableColumns={tableColumns}
              onTableClick={handleViewTable}
            />
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-2">Database Analytics</h2>
              <p className="text-gray-600">Comprehensive insights and visualizations</p>
            </div>
            <DatabaseAnalytics
              tables={tables}
              summary={summary}
            />
          </div>
        )}

        {activeTab === 'query' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-2">SQL Query Editor</h2>
              <p className="text-gray-600">Execute custom SQL queries on your database</p>
            </div>
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
              <div className="space-y-4">
                <textarea
                  value={customQuery}
                  onChange={(e) => setCustomQuery(e.target.value)}
                  placeholder="Enter your SELECT query here..."
                  className="w-full h-32 px-4 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm resize-none"
                />
                <button
                  onClick={executeCustomQuery}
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
                      <Code className="w-4 h-4" />
                      Execute Query
                    </>
                  )}
                </button>
              </div>

              {queryResult && (
                <div className="mt-8">
                  <h3 className="text-xl font-semibold text-gray-900 mb-4">Query Results</h3>
                  <DataTable
                    columns={queryResult.columns}
                    rows={queryResult.rows}
                    rowCount={queryResult.rowCount}
                    executionTime={queryResult.executionTime}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-2">AI Assistant</h2>
              <p className="text-gray-600">Ask questions about your data in natural language</p>
            </div>
            <div className="h-[calc(100vh-300px)]">
              <AIChat />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
