import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { ScreenView } from './Wire';
import { lang, t } from './i18n';
import type { Action, Comp } from './model';
import { describeAction } from './prompt';
import { toast, useStore } from './store';

interface Step { screen: string; windows: string[] }
export function Play() {
  const p = useStore((s) => s.project)!;
  const [trail, setTrail] = useState<Step[]>([{ screen: p.startScreenId, windows: [] }]);
  const [ask, setAsk] = useState<{ comp: Comp; actions: Action[] } | null>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const area = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height })); o.observe(area.current!); return () => o.disconnect(); }, []);
  const step = trail.at(-1)!, find = (id: string) => p.screens.find((s) => s.id === id)!;
  const screen = find(step.screen), windows = step.windows.map(find);
  const setWindows = (w: string[]) => setTrail([...trail.slice(0, -1), { ...step, windows: w }]);
  const back = () => { if (windows.length) setWindows(step.windows.slice(0, -1)); else if (trail.length > 1) setTrail(trail.slice(0, -1)); else toast(t('noBack')); };
  const run = (c: Comp, a: Action) => {
    setAsk(null);
    if (a.kind === 'goto' || a.kind === 'open') {
      if (!a.target || !find(a.target)) toast(t('noTarget'));
      else if (a.kind === 'goto') setTrail([...trail, { screen: a.target, windows: [] }]); else setWindows([...step.windows, a.target]);
    } else if (a.kind === 'close') { if (windows.length) setWindows(step.windows.slice(0, -1)); else toast(t('noWindow')); }
    else if (a.kind === 'back') back();
    else toast(plain(c, a));
  };
  const plain = (c: Comp, a: Action) => describeAction(p, c, { ...a, item: undefined }, lang()).replace(/\*\*|`/g, '');
  const trigger = (c: Comp, item?: string) => {
    const own = item ? c.actions.filter((a) => a.item === item) : [], list = own.length ? own : c.actions.filter((a) => !a.item);
    if (!list.length) return;
    if (list.length === 1 && !list[0].condition.trim()) run(c, list[0]); else setAsk({ comp: c, actions: list });
  };
  const k = Math.min(1.25, (size.w - 48) / screen.width, (size.h - 48) / screen.height);
  return <div className="play">
    <div className="playbar"><button onClick={back}><ArrowLeft size={15} />{t('back')}</button><button onClick={() => setTrail([{ screen: p.startScreenId, windows: [] }])}><RotateCcw size={15} />{t('restart')}</button><b>{(windows.at(-1) ?? screen).name}</b><span>{t('playHint')}</span></div>
    <div className="playarea" ref={area}>
      <div className="stage" style={{ width: screen.width * k, height: screen.height * k }}><div className="device" style={{ transform: `scale(${k})`, width: screen.width, height: screen.height }}>
        <ScreenView key={trail.length + screen.id} screen={screen} look={p.style} live onTrigger={trigger} />
        {windows.map((w, i) => <div key={i} className="overlay" onClick={() => setWindows(step.windows.slice(0, i))}><div onClick={(e) => e.stopPropagation()} className="popup"><ScreenView screen={w} look={p.style} live onTrigger={trigger} /></div></div>)}
      </div></div>
    </div>
    {ask && <div className="modal-back" onClick={() => setAsk(null)}><div className="modal small" onClick={(e) => e.stopPropagation()}><h2>{t('whichPath')}</h2>
      <div className="paths">{ask.actions.map((a) => <button key={a.id} onClick={() => run(ask.comp, a)}>{plain(ask.comp, a)}</button>)}<button onClick={() => setAsk(null)}>{t('nothing')}</button></div></div></div>}
  </div>;
}
