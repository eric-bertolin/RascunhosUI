import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppWindow, Check, Copy, FolderOpen, FolderOutput, Globe, Monitor, Palette, Plus, X, Smartphone, TriangleAlert } from 'lucide-react';
import { backend } from './backend';
import { FontField } from './FontField';
import { exportProject } from './exporter';
import { errText, t } from './i18n';
import type { Format, Lang } from './model';
import { buildPrompt, warnings } from './prompt';
import { createProject, edit, importFonts, openProject, removeFont, resolveLeave, save, setSettings, showScreen, toast, useStore, type Settings } from './store';

const close = () => useStore.setState({ modal: null });
function Modal({ title, children, small, locked }: { title: string; children: ReactNode; small?: boolean; locked?: boolean }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !locked) close(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [locked]);
  return <div className="modal-back" onPointerDown={(e) => { if (e.target === e.currentTarget && !locked) close(); }}><div className={'modal' + (small ? ' small' : '')} role="dialog" aria-label={title}><h2>{title}</h2>{children}</div></div>;
}
export function Dialogs() {
  const m = useStore((s) => s.modal);
  return m === 'new' ? <NewProject /> : m === 'settings' ? <SettingsDialog /> : m === 'project' ? <ProjectDialog /> : m === 'export' ? <ExportDialog /> : m === 'unsaved' ? <Unsaved /> : m === 'conflict' ? <Conflict /> : null;
}
function FolderField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return <div className="field"><span>{label}</span><div className="opt"><input value={value} readOnly title={value} /><button className="btn" onClick={async () => { const f = await backend.pickFolder(value); if (f) onChange(f); }}>{t('choose')}</button></div></div>;
}
function NewProject() {
  const [name, setName] = useState(''), [format, setFormat] = useState<Format>('desktop'), [desc, setDesc] = useState('');
  const [folder, setFolder] = useState(useStore.getState().settings.folder), [busy, setBusy] = useState(false);
  const go = async () => { if (!name.trim() || !folder || busy) return; setBusy(true); await createProject(name.trim(), format, desc, folder); setBusy(false); };
  return <Modal title={t('newProject')}>
    <label><span>{t('name')}</span><input id="new-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} /></label>
    <div className="field"><span>{t('format')}</span><div className="formats">{([['desktop', Monitor], ['web', Globe], ['mobile', Smartphone]] as const).map(([f, Ico]) => <button key={f} className={format === f ? 'on' : ''} onClick={() => setFormat(f)}><Ico size={22} />{t(f)}</button>)}</div></div>
    <label><span>{t('projectDesc')}</span><textarea rows={4} placeholder={t('projectDescHint')} value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
    <FolderField label={t('folder')} value={folder} onChange={setFolder} />
    <footer><button className="btn" onClick={close}>{t('cancel')}</button><button className="btn primary" disabled={!name.trim() || !folder || busy} onClick={go}>{t('create')}</button></footer>
  </Modal>;
}
function SettingsDialog() {
  const s = useStore((x) => x.settings);
  const check = (k: 'showGrid' | 'snap' | 'autosave') => <label className="check"><input type="checkbox" checked={s[k]} onChange={(e) => setSettings({ [k]: e.target.checked })} />{t(k)}</label>;
  const fonts = useStore((x) => x.fonts), pick = useRef<HTMLInputElement>(null);
  return <Modal title={t('settings')}>
    <label><span>{t('language')}</span><select id="set-lang" value={s.lang} onChange={(e) => setSettings({ lang: e.target.value as Lang })}><option value="pt">Português</option><option value="en">English</option></select></label>
    <label><span>{t('theme')}</span><select value={s.theme} onChange={(e) => setSettings({ theme: e.target.value as Settings['theme'] })}>{(['system', 'light', 'dark'] as const).map((k) => <option key={k} value={k}>{t(k)}</option>)}</select></label>
    <FolderField label={t('defaultFolder')} value={s.folder} onChange={(folder) => setSettings({ folder })} />
    <FontField label={t('defaultFont')} value={s.defaultFont} onChange={(defaultFont) => setSettings({ defaultFont })} />
    <FontField label={t('appFont')} auto={t('appFontAuto')} value={s.appFont} onChange={(appFont) => setSettings({ appFont })} />
    <div className="field"><span>{t('importedFonts')}</span>
      {fonts.length ? <div className="fontlist">{fonts.map((f) => <div key={f.file}><span style={{ fontFamily: `"${f.family}"`, fontWeight: f.weight.split(' ').at(-1) === f.weight ? f.weight : 400, fontStyle: f.style }}>{f.family}</span><small>{f.file}</small><button title={t('removeFont')} onClick={() => removeFont(f)}><X size={14} /></button></div>)}</div> : <small>{t('noFonts')}</small>}
      <button className="add" onClick={() => pick.current!.click()}><Plus size={14} />{t('importFonts')}</button>
      <input ref={pick} id="font-pick" type="file" hidden multiple accept=".ttf,.otf,.woff,.woff2" onChange={(e) => { importFonts([...e.target.files!]); e.target.value = ''; }} /></div>
    <label><span>{t('gridSize')}</span><select value={s.gridSize} onChange={(e) => setSettings({ gridSize: +e.target.value })}>{[4, 8, 12, 16, 24].map((n) => <option key={n} value={n}>{n} px</option>)}</select></label>
    {check('showGrid')}{check('snap')}{check('autosave')}
    <footer><button className="btn primary" onClick={close}>{t('close')}</button></footer>
  </Modal>;
}
function ProjectFields() {
  const p = useStore((s) => s.project)!;
  return <><label><span>{t('projectDesc')}</span><textarea rows={4} placeholder={t('projectDescHint')} value={p.description} onChange={(e) => edit((q) => ({ ...q, description: e.target.value }), 'p.desc')} /></label>
    <label><span>{t('instructions')}</span><textarea id="p-instr" rows={4} placeholder={t('instructionsHint')} value={p.instructions} onChange={(e) => edit((q) => ({ ...q, instructions: e.target.value }), 'p.instr')} /></label></>;
}
function ProjectDialog() {
  const p = useStore((s) => s.project)!;
  return <Modal title={t('project')}><label><span>{t('name')}</span><input value={p.name} onChange={(e) => edit((q) => ({ ...q, name: e.target.value }), 'p.name')} /></label><ProjectFields />
    <footer><button className="btn primary" onClick={close}>{t('close')}</button></footer></Modal>;
}
function ExportDialog() {
  const p = useStore((s) => s.project)!, path = useStore((s) => s.path), lang = useStore((s) => s.settings.lang), fonts = useStore((s) => s.fonts);
  const goStyle = () => useStore.setState({ mode: 'style', modal: null });
  const [badges, setBadges] = useState(true), [busy, setBusy] = useState(false), [done, setDone] = useState('');
  const warn = useMemo(() => warnings(p, lang), [p, lang]);
  const text = useMemo(() => buildPrompt(p, lang, false, fonts), [p, lang, fonts]);
  useEffect(() => setDone(''), [p.askQuestions, p.askSuggestions]);
  const run = async () => { setBusy(true); try { await save(); setDone(await exportProject(p, path, lang, badges)); } catch (e) { toast(`${t('errExport')}: ${errText(e)}`, true); } setBusy(false); };
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast(t('copied')); } catch (e) { toast(`${t('errCopy')}: ${errText(e)}`, true); } };
  return <Modal title={t('buildPrompt')}>
    <ProjectFields />
    <button className="btn stylelink" onClick={goStyle}><Palette size={16} /><b>{t('openStyle')}</b><small>{t('styleSummary', { c: Object.keys(p.style.palette).length + p.style.extra.length, n: p.inspirations.length, a: p.assets.length })}</small></button>
    {warn.length ? <div className="field"><span>{t('openPoints')} ({warn.length})</span><small>{t('openPointsHint')}</small>
      <div className="warns">{warn.map((w, i) => <button key={i} onClick={() => (w.screenId ? showScreen(w.screenId, w.compId ? [w.compId] : []) : goStyle())}><TriangleAlert size={14} />{w.message.replace(/`/g, '')}</button>)}</div></div>
      : <div className="ok"><Check size={16} />{t('noWarnings')}</div>}
    <details><summary>{t('preview')}</summary><pre>{text}</pre></details>
    <div className="field before"><span>{t('beforeStart')}</span>
      {(['askQuestions', 'askSuggestions'] as const).map((k) => <label className="check" key={k}><input id={`p-${k}`} type="checkbox" checked={p[k]} onChange={(e) => edit((q) => ({ ...q, [k]: e.target.checked }))} />{t(k)}</label>)}
      <small>{t('beforeStartNote')}</small></div>
    <label className="check"><input type="checkbox" checked={badges} onChange={(e) => setBadges(e.target.checked)} />{t('badges')}</label>
    {done && <div className="done"><b>{t('exported')}</b><code>{done}</code><p>{t('tellAI', { p: `${done}\\prompt.md` })}</p><button className="btn" onClick={() => backend.openFolder(done).catch((e) => toast(errText(e), true))}><FolderOpen size={15} />{t('openFolder')}</button></div>}
    <footer><button className="btn" onClick={close}>{t('close')}</button><button className="btn" onClick={copy}><Copy size={15} />{t('copyText')}</button><button className="btn primary" disabled={busy} onClick={run}><FolderOutput size={15} />{t(busy ? 'exporting' : 'exportFolder')}</button></footer>
  </Modal>;
}
function Unsaved() {
  return <Modal small title={t('unsavedTitle')}><footer><button className="btn" onClick={close}>{t('cancel')}</button><button className="btn danger" onClick={() => resolveLeave(false)}>{t('discard')}</button><button className="btn primary" onClick={() => resolveLeave(true)}>{t('save')}</button></footer></Modal>;
}
function Conflict() {
  return <Modal small locked title={t('conflictTitle')}><p><AppWindow size={16} /> {t('conflictText')}</p><footer><button className="btn" onClick={() => openProject(useStore.getState().path)}>{t('loadTheirs')}</button>
    <button className="btn primary" onClick={() => { close(); save(true); }}>{t('keepMine')}</button></footer></Modal>;
}
