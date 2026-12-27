import { useEffect } from 'react';
import { FilePlus2, FolderOpen, House, MonitorPlay, Palette, PencilRuler, Redo2, Save, Settings, SlidersHorizontal, Sparkles, SquarePen, Undo2, Workflow, X } from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { native } from './backend';
import { Dialogs } from './Dialogs';
import { Editor } from './Editor';
import { Flow } from './Flow';
import { focusDescription } from './Inspector';
import { StylePanel } from './StylePanel';
import { Play } from './Play';
import { t } from './i18n';
import { withContents } from './model';
import { copy, currentScreen, cut, duplicate, goHome, init, leave, openProject, openQuick, paste, patchMany, redo, remove, reorder, save, select, setGroup, setSettings, undo, useStore, type Mode } from './store';

const setModal = (modal: 'new' | 'load' | 'promote' | 'settings' | 'project' | 'export') => useStore.setState({ modal });
function onKey(e: KeyboardEvent) {
  const s = useStore.getState();
  if (!s.project) return;
  const k = e.key.toLowerCase(), ctrl = (e.ctrlKey || e.metaKey) && !e.altKey;
  const typing = (e.target as HTMLElement).matches?.('input:not([type=range]):not([type=checkbox]), textarea, select');
  const run = (fn: () => void) => { e.preventDefault(); fn(); };
  if (ctrl && k === 's') return run(() => save());
  if (s.mode === 'play' || s.modal) return;
  if (ctrl && k === 'z') return run(e.shiftKey ? redo : undo);
  if (ctrl && k === 'y') return run(redo);
  if (typing) { if (k === 'escape') (e.target as HTMLElement).blur(); return; }
  if (s.mode !== 'edit') return;
  const scr = currentScreen(s)!;
  if (ctrl) {
    const map: Record<string, () => void> = { c: copy, x: cut, v: paste, d: duplicate, a: () => select(scr.components.map((c) => c.id)), g: () => setGroup(!e.shiftKey), ']': () => reorder(true), '[': () => reorder(false) };
    if (map[k]) run(map[k]);
    return;
  }
  if (k === 'delete' || k === 'backspace') return run(() => remove());
  if (k === 'escape') return select([]);
  if (k.startsWith('arrow') && s.selection.length) return run(() => {
    const d = e.shiftKey ? s.settings.gridSize : 1, dx = k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0, dy = k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0;
    const ids = withContents(s.selection, scr.components);
    patchMany(Object.fromEntries(scr.components.filter((c) => ids.includes(c.id)).map((c) => [c.id, { x: c.x + dx, y: c.y + dy }])), 'nudge' + s.selection.join());
  });
  // Selecionou, digitou: o texto já vai para a descrição.
  if ((e.key.length === 1 && e.key !== ' ' || e.key === 'Dead') && !e.altKey && s.selection.length < 2 && !(e.target as HTMLElement).closest?.('button')) focusDescription();
}
export function App() {
  const { ready, project, mode, dirty, past, future, settings, toast } = useStore();
  useEffect(() => {
    init();
    window.addEventListener('keydown', onKey);
    // Sem isto, soltar um arquivo fora do lugar trocaria o app pela imagem.
    const block = (e: DragEvent) => e.preventDefault();
    window.addEventListener('dragover', block); window.addEventListener('drop', block);
    const off = native ? getCurrentWindow().onCloseRequested((e) => { if (useStore.getState().dirty) { e.preventDefault(); leave(() => getCurrentWindow().destroy()); } }) : undefined;
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('dragover', block); window.removeEventListener('drop', block); off?.then((f) => f()); };
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = settings.theme; }, [settings.theme]);
  useEffect(() => { if (native) getCurrentWindow().setTitle(project ? `${project.name} - RascunhosUI` : 'RascunhosUI').catch(() => {}); }, [project?.name]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => useStore.setState({ toast: null }), toast.error ? 8000 : 3500); return () => clearTimeout(id); }, [toast]);
  if (!ready) return null;
  const modes: [Mode, typeof House, 'modeEdit' | 'modeFlow' | 'modeStyle' | 'modePlay'][] = [['edit', PencilRuler, 'modeEdit'], ['flow', Workflow, 'modeFlow'], ['style', Palette, 'modeStyle'], ['play', MonitorPlay, 'modePlay']];
  return <div className="app">
    {!project ? <Home /> : <>
      <header className="top">
        <button title={t('menu')} onClick={goHome}><House size={17} /></button><b className="pname">{project.name}</b>
        <button title={t('undo')} disabled={!past.length} onClick={undo}><Undo2 size={17} /></button><button title={t('redo')} disabled={!future.length} onClick={redo}><Redo2 size={17} /></button>
        <button title={t('saveKey')} disabled={!dirty} onClick={() => save()}><Save size={17} /></button><small>{t(dirty ? 'unsaved' : 'saved')}</small>
        <nav>{modes.filter(([m]) => !project.quick || m === 'edit' || m === 'style').map(([m, Ico, k]) => <button key={m} className={mode === m ? 'on' : ''} onClick={() => useStore.setState({ mode: m })}><Ico size={16} />{t(k)}</button>)}</nav>
        <span className="grow" />
        {project.quick ? <button onClick={() => setModal('promote')}><FilePlus2 size={16} />{t('promote')}</button> : <button onClick={() => setModal('project')}><SlidersHorizontal size={16} />{t('project')}</button>}<button title={t('settings')} onClick={() => setModal('settings')}><Settings size={17} /></button>
        <button className="btn primary" onClick={() => setModal('export')}><Sparkles size={16} />{t('buildPrompt')}</button>
      </header>
      {mode === 'edit' ? <Editor /> : mode === 'flow' ? <Flow /> : mode === 'style' ? <StylePanel /> : <Play />}
    </>}
    <Dialogs />
    {toast && <div className={'toast' + (toast.error ? ' error' : '')} role="status">{toast.text}</div>}
  </div>;
}
function Home() {
  const recents = useStore((s) => s.settings.recents);
  return <main className="home"><div>
    <h1>RascunhosUI</h1><p>{t('tagline')}</p>
    <div className="choices"><button className="primary" onClick={() => setModal('new')}><FilePlus2 size={26} />{t('newProject')}</button><button onClick={() => setModal('load')}><FolderOpen size={26} />{t('loadProject')}</button><button id="quick" title={t('quickHint')} onClick={openQuick}><SquarePen size={26} />{t('quick')}</button><button onClick={() => setModal('settings')}><Settings size={26} />{t('settings')}</button></div>
    <h3>{t('recent')}</h3>
    {recents.length ? <ul>{recents.map((r) => <li key={r.path}><button onClick={() => openProject(r.path)}><b>{r.name}</b><small>{r.path}</small></button><button title={t('removeRecent')} onClick={() => setSettings({ recents: recents.filter((x) => x.path !== r.path) })}><X size={15} /></button></li>)}</ul> : <p className="muted">{t('noRecent')}</p>}
  </div></main>;
}
