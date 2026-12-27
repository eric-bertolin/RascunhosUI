import { useEffect, useState } from 'react';
import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical, BringToFront, Copy, Flag, Group, Plus, SendToBack, Trash2, Ungroup, X } from 'lucide-react';
import { QuickFormat } from './Dialogs';
import { ICONS } from './icons';
import { lang, t, type Key } from './i18n';
import { COLORS, DEFS, L, uid, type Action, type ActionKind, type Comp } from './model';
import { addScreen, align, currentScreen, deleteScreen, duplicate, duplicateScreen, edit, editScreen, patchComp, patchMany, remove, renameComp, renameScreen, reorder, setGroup, useStore, type Align } from './store';

const focusEnd = (id: string, all = false) => {
  const el = document.getElementById(id) as HTMLTextAreaElement | HTMLInputElement | null;
  if (!el) return false;
  el.focus(); if (all) el.select(); else el.setSelectionRange(el.value.length, el.value.length);
  return true;
};
export const focusDescription = () => focusEnd('f-desc');
export const focusText = () => focusEnd('f-text', true) || focusEnd('f-opt-0', true) || focusDescription();

/** Campo que só confirma ao sair ou no Enter (nomes e números). */
function Lazy({ value, onCommit, type = 'text', id }: { value: string | number; onCommit: (v: string) => void; type?: string; id?: string }) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  const commit = () => { if (v !== String(value)) onCommit(v); setV(String(value)); };
  return <input id={id} type={type} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}
const Num = ({ label, value, min, onCommit }: { label: string; value: number; min: number; onCommit: (n: number) => void }) => (
  <label className="num-field"><span>{label}</span><Lazy type="number" value={value} onCommit={(v) => { const n = Math.round(+v); if (v.trim() && isFinite(n)) onCommit(Math.min(20000, Math.max(min, n))); }} /></label>);
const ALIGN: [Align, Key, typeof Copy][] = [['L', 'alignL', AlignStartVertical], ['C', 'alignC', AlignCenterVertical], ['R', 'alignR', AlignEndVertical], ['T', 'alignT', AlignStartHorizontal], ['M', 'alignM', AlignCenterHorizontal], ['B', 'alignB', AlignEndHorizontal]];

function Arrange({ grouped }: { grouped: boolean }) {
  const n = useStore((s) => s.selection.length);
  return <>
    <div className="tools">{ALIGN.map(([a, k, Ico]) => <button key={a} title={t(k)} onClick={() => align(a)}><Ico size={16} /></button>)}</div>
    <div className="tools">
      <button title={t('duplicate')} onClick={duplicate}><Copy size={16} /></button>
      <button title={t('front')} onClick={() => reorder(true)}><BringToFront size={16} /></button>
      <button title={t('toBack')} onClick={() => reorder(false)}><SendToBack size={16} /></button>
      {n > 1 && <button title={t('group')} onClick={() => setGroup(true)}><Group size={16} /></button>}
      {grouped && <button title={t('ungroup')} onClick={() => setGroup(false)}><Ungroup size={16} /></button>}
      <button className="danger" title={t('delete')} onClick={() => remove()}><Trash2 size={16} /></button>
    </div>
  </>;
}
export function Inspector() {
  const selection = useStore((s) => s.selection), screen = useStore(currentScreen)!;
  const sel = screen.components.filter((c) => selection.includes(c.id));
  if (sel.length > 1) return <aside className="right"><h2>{t('selectedN', { n: sel.length })}</h2><Arrange grouped={sel.some((c) => c.group)} /></aside>;
  return sel.length ? <CompPanel key={sel[0].id} c={sel[0]} /> : <ScreenPanel key={screen.id} />;
}
function ScreenPanel() {
  const s = useStore(currentScreen)!, p = useStore((x) => x.project)!;
  return <aside className="right">
    <h2>{t(s.kind)}</h2>
    <label><span>{t('name')}</span><input id="f-text" value={s.name} onChange={(e) => renameScreen(s.id, e.target.value)} /><code>{s.slug}</code></label>
    <label><span>{t('description')}</span><textarea id="f-desc" rows={7} value={s.description} placeholder={t('descHint')} onChange={(e) => editScreen(s.id, (x) => ({ ...x, description: e.target.value }), `${s.id}.desc`)} /></label>
    {p.quick && <QuickFormat />}
    <div className="nums"><Num label={t('width')} min={100} value={s.width} onCommit={(width) => editScreen(s.id, (x) => ({ ...x, width }))} /><Num label={t('height')} min={100} value={s.height} onCommit={(height) => editScreen(s.id, (x) => ({ ...x, height }))} /></div>
    <div className="tools">
      {s.kind === 'screen' && s.id !== p.startScreenId && <button title={t('makeStart')} onClick={() => edit((q) => ({ ...q, startScreenId: s.id }))}><Flag size={16} /></button>}
      {!p.quick && <><button title={t('duplicate')} onClick={() => duplicateScreen(s.id)}><Copy size={16} /></button>
      <button className="danger" title={t('delete')} disabled={p.screens.length < 2} onClick={() => deleteScreen(s.id)}><Trash2 size={16} /></button></>}
    </div>
  </aside>;
}
function CompPanel({ c }: { c: Comp }) {
  const i = L(lang()), d = DEFS[c.type];
  const multiline = ['text', 'note', 'generic'].includes(c.type);
  const setOpt = (options: Comp['options'], key?: string) => patchComp(c.id, { options }, key);
  const addOpt = () => { setOpt([...c.options, { id: uid(), text: `Item ${c.options.length + 1}` }]); setTimeout(() => focusEnd(`f-opt-${c.options.length}`, true)); };
  const rect = (r: Partial<Comp>) => patchMany({ [c.id]: r });
  return <aside className="right">
    <h2>{d.label[i]}</h2>
    <label className="main"><span>{t('description')}</span><textarea id="f-desc" rows={5} value={c.description} placeholder={t('descHint')} onChange={(e) => patchComp(c.id, { description: e.target.value }, 'desc')} /></label>
    {!d.noText && <label><span>{t(c.type === 'note' ? 'noteText' : 'text')}</span>{multiline
      ? <textarea id="f-text" rows={3} value={c.text} onChange={(e) => patchComp(c.id, { text: e.target.value }, 'text')} />
      : <input id="f-text" value={c.text} onChange={(e) => patchComp(c.id, { text: e.target.value }, 'text')} />}</label>}
    {d.options && <div className="field"><span>{t(c.type === 'table' ? 'columns' : 'items')}</span>
      {c.options.map((o, n) => <div className="opt" key={o.id}><input id={`f-opt-${n}`} value={o.text} onChange={(e) => setOpt(c.options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)), o.id)} onKeyDown={(e) => { if (e.key === 'Enter') addOpt(); }} />
        <button title={t('removeItem')} onClick={() => setOpt(c.options.filter((x) => x.id !== o.id))}><X size={14} /></button></div>)}
      <button className="add" onClick={addOpt}><Plus size={14} />{t('addItem')}</button></div>}
    {(c.type === 'icon' || c.type === 'iconButton') && <div className="field"><span>{t('icon')}</span><div className="icons">{Object.entries(ICONS).map(([k, Ico]) => <button key={k} title={k} className={c.icon === k ? 'on' : ''} onClick={() => patchComp(c.id, { icon: k })}><Ico size={16} /></button>)}</div></div>}
    {(c.type === 'checkbox' || c.type === 'toggle') && <label className="check"><input type="checkbox" checked={!!c.checked} onChange={(e) => patchComp(c.id, { checked: e.target.checked || undefined })} />{t('checked')}</label>}
    {c.value !== undefined && <label><span>{t('value')}</span><input type="range" value={c.value} onChange={(e) => patchComp(c.id, { value: +e.target.value }, 'value')} /></label>}
    {c.type !== 'note' && c.type !== 'divider' && <Actions c={c} />}
    {c.type !== 'note' && <div className="field"><span>{t('highlight')}</span><div className="colors"><button title={t('noColor')} className={'none' + (c.color ? '' : ' on')} onClick={() => patchComp(c.id, { color: undefined })} />
      {Object.entries(COLORS).map(([k, v]) => <button key={k} title={v.label[i]} className={c.color === k ? 'on' : ''} style={{ background: v.hex }} onClick={() => patchComp(c.id, { color: k })} />)}</div></div>}
    <label><span>{t('name')}</span><Lazy id="f-name" value={c.name} onCommit={(v) => renameComp(c.id, v)} /></label>
    <div className="field"><span>{t('sizePos')}</span><div className="nums"><Num label="X" min={-20000} value={c.x} onCommit={(x) => rect({ x })} /><Num label="Y" min={-20000} value={c.y} onCommit={(y) => rect({ y })} />
      <Num label={i ? 'W' : 'L'} min={8} value={c.w} onCommit={(w) => rect({ w })} /><Num label={i ? 'H' : 'A'} min={8} value={c.h} onCommit={(h) => rect({ h })} /></div></div>
    <Arrange grouped={!!c.group} />
  </aside>;
}
function Actions({ c }: { c: Comp }) {
  const p = useStore((s) => s.project)!;
  const put = (actions: Action[], key?: string) => patchComp(c.id, { actions }, key);
  const patch = (a: Action, x: Partial<Action>, key?: string) => put(c.actions.map((o) => (o.id === a.id ? { ...o, ...x } : o)), key && a.id + key);
  const kinds: [ActionKind, Key][] = [['goto', 'goto'], ['open', 'open'], ['close', 'closeWin'], ['back', 'back'], ['custom', 'custom']].filter(([k]) => !p.quick || k === 'custom') as [ActionKind, Key][];
  const perItem = ['tabs', 'menu', 'list', 'radio', 'select'].includes(c.type);
  return <div className="field"><span>{t('actions')}</span>
    {c.actions.map((a) => { const kind = a.kind === 'open' ? 'window' : 'screen'; return (
      <div className="action" key={a.id}>
        {perItem && <select aria-label={t('whenItem')} value={a.item ?? ''} onChange={(e) => patch(a, { item: e.target.value || undefined })}><option value="">{t('anyItem')}</option>{c.options.map((o) => <option key={o.id} value={o.id}>{t('whenItem')} "{o.text}"</option>)}</select>}
        <div className="opt"><select aria-label={t('actions')} value={a.kind} onChange={(e) => patch(a, { kind: e.target.value as ActionKind, target: undefined })}>{kinds.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}</select>
          <button title={t('removeAction')} onClick={() => put(c.actions.filter((o) => o.id !== a.id))}><X size={14} /></button></div>
        {(a.kind === 'goto' || a.kind === 'open') && <select aria-label={t('chooseTarget')} className={a.target ? '' : 'missing'} value={a.target ?? ''} onChange={(e) => { if (e.target.value === '+') addScreen(kind, { comp: c.id, action: a.id }); else patch(a, { target: e.target.value || undefined }); }}>
          <option value="">{t('chooseTarget')}</option>{p.screens.filter((s) => s.kind === kind || s.id === a.target).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}<option value="+">{t('createTarget')} {t(kind).toLowerCase()}</option></select>}
        {a.kind === 'custom' && <textarea rows={2} placeholder={t('whatHappens')} value={a.description} onChange={(e) => patch(a, { description: e.target.value }, 'desc')} />}
        <input aria-label={t('condition')} title={t('condition')} placeholder={`${t('condition')} ${t('conditionHint')}`} value={a.condition} onChange={(e) => patch(a, { condition: e.target.value }, 'cond')} />
      </div>); })}
    <button className="add" onClick={() => put([...c.actions, { id: uid(), kind: p.quick ? 'custom' : 'goto', condition: '', description: '' }])}><Plus size={14} />{t('addAction')}</button>
  </div>;
}
