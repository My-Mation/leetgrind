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
  cross?: boolean;
}

const STATUS_OPACITY: Record<string, number> = {
  mastered: 1.0,
  proficient: 0.8,
  developing: 0.6,
  weak: 0.4,
  untouched: 0.2,
};

const NODE_RADIUS: Record<number, number> = { 0: 28, 1: 20, 2: 16, 3: 12 };

// Conceptual cross-links between topics that are related but not parent-child
// Format: [parentSlugA, parentSlugB] — matched at level 1
const CROSS_LINKS: Array<[string, string]> = [
  ["array", "two-pointers"],
  ["array", "hash-table"],
  ["two-pointers", "sliding-window"],
  ["two-pointers", "string"],
  ["two-pointers", "linked-list"],
  ["binary-search", "divide-and-conquer"],
  ["binary-search", "array"],
  ["tree", "depth-first-search"],
  ["tree", "breadth-first-search"],
  ["depth-first-search", "breadth-first-search"],
  ["graph", "depth-first-search"],
  ["graph", "breadth-first-search"],
  ["dynamic-programming", "recursion"],
  ["stack", "monotonic-stack"],
  ["sorting", "two-pointers"],
  ["sorting", "greedy"],
  ["math", "bit-manipulation"],
  ["backtracking", "recursion"],
  ["hash-table", "counting"],
  ["prefix-sum", "array"],
  ["greedy", "sorting"],
  ["binary-tree", "depth-first-search"],
  ["binary-tree", "breadth-first-search"],
];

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
  // Track slug→id mapping for cross-links
  const slugToId = new Map<string, string>();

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
      // Spread roots horizontally across full width with slight vertical scatter
      const spread = 0.85; // use 85% of width
      x = cx + ((index + 0.5) / roots - 0.5) * width * spread;
      y = cy + (Math.random() - 0.5) * height * 0.3;
    } else {
      x = cx + (Math.random() - 0.5) * 150;
      y = cy + (Math.random() - 0.5) * 100;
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
    // Map slug at level 1 for cross-linking
    if (level === 1) slugToId.set(node.slug, id);
    if (parentId) {
      links.push({ source: parentId, target: id });
    }
    node.children.forEach((child, ci) => {
      walk(child, id, level + 1, ci, node.children.length);
    });
  }

  tree.forEach((root, i) => walk(root, null, 0, i, roots));

  // Add cross-links between conceptually related topics
  for (const [slugA, slugB] of CROSS_LINKS) {
    const idA = slugToId.get(slugA);
    const idB = slugToId.get(slugB);
    if (idA && idB) {
      links.push({ source: idA, target: idB, cross: true });
    }
  }

  return { nodes, links };
}

function rubberBandPath(ax: number, ay: number, bx: number, by: number): string {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 1) return `M${ax},${ay} L${bx},${by}`;
  const perpX = -dy / dist;
  const perpY = dx / dist;
  const sag = Math.min(25, dist * 0.1);
  const mx = (ax + bx) / 2 + perpX * sag;
  const my = (ay + by) / 2 + perpY * sag;
  return `M${ax.toFixed(1)},${ay.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`;
}

export function PhysicsTree({ nodes: tree }: { nodes: TopicTreeNode[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ width: 800, height: 450 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const measure = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setDims({
          width: Math.max(400, rect.width),
          height: Math.max(320, Math.min(380, rect.width * 0.33)),
        });
      }
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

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
          const force = 6000 / (distSq + 100);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }

      // 2. Attraction (links) — stronger spring
      const nodeMap = new Map(ns.map((n) => [n.id, n]));
      for (const link of links) {
        const a = nodeMap.get(link.source);
        const b = nodeMap.get(link.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const restLen = link.cross ? 110 + Math.max(a.level, b.level) * 15 : 75 + Math.max(a.level, b.level) * 30;
        const k = link.cross ? 0.008 : 0.03;
        const force = (dist - restLen) * k;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }

      // 3. Weaker gravity toward center — let nodes spread horizontally
      for (const n of ns) {
        n.vx += (cx - n.x) * 0.003;
        n.vy += (cy - n.y) * 0.005;
      }

      // 4. Constant drift — never fully still
      for (const n of ns) {
        n.vx += (Math.random() - 0.5) * 0.12;
        n.vy += (Math.random() - 0.5) * 0.12;
      }

      // 5. Update positions + damping
      for (const n of ns) {
        if (n.isDragging) continue;
        n.vx *= 0.85;
        n.vy *= 0.85;
        n.x += n.vx;
        n.y += n.vy;
        const r = NODE_RADIUS[n.level] ?? 12;
        n.x = Math.max(r + 5, Math.min(dims.width - r - 5, n.x));
        n.y = Math.max(r + 5, Math.min(dims.height - r - 5, n.y));
      }

      // 6. Update DOM
      for (const n of ns) {
        const el = nodeEls.current.get(n.id);
        if (el) {
          el.setAttribute("transform", `translate(${n.x.toFixed(1)},${n.y.toFixed(1)})`);
        }
      }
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

  // Drag — fixed: use getBoundingClientRect for accurate coordinate mapping
  const onNodeMouseDown = useCallback((e: React.MouseEvent, node: GNode) => {
    e.preventDefault();
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    // Scale mouse coords to SVG coordinate space
    const scaleX = dims.width / rect.width;
    const scaleY = dims.height / rect.height;
    const svgX = (e.clientX - rect.left) * scaleX;
    const svgY = (e.clientY - rect.top) * scaleY;
    draggingRef.current = {
      id: node.id,
      offsetX: svgX - node.x,
      offsetY: svgY - node.y,
    };
    const ns = nodesRef.current;
    const n = ns.find((n) => n.id === node.id);
    if (n) n.isDragging = true;
  }, [dims]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = draggingRef.current;
      if (!drag || !svgRef.current) return;
      const svg = svgRef.current;
      const rect = svg.getBoundingClientRect();
      const scaleX = dims.width / rect.width;
      const scaleY = dims.height / rect.height;
      const svgX = (e.clientX - rect.left) * scaleX;
      const svgY = (e.clientY - rect.top) * scaleY;
      const ns = nodesRef.current;
      const n = ns.find((n) => n.id === drag.id);
      if (n) {
        n.x = svgX - drag.offsetX;
        n.y = svgY - drag.offsetY;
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
  }, [dims]);

  const hovered = hoveredId ? graphNodes.find((n) => n.id === hoveredId) : null;

  // Truncate label for fitting inside circle
  const truncateLabel = (label: string, level: number) => {
    const maxLen = level === 0 ? 10 : level === 1 ? 8 : 6;
    return label.length > maxLen ? label.slice(0, maxLen - 1) + "…" : label;
  };

  return (
    <div ref={containerRef} className="w-full relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${dims.width} ${dims.height}`}
        width={dims.width}
        height={dims.height}
        className="w-full h-auto"
      >
        {/* Links — rubber band curves */}
        <g>
          {links.map((link) => {
            const a = graphNodes.find((n) => n.id === link.source);
            const b = graphNodes.find((n) => n.id === link.target);
            if (!a || !b) return null;
            const key = `${link.source}-${link.target}`;
            const isHovered = hoveredId && (hoveredId === link.source || hoveredId === link.target);
            return (
              <path
                key={key}
                ref={(el) => {
                  if (el) linkEls.current.set(key, el);
                }}
                d={rubberBandPath(a.x, a.y, b.x, b.y)}
                fill="none"
                stroke="var(--primary)"
                strokeWidth={isHovered ? 2 : link.cross ? 0.8 : 1.2}
                strokeOpacity={isHovered ? 0.6 : link.cross ? 0.12 : 0.25}
                strokeDasharray={link.cross ? "3 4" : undefined}
                strokeLinecap="round"
              />
            );
          })}
        </g>
        {/* Nodes — topic name INSIDE circle */}
        <g>
          {graphNodes.map((node) => {
            const r = NODE_RADIUS[node.level] ?? 12;
            const opacity = STATUS_OPACITY[node.status] ?? 0.3;
            const isHovered = hoveredId === node.id;
            const label = truncateLabel(node.label, node.level);
            const showCount = node.solvedCount > 0;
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
                {/* Outer ring for mastered nodes */}
                {node.status === "mastered" && (
                  <circle
                    r={isHovered ? r + 5 : r + 3}
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth={1.5}
                    strokeOpacity={0.4}
                    strokeDasharray="2 3"
                  />
                )}
                <circle
                  r={isHovered ? r + 3 : r}
                  fill="var(--primary)"
                  fillOpacity={
                    node.level === 0 ? 1.0 :
                    node.level === 1 ? 0.85 :
                    node.level === 2 ? 0.65 : 0.5
                  }
                  stroke="var(--primary)"
                  strokeWidth={
                    node.status === "mastered" ? 2 :
                    node.status === "proficient" ? 1.5 : 1
                  }
                  strokeOpacity={1}
                  strokeDasharray={node.status === "weak" ? "3 2" : undefined}
                />
                {/* Topic name inside circle */}
                <text
                  textAnchor="middle"
                  dy={showCount ? "-0.3em" : "0.35em"}
                  style={{
                    fontSize: node.level === 0 ? "9px" : node.level === 1 ? "8px" : "7px",
                    fill: "var(--primary-foreground)",
                    fontWeight: node.level === 0 ? 600 : 400,
                    fontFamily: "var(--font-geist-mono)",
                    pointerEvents: "none",
                  }}
                >
                  {label}
                </text>
                {/* Solved count below name (inside circle, only for L0/L1) */}
                {showCount && (node.level <= 1) && (
                  <text
                    textAnchor="middle"
                    dy="0.9em"
                    style={{
                      fontSize: node.level === 0 ? "8px" : "7px",
                      fill: "var(--primary-foreground)",
                      fontWeight: 600,
                      fontFamily: "var(--font-geist-mono)",
                      pointerEvents: "none",
                    }}
                  >
                    {node.solvedCount}
                  </text>
                )}
                {/* Solved count inside for small nodes */}
                {showCount && node.level > 1 && (
                  <text
                    textAnchor="middle"
                    dy="0.35em"
                    style={{
                      fontSize: "8px",
                      fill: "var(--primary-foreground)",
                      fontWeight: 600,
                      fontFamily: "var(--font-geist-mono)",
                      pointerEvents: "none",
                    }}
                  >
                    {node.solvedCount}
                  </text>
                )}
                {/* Status label below circle */}
                <text
                  textAnchor="middle"
                  dy={r + 12}
                  style={{
                    fontSize: "6px",
                    fill: "var(--muted-foreground)",
                    opacity: 0.5,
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
