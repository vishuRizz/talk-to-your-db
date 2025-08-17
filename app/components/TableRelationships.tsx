'use client';

import { useState, useEffect } from 'react';
import { ArrowRight, Database, Link, Eye, EyeOff } from 'lucide-react';
import { TableInfo, ColumnInfo } from '../types/database';

interface TableRelationshipsProps {
  tables: TableInfo[];
  tableColumns: Record<string, ColumnInfo[]>;
  onViewTable: (table: TableInfo) => void;
}

interface Relationship {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  type: 'foreign_key' | 'primary_key' | 'index';
}

export default function TableRelationships({ tables, tableColumns, onViewTable }: TableRelationshipsProps) {
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showSystemTables, setShowSystemTables] = useState(false);

  const userTables = tables.filter(t => t.is_user_table);
  const systemTables = tables.filter(t => !t.is_user_table);

  // Analyze relationships based on column names and patterns
  const analyzeRelationships = () => {
    const rels: Relationship[] = [];
    
    // Look for common foreign key patterns
    const allTables = showSystemTables ? tables : userTables;
    
    allTables.forEach(table => {
      const columns = tableColumns[`${table.table_schema}.${table.table_name}`] || [];
      
      columns.forEach(column => {
        const columnName = column.column_name.toLowerCase();
        
        // Look for foreign key patterns
        if (columnName.endsWith('_id') || columnName.endsWith('id')) {
          // Try to find the referenced table
          const potentialTableName = columnName.replace(/_id$/, '').replace(/id$/, '');
          
          allTables.forEach(targetTable => {
            if (targetTable.table_name.toLowerCase() === potentialTableName || 
                targetTable.table_name.toLowerCase().includes(potentialTableName) ||
                potentialTableName.includes(targetTable.table_name.toLowerCase())) {
              
              // Check if target table has a primary key
              const targetColumns = tableColumns[`${targetTable.table_schema}.${targetTable.table_name}`] || [];
              const hasPrimaryKey = targetColumns.some(col => 
                col.column_name.toLowerCase() === 'id' || 
                col.column_name.toLowerCase() === `${targetTable.table_name.toLowerCase()}_id`
              );
              
              if (hasPrimaryKey) {
                rels.push({
                  fromTable: `${table.table_schema}.${table.table_name}`,
                  fromColumn: column.column_name,
                  toTable: `${targetTable.table_schema}.${targetTable.table_name}`,
                  toColumn: 'id',
                  type: 'foreign_key'
                });
              }
            }
          });
        }
      });
    });
    
    setRelationships(rels);
  };

  useEffect(() => {
    analyzeRelationships();
  }, [tables, tableColumns, showSystemTables]);

  const getTableDisplayName = (fullTableName: string) => {
    const [schema, table] = fullTableName.split('.');
    return table;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-100 rounded-lg">
            <Link className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Table Relationships</h2>
            <p className="text-sm text-gray-600">Discover connections between your tables</p>
          </div>
        </div>
        
        <button
          onClick={() => setShowSystemTables(!showSystemTables)}
          className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-md"
        >
          {showSystemTables ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showSystemTables ? 'Hide' : 'Show'} System Tables
        </button>
      </div>

      {/* Relationship Diagram */}
      {relationships.length > 0 ? (
        <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
          <h3 className="font-medium text-gray-900 mb-4">Detected Relationships</h3>
          <div className="space-y-4">
            {relationships.map((rel, index) => (
              <div key={index} className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-900">
                      {getTableDisplayName(rel.fromTable)}
                    </span>
                    <span className="text-sm text-gray-500">.{rel.fromColumn}</span>
                  </div>
                </div>
                
                <div className="flex items-center gap-2 text-gray-400">
                  <ArrowRight className="w-4 h-4" />
                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                    {rel.type}
                  </span>
                </div>
                
                <div className="flex-1 text-right">
                  <div className="flex items-center gap-2 justify-end">
                    <span className="text-sm text-gray-500">{rel.toColumn}</span>
                    <span className="font-medium text-gray-900">
                      {getTableDisplayName(rel.toTable)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
          <div className="text-center py-8">
            <Database className="w-12 h-12 mx-auto text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Relationships Detected</h3>
            <p className="text-gray-600">
              {userTables.length === 0 
                ? "No user tables found to analyze relationships."
                : "No foreign key relationships found between tables. This is normal for simple schemas."
              }
            </p>
          </div>
        </div>
      )}

      {/* Table List with Quick Actions */}
      <div className="bg-white rounded-lg shadow border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <h3 className="font-medium text-gray-900">Tables Overview</h3>
          <p className="text-sm text-gray-600 mt-1">
            Click on any table to view its data and structure
          </p>
        </div>
        
        <div className="p-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(showSystemTables ? tables : userTables).map((table) => (
              <div
                key={`${table.table_schema}.${table.table_name}`}
                className="p-4 border border-gray-200 rounded-lg hover:border-blue-300 hover:shadow-md transition-all cursor-pointer"
                onClick={() => onViewTable(table)}
              >
                <div className="flex items-start justify-between mb-2">
                  <h4 className="font-medium text-gray-900">{table.table_name}</h4>
                  <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                    {table.table_schema}
                  </span>
                </div>
                <p className="text-sm text-gray-600 mb-3">{table.description}</p>
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span>{table.column_count} columns</span>
                  <span>{table.row_count.toLocaleString()} rows</span>
                </div>
                
                {/* Show related tables */}
                {relationships.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <div className="text-xs text-gray-500 mb-1">Related to:</div>
                    <div className="flex flex-wrap gap-1">
                      {relationships
                        .filter(rel => 
                          rel.fromTable === `${table.table_schema}.${table.table_name}` ||
                          rel.toTable === `${table.table_schema}.${table.table_name}`
                        )
                        .slice(0, 3)
                        .map((rel, index) => {
                          const relatedTable = rel.fromTable === `${table.table_schema}.${table.table_name}` 
                            ? rel.toTable 
                            : rel.fromTable;
                          return (
                            <span
                              key={index}
                              className="text-xs bg-blue-50 text-blue-600 px-2 py-1 rounded"
                            >
                              {getTableDisplayName(relatedTable)}
                            </span>
                          );
                        })}
                      {relationships.filter(rel => 
                        rel.fromTable === `${table.table_schema}.${table.table_name}` ||
                        rel.toTable === `${table.table_schema}.${table.table_name}`
                      ).length > 3 && (
                        <span className="text-xs text-gray-400">+more</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
