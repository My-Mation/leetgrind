"use client";

import { useRef, useEffect, useMemo, useState, useCallback } from "react";
import type { TopicTreeNode } from "@/lib/api";

// ---- Graph data structures ----

interface GNode {
  id: string;
  label: string;
  solvedCount: number;
  status: TopicTreeNode["status"];
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  isDragging: boolean;
}

interface GLink {
  source: string;
  target: string;
}

const STATUS_OPACITY: Record<string, number> = {
  mastered: 1.0,
  proficient: 0.8,
  developing: 0.6,
  weak: 0.4,
  untouched: 0.2,
};

const NODE_RADIUS: Record<number, number> = { 0: 26, 1: 18, 2: 14, 3: 10 };

// Recursively filter out untouched topics (solvedCount === 0 with no solved children)
function filterTree(nodes: TopicTreeNode[]): TopicTreeNode[] {
  return nodes
    .map((node) => ({
      ...node,
      children: filterTree(node.children),
    }))
    .filter((node) => node.solvedCount > 0 || node.children.length > 0);
}

function flattenTree(
  tree: TopicTreeNode[],
  width: number,
  height: number
): { nodes: GNode[]; links: GLink[] } {
  const nodes: GNode[] = [];
  const links: GLink[] = [];
  const cx = width / 2;
  const cy = height / 2;
  const roots = tree.length;

  function walk(
    node: TopicTreeNode,
    parentId: string | null,
    level: number,
    index: number,
    siblingCount: number
  ) {
    const id = `${node.slug}-${level}-${index}`;
    let x: number, y: number;
    if (level === 0) {
      const angle = ((index + 0.5) / roots) * Math.PI - Math.PI / 2;
      const radius = Math.min(width, height) * 0.3;
      x = cx + Math.cos(angle) * radius;
      y = cy + Math.sin(angle) * radius * 0.6;
    } else {
      x = cx + (Math.random() - 0.5) * 200;
      y = cy + (Math.random() - 0.5) * 150;
    }
    nodes.push({
      id,
      label: node.topic,
      solvedCount: node.solvedCount,
      status: node.status,
      level,
      x,
      y,
      vx: 0,
      vy: 0,
      isDragging: false,
    });
    if (parentId) {
      links.push({ source: parentId, target: id });
    }
    node.children.forEach((child, ci) => {
      walk(child, id, level + 1, ci, node.children.length);
    });
  }

  tree.forEach((root, i) => walk(root, null, 0, i, roots));
  return { nodes, links };
}

// Compute a rubber-band curved path between two points
function rubberBandPath(ax: number, ay: number, bx: number, by: number): string {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 1) return `M${ax},${ay} L${bx},${by}`;
  // Perpendicular direction for curve offset
  const perpX = -dy / dist;
  const perpY = dx / dist;
  // Sag amount: more sag for longer links (rubber band effect)
  const sag = Math.min(30, dist * 0.12);
  // Control point: midpoint + perpendicular offset
  const mx = (ax + bx) / 2 + perpX * sag;
  const my = (ay + by) / 2 + perpY * sag;
  return `M${ax.toFixed(1)},${ay.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`;
}

export function PhysicsTree({ nodes: tree }: { nodes: TopicTreeNode[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ width: 800, height: 500 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Measure container
  useEffect(() => {
    const measure = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setDims({
          width: Math.max(400, rect.width),
          height: Math.max(400, Math.min(700, rect.width * 0.6)),
        });
      }
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Filter untouched topics, then flatten
  const filteredTree = useMemo(() => filterTree(tree), [tree]);
  const { nodes: graphNodes, links } = useMemo(
    () => flattenTree(filteredTree, dims.width, dims.height),
    [filteredTree, dims]
  );

  const nodesRef = useRef<GNode[]>(graphNodes);
  const nodeEls = useRef<Map<string, SVGGElement>>(new Map());
  const linkEls = useRef<Map<string, SVGPathElement>>(new Map());
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);

  // Update ref when graph changes
  useEffect(() => {
    nodesRef.current = graphNodes.map((n) => ({ ...n }));
  }, [graphNodes]);

  // Physics simulation
  useEffect(() => {
    let raf: number;
    const cx = dims.width / 2;
    const cy = dims.height / 2;

    const tick = () => {
      const ns = nodesRef.current;
      if (ns.length === 0) {
        raf = requestAnimationFrame(tick);
        return;
      }

      // 1. Repulsion (all pairs)
      for (let i = 0; i < ns.length; i++) {
        for (let j = i + 1; j < ns.length; j++) {
          const a = ns[i];
          const b = ns[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy;
          const dist = Math.max(5, Math.sqrt(distSq));
          const force = 4000 / (distSq + 100);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }

      // 2. Attraction (links) — spring force
      const nodeMap = new Map(ns.map((n) => [n.id, n]));
      for (const link of links) {
        const a = nodeMap.get(link.source);
        const b = nodeMap.get(link.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const restLen = 60 + Math.max(a.level, b.level) * 25;
        const force = (dist - restLen) * 0.015;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }

      // 3. Gravity toward center
      for (const n of ns) {
        n.vx += (cx - n.x) * 0.002;
        n.vy += (cy - n.y) * 0.002;
      }

      // 4. Update positions + damping
      for (const n of ns) {
        if (n.isDragging) continue;
        n.vx *= 0.82;
        n.vy *= 0.82;
        n.x += n.vx;
        n.y += n.vy;
        const r = NODE_RADIUS[n.level] ?? 12;
        n.x = Math.max(r + 10, Math.min(dims.width - r - 10, n.x));
        n.y = Math.max(r + 10, Math.min(dims.height - r - 10, n.y));
      }

      // 5. Update DOM directly — nodes
      for (const n of ns) {
        const el = nodeEls.current.get(n.id);
        if (el) {
          el.setAttribute("transform", `translate(${n.x.toFixed(1)},${n.y.toFixed(1)})`);
        }
      }
      // 5b. Update DOM directly — links (rubber band curves)
      for (const link of links) {
        const a = nodeMap.get(link.source);
        const b = nodeMap.get(link.target);
        if (!a || !b) continue;
        const el = linkEls.current.get(`${link.source}-${link.target}`);
        if (el) {
          el.setAttribute("d", rubberBandPath(a.x, a.y, b.x, b.y));
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [links, dims]);

  // Drag handlers
  const onNodeMouseDown = useCallback((e: React.MouseEvent, node: GNode) => {
    e.preventDefault();
    const pt = svgRef.current?.createSVGPoint();
    if (!pt) return;
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return;
    const svgPt = pt.matrixTransform(ctm.inverse());
    draggingRef.current = {
      id: node.id,
      offsetX: svgPt.x - node.x,
      offsetY: svgPt.y - node.y,
    };
    const ns = nodesRef.current;
    const n = ns.find((n) => n.id === node.id);
    if (n) n.isDragging = true;
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = draggingRef.current;
      if (!drag || !svgRef.current) return;
      const pt = svgRef.current.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const ctm = svgRef.current.getScreenCTM();
      if (!ctm) return;
      const svgPt = pt.matrixTransform(ctm.inverse());
      const ns = nodesRef.current;
      const n = ns.find((n) => n.id === drag.id);
      if (n) {
        n.x = svgPt.x - drag.offsetX;
        n.y = svgPt.y - drag.offsetY;
        n.vx = 0;
        n.vy = 0;
      }
    };
    const onUp = () => {
      const drag = draggingRef.current;
      if (drag) {
        const ns = nodesRef.current;
        const n = ns.find((n) => n.id === drag.id);
        if (n) n.isDragging = false;
        draggingRef.current = null;
      }
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  const hovered = hoveredId ? graphNodes.find((n) => n.id === hoveredId) : null;

  return (
    <div ref={containerRef} className="w-full relative">
      <svg
        ref={svgRef}
        width={dims.width}
        height={dims.height}
        className="w-full h-auto"
      >
        {/* Links — rubber band curved paths */}
        <g>
          {links.map((link) => {
            const a = graphNodes.find((n) => n.id === link.source);
            const b = graphNodes.find((n) => n.id === link.target);
            if (!a || !b) return null;
            const key = `${link.source}-${link.target}`;
            return (
              <path
                key={key}
                ref={(el) => {
                  if (el) linkEls.current.set(key, el);
                }}
                d={rubberBandPath(a.x, a.y, b.x, b.y)}
                fill="none"
                stroke="var(--primary)"
                strokeWidth={hoveredId && (hoveredId === link.source || hoveredId === link.target) ? 2 : 1.2}
                strokeOpacity={hoveredId && (hoveredId === link.source || hoveredId === link.target) ? 0.6 : 0.25}
                strokeLinecap="round"
              />
            );
          })}
        </g>
        {/* Nodes */}
        <g>
          {graphNodes.map((node) => {
            const r = NODE_RADIUS[node.level] ?? 12;
            const opacity = STATUS_OPACITY[node.status] ?? 0.3;
            const isHovered = hoveredId === node.id;
            return (
              <g
                key={node.id}
                ref={(el) => {
                  if (el) nodeEls.current.set(node.id, el);
                }}
                transform={`translate(${node.x},${node.y})`}
                style={{ cursor: "grab" }}
                onMouseDown={(e) => onNodeMouseDown(e, node)}
                onMouseEnter={() => setHoveredId(node.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                <circle
                  r={isHovered ? r + 4 : r}
                  fill="var(--primary)"
                  fillOpacity={opacity * 0.15}
                  stroke="var(--primary)"
                  strokeWidth={isHovered ? 2 : 1}
                  strokeOpacity={opacity}
                />
                {node.solvedCount > 0 && (
                  <text
                    textAnchor="middle"
                    dy="0.35em"
                    className="font-mono-num"
                    style={{
                      fontSize: node.level === 0 ? "11px" : node.level === 1 ? "9px" : "7px",
                      fill: "var(--foreground)",
                      fontWeight: node.level === 0 ? 600 : 400,
                      pointerEvents: "none",
                    }}
                  >
                    {node.solvedCount}
                  </text>
                )}
                <text
                  textAnchor="middle"
                  dy={r + 14}
                  style={{
                    fontSize: node.level === 0 ? "11px" : node.level === 1 ? "10px" : "9px",
                    fill: "var(--muted-foreground)",
                    fontFamily: "var(--font-geist-mono)",
                    pointerEvents: "none",
                  }}
                >
                  {node.label.length > 16 ? node.label.slice(0, 15) + "…" : node.label}
                </text>
                <text
                  textAnchor="middle"
                  dy={r + 26}
                  style={{
                    fontSize: "7px",
                    fill: "var(--muted-foreground)",
                    opacity: 0.6,
                    fontFamily: "var(--font-geist-mono)",
                    textTransform: "uppercase" as any,
                    pointerEvents: "none",
                  }}
                >
                  {node.status}
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      {/* Hover tooltip */}
      {hovered && (
        <div
          className="absolute pointer-events-none z-20 rounded-md border border-border/60 bg-popover px-3 py-2 shadow-lg"
          style={{
            left: `${(hovered.x / dims.width) * 100}%`,
            top: `${(hovered.y / dims.height) * 100}%`,
            transform: "translate(-50%, -120%)",
          }}
        >
          <div className="text-xs font-medium text-foreground">{hovered.label}</div>
          <div className="text-[10px] text-muted-foreground font-mono-num">
            {hovered.solvedCount} solved · {hovered.status}
          </div>
        </div>
      )}
    </div>
  );
}
