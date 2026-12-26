import { useEffect, useRef, useState } from 'react';
import { FolderOpen, ImagePlus, Plus, TriangleAlert, X } from 'lucide-react';
import { backend } from './backend';
import { FontField } from './FontField';
import { Wire, compStyle } from './Wire';
import { fontStack } from './fonts';
import { compClass, paperVars } from './look';
import { errText, lang, t, type Key } from './i18n';
import { FOLDERS, L, LOOKS, PALETTES, ROLES, TARGETS, contrast, isHex, makeComp, uid, type Collection, type Comp, type CompStyle, type CompType, type ProjectImage, type Role, type Style, type Target } from './model';
import { addImages, edit, removeImage, syncImages, toast, useStore } from './store';

const patch = (x: Partial<Style>, key?: string) => edit((p) => ({ ...p, style: { ...p.style, ...x } }), key && `style.${key}`);

export function StylePanel() {
  const s = useStore((x) => x.project!.style), i = L(lang());
  const bg = s.palette.background, fg = s.palette.text, ratio = bg && fg ? contrast(bg, fg) : 21;
  const setColor = (r: Role, hex?: string) => { const palette = { ...s.palette }; if (hex) palette[r] = hex; else delete palette[r]; patch({ palette }, r); };
  const free = (Object.keys(TARGETS) as Target[]).filter((k) => !s.components.some((c) => c.target === k));
  return <div className="style"><div className="style-main">
    <section>
      <label><h2>{t('styleNotes')}</h2><textarea id="s-notes" rows={5} value={s.notes} placeholder={t('styleNotesHint')} onChange={(e) => patch({ notes: e.target.value }, 'notes')} /></label>
      <label className="check"><input type="checkbox" checked={s.avoidGeneric} onChange={(e) => patch({ avoidGeneric: e.target.checked })} />{t('avoidGeneric')}</label>
    </section>
    <section><h2>{t('fonts')}</h2><div className="two">
      <FontField label={t('fontTitle')} value={s.fontTitle} onChange={(fontTitle) => patch({ fontTitle }, 'ft')} />
      <FontField label={t('fontBody')} value={s.fontBody} onChange={(fontBody) => patch({ fontBody }, 'fb')} /></div></section>
    <section><h2>{t('palette')}</h2>
      <div className="presets" aria-label={t('palettePresets')}>{PALETTES.map((p) => <button key={p.name[1]} onClick={() => patch({ palette: { ...p.colors } })}><span>{Object.values(p.colors).map((c, n) => <i key={n} style={{ background: c }} />)}</span>{p.name[i]}</button>)}
        <button onClick={() => patch({ palette: {} })}><X size={14} />{t('clear')}</button></div>
      <div className="two">{(Object.keys(ROLES) as Role[]).map((r) => <div className="field" key={r}><span>{ROLES[r][i]}</span><Color id={`c-${r}`} value={s.palette[r]} onChange={(h) => setColor(r, h)} /></div>)}</div>
      {ratio < 4.5 && <div className="low"><TriangleAlert size={15} />{t('lowContrast', { n: ratio.toFixed(1) })}</div>}
      {s.extra.map((x) => { const put = (y: Partial<typeof x>, key?: string) => patch({ extra: s.extra.map((o) => (o.id === x.id ? { ...o, ...y } : o)) }, key && x.id + key); return (
        <div className="opt" key={x.id}><Color value={x.hex} onChange={(hex) => (hex ? put({ hex }, 'hex') : patch({ extra: s.extra.filter((o) => o.id !== x.id) }))} /><input placeholder={t('colorName')} value={x.name} onChange={(e) => put({ name: e.target.value }, 'name')} /></div>); })}
      <button className="add" onClick={() => patch({ extra: [...s.extra, { id: uid(), name: '', hex: '#808080' }] })}><Plus size={14} />{t('extraColor')}</button>
    </section>
    <section><h2>{t('compStyles')}</h2>
      {s.components.map((c) => <CompCard key={c.target} c={c} all={s.components} />)}
      {free.length > 0 && <select id="s-add" value="" onChange={(e) => patch({ components: [...s.components, { target: e.target.value as Target, radius: '', fill: '', shadow: '', description: '' }] })}><option value="">{t('addCompStyle')}</option>{free.map((k) => <option key={k} value={k}>{TARGETS[k][i]}</option>)}</select>}
    </section>
    <Images kind="inspirations" /><Images kind="assets" />
  </div><Sample s={s} /></div>;
}
function Color({ value, onChange, id }: { value?: string; onChange: (hex?: string) => void; id?: string }) {
  const [v, setV] = useState(value ?? '');
  useEffect(() => setV(value ?? ''), [value]);
  const commit = () => { const h = (v.startsWith('#') ? v : `#${v}`).trim().replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3').toLowerCase(); if (isHex(h)) onChange(h); else setV(value ?? ''); };
  return <div className={'color' + (value ? '' : ' unset')}><input id={id} type="color" value={value ?? '#cccccc'} onChange={(e) => onChange(e.target.value)} />
    <input value={v} placeholder={t('free')} aria-label="Hex" onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />
    {value && <button title={t('clear')} onClick={() => onChange(undefined)}><X size={14} /></button>}</div>;
}
function CompCard({ c, all }: { c: CompStyle; all: CompStyle[] }) {
  const i = L(lang()), put = (x: Partial<CompStyle>, key?: string) => patch({ components: all.map((o) => (o.target === c.target ? { ...o, ...x } : o)) }, key && c.target + key);
  const looks: ('radius' | 'fill' | 'shadow')[] = c.target === 'button' ? ['radius', 'fill', 'shadow'] : ['radius', 'shadow'];
  return <div className="action" data-target={c.target}><header><b>{TARGETS[c.target][i]}</b><button title={t('delete')} onClick={() => patch({ components: all.filter((o) => o.target !== c.target) })}><X size={14} /></button></header>
    <div className="looks">{looks.map((k) => <label key={k}><span>{t(k as Key)}</span><select data-look={k} value={c[k]} onChange={(e) => put({ [k]: e.target.value })}><option value="">{t('free')}</option>{Object.entries(LOOKS[k]).map(([id, l]) => <option key={id} value={id}>{l[i]}</option>)}</select></label>)}</div>
    <textarea rows={2} placeholder={t('compStyleHint')} value={c.description} onChange={(e) => put({ description: e.target.value }, 'desc')} /></div>;
}
/** Peças de exemplo com o estilo atual, mesmo quando ele está desligado nos rascunhos. */
function Sample({ s }: { s: Style }) {
  const look = { ...s, apply: true }, l = lang();
  const mk = (type: CompType, x: number, y: number, w: number, h: number, more: Partial<Comp> = {}): Comp => ({ ...makeComp(type, x, y, [], l), id: type + y, w, h, ...more });
  const comps = [mk('title', 20, 16, 260, 40), mk('text', 20, 60, 260, 40, { text: t('sampleText') }), mk('button', 20, 116, 124, 40), mk('iconButton', 156, 116, 40, 40), mk('link', 214, 124, 66, 24),
    mk('input', 20, 172, 260, 60), mk('toggle', 20, 246, 260, 28, { checked: true }), mk('card', 20, 290, 260, 96), mk('progress', 36, 332, 228, 36), mk('tabs', 20, 402, 260, 90), mk('badge', 212, 24, 68, 24)];
  return <aside className="sample"><h2>{t('sample')}</h2><div className="paper" style={{ width: 300, height: 512, ...paperVars(look) }}>{comps.map((c) => <div key={c.id} className={compClass(c, look)} style={compStyle(c, c, look)}><Wire c={c} /></div>)}</div>
    <label className="check"><input type="checkbox" checked={s.apply} onChange={(e) => patch({ apply: e.target.checked })} />{t('applyStyle')}</label>
    {(s.fontTitle || s.fontBody) && <p style={{ fontFamily: fontStack(s.fontBody) }}><b style={{ fontFamily: fontStack(s.fontTitle), fontSize: 20 }}>Aa Çç</b> {t('fontSample')}</p>}</aside>;
}
const ACCEPT: Record<Collection, string> = { inspirations: '.png,.jpg,.jpeg,.webp,.gif', assets: '.png,.jpg,.jpeg,.webp,.gif,.svg,.ico' };
const WORDS: Record<Collection, { title: Key; hint: Key; desc: Key; descHint: Key }> = {
  inspirations: { title: 'inspirations', hint: 'inspirationsHint', desc: 'inspDesc', descHint: 'inspDescHint' },
  assets: { title: 'assets', hint: 'assetsHint', desc: 'assetDesc', descHint: 'assetDescHint' },
};
const mime = (file: string) => { const e = file.split('.').pop()!.toLowerCase(); return ({ jpg: 'jpeg', svg: 'svg+xml', ico: 'x-icon' } as Record<string, string>)[e] ?? e; };
/** Seção sob o mouse: é nela que o Ctrl+V cola. */
let hovered: Collection | null = null;
function Images({ kind }: { kind: Collection }) {
  const list = useStore((x) => x.project![kind]), path = useStore((x) => x.path), pick = useRef<HTMLInputElement>(null), [over, setOver] = useState(false);
  const files = list.map((x) => x.file).join('|'), w = WORDS[kind];
  useEffect(() => {
    // Ao abrir e ao voltar para o app, adota o que foi salvo direto na pasta.
    const adopt = () => syncImages(kind, true);
    const paste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length && (hovered ?? 'inspirations') === kind) { e.preventDefault(); addImages(kind, f); } };
    adopt(); window.addEventListener('focus', adopt); window.addEventListener('paste', paste);
    return () => { hovered = null; window.removeEventListener('focus', adopt); window.removeEventListener('paste', paste); };
  }, [path, kind]);
  useEffect(() => { syncImages(kind, false); }, [files, kind]);
  return <section data-kind={kind} className={'insp' + (over ? ' over' : '')} onMouseEnter={() => { hovered = kind; }} onMouseLeave={() => { hovered = null; }}
    onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as globalThis.Node)) setOver(false); }}
    onDrop={(e) => { e.preventDefault(); setOver(false); addImages(kind, [...e.dataTransfer.files]); }}>
    <h2>{t(w.title)}</h2><p className="muted">{t(w.hint)}</p>
    {list.map((x) => <ImageCard key={x.id} x={x} kind={kind} />)}
    <div className="tools"><button className="btn" onClick={() => pick.current!.click()}><ImagePlus size={16} />{t('addImages')}</button><button className="btn" onClick={() => backend.openFolder(`${path}\\${FOLDERS[kind]}`).catch((e) => toast(errText(e), true))}><FolderOpen size={16} />{t('openFolder')}</button></div>
    <input ref={pick} id={kind === 'assets' ? 'asset-pick' : 'insp-pick'} type="file" hidden multiple accept={ACCEPT[kind]} onChange={(e) => { addImages(kind, [...e.target.files!]); e.target.value = ''; }} />
  </section>;
}
function ImageCard({ x, kind }: { x: ProjectImage; kind: Collection }) {
  const p = useStore((s) => s.project)!, path = useStore((s) => s.path), rev = useStore((s) => s.inspRev), [src, setSrc] = useState<string | null>(''), w = WORDS[kind];
  useEffect(() => { let live = true; backend.readImage(path, FOLDERS[kind], x.file).then((d) => live && setSrc(`data:image/${mime(x.file)};base64,${d}`), () => live && setSrc(null)); return () => { live = false; }; }, [path, x.file, kind, rev]);
  const put = (y: Partial<ProjectImage>, key?: string) => edit((q) => ({ ...q, [kind]: q[kind].map((o) => (o.id === x.id ? { ...o, ...y } : o)) }), key && x.id + key);
  return <div className="inspired" data-file={x.file}>{src ? <img src={src} alt={x.file} /> : <div className="noimg">{src === null && t('noImage')}</div>}
    <div><header><b title={x.file}>{x.file}</b><button title={t('delete')} onClick={() => removeImage(kind, x)}><X size={15} /></button></header>
      <label><span>{t(w.desc)}</span><textarea rows={3} value={x.description} placeholder={t(w.descHint)} onChange={(e) => put({ description: e.target.value }, 'desc')} /></label>
      <label><span>{t('useWhere')}</span><select value={p.screens.some((s) => s.id === x.screen) ? x.screen : ''} onChange={(e) => put({ screen: e.target.value || undefined })}><option value="">{t('wholeApp')}</option>{p.screens.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label></div></div>;
}
