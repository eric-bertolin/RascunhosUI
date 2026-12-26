import { memo, useMemo, useState, type CSSProperties, type MouseEvent } from 'react';
import { Calendar, ChevronDown, Image as ImageIcon, Search, Upload } from 'lucide-react';
import { ICONS } from './icons';
import { compClass, compVars, paperVars } from './look';
import { DEFS, flatten, outline, type Comp, type Rect, type Screen, type Style } from './model';

interface Props { c: Comp; live?: boolean; onItem?: (id: string) => void }
/** Desenho de um componente. Com `live`, os controles respondem (modo Testar). */
export function Wire({ c, live, onItem }: Props) {
  const [on, setOn] = useState(!!c.checked);
  const [pick, setPick] = useState(0);
  const [val, setVal] = useState(c.value ?? 0);
  const item = (id: string, i: number) => (live ? { onClick: (e: MouseEvent) => { e.stopPropagation(); setPick(i); onItem?.(id); } } : {});
  const field = (body: JSX) => <div className="w-field">{c.text && <span className="w-label">{c.text}</span>}{body}</div>;
  const box = (type: string) => (live ? <input className="w-box" type={type} /> : <div className="w-box">{type === 'password' ? '••••••' : type === 'number' ? '0' : ''}</div>);
  const Ico = ICONS[c.icon ?? ''] ?? ICONS.star;
  switch (c.type) {
    case 'panel': return <div className="w-panel">{c.text && <b>{c.text}</b>}</div>;
    case 'card': return <div className="w-panel w-card">{c.text && <b>{c.text}</b>}</div>;
    case 'tabs': return <div className="w-tabs"><div className="w-tabbar">{c.options.map((o, i) => <span key={o.id} className={i === pick ? 'on' : ''} {...item(o.id, i)}>{o.text}</span>)}</div><div className="w-tabbody" /></div>;
    case 'divider': return <div className={'w-divider' + (c.h > c.w ? ' v' : '')} />;
    case 'title': return <div className="w-title" style={{ fontSize: Math.max(12, Math.min(c.h * 0.65, 64)) }}>{c.text}</div>;
    case 'text': return <div className="w-text">{c.text}</div>;
    case 'image': return <div className="w-image"><ImageIcon size={Math.min(40, c.h / 2)} />{c.text && <span>{c.text}</span>}</div>;
    case 'icon': return <div className="w-center"><Ico size={Math.min(c.w, c.h) * 0.8} /></div>;
    case 'button': return <div className="w-button">{c.text}</div>;
    case 'iconButton': return <div className="w-button ghost"><Ico size={Math.min(c.w, c.h) * 0.5} /></div>;
    case 'link': return <div className="w-link">{c.text}</div>;
    case 'menu': return <div className={'w-menu' + (c.w > c.h * 2 ? ' h' : '')}>{c.options.map((o, i) => <span key={o.id} className={i === pick ? 'on' : ''} {...item(o.id, i)}>{o.text}</span>)}</div>;
    case 'input': return field(box('text'));
    case 'password': return field(box('password'));
    case 'number': return field(box('number'));
    case 'date': return field(live ? box('date') : <div className="w-box">__/__/____<Calendar size={14} /></div>);
    case 'textarea': return field(live ? <textarea className="w-box" /> : <div className="w-box" />);
    case 'search': return live ? <div className="w-box full"><Search size={14} /><input placeholder={c.text} /></div> : <div className="w-box full"><Search size={14} /><i>{c.text}</i></div>;
    case 'select': return field(live
      ? <select className="w-box" onChange={(e) => onItem?.(c.options[e.target.selectedIndex].id)}>{c.options.map((o) => <option key={o.id}>{o.text}</option>)}</select>
      : <div className="w-box"><i>{c.options[0]?.text}</i><ChevronDown size={14} /></div>);
    case 'checkbox': return <div className="w-row" onClick={live ? () => setOn(!on) : undefined}><span className={'w-check' + (on && live || !live && c.checked ? ' on' : '')} />{c.text}</div>;
    case 'toggle': return <div className="w-row" onClick={live ? () => setOn(!on) : undefined}><span className={'w-toggle' + (on && live || !live && c.checked ? ' on' : '')} />{c.text}</div>;
    case 'radio': return <div className="w-stack">{c.text && <span className="w-label">{c.text}</span>}{c.options.map((o, i) => <div key={o.id} className="w-row" {...item(o.id, i)}><span className={'w-check round' + (i === pick ? ' on' : '')} />{o.text}</div>)}</div>;
    case 'slider': return field(live ? <input type="range" value={val} onChange={(e) => setVal(+e.target.value)} />
      : <div className="w-slider"><i style={{ width: `${c.value}%` }} /><b style={{ left: `${c.value}%` }} /></div>);
    case 'progress': return field(<div className="w-progress"><i style={{ width: `${c.value}%` }} /></div>);
    case 'file': return <div className="w-file"><Upload size={20} />{c.text}</div>;
    case 'list': return <div className="w-list">{c.text && <b>{c.text}</b>}{c.options.map((o, i) => <span key={o.id} {...item(o.id, i)}>{o.text}</span>)}</div>;
    case 'table': {
      const rows = Math.max(1, Math.min(20, Math.floor((c.h - (c.text ? 60 : 32)) / 28)));
      return <div className="w-table">{c.text && <b>{c.text}</b>}<table><thead><tr>{c.options.map((o) => <th key={o.id}>{o.text}</th>)}</tr></thead>
        <tbody>{Array.from({ length: rows }, (_, r) => <tr key={r}>{c.options.map((o) => <td key={o.id}><i /></td>)}</tr>)}</tbody></table></div>;
    }
    case 'chart': return <div className="w-chart"><b>{c.text}</b><div>{[45, 70, 35, 90, 60, 78].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div></div>;
    case 'badge': return <div className="w-badge">{c.text}</div>;
    case 'generic': return <div className="w-generic">{c.text || c.description || DEFS.generic.label[0]}</div>;
    case 'note': return <div className="w-note">{c.text}</div>;
  }
}
type JSX = React.JSX.Element;
export const compStyle = (c: Comp, r: Rect = c, look?: Style): CSSProperties => ({ left: r.x, top: r.y, width: r.w, height: r.h, ...compVars(c, look) });

/** Campos digitáveis disparam com Enter, para o clique servir só para escrever. */
const TYPED: string[] = ['input', 'textarea', 'search', 'password', 'number', 'date'];
interface ViewProps { screen: Screen; look?: Style; badges?: boolean; live?: boolean; onTrigger?: (c: Comp, item?: string) => void }
/** Tela completa, usada nas miniaturas, nas imagens exportadas e no modo Testar. */
export const ScreenView = memo(function ScreenView({ screen, look, badges, live, onTrigger }: ViewProps) {
  const nums = useMemo(() => (badges ? flatten(outline(screen)) : []), [badges, screen]);
  return (
    <div className="paper" style={{ width: screen.width, height: screen.height, ...paperVars(look) }}>
      {screen.components.map((c) => (live && c.type === 'note' ? null : (
        <div key={c.id} className={compClass(c, look) + (live && c.actions.length ? ' hot' : '')} data-name={c.name} style={compStyle(c, c, look)} 
          onClick={onTrigger && c.type !== 'select' && !TYPED.includes(c.type) ? () => onTrigger(c) : undefined}
          onKeyDown={onTrigger && TYPED.includes(c.type) ? (e) => { if (e.key === 'Enter') onTrigger(c); } : undefined}>
          <Wire c={c} live={live} onItem={(id) => onTrigger?.(c, id)} />
        </div>)))}
      {nums.map(({ comp: c, num }) => <span key={c.id} className="num" style={{ left: Math.max(0, c.x - (num > 9 ? 22 : 16)), top: Math.max(0, c.y - 8) }}>{num}</span>)}
    </div>
  );
});
