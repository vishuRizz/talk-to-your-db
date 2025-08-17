'use client';

import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { TableInfo, ColumnInfo } from '../types/database';

interface RelationshipGraphProps {
  tables: TableInfo[];
  tableColumns: Record<string, ColumnInfo[]>;
  onTableClick: (table: TableInfo) => void;
}

interface GraphNode {
  id: string;
  name: string;
  schema: string;
  type: string;
  rowCount: number;
  columnCount: number;
  x?: number;
  y?: number;
}

interface GraphLink {
  source: string;
  target: string;
  type: 'foreign_key' | 'primary_key' | 'index';
}

export default function RelationshipGraph({ tables, tableColumns, onTableClick }: RelationshipGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  useEffect(() => {
    if (!svgRef.current || tables.length === 0) return;

    // Clear previous graph
    d3.select(svgRef.current).selectAll("*").remove();

    // Only show user data tables and their relationships
    const userTables = tables.filter(t => t.is_user_table);
    
    // Create nodes only for user tables
    const nodes: GraphNode[] = userTables.map(table => ({
      id: `${table.table_schema}.${table.table_name}`,
      name: table.table_name,
      schema: table.table_schema,
      type: table.category || 'user_data',
      rowCount: table.row_count,
      columnCount: table.column_count
    }));

    // Create links based on foreign key relationships (only between user tables)
    const links: GraphLink[] = [];
    nodes.forEach(sourceNode => {
      const columns = tableColumns[sourceNode.id] || [];
      columns.forEach(column => {
        const columnName = column.column_name.toLowerCase();
        
        // Look for foreign key patterns
        if (columnName.endsWith('_id') || columnName.endsWith('id')) {
          const potentialTableName = columnName.replace(/_id$/, '').replace(/id$/, '');
          
          // Only create relationships between user tables
          nodes.forEach(targetNode => {
            if (targetNode.name.toLowerCase() === potentialTableName || 
                targetNode.name.toLowerCase().includes(potentialTableName) ||
                potentialTableName.includes(targetNode.name.toLowerCase())) {
              
              // Check if target table has a primary key
              const targetColumns = tableColumns[targetNode.id] || [];
              const hasPrimaryKey = targetColumns.some(col => 
                col.column_name.toLowerCase() === 'id' || 
                col.column_name.toLowerCase() === `${targetNode.name.toLowerCase()}_id`
              );
              
              if (hasPrimaryKey) {
                links.push({
                  source: sourceNode.id,
                  target: targetNode.id,
                  type: 'foreign_key'
                });
              }
            }
          });
        }
      });
    });

    // If no user tables, show a message
    if (nodes.length === 0) {
      const svg = d3.select(svgRef.current)
        .attr('width', 800)
        .attr('height', 600);
      
      svg.append('text')
        .attr('x', 400)
        .attr('y', 300)
        .attr('text-anchor', 'middle')
        .attr('font-size', '18px')
        .attr('fill', '#6b7280')
        .text('No user tables found to visualize relationships');
      
      return;
    }

    // Set up D3
    const width = 800;
    const height = 600;
    const svg = d3.select(svgRef.current)
      .attr('width', width)
      .attr('height', height);

    // Color scale for node types (simplified for user data)
    const colorScale = d3.scaleOrdinal<string>()
      .domain(['user_data'])
      .range(['#10b981']);

    // Size scale for nodes based on row count
    const sizeScale = d3.scaleSqrt()
      .domain([0, d3.max(nodes, d => d.rowCount) || 1000])
      .range([15, 35]);

    // Force simulation
    const simulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(links).id((d: any) => d.id).distance(150))
      .force('charge', d3.forceManyBody().strength(-500))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius((d: any) => sizeScale(d.rowCount) + 10));

    // Create links
    const link = svg.append('g')
      .selectAll('line')
      .data(links)
      .enter().append('line')
      .attr('stroke', '#3b82f6')
      .attr('stroke-width', 3)
      .attr('stroke-opacity', 0.8)
      .attr('marker-end', 'url(#arrowhead)');

    // Create arrow marker
    svg.append('defs').append('marker')
      .attr('id', 'arrowhead')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 8)
      .attr('refY', 0)
      .attr('markerWidth', 8)
      .attr('markerHeight', 8)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#3b82f6');

    // Create nodes
    const node = svg.append('g')
      .selectAll('g')
      .data(nodes)
      .enter().append('g')
      .attr('cursor', 'pointer')
      .on('click', (event, d) => {
        const table = tables.find(t => `${t.table_schema}.${t.table_name}` === d.id);
        if (table) onTableClick(table);
      })
      .on('mouseover', (event, d) => {
        setHoveredNode(d.id);
        d3.select(event.currentTarget).select('circle').transition().duration(200).attr('r', sizeScale(d.rowCount) + 5);
      })
      .on('mouseout', (event, d) => {
        setHoveredNode(null);
        d3.select(event.currentTarget).select('circle').transition().duration(200).attr('r', sizeScale(d.rowCount));
      });

    // Add circles to nodes
    node.append('circle')
      .attr('r', (d: any) => sizeScale(d.rowCount))
      .attr('fill', (d: any) => colorScale(d.type))
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 3)
      .attr('opacity', (d: any) => selectedNode === d.id || hoveredNode === d.id ? 1 : 0.9);

    // Add labels to nodes
    node.append('text')
      .text((d: any) => d.name)
      .attr('text-anchor', 'middle')
      .attr('dy', (d: any) => sizeScale(d.rowCount) + 20)
      .attr('font-size', '14px')
      .attr('font-weight', '600')
      .attr('fill', '#1f2937')
      .style('pointer-events', 'none');

    // Add row count labels
    node.append('text')
      .text((d: any) => `${d.rowCount.toLocaleString()} rows`)
      .attr('text-anchor', 'middle')
      .attr('dy', (d: any) => sizeScale(d.rowCount) + 35)
      .attr('font-size', '12px')
      .attr('fill', '#6b7280')
      .style('pointer-events', 'none');

    // Update positions on simulation tick
    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node
        .attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    });

    // Cleanup
    return () => {
      simulation.stop();
    };
  }, [tables, tableColumns, selectedNode, hoveredNode, onTableClick]);

  return (
    <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Database Relationships</h3>
          <p className="text-sm text-gray-600">Interactive visualization of table connections</p>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
            <span>Your Data</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-500"></div>
            <span>Auth</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-purple-500"></div>
            <span>Storage</span>
          </div>
        </div>
      </div>
      
      <div className="border border-gray-200 rounded-lg overflow-hidden">
        <svg ref={svgRef} className="w-full h-[600px]"></svg>
      </div>
      
      <div className="mt-4 text-xs text-gray-500 text-center">
        💡 Click on any node to view table details • Node size represents row count • Lines show relationships
      </div>
    </div>
  );
}
