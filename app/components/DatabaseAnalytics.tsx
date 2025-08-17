'use client';

import { useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, LineChart, Line, AreaChart, Area,
  Treemap
} from 'recharts';
import { TableInfo } from '../types/database';
import { 
  Database, Users, FileText, BarChart3, TrendingUp, 
  Activity, Layers, Zap, Shield, Settings 
} from 'lucide-react';

interface DatabaseAnalyticsProps {
  tables: TableInfo[];
  summary: any;
}

// Helper functions moved outside component to avoid hoisting issues
const getCategoryColor = (category: string) => {
  const colors: Record<string, string> = {
    user_data: '#10b981',
    auth_system: '#3b82f6',
    storage_system: '#8b5cf6',
    realtime_system: '#f59e0b',
    migration_system: '#6b7280',
    system: '#ef4444'
  };
  return colors[category] || '#6b7280';
};

const getSchemaColor = (schema: string) => {
  const colors: Record<string, string> = {
    public: '#10b981',
    auth: '#3b82f6',
    storage: '#8b5cf6',
    realtime: '#f59e0b',
    vault: '#ef4444'
  };
  return colors[schema] || '#6b7280';
};

export default function DatabaseAnalytics({ tables, summary }: DatabaseAnalyticsProps) {
  const analytics = useMemo(() => {
    const userTables = tables.filter(t => t.is_user_table);
    const systemTables = tables.filter(t => !t.is_user_table);
    
    // Category breakdown
    const categoryData = Object.entries(summary.categories.reduce((acc: any, cat: any) => {
      acc[cat.category] = cat.count;
      return acc;
    }, {})).map(([category, count]) => ({
      name: category.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
      value: count,
      fill: getCategoryColor(category)
    }));

    // Row count by table (top 10)
    const rowCountData = tables
      .sort((a, b) => b.row_count - a.row_count)
      .slice(0, 10)
      .map(table => ({
        name: table.table_name,
        rows: table.row_count,
        columns: table.column_count,
        category: table.category
      }));

    // Column count distribution
    const columnDistribution = tables.reduce((acc: any, table) => {
      const range = Math.floor(table.column_count / 5) * 5;
      const key = `${range}-${range + 4}`;
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    const columnData = Object.entries(columnDistribution).map(([range, count]) => ({
      range,
      count
    }));

    // Schema distribution
    const schemaData = tables.reduce((acc: any, table) => {
      acc[table.table_schema] = (acc[table.table_schema] || 0) + 1;
      return acc;
    }, {});

    const schemaChartData = Object.entries(schemaData).map(([schema, count]) => ({
      name: schema,
      value: count,
      fill: getSchemaColor(schema)
    }));

    return {
      categoryData,
      rowCountData,
      columnData,
      schemaChartData,
      userTables,
      systemTables
    };
  }, [tables, summary]);

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-sm font-medium">Total Tables</p>
              <p className="text-3xl font-bold">{summary.totalTables}</p>
            </div>
            <Database className="w-8 h-8 text-blue-200" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-green-100 text-sm font-medium">Your Tables</p>
              <p className="text-3xl font-bold">{summary.userTables}</p>
            </div>
            <Users className="w-8 h-8 text-green-200" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-purple-100 text-sm font-medium">Total Rows</p>
              <p className="text-3xl font-bold">{(summary.totalRows / 1000).toFixed(1)}K</p>
            </div>
            <TrendingUp className="w-8 h-8 text-purple-200" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-orange-100 text-sm font-medium">System Tables</p>
              <p className="text-3xl font-bold">{summary.systemTables}</p>
            </div>
            <Settings className="w-8 h-8 text-orange-200" />
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Table Categories */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Table Categories</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={analytics.categoryData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={5}
                dataKey="value"
              >
                {analytics.categoryData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Schema Distribution */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Schema Distribution</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={analytics.schemaChartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="value" fill="#3b82f6" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Top Tables by Row Count */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Tables by Row Count</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={analytics.rowCountData} layout="horizontal">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis dataKey="name" type="category" width={80} />
              <Tooltip />
              <Bar dataKey="rows" fill="#10b981" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Column Distribution */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Column Count Distribution</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={analytics.columnData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="range" />
              <YAxis />
              <Tooltip />
              <Area type="monotone" dataKey="count" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.3} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Table Treemap */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Table Size Overview</h3>
        <ResponsiveContainer width="100%" height={400}>
          <Treemap
            data={tables.map(table => ({
              name: table.table_name,
              size: table.row_count,
              category: table.category,
              fill: getCategoryColor(table.category || 'system')
            }))}
            dataKey="size"
            aspectRatio={4 / 3}
            stroke="#fff"
            fill="#8884d8"
            content={({ root, depth, x, y, width, height, index, payload, rank, name }: any) => {
              // Add null checking and fallback values
              const fillColor = payload?.fill || '#6b7280';
              const size = payload?.size || 0;
              const displayName = name || 'Unknown';
              
              return (
                <g>
                  <rect
                    x={x}
                    y={y}
                    width={width}
                    height={height}
                    style={{
                      fill: fillColor,
                      stroke: '#fff',
                      strokeWidth: 2 / (depth + 1e-10),
                      strokeOpacity: 1 / (depth + 1e-10),
                    }}
                  />
                  {depth === 1 ? (
                    <text
                      x={x + width / 2}
                      y={y + height / 2 + 7}
                      textAnchor="middle"
                      fill="#fff"
                      fontSize={14}
                    >
                      {displayName}
                    </text>
                  ) : null}
                  {depth === 1 ? (
                    <text
                      x={x + 4}
                      y={y + 18}
                      fill="#fff"
                      fontSize={12}
                      fillOpacity={0.9}
                    >
                      {size.toLocaleString()} rows
                    </text>
                  ) : null}
                </g>
              );
            }}
          />
        </ResponsiveContainer>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-r from-indigo-50 to-indigo-100 rounded-xl p-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-500 rounded-lg">
              <Activity className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-indigo-600 font-medium">Average Columns</p>
              <p className="text-2xl font-bold text-indigo-900">
                {Math.round(tables.reduce((sum, t) => sum + t.column_count, 0) / tables.length)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-r from-emerald-50 to-emerald-100 rounded-xl p-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-500 rounded-lg">
              <Layers className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-emerald-600 font-medium">Largest Table</p>
              <p className="text-2xl font-bold text-emerald-900">
                {tables.reduce((max, t) => t.row_count > max ? t.row_count : max, 0).toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-r from-amber-50 to-amber-100 rounded-xl p-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-500 rounded-lg">
              <Zap className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-amber-600 font-medium">Schemas</p>
              <p className="text-2xl font-bold text-amber-900">
                {new Set(tables.map(t => t.table_schema)).size}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
