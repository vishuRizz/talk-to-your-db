'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Database, Users, FileText, BarChart3, Eye, ChevronRight, ChevronDown, 
  Activity, Calendar, Hash, Type, Key, Link, Search, Filter, Grid, List,
  ArrowLeft, Settings, Shield, Zap, Layers, Globe, FolderOpen, FolderClosed
} from 'lucide-react';
import { TableInfo, ColumnInfo, QueryResult } from '../types/database';
import { getCategoryInfo } from '../lib/table-categorizer';
import DataTable from './DataTable';

interface TableExplorerProps {
  tables: TableInfo[];
  tableColumns: Record<string, ColumnInfo[]>;
  onViewTable: (table: TableInfo) => void;
}

export default function TableExplorer({ tables, tableColumns, onViewTable }: TableExplorerProps) {
  const [selectedTable, setSelectedTable] = useState<TableInfo | null>(null);
  const [tableData, setTableData] = useState<QueryResult | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(['user_data']));
  const [expandedTables, setExpandedTables] = useState<Set<string>>(new Set());
  const router = useRouter();

  // Group tables by category
  const tablesByCategory = tables.reduce((acc, table) => {
    const category = table.category || 'unknown';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(table);
    return acc;
  }, {} as Record<string, TableInfo[]>);

  // Filter tables based on search and category
  const filteredTables = Object.entries(tablesByCategory)
    .filter(([category]) => selectedCategory === 'all' || category === selectedCategory)
    .reduce((acc, [category, categoryTables]) => {
      const filtered = categoryTables.filter(table =>
        table.table_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        table.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        table.table_schema.toLowerCase().includes(searchTerm.toLowerCase())
      );
      if (filtered.length > 0) {
        acc[category] = filtered;
      }
      return acc;
    }, {} as Record<string, TableInfo[]>);

  const handleViewTable = async (table: TableInfo) => {
    setSelectedTable(table);
    setIsExecuting(true);
    setError('');
    
    try {
      const response = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          sql: `SELECT * FROM ${table.table_schema}.${table.table_name} LIMIT 100` 
        }),
      });

      if (response.status === 401) {
        router.push('/connect');
        return;
      }

      if (response.ok) {
        const result = await response.json();
        setTableData(result);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to load table data');
      }
    } catch (error) {
      setError('Failed to load table data');
    } finally {
      setIsExecuting(false);
    }
  };

  const handleBackToExplorer = () => {
    setSelectedTable(null);
    setTableData(null);
    setError('');
  };

  const toggleCategory = (category: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(category)) {
      newExpanded.delete(category);
    } else {
      newExpanded.add(category);
    }
    setExpandedCategories(newExpanded);
  };

  const toggleTableExpansion = (tableId: string) => {
    const newExpanded = new Set(expandedTables);
    if (newExpanded.has(tableId)) {
      newExpanded.delete(tableId);
    } else {
      newExpanded.add(tableId);
    }
    setExpandedTables(newExpanded);
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'user_data': return <Users className="w-5 h-5" />;
      case 'auth_system': return <Shield className="w-5 h-5" />;
      case 'storage_system': return <FileText className="w-5 h-5" />;
      case 'realtime_system': return <Activity className="w-5 h-5" />;
      case 'migration_system': return <Layers className="w-5 h-5" />;
      default: return <Database className="w-5 h-5" />;
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'user_data': return 'from-green-500 to-emerald-600';
      case 'auth_system': return 'from-blue-500 to-indigo-600';
      case 'storage_system': return 'from-purple-500 to-violet-600';
      case 'realtime_system': return 'from-orange-500 to-amber-600';
      case 'migration_system': return 'from-gray-500 to-slate-600';
      default: return 'from-gray-500 to-slate-600';
    }
  };

  const getCategoryBadgeColor = (category: string) => {
    switch (category) {
      case 'user_data': return 'bg-green-100 text-green-800 border-green-200';
      case 'auth_system': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'storage_system': return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'realtime_system': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'migration_system': return 'bg-gray-100 text-gray-800 border-gray-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  if (selectedTable) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={handleBackToExplorer}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Tables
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
      {/* Header with Search and Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Database Tables</h2>
            <p className="text-gray-600">Explore and analyze your database structure</p>
          </div>
          
          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search tables..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            {/* Category Filter */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Categories</option>
              {Object.keys(tablesByCategory).map(category => (
                <option key={category} value={category}>
                  {getCategoryInfo(category as any).name}
                </option>
              ))}
            </select>

            {/* View Mode Toggle */}
            <div className="flex items-center bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-md transition-colors ${
                  viewMode === 'grid' ? 'bg-white shadow-sm' : 'text-gray-600'
                }`}
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-md transition-colors ${
                  viewMode === 'list' ? 'bg-white shadow-sm' : 'text-gray-600'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Category Navigation */}
      <div className="flex flex-wrap gap-2">
        {Object.entries(tablesByCategory).map(([category, categoryTables]) => {
          const categoryInfo = getCategoryInfo(category as any);
          const isActive = selectedCategory === 'all' || selectedCategory === category;
          
          return (
            <button
              key={category}
              onClick={() => setSelectedCategory(selectedCategory === category ? 'all' : category)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-all ${
                isActive 
                  ? `${getCategoryBadgeColor(category)} shadow-sm` 
                  : 'bg-white border-gray-200 hover:border-gray-300'
              }`}
            >
              {getCategoryIcon(category)}
              <span className="font-medium">{categoryInfo.name}</span>
              <span className="text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded-full">
                {categoryTables.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tables Display */}
      {Object.entries(filteredTables).map(([category, categoryTables]) => {
        const categoryInfo = getCategoryInfo(category as any);
        const isExpanded = expandedCategories.has(category);
        
        return (
          <div key={category} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            {/* Category Header */}
            <div 
              className="p-6 cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() => toggleCategory(category)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-lg bg-gradient-to-r ${getCategoryColor(category)} text-white`}>
                    {getCategoryIcon(category)}
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">{categoryInfo.name}</h3>
                    <p className="text-sm text-gray-600">{categoryInfo.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-500">{categoryTables.length} tables</span>
                  {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                </div>
              </div>
            </div>

            {/* Category Tables */}
            {isExpanded && (
              <div className="border-t border-gray-200">
                {viewMode === 'grid' ? (
                  <div className="p-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {categoryTables.map((table) => (
                      <TableCard
                        key={`${table.table_schema}.${table.table_name}`}
                        table={table}
                        columns={tableColumns[`${table.table_schema}.${table.table_name}`] || []}
                        onViewTable={handleViewTable}
                        isExpanded={expandedTables.has(`${table.table_schema}.${table.table_name}`)}
                        onToggleExpand={() => toggleTableExpansion(`${table.table_schema}.${table.table_name}`)}
                        categoryColor={getCategoryColor(category)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="divide-y divide-gray-200">
                    {categoryTables.map((table) => (
                      <TableListItem
                        key={`${table.table_schema}.${table.table_name}`}
                        table={table}
                        columns={tableColumns[`${table.table_schema}.${table.table_name}`] || []}
                        onViewTable={handleViewTable}
                        isExpanded={expandedTables.has(`${table.table_schema}.${table.table_name}`)}
                        onToggleExpand={() => toggleTableExpansion(`${table.table_schema}.${table.table_name}`)}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Empty State */}
      {Object.keys(filteredTables).length === 0 && (
        <div className="text-center py-12">
          <Database className="w-16 h-16 mx-auto mb-4 text-gray-400" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No tables found</h3>
          <p className="text-gray-600">
            {searchTerm ? 'Try adjusting your search terms' : 'No tables match the selected category'}
          </p>
        </div>
      )}
    </div>
  );
}

// Table Card Component for Grid View
function TableCard({ 
  table, 
  columns, 
  onViewTable, 
  isExpanded, 
  onToggleExpand,
  categoryColor 
}: {
  table: TableInfo;
  columns: ColumnInfo[];
  onViewTable: (table: TableInfo) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  categoryColor: string;
}) {
  const primaryKeys = columns.filter(col => col.column_name.toLowerCase().includes('id') && col.column_name.toLowerCase() !== 'id');
  const foreignKeys = columns.filter(col => col.column_name.toLowerCase().endsWith('_id'));
  const dateColumns = columns.filter(col => col.data_type.includes('date') || col.data_type.includes('time'));

  return (
    <div className="bg-white border border-gray-200 rounded-lg hover:border-gray-300 hover:shadow-md transition-all">
      <div className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <h4 className="font-semibold text-gray-900 mb-1">{table.table_name}</h4>
            <p className="text-sm text-gray-600 mb-2">{table.description}</p>
            <div className="flex items-center gap-2">
              <span className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">
                {table.table_schema}
              </span>
              {table.is_user_table && (
                <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                  Your Data
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="text-center p-2 bg-blue-50 rounded">
            <div className="text-xs text-blue-600 font-medium">Columns</div>
            <div className="text-lg font-bold text-blue-900">{table.column_count}</div>
          </div>
          <div className="text-center p-2 bg-green-50 rounded">
            <div className="text-xs text-green-600 font-medium">Rows</div>
            <div className="text-lg font-bold text-green-900">{table.row_count.toLocaleString()}</div>
          </div>
          <div className="text-center p-2 bg-purple-50 rounded">
            <div className="text-xs text-purple-600 font-medium">Relations</div>
            <div className="text-lg font-bold text-purple-900">{foreignKeys.length}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onViewTable(table)}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors"
          >
            <Eye className="w-4 h-4" />
            View Data
          </button>
          <button
            onClick={onToggleExpand}
            className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="border-t border-gray-200 p-4 bg-gray-50">
          <h5 className="font-medium text-gray-900 mb-3">Schema Details</h5>
          <div className="grid grid-cols-2 gap-3 mb-4">
            {primaryKeys.length > 0 && (
              <div className="text-center p-2 bg-yellow-50 rounded">
                <div className="text-xs text-yellow-600 font-medium">Primary Keys</div>
                <div className="text-sm font-bold text-yellow-900">{primaryKeys.length}</div>
              </div>
            )}
            {foreignKeys.length > 0 && (
              <div className="text-center p-2 bg-indigo-50 rounded">
                <div className="text-xs text-indigo-600 font-medium">Foreign Keys</div>
                <div className="text-sm font-bold text-indigo-900">{foreignKeys.length}</div>
              </div>
            )}
            {dateColumns.length > 0 && (
              <div className="text-center p-2 bg-purple-50 rounded">
                <div className="text-xs text-purple-600 font-medium">Date Fields</div>
                <div className="text-sm font-bold text-purple-900">{dateColumns.length}</div>
              </div>
            )}
            <div className="text-center p-2 bg-gray-50 rounded">
              <div className="text-xs text-gray-600 font-medium">Data Types</div>
              <div className="text-sm font-bold text-gray-900">
                {new Set(columns.map(c => c.data_type)).size}
              </div>
            </div>
          </div>
          
          <div className="space-y-2">
            {columns.slice(0, 5).map((column, index) => (
              <div key={index} className="flex items-center justify-between text-sm">
                <span className="font-medium text-gray-900">{column.column_name}</span>
                <span className="text-gray-600">{column.data_type}</span>
              </div>
            ))}
            {columns.length > 5 && (
              <div className="text-xs text-gray-500 text-center">
                +{columns.length - 5} more columns
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Table List Item Component for List View
function TableListItem({ 
  table, 
  columns, 
  onViewTable, 
  isExpanded, 
  onToggleExpand 
}: {
  table: TableInfo;
  columns: ColumnInfo[];
  onViewTable: (table: TableInfo) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
}) {
  const foreignKeys = columns.filter(col => col.column_name.toLowerCase().endsWith('_id'));

  return (
    <div className="p-4 hover:bg-gray-50 transition-colors">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h4 className="font-semibold text-gray-900">{table.table_name}</h4>
            <span className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">
              {table.table_schema}
            </span>
            {table.is_user_table && (
              <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                Your Data
              </span>
            )}
          </div>
          <p className="text-sm text-gray-600 mb-2">{table.description}</p>
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <span>{table.column_count} columns</span>
            <span>{table.row_count.toLocaleString()} rows</span>
            <span>{foreignKeys.length} relations</span>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => onViewTable(table)}
            className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors"
          >
            <Eye className="w-4 h-4" />
            View
          </button>
          <button
            onClick={onToggleExpand}
            className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            {columns.slice(0, 8).map((column, index) => (
              <div key={index} className="flex items-center justify-between text-sm">
                <span className="font-medium text-gray-900 truncate">{column.column_name}</span>
                <span className="text-gray-600 ml-2">{column.data_type}</span>
              </div>
            ))}
          </div>
          {columns.length > 8 && (
            <div className="text-xs text-gray-500 text-center">
              +{columns.length - 8} more columns
            </div>
          )}
        </div>
      )}
    </div>
  );
}
