'use client';

import { useState } from 'react';
import { 
  Table, Database, Users, FileText, BarChart3, 
  Eye, ChevronRight, ChevronDown, Activity, 
  Calendar, Hash, Type, Key, Link
} from 'lucide-react';
import { TableInfo, ColumnInfo } from '../types/database';

interface EnhancedTableCardProps {
  table: TableInfo;
  columns: ColumnInfo[];
  onViewTable: (table: TableInfo) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

export default function EnhancedTableCard({ 
  table, 
  columns, 
  onViewTable, 
  isExpanded = false, 
  onToggleExpand 
}: EnhancedTableCardProps) {
  const [isHovered, setIsHovered] = useState(false);

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'user_data': return <Users className="w-4 h-4" />;
      case 'auth_system': return <Key className="w-4 h-4" />;
      case 'storage_system': return <FileText className="w-4 h-4" />;
      case 'realtime_system': return <Activity className="w-4 h-4" />;
      default: return <Database className="w-4 h-4" />;
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'user_data': return 'bg-green-100 text-green-800 border-green-200';
      case 'auth_system': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'storage_system': return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'realtime_system': return 'bg-orange-100 text-orange-800 border-orange-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getDataTypeColor = (dataType: string) => {
    if (dataType.includes('int') || dataType.includes('numeric')) return 'bg-blue-50 text-blue-700';
    if (dataType.includes('char') || dataType.includes('text')) return 'bg-green-50 text-green-700';
    if (dataType.includes('date') || dataType.includes('time')) return 'bg-purple-50 text-purple-700';
    if (dataType.includes('bool')) return 'bg-orange-50 text-orange-700';
    return 'bg-gray-50 text-gray-700';
  };

  const primaryKeys = columns.filter(col => col.column_name.toLowerCase().includes('id') && col.column_name.toLowerCase() !== 'id');
  const foreignKeys = columns.filter(col => col.column_name.toLowerCase().endsWith('_id'));
  const dateColumns = columns.filter(col => col.data_type.includes('date') || col.data_type.includes('time'));

  return (
    <div 
      className={`bg-white rounded-xl shadow-lg border-2 transition-all duration-300 ${
        isHovered ? 'border-blue-300 shadow-xl scale-[1.02]' : 'border-gray-200'
      } ${table.is_user_table ? 'ring-2 ring-green-100' : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Header */}
      <div className="p-6 border-b border-gray-100">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${getCategoryColor(table.category || 'system')}`}>
              {getCategoryIcon(table.category || 'system')}
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900">{table.table_name}</h3>
              <p className="text-sm text-gray-600">{table.description}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
              {table.table_schema}
            </span>
            {table.is_user_table && (
              <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
                Your Data
              </span>
            )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="text-center p-3 bg-blue-50 rounded-lg">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Hash className="w-4 h-4 text-blue-600" />
              <span className="text-sm font-medium text-blue-700">Columns</span>
            </div>
            <p className="text-2xl font-bold text-blue-900">{table.column_count}</p>
          </div>
          <div className="text-center p-3 bg-green-50 rounded-lg">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Table className="w-4 h-4 text-green-600" />
              <span className="text-sm font-medium text-green-700">Rows</span>
            </div>
            <p className="text-2xl font-bold text-green-900">{table.row_count.toLocaleString()}</p>
          </div>
          <div className="text-center p-3 bg-purple-50 rounded-lg">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Link className="w-4 h-4 text-purple-600" />
              <span className="text-sm font-medium text-purple-700">Relations</span>
            </div>
            <p className="text-2xl font-bold text-purple-900">{foreignKeys.length}</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => onViewTable(table)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Eye className="w-4 h-4" />
            View Data
          </button>
          {onToggleExpand && (
            <button
              onClick={onToggleExpand}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              {isExpanded ? 'Hide' : 'Show'} Schema
            </button>
          )}
        </div>
      </div>

      {/* Expanded Schema View */}
      {isExpanded && onToggleExpand && (
        <div className="p-6 bg-gray-50 border-t border-gray-100">
          <h4 className="text-lg font-semibold text-gray-900 mb-4">Table Schema</h4>
          
          {/* Column Types Summary */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {primaryKeys.length > 0 && (
              <div className="text-center p-3 bg-yellow-50 rounded-lg">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Key className="w-4 h-4 text-yellow-600" />
                  <span className="text-sm font-medium text-yellow-700">Primary Keys</span>
                </div>
                <p className="text-lg font-bold text-yellow-900">{primaryKeys.length}</p>
              </div>
            )}
            {foreignKeys.length > 0 && (
              <div className="text-center p-3 bg-indigo-50 rounded-lg">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Link className="w-4 h-4 text-indigo-600" />
                  <span className="text-sm font-medium text-indigo-700">Foreign Keys</span>
                </div>
                <p className="text-lg font-bold text-indigo-900">{foreignKeys.length}</p>
              </div>
            )}
            {dateColumns.length > 0 && (
              <div className="text-center p-3 bg-purple-50 rounded-lg">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Calendar className="w-4 h-4 text-purple-600" />
                  <span className="text-sm font-medium text-purple-700">Date Fields</span>
                </div>
                <p className="text-lg font-bold text-purple-900">{dateColumns.length}</p>
              </div>
            )}
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Type className="w-4 h-4 text-gray-600" />
                <span className="text-sm font-medium text-gray-700">Data Types</span>
              </div>
              <p className="text-lg font-bold text-gray-900">
                {new Set(columns.map(c => c.data_type)).size}
              </p>
            </div>
          </div>

          {/* Columns Table */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Column</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nullable</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Default</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {columns.map((column, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">
                        <div className="flex items-center gap-2">
                          {column.column_name}
                          {column.column_name.toLowerCase().includes('id') && (
                            <span className="text-xs bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded">ID</span>
                          )}
                          {column.column_name.toLowerCase().endsWith('_id') && (
                            <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">FK</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        <span className={`text-xs px-2 py-1 rounded-full ${getDataTypeColor(column.data_type)}`}>
                          {column.data_type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          column.is_nullable === 'YES' 
                            ? 'bg-green-100 text-green-700' 
                            : 'bg-red-100 text-red-700'
                        }`}>
                          {column.is_nullable === 'YES' ? 'Nullable' : 'Required'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {column.column_default || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
