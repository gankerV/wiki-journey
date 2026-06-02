// graph.jsx — wiki-journey knowledge graph, connected to live /api/rank backend
const { useState, useRef, useEffect, useMemo, useCallback } = React;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function hashCode(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}

function thumbGradient(id) {
  const h = hashCode(id);
  const a = ((h % 360) + 360) % 360;
  const b = (a + 46) % 360;
  const c = (a + 312) % 360;
  return {
    backgroundColor: `hsl(${a} 55% 38%)`,
    backgroundImage:
      `radial-gradient(circle at 30% 26%, hsl(${b} 88% 72%), transparent 52%),` +
      `radial-gradient(circle at 74% 72%, hsl(${c} 82% 56%), transparent 48%),` +
      `conic-gradient(from ${a}deg at 52% 48%, hsl(${a} 68% 46%), hsl(${b} 66% 34%), hsl(${c} 64% 40%), hsl(${a} 68% 46%))`,
  };
}

const SIZE = {
  active: { w: 372, h: 188 },
  sugg:   { w: 268, h: 172 },
  spine:  { w: 184, h: 60  },
};

function roleOf(id, path, active) {
  if (id === active) return 'active';
  if (path.includes(id)) return 'spine';
  return 'sugg';
}

function edgePoint(c, other, hw, hh, pad) {
  const dx = other.x - c.x, dy = other.y - c.y;
  if (dx === 0 && dy === 0) return { ...c };
  const tx = dx !== 0 ? (hw + pad) / Math.abs(dx) : Infinity;
  const ty = dy !== 0 ? (hh + pad) / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty);
  return { x: c.x + dx * t, y: c.y + dy * t };
}

function arrowPath(p1, p2, style, seed) {
  const x1 = p1.x, y1 = p1.y, x2 = p2.x, y2 = p2.y;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  if (style === 'Cong nhẹ') {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const nx = -dy / len, ny = dx / len;
    const off = len * 0.14;
    return `M ${x1} ${y1} Q ${mx + nx * off} ${my + ny * off} ${x2} ${y2}`;
  }
  if (style === 'Gấp khúc') {
    const mx = x1 + dx * 0.5;
    const r = Math.min(18, Math.abs(dy) / 2, Math.abs(dx) / 2);
    const sy = dy >= 0 ? 1 : -1;
    return `M ${x1} ${y1} L ${mx - r} ${y1} Q ${mx} ${y1} ${mx} ${y1 + r * sy} L ${mx} ${y2 - r * sy} Q ${mx} ${y2} ${mx + r} ${y2} L ${x2} ${y2}`;
  }
  if (style === 'Vẽ tay') {
    const nx = -dy / len, ny = dx / len;
    const j = (k) => (((Math.sin(seed * 12.9 + k * 78.2) * 43758.5) % 1) - 0.5) * 10;
    const a = { x: x1 + dx * 0.33 + nx * j(1), y: y1 + dy * 0.33 + ny * j(1) };
    const b2 = { x: x1 + dx * 0.66 + nx * j(2), y: y1 + dy * 0.66 + ny * j(2) };
    return `M ${x1} ${y1} Q ${a.x} ${a.y} ${b2.x} ${b2.y} T ${x2} ${y2}`;
  }
  return `M ${x1} ${y1} L ${x2} ${y2}`;
}

/* ---------- metric badge ---------- */
function Metric({ kind, value }) {
  const map = {
    compat:  { cls: 'm-compat',  icon: '✦' },
    novelty: { cls: 'm-novelty', icon: '✨' },
    overall: { cls: 'm-overall', icon: '●' },
  };
  const m = map[kind];
  return (
    <span className={'metric ' + m.cls}>
      <span className="metric-ic">{m.icon}</span>{value}%
    </span>
  );
}

/* ---------- nodes ---------- */
function ActiveNode({ node, showThumbs }) {
  return (
    <div className="node node-active" style={{ width: SIZE.active.w, minHeight: SIZE.active.h }}>
      {showThumbs && (
        node.thumbnail
          ? <img src={node.thumbnail} className="thumb thumb-lg" style={{ objectFit: 'cover' }} alt="" />
          : <div className="thumb thumb-lg" style={thumbGradient(node.id)} />
      )}
      <div className="active-body">
        <div className="active-title">{node.title}</div>
        <div className="active-summary">{node.summary}</div>
        <div className="active-foot">→ {node.linkCount} link trong bài</div>
      </div>
      <div className="active-pin">ĐANG XEM</div>
    </div>
  );
}

function SuggNode({ node, metric, showThumbs, showMetrics }) {
  const hot = metric && metric.novelty >= 80;
  const tag = metric && metric.explanation;
  return (
    <div className={'node node-sugg' + (hot ? ' is-hot' : '')} style={{ width: SIZE.sugg.w, minHeight: SIZE.sugg.h }}>
      <div className="sugg-head">
        {showThumbs && <div className="thumb thumb-sm" style={thumbGradient(node.id)} />}
        <div className="sugg-title">{node.title}</div>
      </div>
      <div className="sugg-rule" />
      {tag && <div className="sugg-tag">{tag}</div>}
      <div className="sugg-desc">{node.summary}</div>
      {showMetrics && metric && (
        <div className="metrics">
          <Metric kind="compat"  value={metric.compat}  />
          <Metric kind="novelty" value={metric.novelty} />
          <Metric kind="overall" value={metric.overall} />
        </div>
      )}
      <div className="sugg-go">Khám phá →</div>
    </div>
  );
}

function SpineNode({ node, step, showThumbs }) {
  return (
    <div className="node node-spine" style={{ width: SIZE.spine.w, height: SIZE.spine.h }}>
      <div className="spine-step">{step}</div>
      {showThumbs && <div className="thumb thumb-mini" style={thumbGradient(node.id)} />}
      <div className="spine-title">{node.title}</div>
    </div>
  );
}

/* ---------- loading overlay ---------- */
function LoadingOverlay() {
  return (
    <div style={{
      position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 100, pointerEvents: 'none',
    }}>
      <div style={{
        background: 'var(--node-bg)', border: '1px solid var(--node-bd)', borderRadius: 14,
        padding: '18px 28px', backdropFilter: 'var(--blur)',
        display: 'flex', alignItems: 'center', gap: 12,
        boxShadow: 'var(--node-sh)',
      }}>
        <svg width="20" height="20" viewBox="0 0 20 20" style={{ animation: 'spin .7s linear infinite' }}>
          <circle cx="10" cy="10" r="8" fill="none" stroke="var(--faint)" strokeWidth="2.5" />
          <path d="M10 2 A8 8 0 0 1 18 10" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <span style={{ fontSize: 13, color: 'var(--muted)', fontWeight: 600 }}>Đang tải…</span>
      </div>
    </div>
  );
}

/* ---------- main graph ---------- */
function WikiGraph({ t, startTitle, persona }) {
  const spread   = t.spread ?? 1.4;
  const SPINE_GAP = 300 * spread;
  const FAN_DIST  = 392 * spread;
  const FAN_GAP   = 188 * spread;

  // nodeMap: { [title]: { id, title, summary, thumbnail, linkCount, links: [{id, compat, novelty, overall, explanation}] } }
  const [nodeMap,     setNodeMap]     = useState({});
  const [path,        setPath]        = useState([]);
  const [drag,        setDrag]        = useState({});
  const [view,        setView]        = useState({ x: 0, y: 0, k: 1 });
  const [draggingId,  setDraggingId]  = useState(null);
  const [animating,   setAnimating]   = useState(false);
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState(null);

  const containerRef = useRef(null);
  const viewRef      = useRef(view);
  viewRef.current    = view;
  const gesture      = useRef(null);
  const nodeMapRef   = useRef(nodeMap);
  nodeMapRef.current = nodeMap;

  const active      = path[path.length - 1] ?? null;
  const activeNode  = active ? nodeMap[active] : null;
  const suggestions = useMemo(() => {
    if (!activeNode) return [];
    return (activeNode.links || []).filter(l => !path.includes(l.id));
  }, [activeNode, path]);

  /* ---- auto layout ---- */
  const auto = useMemo(() => {
    const pos = {};
    path.forEach((id, i) => (pos[id] = { x: i * SPINE_GAP, y: 0 }));
    const ax = (path.length - 1) * SPINE_GAP;
    suggestions.forEach((l, i) => {
      const m = suggestions.length;
      pos[l.id] = { x: ax + FAN_DIST, y: (i - (m - 1) / 2) * FAN_GAP };
    });
    return pos;
  }, [path, suggestions, SPINE_GAP, FAN_DIST, FAN_GAP]);

  const posOf = useCallback((id) => drag[id] || auto[id], [drag, auto]);

  /* ---- viewport helpers ---- */
  const recenter = useCallback((p, k, animate = true) => {
    const el = containerRef.current;
    if (!el) return;
    const W = el.clientWidth, H = el.clientHeight;
    const ax = (p.length - 1) * SPINE_GAP;
    setAnimating(animate);
    setView({ k, x: W * 0.34 - ax * k, y: H * 0.5 });
    if (animate) setTimeout(() => setAnimating(false), 600);
  }, [SPINE_GAP]);

  const fitAll = useCallback((currentPath, currentSugg, animate = true) => {
    const el = containerRef.current;
    if (!el) return;
    const W = el.clientWidth, H = el.clientHeight, P = 80;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const curActive = currentPath[currentPath.length - 1];
    const ids = [...currentPath, ...currentSugg.map(s => s.id)];
    ids.forEach(id => {
      const c = auto[id]; if (!c) return;
      const s = SIZE[roleOf(id, currentPath, curActive)];
      minX = Math.min(minX, c.x - s.w / 2); maxX = Math.max(maxX, c.x + s.w / 2);
      minY = Math.min(minY, c.y - s.h / 2); maxY = Math.max(maxY, c.y + s.h / 2);
    });
    const cw = maxX - minX, ch = maxY - minY;
    if (!isFinite(cw) || !isFinite(ch) || cw === 0 || ch === 0) return;
    const k = clamp(Math.min((W - 2 * P) / cw, (H - 2 * P) / ch), 0.34, 1.12);
    setAnimating(animate);
    setView({ k, x: (W - cw * k) / 2 - minX * k, y: (H - ch * k) / 2 - minY * k });
    if (animate) setTimeout(() => setAnimating(false), 600);
  }, [auto]);

  /* ---- API fetch ---- */
  const fetchNode = useCallback(async (title, historyTitles) => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/rank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_title: title, history: historyTitles, persona: persona || [] }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();

      const canonical = data.current.title;

      setNodeMap(prev => {
        const next = { ...prev };
        // Full node for current article
        next[canonical] = {
          id: canonical,
          title: canonical,
          summary: data.current.summary,
          thumbnail: data.current.thumbnail || null,
          linkCount: data.current.links_count,
          links: data.ranked.map(r => ({
            id: r.title,
            compat:      Math.round(r.persona * 100),
            novelty:     Math.round(r.novelty * 100),
            overall:     Math.round(r.score   * 100),
            explanation: r.explanation,
          })),
        };
        // Stub nodes for each suggestion (if not already known)
        data.ranked.forEach(r => {
          if (!next[r.title]) {
            next[r.title] = {
              id: r.title, title: r.title,
              summary: r.summary, thumbnail: null,
              linkCount: 0, links: [],
            };
          }
        });
        return next;
      });

      return canonical;
    } catch (e) {
      setError(e.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [persona]);

  /* ---- initial load ---- */
  useEffect(() => {
    if (!startTitle) return;
    fetchNode(startTitle, []).then(canonical => {
      if (!canonical) return;
      const p = [canonical];
      setPath(p);
      // slight delay to let layout compute
      setTimeout(() => recenter(p, 1, false), 50);
    });
  }, []); // eslint-disable-line

  /* ---- navigate ---- */
  const navigate = useCallback(async (id) => {
    if (id === active || loading) return;

    let nextPath;
    if (path.includes(id)) {
      nextPath = path.slice(0, path.indexOf(id) + 1);
    } else {
      nextPath = [...path, id];
    }

    setDrag({});
    setPath(nextPath);
    recenter(nextPath, viewRef.current.k, true);

    // Fetch suggestions if this node has none yet
    const node = nodeMapRef.current[id];
    if (!node || node.links.length === 0) {
      await fetchNode(id, path);
    }
  }, [active, loading, path, fetchNode, recenter]);

  /* ---- pointer gestures ---- */
  const onMove = useCallback((e) => {
    const g = gesture.current;
    if (!g) return;
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) g.moved = true;
    if (g.type === 'pan') {
      setView(v => ({ ...v, x: g.ox + dx, y: g.oy + dy }));
    } else {
      const k = viewRef.current.k;
      setDrag(d => ({ ...d, [g.id]: { x: g.ox + dx / k, y: g.oy + dy / k } }));
    }
  }, []);

  const onUp = useCallback(() => {
    const g = gesture.current;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    if (g && g.type === 'node') {
      setDraggingId(null);
      if (!g.moved) navigate(g.id);
    }
    gesture.current = null;
  }, [onMove, navigate]);

  const startPan = useCallback((e) => {
    if (e.button !== 0) return;
    const v = viewRef.current;
    gesture.current = { type: 'pan', sx: e.clientX, sy: e.clientY, ox: v.x, oy: v.y, moved: false };
    setAnimating(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, [onMove, onUp]);

  const startNode = useCallback((e, id) => {
    e.stopPropagation();
    const p = posOf(id);
    gesture.current = { type: 'node', id, sx: e.clientX, sy: e.clientY, ox: p?.x ?? 0, oy: p?.y ?? 0, moved: false };
    setDraggingId(id);
    setAnimating(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, [onMove, onUp, posOf]);

  /* ---- wheel zoom ---- */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handler = (e) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
      const v = viewRef.current;
      const k = clamp(v.k * Math.exp(-e.deltaY * 0.0014), 0.25, 2.5);
      const wx = (cx - v.x) / v.k, wy = (cy - v.y) / v.k;
      setAnimating(false);
      setView({ k, x: cx - wx * k, y: cy - wy * k });
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, []);

  const zoomBy = (f) => {
    const el = containerRef.current;
    if (!el) return;
    const W = el.clientWidth / 2, H = el.clientHeight / 2;
    const v = viewRef.current;
    const k = clamp(v.k * f, 0.25, 2.5);
    const wx = (W - v.x) / v.k, wy = (H - v.y) / v.k;
    setAnimating(true);
    setView({ k, x: W - wx * k, y: H - wy * k });
    setTimeout(() => setAnimating(false), 350);
  };

  /* ---- edges ---- */
  const edges = [];
  for (let i = 0; i < path.length - 1; i++) edges.push({ from: path[i], to: path[i + 1], kind: 'spine' });
  suggestions.forEach(s => edges.push({ from: active, to: s.id, kind: 'sugg' }));

  const renderEdges = edges.map((e, i) => {
    const c1 = posOf(e.from), c2 = posOf(e.to);
    if (!c1 || !c2) return null;
    const r1 = roleOf(e.from, path, active), r2 = roleOf(e.to, path, active);
    const s1 = SIZE[r1], s2 = SIZE[r2];
    const p1 = edgePoint(c1, c2, s1.w / 2, s1.h / 2, 4);
    const p2 = edgePoint(c2, c1, s2.w / 2, s2.h / 2, 9);
    return (
      <path key={i} className={'edge edge-' + e.kind}
        d={arrowPath(p1, p2, t.arrows, hashCode(e.from + e.to))}
        markerEnd={e.kind === 'sugg' ? 'url(#ah-accent)' : 'url(#ah-muted)'} />
    );
  });

  const allIds = [...path, ...suggestions.map(s => s.id)];
  const nodeTransition = (id) =>
    draggingId === id ? 'none' : (animating ? 'transform .55s cubic-bezier(.22,.61,.36,1)' : 'transform .28s ease');

  return (
    <div className="stage" ref={containerRef} onPointerDown={startPan}>
      {loading && <LoadingOverlay />}

      {error && (
        <div style={{
          position: 'absolute', top: 70, left: '50%', transform: 'translateX(-50%)',
          background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626',
          padding: '10px 18px', borderRadius: 10, fontSize: 13, fontWeight: 600, zIndex: 60,
        }}>
          Lỗi: {error}
        </div>
      )}

      <div
        className="canvas"
        style={{
          transform: `translate(${view.x}px,${view.y}px) scale(${view.k})`,
          transition: animating ? 'transform .6s cubic-bezier(.22,.61,.36,1)' : 'none',
        }}
      >
        <svg className="edges" width="1" height="1" style={{ overflow: 'visible' }}>
          <defs>
            <marker id="ah-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L9,5 L0,10 Z" fill="var(--accent)" />
            </marker>
            <marker id="ah-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
              <path d="M0,0 L9,5 L0,10 Z" fill="var(--line)" />
            </marker>
          </defs>
          {renderEdges}
        </svg>

        {allIds.map(id => {
          const p = posOf(id);
          if (!p) return null;
          const node = nodeMap[id];
          if (!node) return null;
          const role   = roleOf(id, path, active);
          const metric = role === 'sugg' ? (activeNode?.links || []).find(l => l.id === id) : null;
          return (
            <div
              key={id}
              className={'node-wrap role-' + role + (draggingId === id ? ' dragging' : '')}
              style={{
                transform: `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`,
                transition: nodeTransition(id),
                cursor: role === 'active' ? 'grab' : 'pointer',
                zIndex: role === 'active' ? 30 : role === 'sugg' ? 20 : 10,
              }}
              onPointerDown={e => startNode(e, id)}
            >
              {role === 'active' && <ActiveNode node={node} showThumbs={t.showThumbs} />}
              {role === 'sugg'   && <SuggNode   node={node} metric={metric} showThumbs={t.showThumbs} showMetrics={t.showMetrics} />}
              {role === 'spine'  && <SpineNode  node={node} step={path.indexOf(id) + 1} showThumbs={t.showThumbs} />}
            </div>
          );
        })}
      </div>

      <div className="controls">
        <button onClick={() => zoomBy(1.2)} aria-label="Phóng to">+</button>
        <div className="zoom-val">{Math.round(view.k * 100)}%</div>
        <button onClick={() => zoomBy(1 / 1.2)} aria-label="Thu nhỏ">−</button>
        <button className="ctl-wide" onClick={() => fitAll(path, suggestions, true)}>Vừa khung</button>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

window.WikiGraph = WikiGraph;
