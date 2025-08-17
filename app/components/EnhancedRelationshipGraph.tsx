'use client';

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as d3 from 'd3';
import { TableInfo, ColumnInfo } from '../types/database';
import { 
  ZoomIn, ZoomOut, RotateCcw, Maximize2, Minimize2, 
  MousePointer, Hand, Search, Filter, Info, X, Play, Pause,
  Layers, Eye, EyeOff, Settings, Download, Share2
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
  vx?: number;
  vy?: number;
  radius?: number;
  color?: string;
  opacity?: number;
}

interface GraphLink {
  source: string | GraphNode;
  target: string | GraphNode;
  type: 'foreign_key' | 'primary_key' | 'index';
  strength: number;
  opacity?: number;
  width?: number;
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
  const [isSimulationRunning, setIsSimulationRunning] = useState(true);
  const [showSystemTables, setShowSystemTables] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [viewMode, setViewMode] = useState<'force' | 'radial' | 'hierarchical'>('force');

  // Create nodes with enhanced data
  const nodes: GraphNode[] = useMemo(() => {
    const filteredTables = showSystemTables ? tables : tables.filter(t => t.is_user_table);
    return filteredTables.map(table => {
      const nodeSize = Math.max(20, Math.min(60, Math.log(table.row_count + 1) * 8));
      const color = table.is_user_table ? '#10b981' : '#8b5cf6';
      
      return {
        id: `${table.table_schema}.${table.table_name}`,
        name: table.table_name,
        schema: table.table_schema,
        type: table.category || 'user_data',
        rowCount: table.row_count,
        columnCount: table.column_count,
        radius: nodeSize,
        color: color,
        opacity: 1
      };
    });
  }, [tables, showSystemTables]);

  // Create enhanced links with better relationship detection
  const links: GraphLink[] = useMemo(() => {
    const linkMap = new Map<string, GraphLink>();
    
    nodes.forEach(sourceNode => {
      const columns = tableColumns[sourceNode.id] || [];
      columns.forEach(column => {
        const columnName = column.column_name.toLowerCase();
        
        // Enhanced foreign key detection
        if (columnName.endsWith('_id') || columnName.endsWith('id') || 
            columnName.includes('foreign') || columnName.includes('reference')) {
          
          const potentialTableName = columnName
            .replace(/_id$/, '')
            .replace(/id$/, '')
            .replace(/_foreign$/, '')
            .replace(/_reference$/, '');
          
          nodes.forEach(targetNode => {
            if (targetNode.id !== sourceNode.id && 
                (targetNode.name.toLowerCase() === potentialTableName || 
                 targetNode.name.toLowerCase().includes(potentialTableName) ||
                 potentialTableName.includes(targetNode.name.toLowerCase()))) {
              
              const linkKey = `${sourceNode.id}-${targetNode.id}`;
              if (!linkMap.has(linkKey)) {
                linkMap.set(linkKey, {
                  source: sourceNode.id,
                  target: targetNode.id,
                  type: 'foreign_key',
                  strength: 0.7,
                  opacity: 0.6,
                  width: 2
                });
              }
            }
          });
        }
      });
    });
    
    return Array.from(linkMap.values());
  }, [nodes, tableColumns]);

  // Filter nodes based on search text
  const filteredNodes = useMemo(() => {
    if (!filterText) return nodes;
    return nodes.filter(node => 
      node.name.toLowerCase().includes(filterText.toLowerCase()) ||
      node.schema.toLowerCase().includes(filterText.toLowerCase())
    );
  }, [nodes, filterText]);

  const initializeGraph = useCallback(() => {
    if (!svgRef.current || filteredNodes.length === 0) return;

    // Clear previous graph
    d3.select(svgRef.current).selectAll("*").remove();

    const width = containerRef.current?.clientWidth || 1000;
    const height = 800;
    
    const svg = d3.select(svgRef.current)
      .attr('width', width)
      .attr('height', height)
      .style('background', 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)');

    // Add zoom behavior with smooth transitions
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 5])
      .on('zoom', (event) => {
        setZoomLevel(event.transform.k);
        svg.select('.graph-container').attr('transform', event.transform);
      });

    svg.call(zoom);

    // Create main container with gradient background
    const graphContainer = svg.append('g')
      .attr('class', 'graph-container');

    // Add background pattern
    const defs = svg.append('defs');
    
    // Create gradient for nodes
    const nodeGradient = defs.append('radialGradient')
      .attr('id', 'nodeGradient')
      .attr('cx', '30%')
      .attr('cy', '30%')
      .attr('r', '70%');
    
    nodeGradient.append('stop')
      .attr('offset', '0%')
      .attr('stop-color', '#ffffff')
      .attr('stop-opacity', 0.8);
    
    nodeGradient.append('stop')
      .attr('offset', '100%')
      .attr('stop-color', '#ffffff')
      .attr('stop-opacity', 0.2);

    // Create arrow marker with gradient
    defs.append('marker')
      .attr('id', 'arrowhead')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 20)
      .attr('refY', 0)
      .attr('markerWidth', 12)
      .attr('markerHeight', 12)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#ffffff')
      .attr('opacity', 0.8);

    // Create links with enhanced styling
    const link = graphContainer.append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(links)
      .enter().append('line')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', (d: any) => d.width || 2)
      .attr('stroke-opacity', (d: any) => d.opacity || 0.4)
      .attr('marker-end', 'url(#arrowhead)')
      .style('filter', 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))')
      .on('mouseover', (event, d) => {
        setHoveredLink(`${d.source}-${d.target}`);
        d3.select(event.currentTarget)
          .transition().duration(200)
          .attr('stroke-width', (d: any) => (d.width || 2) * 2)
          .attr('stroke-opacity', 1);
      })
      .on('mouseout', (event, d) => {
        setHoveredLink(null);
        d3.select(event.currentTarget)
          .transition().duration(200)
          .attr('stroke-width', (d: any) => d.width || 2)
          .attr('stroke-opacity', (d: any) => d.opacity || 0.4);
      });

    // Create nodes with enhanced styling
    const node = graphContainer.append('g')
      .attr('class', 'nodes')
      .selectAll('g')
      .data(filteredNodes)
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
          .transition().duration(300)
          .attr('r', (d: any) => (d.radius || 30) * 1.2)
          .attr('stroke-width', 4);
        
        // Highlight connected links
        link.style('stroke-opacity', (l: any) => 
          l.source === d.id || l.target === d.id ? 1 : 0.1
        );
      })
      .on('mouseout', (event, d) => {
        setHoveredNode(null);
        d3.select(event.currentTarget).select('circle')
          .transition().duration(300)
          .attr('r', (d: any) => d.radius || 30)
          .attr('stroke-width', 3);
        
        // Restore link opacity
        link.style('stroke-opacity', (d: any) => d.opacity || 0.4);
      });

    // Add main circle with gradient
    node.append('circle')
      .attr('r', (d: any) => d.radius || 30)
      .attr('fill', (d: any) => d.color || '#10b981')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 3)
      .style('filter', 'drop-shadow(0 4px 8px rgba(0,0,0,0.2))')
      .attr('opacity', (d: any) => d.opacity || 1);

    // Add inner glow circle
    node.append('circle')
      .attr('r', (d: any) => (d.radius || 30) * 0.7)
      .attr('fill', 'url(#nodeGradient)')
      .attr('opacity', 0.3);

    // Add outer glow for selected/hovered nodes
    node.append('circle')
      .attr('r', (d: any) => (d.radius || 30) + 10)
      .attr('fill', 'none')
      .attr('stroke', (d: any) => selectedNode === d.id ? '#3b82f6' : '#ffffff')
      .attr('stroke-width', 2)
      .attr('opacity', (d: any) => selectedNode === d.id || hoveredNode === d.id ? 0.8 : 0)
      .attr('class', 'glow')
      .style('filter', 'blur(2px)');

    // Add labels with enhanced styling
    node.append('text')
      .text((d: any) => d.name)
      .attr('text-anchor', 'middle')
      .attr('dy', (d: any) => (d.radius || 30) + 25)
      .attr('font-size', '14px')
      .attr('font-weight', '600')
      .attr('fill', '#ffffff')
      .style('pointer-events', 'none')
      .style('text-shadow', '0 2px 4px rgba(0,0,0,0.5)')
      .style('filter', 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))');

    // Add row count labels
    node.append('text')
      .text((d: any) => `${d.rowCount.toLocaleString()}`)
      .attr('text-anchor', 'middle')
      .attr('dy', (d: any) => (d.radius || 30) + 40)
      .attr('font-size', '11px')
      .attr('fill', '#ffffff')
      .attr('opacity', 0.8)
      .style('pointer-events', 'none')
      .style('text-shadow', '0 1px 2px rgba(0,0,0,0.5)');

    // Add schema labels
    node.append('text')
      .text((d: any) => d.schema)
      .attr('text-anchor', 'middle')
      .attr('dy', (d: any) => (d.radius || 30) + 55)
      .attr('font-size', '10px')
      .attr('fill', '#ffffff')
      .attr('opacity', 0.6)
      .style('pointer-events', 'none')
      .style('text-shadow', '0 1px 2px rgba(0,0,0,0.5)');

    // Enhanced force simulation
    const newSimulation = d3.forceSimulation(filteredNodes)
      .force('link', d3.forceLink(links).id((d: any) => d.id).distance(150).strength(0.3))
      .force('charge', d3.forceManyBody().strength(-1000))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius((d: any) => (d.radius || 30) + 20))
      .force('x', d3.forceX(width / 2).strength(0.1))
      .force('y', d3.forceY(height / 2).strength(0.1));

    setSimulation(newSimulation);

    // Update positions with smooth animations
    newSimulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node
        .attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    });

    // Add particle effects
    const particles = graphContainer.append('g')
      .attr('class', 'particles')
      .selectAll('circle')
      .data(d3.range(50))
      .enter().append('circle')
      .attr('r', 1)
      .attr('fill', '#ffffff')
      .attr('opacity', 0.3)
      .attr('cx', () => Math.random() * width)
      .attr('cy', () => Math.random() * height);

    // Animate particles
    const animateParticles = () => {
      particles
        .transition()
        .duration(3000 + Math.random() * 2000)
        .attr('cx', () => Math.random() * width)
        .attr('cy', () => Math.random() * height)
        .on('end', animateParticles);
    };
    animateParticles();

    return () => {
      newSimulation.stop();
    };
  }, [filteredNodes, links, selectedNode, hoveredNode, onTableClick, tables]);

  useEffect(() => {
    const cleanup = initializeGraph();
    return cleanup;
  }, [initializeGraph]);

  // Control simulation
  const toggleSimulation = () => {
    if (simulation) {
      if (isSimulationRunning) {
        simulation.stop();
      } else {
        simulation.alpha(0.3).restart();
      }
      setIsSimulationRunning(!isSimulationRunning);
    }
  };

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
    if (svgRef.current && filteredNodes.length > 0) {
      const svgElement = svgRef.current;
      const bbox = svgElement.getBBox();
      const fullWidth = svgElement.clientWidth;
      const fullHeight = svgElement.clientHeight;
      const width = bbox.width;
      const height = bbox.height;
      const midX = bbox.x + width / 2;
      const midY = bbox.y + height / 2;
      
      if (width === 0 || height === 0) return;
      
      const scale = 0.8 / Math.max(width / fullWidth, height / fullHeight);
      const translate = [fullWidth / 2 - scale * midX, fullHeight / 2 - scale * midY];
      
      d3.select(svgElement).transition().duration(750).call(
        d3.zoom<SVGSVGElement, unknown>().transform,
        d3.zoomIdentity.translate(translate[0], translate[1]).scale(scale)
      );
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
      {/* Header with enhanced controls */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Database Relationships</h3>
          <p className="text-sm text-gray-600">Interactive 3D-style visualization of table connections</p>
        </div>
        
        {/* Enhanced Controls */}
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search tables..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* View Mode */}
          <select
            value={viewMode}
            onChange={(e) => setViewMode(e.target.value as any)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="force">Force Layout</option>
            <option value="radial">Radial Layout</option>
            <option value="hierarchical">Hierarchical</option>
          </select>

          {/* System Tables Toggle */}
          <button
            onClick={() => setShowSystemTables(!showSystemTables)}
            className={`p-2 rounded-lg transition-colors ${
              showSystemTables ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'
            }`}
            title="Toggle System Tables"
          >
            {showSystemTables ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>

          {/* Simulation Control */}
          <button
            onClick={toggleSimulation}
            className={`p-2 rounded-lg transition-colors ${
              isSimulationRunning ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
            }`}
            title={isSimulationRunning ? 'Pause Animation' : 'Start Animation'}
          >
            {isSimulationRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          {/* Zoom Controls */}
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
      
      {/* Enhanced Graph Container */}
      <div 
        ref={containerRef}
        className="relative border border-gray-200 rounded-lg overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
      >
        <svg 
          ref={svgRef} 
          className="w-full h-[800px] cursor-grab active:cursor-grabbing"
        />
        
        {/* Enhanced Zoom Level Indicator */}
        <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm px-3 py-2 rounded-lg text-sm text-gray-600 border border-gray-200 shadow-lg">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4" />
            {Math.round(zoomLevel * 100)}%
          </div>
        </div>

        {/* Enhanced Legend */}
        <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm p-4 rounded-lg border border-gray-200 shadow-lg">
          <div className="text-xs font-medium text-gray-700 mb-3">Legend</div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-green-500 shadow-lg"></div>
              <span className="text-xs text-gray-600">Your Tables</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-purple-500 shadow-lg"></div>
              <span className="text-xs text-gray-600">System Tables</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-3 bg-white rounded-full shadow-lg"></div>
              <span className="text-xs text-gray-600">Relationships</span>
            </div>
          </div>
        </div>

        {/* Enhanced Instructions */}
        <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm p-4 rounded-lg border border-gray-200 shadow-lg max-w-xs">
          <div className="text-xs font-medium text-gray-700 mb-2">Controls</div>
          <div className="text-xs text-gray-600 space-y-1">
            <div>• Drag nodes to reposition</div>
            <div>• Click nodes to view details</div>
            <div>• Scroll to zoom in/out</div>
            <div>• Drag canvas to pan</div>
            <div>• Search to filter tables</div>
          </div>
        </div>

        {/* Stats Panel */}
        <div className="absolute bottom-4 right-4 bg-white/90 backdrop-blur-sm p-4 rounded-lg border border-gray-200 shadow-lg">
          <div className="text-xs font-medium text-gray-700 mb-2">Statistics</div>
          <div className="text-xs text-gray-600 space-y-1">
            <div>Tables: {filteredNodes.length}</div>
            <div>Relationships: {links.length}</div>
            <div>Total Rows: {filteredNodes.reduce((sum, n) => sum + n.rowCount, 0).toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* Enhanced Table Details Modal */}
      {showDetails && selectedTable && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full mx-4 max-h-[85vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">{selectedTable.table_name}</h3>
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
              <div className="grid grid-cols-4 gap-4 mb-6">
                <div className="text-center p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <div className="text-2xl font-bold text-blue-900">{selectedTable.column_count}</div>
                  <div className="text-sm text-blue-600">Columns</div>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-lg border border-green-200">
                  <div className="text-2xl font-bold text-green-900">{selectedTable.row_count.toLocaleString()}</div>
                  <div className="text-sm text-green-600">Rows</div>
                </div>
                <div className="text-center p-4 bg-purple-50 rounded-lg border border-purple-200">
                  <div className="text-2xl font-bold text-purple-900">
                    {(tableColumns[`${selectedTable.table_schema}.${selectedTable.table_name}`] || [])
                      .filter(col => col.column_name.toLowerCase().endsWith('_id')).length}
                  </div>
                  <div className="text-sm text-purple-600">Relations</div>
                </div>
                <div className="text-center p-4 bg-orange-50 rounded-lg border border-orange-200">
                  <div className="text-2xl font-bold text-orange-900">
                    {Math.round((selectedTable.row_count / 1000) * 100) / 100}
                  </div>
                  <div className="text-sm text-orange-600">Size (KB)</div>
                </div>
              </div>
              
              <div className="space-y-4">
                <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Schema
                </h4>
                <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(tableColumns[`${selectedTable.table_schema}.${selectedTable.table_name}`] || [])
                      .slice(0, 15).map((column, index) => (
                      <div key={index} className="flex items-center justify-between text-sm p-2 bg-white rounded border">
                        <span className="font-medium text-gray-900">{column.column_name}</span>
                        <span className="text-gray-600 text-xs">{column.data_type}</span>
                      </div>
                    ))}
                  </div>
                  {(tableColumns[`${selectedTable.table_schema}.${selectedTable.table_name}`] || []).length > 15 && (
                    <div className="text-xs text-gray-500 text-center mt-3 p-2 bg-gray-100 rounded">
                      +{(tableColumns[`${selectedTable.table_schema}.${selectedTable.table_name}`] || []).length - 15} more columns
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
