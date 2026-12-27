import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as PE } from 'react';
import { AppWindow, Maximize, Monitor, Plus, ZoomIn, ZoomOut } from 'lucide-react';
import { Inspector, focusText } from './Inspector';
import { Wire, compStyle } from './Wire';
import { compClass, paperVars } from './look';
import { TYPE_ICONS } from './icons';
import { lang, t } from './i18n';
import { DEFS, GROUPS, L, TYPES, withContents, type Comp, type CompType, type Rect } from './model';
import { addComp, addScreen, bounds, currentScreen, patchMany, select, showScreen, useStore } from './store';

type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
type Drag = { rects?: Record<string, Rect>; guides?: { v?: number; h?: number }; marquee?: Rect };

/** Ouve o ponteiro até soltar. `done` recebe cancelled=true se o gesto foi interrompido. */
export function track(move: (e: PointerEvent) => void, done: (e: PointerEvent, cancelled: boolean) => void) {
  const end = (e: PointerEvent) => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
    done(e, e.type === 'pointercancel');
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
}
/** Melhor ajuste de uma das bordas `edges` às linhas `lines`. */
function nearest(edges: number[], lines: number[], tol: number) {
  let best: { d: number; line: number } | undefined;
  for (const e of edges) for (const l of lines) if (Math.abs(l - e) <= tol && (!best || Math.abs(l - e) < Math.abs(best.d))) best = { d: l - e, line: l };
  return best;
}

export function Editor() {
  const screen = useStore(currentScreen)!;
  const project = useStore((s) => s.project)!;
  const { snap, gridSize, showGrid } = useStore((s) => s.settings);
  const selection = useStore((s) => s.selection);
  const [zoom, setZoom] = useState(1);
  const [drag, setDrag] = useState<Drag>({});
  const [ghost, setGhost] = useState<{ type: CompType; x: number; y: number } | null>(null);
  const area = useRef<HTMLDivElement>(null), paper = useRef<HTMLDivElement>(null);
  const comps = screen.components, i = L(lang());

  const fit = () => { const a = area.current; if (a) setZoom(Math.max(0.1, Math.min(1.5, (a.clientWidth - 80) / screen.width, (a.clientHeight - 80) / screen.height))); };
  useLayoutEffect(fit, [screen.id, screen.width, screen.height]);
  useEffect(() => {
    const a = area.current!;
    const wheel = (e: WheelEvent) => { if (e.ctrlKey) { e.preventDefault(); setZoom((z) => Math.max(0.1, Math.min(4, z * (e.deltaY < 0 ? 1.1 : 1 / 1.1)))); } };
    a.addEventListener('wheel', wheel, { passive: false });
    return () => a.removeEventListener('wheel', wheel);
  }, []);
  const at = (e: { clientX: number; clientY: number }) => { const r = paper.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom }; };
  const lines = (others: Comp[]) => ({
    x: [0, screen.width / 2, screen.width, ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])],
    y: [0, screen.height / 2, screen.height, ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])],
  });
  const grid = (v: number) => (snap ? Math.round(v / gridSize) * gridSize : Math.round(v));

  function startMove(e: PE, c: Comp) {
    if (e.button !== 0) return;
    e.stopPropagation(); (document.activeElement as HTMLElement)?.blur();
    const mates = c.group ? comps.filter((o) => o.group === c.group).map((o) => o.id) : [c.id];
    const was = selection.includes(c.id);
    let ids = selection;
    if (e.shiftKey || e.ctrlKey) {
      ids = was ? selection.filter((x) => !mates.includes(x)) : [...selection, ...mates];
      select(ids);
      if (was) return;
    } else if (!was) { ids = mates; select(ids); }
    const start = at(e), moving = e.altKey ? ids : withContents(ids, comps);
    const list = comps.filter((o) => moving.includes(o.id)), b = bounds(list), ln = lines(comps.filter((o) => !moving.includes(o.id)));
    let rects: Record<string, Rect> | undefined;
    track((ev) => {
      const p = at(ev); let dx = p.x - start.x, dy = p.y - start.y;
      if (!rects && Math.hypot(dx, dy) * zoom < 4) return;
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      const on = snap && !ev.ctrlKey, tol = 6 / zoom;
      const gx = on ? nearest([b.x + dx, b.x + dx + b.w / 2, b.x + dx + b.w], ln.x, tol) : undefined;
      const gy = on ? nearest([b.y + dy, b.y + dy + b.h / 2, b.y + dy + b.h], ln.y, tol) : undefined;
      dx = gx ? dx + gx.d : on ? grid(b.x + dx) - b.x : dx; dy = gy ? dy + gy.d : on ? grid(b.y + dy) - b.y : dy;
      rects = Object.fromEntries(list.map((o) => [o.id, { x: Math.round(o.x + dx), y: Math.round(o.y + dy), w: o.w, h: o.h }]));
      setDrag({ rects, guides: { v: gx?.line, h: gy?.line } });
    }, (_, cancelled) => {
      setDrag({});
      if (rects && !cancelled) patchMany(rects);
      // Clique simples em um item já selecionado do grupo: isola esse item.
      else if (!rects && was && !e.shiftKey && !e.ctrlKey && selection.length > 1) select([c.id]);
    });
  }
  function startResize(e: PE, c: Comp, h: Handle) {
    if (e.button !== 0) return;
    e.stopPropagation();
    const start = at(e), ln = lines(comps.filter((o) => o.id !== c.id));
    let r: Rect | undefined;
    track((ev) => {
      const p = at(ev), dx = p.x - start.x, dy = p.y - start.y, on = snap && !ev.ctrlKey;
      const guides: Drag['guides'] = {};
      const edge = (v: number, axis: 'x' | 'y') => {
        if (!on) return Math.round(v);
        const g = nearest([v], ln[axis], 6 / zoom);
        if (g) guides[axis === 'x' ? 'v' : 'h'] = g.line;
        return Math.round(g ? g.line : grid(v));
      };
      let x1 = c.x, y1 = c.y, x2 = c.x + c.w, y2 = c.y + c.h;
      if (h.includes('w')) x1 = Math.min(edge(x1 + dx, 'x'), x2 - 8);
      if (h.includes('e')) x2 = Math.max(edge(x2 + dx, 'x'), x1 + 8);
      if (h.includes('n')) y1 = Math.min(edge(y1 + dy, 'y'), y2 - 8);
      if (h.includes('s')) y2 = Math.max(edge(y2 + dy, 'y'), y1 + 8);
      r = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
      setDrag({ rects: { [c.id]: r }, guides });
    }, (_, cancelled) => { setDrag({}); if (r && !cancelled) patchMany({ [c.id]: r }); });
  }
  function startMarquee(e: PE) {
    if (e.button !== 0) return;
    (document.activeElement as HTMLElement)?.blur();
    const a = at(e), keep = e.shiftKey ? selection : [];
    select(keep);
    track((ev) => {
      const b = at(ev), m = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
      setDrag({ marquee: m });
      select([...new Set([...keep, ...comps.filter((c) => c.x < m.x + m.w && c.x + c.w > m.x && c.y < m.y + m.h && c.y + c.h > m.y
        // recipientes só entram se estiverem inteiros na seleção
        && (!DEFS[c.type].container || (c.x >= m.x && c.y >= m.y && c.x + c.w <= m.x + m.w && c.y + c.h <= m.y + m.h))).map((c) => c.id)])]);
    }, () => setDrag({}));
  }
  function startAdd(e: PE, type: CompType) {
    if (e.button !== 0) return;
    e.preventDefault(); (document.activeElement as HTMLElement)?.blur();
    const d = DEFS[type], x0 = e.clientX, y0 = e.clientY;
    let moved = false;
    track((ev) => { moved ||= Math.hypot(ev.clientX - x0, ev.clientY - y0) > 5; if (moved) setGhost({ type, x: ev.clientX, y: ev.clientY }); }, (ev, cancelled) => {
      setGhost(null);
      if (cancelled) return;
      if (!moved) {
        // Clique: põe no centro, descendo em cascata se o lugar já estiver ocupado.
        let x = grid((screen.width - d.w) / 2), y = grid((screen.height - d.h) / 3);
        while (comps.some((c) => c.x === x && c.y === y)) { x += 16; y += 16; }
        return addComp(type, x, y);
      }
      const r = area.current!.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return;
      const p = at(ev);
      addComp(type, grid(p.x - d.w / 2), grid(p.y - d.h / 2));
    });
  }
  const single = selection.length === 1 ? comps.find((c) => c.id === selection[0]) : undefined;
  const singleRect = single && (drag.rects?.[single.id] ?? single);

  return (
    <div className="editor">
      <aside className="left">
        {!project.quick && <section>
          <h3>{t('screens')}<span><button title={t('addScreen')} onClick={() => addScreen('screen')}><Plus size={15} /></button><button title={t('addWindow')} onClick={() => addScreen('window')}><AppWindow size={15} /></button></span></h3>
          <div className="screens">{project.screens.map((s) => (
            <button key={s.id} className={'item' + (s.id === screen.id ? ' on' : '')} onClick={() => showScreen(s.id)}>
              {s.kind === 'window' ? <AppWindow size={14} /> : <Monitor size={14} />}<span>{s.name}</span>{s.id === project.startScreenId && <em title={t('startScreen')}>●</em>}
            </button>))}</div>
        </section>}
        <section className="palette">
          {(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((g) => (
            <div key={g}><h3>{GROUPS[g][i]}</h3><div className="tiles">
              {TYPES.filter((k) => DEFS[k].group === g).map((k) => { const Ico = TYPE_ICONS[k]; return (
                <button key={k} data-type={k} onPointerDown={(e) => startAdd(e, k)} onClick={(e) => { if (e.detail === 0) addComp(k, 40, 40); }}><Ico size={16} />{DEFS[k].label[i]}</button>); })}
              {g === 'structure' && !project.quick && <button onClick={() => addScreen('window')}><AppWindow size={16} />{t('windowItem')}</button>}
            </div></div>))}
        </section>
      </aside>
      <div className="canvas-wrap">
        <div className="canvas" ref={area} onPointerDown={startMarquee}>
          <div className="stage" style={{ width: screen.width * zoom, height: screen.height * zoom }}>
            <div className={'paper edit' + (screen.kind === 'window' ? ' win' : '')} ref={paper} style={{ width: screen.width, height: screen.height, transform: `scale(${zoom})`, ...paperVars(project.style),
              ...(showGrid ? { backgroundImage: 'radial-gradient(circle, #c3c8d2 1px, transparent 1px)', backgroundSize: `${gridSize * 2}px ${gridSize * 2}px`, backgroundPosition: `-${gridSize}px -${gridSize}px` } : {}) }}>
              {comps.map((c) => (
                <div key={c.id} data-name={c.name} className={compClass(c, project.style) + (selection.includes(c.id) ? ' sel' : '')} style={{ ...compStyle(c, drag.rects?.[c.id], project.style), '--z': 1 / zoom } as React.CSSProperties}
                  onPointerDown={(e) => startMove(e, c)} onDoubleClick={() => { select([c.id]); setTimeout(focusText); }}><Wire c={c} /></div>))}
              {!comps.length && <div className="empty" style={{ fontSize: 15 / zoom }}>{t('emptyCanvas')}</div>}
              {drag.guides?.v !== undefined && <div className="guide" style={{ left: drag.guides.v, top: 0, width: 1 / zoom, height: '100%' }} />}
              {drag.guides?.h !== undefined && <div className="guide" style={{ top: drag.guides.h, left: 0, height: 1 / zoom, width: '100%' }} />}
              {single && singleRect && HANDLES.map((h) => (
                <div key={h} className="handle" data-h={h} onPointerDown={(e) => startResize(e, single, h)} style={{ cursor: `${h}-resize`, width: 9 / zoom, height: 9 / zoom, borderWidth: 1.5 / zoom,
                  left: singleRect.x + (h.includes('w') ? 0 : h.includes('e') ? singleRect.w : singleRect.w / 2), top: singleRect.y + (h.includes('n') ? 0 : h.includes('s') ? singleRect.h : singleRect.h / 2) }} />))}
              {drag.marquee && <div className="marquee" style={{ left: drag.marquee.x, top: drag.marquee.y, width: drag.marquee.w, height: drag.marquee.h, borderWidth: 1 / zoom }} />}
            </div>
          </div>
        </div>
        <div className="zoombar"><button title={t('zoomOut')} onClick={() => setZoom((z) => Math.max(0.1, z / 1.2))}><ZoomOut size={15} /></button><span>{Math.round(zoom * 100)}%</span>
          <button title={t('zoomIn')} onClick={() => setZoom((z) => Math.min(4, z * 1.2))}><ZoomIn size={15} /></button><button title={t('fit')} onClick={fit}><Maximize size={15} /></button></div>
      </div>
      <Inspector />
      {ghost && <div className="drop-ghost" style={{ left: ghost.x, top: ghost.y, width: DEFS[ghost.type].w * zoom, height: DEFS[ghost.type].h * zoom }}>{DEFS[ghost.type].label[i]}</div>}
    </div>
  );
}
