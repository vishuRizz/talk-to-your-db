'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import * as d3 from 'd3';
import { TableInfo, ColumnInfo } from '../types/database';
import { 
  ZoomIn, ZoomOut, RotateCcw, Maximize2, Minimize2, 
  MousePointer, Hand, Search, Filter, Info, X
} from 'lucide-react';

interface EnhancedRelationshipGraphProps {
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
  fx?: number | null;
  fy?: number | null;
}

interface GraphLink {
  source: string;
  target: string;
  type: 'foreign_key' | 'primary_key' | 'index';
  strength: number;
}

export default function EnhancedRelationshipGraph({ tables, tableColumns, onTableClick }: EnhancedRelationshipGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [hoveredLink, setHoveredLink] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [selectedTable, setSelectedTable] = useState<TableInfo | null>(null);
  const [simulation, setSimulation] = useState<d3.Simulation<GraphNode, GraphLink> | null>(null);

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
                type: 'foreign_key',
                strength: 0.7
              });
            }
          }
        });
      }
    });
  });

  const initializeGraph = useCallback(() => {
    if (!svgRef.current || nodes.length === 0) return;

    // Clear previous graph
    d3.select(svgRef.current).selectAll("*").remove();

    const width = 1000;
    const height = 700;
    const svg = d3.select(svgRef.current)
      .attr('width', width)
      .attr('height', height);

    // Add zoom behavior
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        setZoomLevel(event.transform.k);
        svg.select('.graph-container').attr('transform', event.transform);
      });

    svg.call(zoom);

    // Create main container for the graph
    const graphContainer = svg.append('g')
      .attr('class', 'graph-container');

    // Color scale for node types
    const colorScale = d3.scaleOrdinal<string>()
      .domain(['user_data'])
      .range(['#10b981']);

    // Size scale for nodes based on row count
    const sizeScale = d3.scaleSqrt()
      .domain([0, d3.max(nodes, d => d.rowCount) || 1000])
      .range([20, 50]);

    // Create arrow marker
    graphContainer.append('defs').append('marker')
      .attr('id', 'arrowhead')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 15)
      .attr('refY', 0)
      .attr('markerWidth', 10)
      .attr('markerHeight', 10)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#3b82f6')
      .attr('opacity', 0.8);

    // Create links
    const link = graphContainer.append('g')
      .selectAll('line')
      .data(links)
      .enter().append('line')
      .attr('stroke', '#3b82f6')
      .attr('stroke-width', 3)
      .attr('stroke-opacity', 0.6)
      .attr('marker-end', 'url(#arrowhead)')
      .on('mouseover', (event, d) => {
        setHoveredLink(`${d.source}-${d.target}`);
        d3.select(event.currentTarget)
          .attr('stroke-width', 5)
          .attr('stroke-opacity', 1);
      })
      .on('mouseout', (event, d) => {
        setHoveredLink(null);
        d3.select(event.currentTarget)
          .attr('stroke-width', 3)
          .attr('stroke-opacity', 0.6);
      });

    // Create nodes
    const node = graphContainer.append('g')
      .selectAll('g')
      .data(nodes)
      .enter().append('g')
      .attr('cursor', 'pointer')
      .call(d3.drag<SVGGElement, GraphNode>()
        .on('start', (event, d) => {
          setIsDragging(true);
          if (!event.active) simulation?.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on('drag', (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on('end', (event, d) => {
          setIsDragging(false);
          if (!event.active) simulation?.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        })
      )
      .on('click', (event, d) => {
        const table = tables.find(t => `${t.table_schema}.${t.table_name}` === d.id);
        if (table) {
          setSelectedTable(table);
          setShowDetails(true);
          onTableClick(table);
        }
      })
      .on('mouseover', (event, d) => {
        setHoveredNode(d.id);
        d3.select(event.currentTarget).select('circle')
          .transition().duration(200)
          .attr('r', sizeScale(d.rowCount) + 5)
          .attr('stroke-width', 4);
      })
      .on('mouseout', (event, d) => {
        setHoveredNode(null);
        d3.select(event.currentTarget).select('circle')
          .transition().duration(200)
          .attr('r', sizeScale(d.rowCount))
          .attr('stroke-width', 3);
      });

    // Add circles to nodes
    node.append('circle')
      .attr('r', (d: any) => sizeScale(d.rowCount))
      .attr('fill', (d: any) => colorScale(d.type))
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 3)
      .attr('opacity', (d: any) => selectedNode === d.id || hoveredNode === d.id ? 1 : 0.9);

    // Add glow effect for selected/hovered nodes
    node.append('circle')
      .attr('r', (d: any) => sizeScale(d.rowCount) + 8)
      .attr('fill', 'none')
      .attr('stroke', (d: any) => selectedNode === d.id ? '#3b82f6' : '#10b981')
      .attr('stroke-width', 2)
      .attr('opacity', (d: any) => selectedNode === d.id || hoveredNode === d.id ? 0.6 : 0)
      .attr('class', 'glow');

    // Add labels to nodes
    node.append('text')
      .text((d: any) => d.name)
      .attr('text-anchor', 'middle')
      .attr('dy', (d: any) => sizeScale(d.rowCount) + 25)
      .attr('font-size', '14px')
      .attr('font-weight', '600')
      .attr('fill', '#1f2937')
      .style('pointer-events', 'none')
      .style('text-shadow', '0 1px 2px rgba(255,255,255,0.8)');

    // Add row count labels
    node.append('text')
      .text((d: any) => `${d.rowCount.toLocaleString()} rows`)
      .attr('text-anchor', 'middle')
      .attr('dy', (d: any) => sizeScale(d.rowCount) + 40)
      .attr('font-size', '12px')
      .attr('fill', '#6b7280')
      .style('pointer-events', 'none')
      .style('text-shadow', '0 1px 2px rgba(255,255,255,0.8)');

    // Force simulation
    const newSimulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(links).id((d: any) => d.id).distance(200).strength(0.3))
      .force('charge', d3.forceManyBody().strength(-800))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius((d: any) => sizeScale(d.rowCount) + 20));

    setSimulation(newSimulation);

    // Update positions on simulation tick
    newSimulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node
        .attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    });

    // If no user tables, show a message
    if (nodes.length === 0) {
      graphContainer.append('text')
        .attr('x', width / 2)
        .attr('y', height / 2)
        .attr('text-anchor', 'middle')
        .attr('font-size', '18px')
        .attr('fill', '#6b7280')
        .text('No user tables found to visualize relationships');
    }

    return () => {
      newSimulation.stop();
    };
  }, [tables, tableColumns, selectedNode, hoveredNode, onTableClick]);

  useEffect(() => {
    const cleanup = initializeGraph();
    return cleanup;
  }, [initializeGraph]);

  const resetZoom = () => {
    if (svgRef.current) {
      d3.select(svgRef.current).transition().duration(750).call(
        d3.zoom<SVGSVGElement, unknown>().transform,
        d3.zoomIdentity
      );
    }
  };

  const zoomIn = () => {
    if (svgRef.current) {
      d3.select(svgRef.current).transition().duration(300).call(
        d3.zoom<SVGSVGElement, unknown>().scaleBy,
        1.3
      );
    }
  };

  const zoomOut = () => {
    if (svgRef.current) {
      d3.select(svgRef.current).transition().duration(300).call(
        d3.zoom<SVGSVGElement, unknown>().scaleBy,
        1 / 1.3
      );
    }
  };

  const fitToScreen = () => {
    if (svgRef.current && nodes.length > 0) {
      const svgElement = svgRef.current;
      const bbox = svgElement.getBBox();
      const fullWidth = svgElement.clientWidth;
      const fullHeight = svgElement.clientHeight;
      const width = bbox.width;
      const height = bbox.height;
      const midX = bbox.x + width / 2;
      const midY = bbox.y + height / 2;
      
      if (width === 0 || height === 0) return;
      
      const scale = 0.9 / Math.max(width / fullWidth, height / fullHeight);
      const translate = [fullWidth / 2 - scale * midX, fullHeight / 2 - scale * midY];
      
      d3.select(svgElement).transition().duration(750).call(
        d3.zoom<SVGSVGElement, unknown>().transform,
        d3.zoomIdentity.translate(translate[0], translate[1]).scale(scale)
      );
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Database Relationships</h3>
          <p className="text-sm text-gray-600">Interactive visualization of table connections</p>
        </div>
        
        {/* Controls */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-gray-100 rounded-lg p-1">
            <button
              onClick={zoomIn}
              className="p-2 hover:bg-white rounded-md transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={zoomOut}
              className="p-2 hover:bg-white rounded-md transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={resetZoom}
              className="p-2 hover:bg-white rounded-md transition-colors"
              title="Reset Zoom"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={fitToScreen}
              className="p-2 hover:bg-white rounded-md transition-colors"
              title="Fit to Screen"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
      
      {/* Graph Container */}
      <div 
        ref={containerRef}
        className="relative border border-gray-200 rounded-lg overflow-hidden bg-gradient-to-br from-gray-50 to-blue-50"
      >
        <svg 
          ref={svgRef} 
          className="w-full h-[700px] cursor-grab active:cursor-grabbing"
        />
        
        {/* Zoom Level Indicator */}
        <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm px-3 py-1 rounded-lg text-sm text-gray-600 border border-gray-200">
          {Math.round(zoomLevel * 100)}%
        </div>

        {/* Legend */}
        <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm p-3 rounded-lg border border-gray-200">
          <div className="text-xs font-medium text-gray-700 mb-2">Legend</div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-500"></div>
              <span className="text-xs text-gray-600">Your Tables</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <span className="text-xs text-gray-600">Relationships</span>
            </div>
          </div>
        </div>

        {/* Instructions */}
        <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm p-3 rounded-lg border border-gray-200 max-w-xs">
          <div className="text-xs font-medium text-gray-700 mb-2">Controls</div>
          <div className="text-xs text-gray-600 space-y-1">
            <div>• Drag nodes to reposition</div>
            <div>• Click nodes to view details</div>
            <div>• Scroll to zoom in/out</div>
            <div>• Drag canvas to pan</div>
          </div>
        </div>
      </div>

      {/* Table Details Modal */}
      {showDetails && selectedTable && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">{selectedTable.table_name}</h3>
                  <p className="text-gray-600">{selectedTable.table_schema} • {selectedTable.description}</p>
                </div>
                <button
                  onClick={() => setShowDetails(false)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <div className="p-6">
              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-900">{selectedTable.column_count}</div>
                  <div className="text-sm text-blue-600">Columns</div>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-900">{selectedTable.row_count.toLocaleString()}</div>
                  <div className="text-sm text-green-600">Rows</div>
                </div>
                <div className="text-center p-4 bg-purple-50 rounded-lg">
                  <div className="text-2xl font-bold text-purple-900">
                    {(tableColumns[`${selectedTable.table_schema}.${selectedTable.table_name}`] || [])
                      .filter(col => col.column_name.toLowerCase().endsWith('_id')).length}
                  </div>
                  <div className="text-sm text-purple-600">Relations</div>
                </div>
              </div>
              
              <div className="space-y-4">
                <h4 className="font-semibold text-gray-900">Schema</h4>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(tableColumns[`${selectedTable.table_schema}.${selectedTable.table_name}`] || [])
                      .slice(0, 10).map((column, index) => (
                      <div key={index} className="flex items-center justify-between text-sm">
                        <span className="font-medium text-gray-900">{column.column_name}</span>
                        <span className="text-gray-600">{column.data_type}</span>
                      </div>
                    ))}
                  </div>
                  {(tableColumns[`${selectedTable.table_schema}.${selectedTable.table_name}`] || []).length > 10 && (
                    <div className="text-xs text-gray-500 text-center mt-2">
                      +{(tableColumns[`${selectedTable.table_schema}.${selectedTable.table_name}`] || []).length - 10} more columns
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
