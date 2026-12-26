import { useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import { Maximize, Network, Plus, AppWindow, ZoomIn, ZoomOut } from 'lucide-react';
import { track } from './Editor';
import { ScreenView } from './Wire';
import { t } from './i18n';
import { autoLayout, nodeSize, type Screen } from './model';
import { addScreen, bounds, edit, showScreen, useStore } from './store';

const HEAD = 30;
export function Flow() {
  const p = useStore((s) => s.project)!;
  const [view, setView] = useState({ x: 60, y: 60, k: 1 });
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const [active, setActive] = useState('');
  const area = useRef<HTMLDivElement>(null);
  const pos = (s: Screen) => (drag?.id === s.id ? drag : s.flow);
  const rect = (s: Screen) => { const n = nodeSize(s), q = pos(s); return { x: q.x, y: q.y, w: n.w, h: n.h + HEAD, k: n.scale }; };
  const fit = (screens = p.screens) => {
    const a = area.current!, b = bounds(screens.map((s) => { const n = nodeSize(s); return { ...s.flow, w: n.w, h: n.h + HEAD }; }));
    const k = Math.min(1.6, (a.clientWidth - 120) / b.w, (a.clientHeight - 120) / b.h);
    setView({ k, x: (a.clientWidth - b.w * k) / 2 - b.x * k, y: (a.clientHeight - b.h * k) / 2 - b.y * k });
  };
  const zoomAt = (f: number, cx: number, cy: number) => setView((v) => { const k = Math.max(0.1, Math.min(3, v.k * f)), r = k / v.k; return { k, x: cx - (cx - v.x) * r, y: cy - (cy - v.y) * r }; });
  useEffect(() => {
    fit();
    const a = area.current!;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = a.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); };
    a.addEventListener('wheel', wheel, { passive: false });
    return () => a.removeEventListener('wheel', wheel);
  }, []);
  const mid = (f: number) => zoomAt(f, area.current!.clientWidth / 2, area.current!.clientHeight / 2);
  const pan = (e: PE) => { const v = view, x = e.clientX, y = e.clientY; setActive(''); track((ev) => setView({ ...v, x: v.x + ev.clientX - x, y: v.y + ev.clientY - y }), () => {}); };
  const move = (e: PE, s: Screen) => {
    e.stopPropagation(); setActive(s.id);
    const x = e.clientX, y = e.clientY; let to: { x: number; y: number } | undefined;
    track((ev) => { const dx = (ev.clientX - x) / view.k, dy = (ev.clientY - y) / view.k; if (!to && Math.hypot(dx, dy) < 4) return; to = { x: Math.round(s.flow.x + dx), y: Math.round(s.flow.y + dy) }; setDrag({ id: s.id, ...to }); },
      (_, cancelled) => { setDrag(null); if (to && !cancelled) { const flow = to; edit((q) => ({ ...q, screens: q.screens.map((o) => (o.id === s.id ? { ...o, flow } : o)) })); } });
  };
  const edges = p.screens.flatMap((s) => s.components.flatMap((c) => c.actions.flatMap((a) => {
    const d = p.screens.find((o) => o.id === a.target);
    if (!d || (a.kind !== 'goto' && a.kind !== 'open')) return [];
    const r = rect(s), q = rect(d), clamp = (v: number, m: number) => Math.max(4, Math.min(m - 4, v));
    const x1 = r.x + clamp((c.x + c.w / 2) * r.k, r.w), y1 = r.y + HEAD + clamp((c.y + c.h / 2) * r.k, r.h - HEAD);
    // Entra pela lateral mais próxima; laços na própria tela dão a volta por cima.
    const fromLeft = x1 < q.x + q.w / 2, x2 = fromLeft ? q.x - 3 : q.x + q.w + 3, y2 = q.y + q.h / 2, bend = Math.max(50, Math.abs(x2 - x1) / 2), sgn = fromLeft ? 1 : -1;
    const path = s === d ? `M${x1},${y1} C${x1},${r.y - 70} ${r.x + r.w + 70},${r.y - 70} ${r.x + r.w + 3},${r.y + 14}` : `M${x1},${y1} C${x1 + sgn * bend},${y1} ${x2 - sgn * bend},${y2} ${x2},${y2}`;
    const label = (c.options.find((o) => o.id === a.item)?.text || c.text || c.name) + (a.condition ? ` (${a.condition})` : '');
    return [{ id: a.id + c.id, path, x1, y1, lx: s === d ? r.x + r.w : (x1 + x2) / 2, ly: s === d ? r.y - 34 : (y1 + y2) / 2 - 6, label: label.length > 34 ? label.slice(0, 33) + '…' : label, open: a.kind === 'open', hot: active === s.id || active === d.id }];
  })));
  return <div className="flow" ref={area} onPointerDown={pan}>
    <div className="world" style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.k})` }}>
      {p.screens.map((s) => { const r = rect(s); return (
        <div key={s.id} data-screen={s.slug} className={'node' + (s.kind === 'window' ? ' win' : '') + (active === s.id ? ' on' : '')} style={{ left: r.x, top: r.y, width: r.w, height: r.h }} onPointerDown={(e) => move(e, s)} onDoubleClick={() => showScreen(s.id)}>
          <header>{s.id === p.startScreenId && <em title={t('startScreen')}>●</em>}{s.name}</header>
          <div className="thumb" style={{ width: r.w, height: r.h - HEAD }}><div style={{ transform: `scale(${r.k})`, transformOrigin: '0 0' }}><ScreenView screen={s} look={p.style} /></div></div>
        </div>); })}
      <svg className="edges"><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" /></marker></defs>
        {edges.map((e) => <g key={e.id} className={e.hot ? 'hot' : ''}><circle cx={e.x1} cy={e.y1} r={4} /><path d={e.path} markerEnd="url(#arrow)" strokeDasharray={e.open ? '6 5' : undefined} /><text x={e.lx} y={e.ly}>{e.label}</text></g>)}</svg>
    </div>
    <div className="hint">{t('flowHint')}</div>
    <div className="zoombar" onPointerDown={(e) => e.stopPropagation()}>
      <button title={t('addScreen')} onClick={() => addScreen('screen')}><Plus size={15} /></button><button title={t('addWindow')} onClick={() => addScreen('window')}><AppWindow size={15} /></button>
      <button className="wide" onClick={() => { const q = autoLayout(p); edit(() => q); fit(q.screens); }}><Network size={15} />{t('arrange')}</button>
      <button title={t('zoomOut')} onClick={() => mid(1 / 1.2)}><ZoomOut size={15} /></button><span>{Math.round(view.k * 100)}%</span><button title={t('zoomIn')} onClick={() => mid(1.2)}><ZoomIn size={15} /></button><button title={t('fit')} onClick={() => fit()}><Maximize size={15} /></button>
    </div>
  </div>;
}
