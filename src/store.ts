import { create } from 'zustand';
import { backend } from './backend';
import { fontStack, loadFont, loadFonts, toBase64, type Font } from './fonts';
import { errText, setLang, t } from './i18n';
import { FOLDERS, autoCompName, makeComp, makeProject, makeQuick, makeScreen, normalizeProject, parentOf, slugify, uid, unique, withContents, type Comp, type CompType, type Collection, type Format, type Lang, type Project, type ProjectImage, type Screen } from './model';

export interface Settings {
  lang: Lang; theme: 'light' | 'dark' | 'system'; folder: string; showGrid: boolean; snap: boolean; gridSize: number; autosave: boolean;
  /** fonte da interface do RascunhosUI; vazio = padrão */
  appFont: string;
  /** fonte com que os novos projetos começam */
  defaultFont: string;
  recents: { path: string; name: string }[];
}
export type Mode = 'edit' | 'flow' | 'style' | 'play';
type Modal = null | 'new' | 'load' | 'quick' | 'promote' | 'settings' | 'project' | 'export' | 'unsaved' | 'conflict';
interface State {
  ready: boolean; fonts: Font[]; /** muda quando arquivos voltam para as pastas de imagens */ inspRev: number; settings: Settings; modal: Modal; toast: { text: string; error?: boolean; n: number } | null;
  project: Project | null; path: string; mtime: number | null; dirty: boolean;
  screenId: string; selection: string[]; mode: Mode; past: Project[]; future: Project[];
}
export const useStore = create<State>(() => ({
  ready: false, fonts: [], inspRev: 0, modal: null, toast: null, project: null, path: '', mtime: null, dirty: false, screenId: '', selection: [], mode: 'edit', past: [], future: [],
  settings: { lang: 'pt', theme: 'system', folder: '', showGrid: true, snap: true, gridSize: 8, autosave: true, appFont: '', defaultFont: '', recents: [] },
}));
const get = useStore.getState, set = useStore.setState;
export const toast = (text: string, error = false) => set({ toast: { text, error, n: Date.now() } });
const fail = (k: Parameters<typeof t>[0], e: unknown) => toast(`${t(k)}: ${errText(e)}`, true);

export async function init() {
  let s = get().settings;
  try {
    const raw = JSON.parse((await backend.loadSettings()) ?? '{}');
    s = { ...s, ...raw, recents: Array.isArray(raw.recents) ? raw.recents : [] };
  } catch { /* ajustes ilegíveis: segue com o padrão */ }
  if (!s.folder) s.folder = await backend.defaultDir().catch(() => '');
  setLang(s.lang);
  applyAppFont(s.appFont);
  set({ settings: s, ready: true });
  loadFonts().then((fonts) => set({ fonts }), (e) => fail('errFont', e));
}
const applyAppFont = (f: string) => document.body.style.setProperty('font-family', f ? fontStack(f) : '');
export async function importFonts(files: File[]) {
  for (const f of files) {
    try {
      const data = await toBase64(f), probe = await loadFont(f.name, data); // valida antes de guardar
      try { const file = await backend.addFont(f.name, data); set((s) => ({ fonts: [...s.fonts, { ...probe, file }] })); } catch (e) { document.fonts.delete(probe.face); throw e; }
    } catch (e) { toast(`${t('errFont')} (${f.name}): ${errText(e)}`, true); }
  }
}
export async function removeFont(f: Font) {
  try { await backend.removeFont(f.file); document.fonts.delete(f.face); set((s) => ({ fonts: s.fonts.filter((x) => x !== f) })); } catch (e) { fail('errFont', e); }
}
export function setSettings(patch: Partial<Settings>) {
  const settings = { ...get().settings, ...patch };
  setLang(settings.lang);
  applyAppFont(settings.appFont);
  set({ settings });
  backend.saveSettings(JSON.stringify(settings, null, 2)).catch((e) => fail('errSettings', e));
}
const remember = (path: string, name: string) =>
  setSettings({ recents: [{ path, name }, ...get().settings.recents.filter((r) => r.path !== path)].slice(0, 12) });

function enter(project: Project, path: string, mtime: number) {
  lastKey = '';
  set({ project, path, mtime, dirty: false, past: [], future: [], selection: [], screenId: project.startScreenId, mode: 'edit', modal: null });
  if (!project.quick) remember(path, project.name);
}
export async function createProject(name: string, format: Format, description: string) {
  try {
    const p = makeProject(name, format, description, get().settings.lang, get().settings.defaultFont);
    const r = await backend.create(get().settings.folder, name, JSON.stringify(p, null, 2));
    enter(p, r.path, r.mtime);
  } catch (e) { fail('errCreate', e); }
}
export async function openProject(path: string) {
  try {
    const r = await backend.read(path);
    let raw; try { raw = JSON.parse(r.json); } catch { throw new Error('INVALID'); }
    enter(normalizeProject(raw, get().settings.lang), r.path, r.mtime);
  } catch (e) { fail('errOpen', e); }
}

/** O rascunho rápido fica guardado na pasta de projetos: fechar o app não perde nada. */
const quickPath = () => `${get().settings.folder}\\_rapido`;
const readQuick = async () => { const r = await backend.read(quickPath()); return { r, p: { ...normalizeProject(JSON.parse(r.json), get().settings.lang), quick: true as const } }; };
export async function openQuick() {
  const old = await readQuick().catch(() => null);
  if (!old) return startQuick();
  const s = old.p.screens[0], used = s.components.length || s.description || old.p.description || old.p.instructions || old.p.style.notes || old.p.inspirations.length || old.p.assets.length;
  if (used) set({ modal: 'quick' }); else enter(old.p, old.r.path, old.r.mtime);
}
export async function continueQuick() {
  try { const { r, p } = await readQuick(); enter(p, r.path, r.mtime); } catch (e) { fail('errOpen', e); }
}
export async function startQuick() {
  try { const p = makeQuick(get().settings.lang, get().settings.defaultFont), r = await backend.startQuick(get().settings.folder, JSON.stringify(p, null, 2)); enter(p, r.path, r.mtime); } catch (e) { fail('errCreate', e); }
}
/** Transforma o rascunho rápido aberto em um projeto normal. Entra na fila para não cruzar com um salvamento. */
export function promoteQuick(name: string): Promise<boolean> {
  const upgrade = (p: Project): Project => { const { quick: _, ...rest } = p; return { ...rest, name }; };
  queue = queue.then(async () => {
    const { project, path } = get();
    if (!project?.quick) return true;
    try {
      const r = await backend.promoteQuick(path, name, JSON.stringify(upgrade(project), null, 2));
      set((s) => ({ project: upgrade(s.project!), path: r.path, mtime: r.mtime, dirty: s.project !== project, past: [], future: [], modal: null }));
      remember(r.path, name);
      return true;
    } catch (e) { fail('errSave', e); return false; }
  });
  return queue;
}

// Salvamentos em fila: nunca dois ao mesmo tempo, senão o segundo pareceria um conflito.
let queue: Promise<boolean> = Promise.resolve(true);
export function save(force = false): Promise<boolean> {
  queue = queue.then(async () => {
    const { project, path, mtime, dirty } = get();
    if (!project || (!dirty && !force)) return true;
    try {
      const m = await backend.save(path, JSON.stringify(project, null, 2), force ? null : mtime);
      set((s) => (s.path === path ? { mtime: m, dirty: s.project !== project } : {}));
      return true;
    } catch (e) {
      if (String(e) === 'CONFLICT') set({ modal: 'conflict' }); else fail('errSave', e);
      return false;
    }
  });
  return queue;
}
let timer: ReturnType<typeof setTimeout> | undefined;
useStore.subscribe((s, prev) => {
  if (s.project === prev.project || !s.dirty || !s.settings.autosave) return;
  clearTimeout(timer);
  timer = setTimeout(() => { if (get().modal !== 'conflict' && get().settings.autosave) save(); }, 800);
});
let afterLeave: () => void = () => {};
/** Sai do projeto (ou fecha o app) sem perder nada. */
export async function leave(then: () => void) {
  const s = get();
  if (!s.project || !s.dirty) return then();
  afterLeave = then;
  if (!s.settings.autosave) return set({ modal: 'unsaved' });
  if (await save()) then(); else if (get().modal !== 'conflict') set({ modal: 'unsaved' });
}
export async function resolveLeave(doSave: boolean) {
  set({ modal: null });
  if (!doSave) { clearTimeout(timer); set({ dirty: false }); }
  else if (!(await save())) return;
  afterLeave();
}
export const goHome = () => leave(() => set({ project: null, path: '', dirty: false, modal: null }));

let lastKey = '', lastTime = 0;
/** Toda edição passa por aqui. Edições seguidas com a mesma chave viram um só passo do desfazer. */
export function edit(fn: (p: Project) => Project, key = '') {
  const s = get();
  if (!s.project) return;
  const next = fn(s.project);
  if (next === s.project) return;
  const merge = key !== '' && key === lastKey && Date.now() - lastTime < 1500;
  lastKey = key; lastTime = Date.now();
  set({ project: next, dirty: true, future: [], past: merge ? s.past : [...s.past.slice(-199), s.project] });
}
function travel(from: 'past' | 'future') {
  const s = get(), to = from === 'past' ? 'future' : 'past', p = s[from].at(-1);
  if (!p || !s.project) return;
  lastKey = '';
  const screen = p.screens.find((x) => x.id === s.screenId) ?? p.screens[0];
  set({ project: p, dirty: true, [from]: s[from].slice(0, -1), [to]: [...s[to], s.project], screenId: screen.id,
    selection: s.selection.filter((i) => screen.components.some((c) => c.id === i)) } as Partial<State>);
}
export const undo = () => travel('past');
export const redo = () => travel('future');

export const currentScreen = (s: State) => s.project?.screens.find((x) => x.id === s.screenId);
export const select = (selection: string[]) => set({ selection });
export const showScreen = (screenId: string, selection: string[] = []) => set({ screenId, selection, mode: 'edit', modal: null });
export const editScreen = (id: string, fn: (s: Screen) => Screen, key?: string) =>
  edit((p) => ({ ...p, screens: p.screens.map((s) => (s.id === id ? fn(s) : s)) }), key);
const editComps = (fn: (c: Comp[]) => Comp[], key?: string) => editScreen(get().screenId, (s) => ({ ...s, components: fn(s.components) }), key);

export function patchComp(id: string, patch: Partial<Comp>, key?: string) {
  editComps((list) => list.map((c) => {
    if (c.id !== id) return c;
    const n = { ...c, ...patch };
    if (patch.text !== undefined && n.autoName) n.name = autoCompName(n, list, get().settings.lang);
    return n;
  }), key && `${id}.${key}`);
}
export function renameComp(id: string, raw: string) {
  editComps((list) => list.map((c) => {
    if (c.id !== id) return c;
    const s = slugify(raw, 60);
    return s ? { ...c, autoName: false, name: unique(s, list.filter((o) => o.id !== id).map((o) => o.name)) } : { ...c, autoName: true, name: autoCompName(c, list, get().settings.lang) };
  }));
}
export const patchMany = (rects: Record<string, Partial<Comp>>, key?: string) => editComps((l) => l.map((c) => (rects[c.id] ? { ...c, ...rects[c.id] } : c)), key);
export function addComp(type: CompType, x: number, y: number) {
  const s = currentScreen(get());
  if (!s) return;
  const c = makeComp(type, x, y, s.components, get().settings.lang);
  editComps((l) => [...l, c]);
  select([c.id]);
}
function insertCopies(src: Comp[], shift: number) {
  const s = currentScreen(get());
  if (!s || !src.length) return;
  const groups = new Map<string, string>(), list = [...s.components], made: string[] = [];
  for (const o of src) {
    if (o.group && !groups.has(o.group)) groups.set(o.group, uid());
    const ids = new Map(o.options.map((x) => [x.id, uid()]));
    const c: Comp = { ...o, id: uid(), x: o.x + shift, y: o.y + shift, group: o.group && groups.get(o.group),
      options: o.options.map((x) => ({ ...x, id: ids.get(x.id)! })), actions: o.actions.map((a) => ({ ...a, id: uid(), item: a.item && (ids.get(a.item) ?? a.item) })) };
    c.name = c.autoName ? autoCompName(c, list, get().settings.lang) : unique(c.name, list.map((x) => x.name));
    list.push(c); made.push(c.id);
  }
  editComps(() => list);
  select(made);
}
const picked = () => {
  const s = currentScreen(get());
  if (!s) return [];
  const ids = withContents(get().selection, s.components);
  return s.components.filter((c) => ids.includes(c.id));
};
let clipboard: Comp[] = [], pastes = 0;
export const copy = () => { const p = picked(); if (p.length) { clipboard = p; pastes = 0; } };
export const paste = () => insertCopies(clipboard, 16 * ++pastes);
export const duplicate = () => insertCopies(picked(), 16);
export function remove(ids = get().selection) {
  if (!ids.length) return;
  editComps((l) => l.filter((c) => !ids.includes(c.id)));
  select([]);
}
export const cut = () => { copy(); pastes = -1; remove(picked().map((c) => c.id)); };
export function reorder(front: boolean) {
  const ids = picked().map((c) => c.id);
  if (ids.length) editComps((l) => { const a = l.filter((c) => ids.includes(c.id)), b = l.filter((c) => !ids.includes(c.id)); return front ? [...b, ...a] : [...a, ...b]; });
}
export function setGroup(on: boolean) {
  const ids = get().selection, g = on ? uid() : undefined;
  if (ids.length > (on ? 1 : 0)) editComps((l) => l.map((c) => (ids.includes(c.id) ? { ...c, group: g } : c)));
}
export type Align = 'L' | 'C' | 'R' | 'T' | 'M' | 'B';
/** Vários: alinha entre si. Um só: alinha ao recipiente ou à tela. Recipientes levam o conteúdo junto. */
export function align(how: Align) {
  const s = currentScreen(get()), sel = s?.components.filter((c) => get().selection.includes(c.id)) ?? [];
  if (!s || !sel.length) return;
  const box = sel.length === 1 ? parentOf(sel[0], s.components) ?? { x: 0, y: 0, w: s.width, h: s.height } : bounds(sel);
  const moved: Record<string, Partial<Comp>> = {};
  for (const c of sel) {
    const dx = { L: box.x - c.x, C: box.x + (box.w - c.w) / 2 - c.x, R: box.x + box.w - c.w - c.x }[how as string] ?? 0;
    const dy = { T: box.y - c.y, M: box.y + (box.h - c.h) / 2 - c.y, B: box.y + box.h - c.h - c.y }[how as string] ?? 0;
    for (const id of withContents([c.id], s.components)) {
      if (id !== c.id && (moved[id] || get().selection.includes(id))) continue;
      const o = s.components.find((x) => x.id === id)!;
      moved[id] = { x: Math.round(o.x + dx), y: Math.round(o.y + dy) };
    }
  }
  patchMany(moved);
}
export function bounds(list: { x: number; y: number; w: number; h: number }[]) {
  const x = Math.min(...list.map((c) => c.x)), y = Math.min(...list.map((c) => c.y));
  return { x, y, w: Math.max(...list.map((c) => c.x + c.w)) - x, h: Math.max(...list.map((c) => c.y + c.h)) - y };
}

const here = (path: string) => get().path === path && !!get().project;
const adoptFiles = (kind: Collection, files: string[]) => edit((p) => {
  const fresh = files.filter((f) => !p[kind].some((x) => x.file === f));
  return fresh.length ? { ...p, [kind]: [...p[kind], ...fresh.map((file) => ({ id: uid(), file, description: '' }))] } : p;
});
/** Traz de volta imagens que um Desfazer citou; com `adopt`, registra também as que apareceram na pasta. */
export async function syncImages(kind: Collection, adopt: boolean) {
  const { path, project } = get();
  if (!project) return;
  try {
    const files = await backend.syncImages(path, FOLDERS[kind], project[kind].map((x) => x.file));
    if (!here(path)) return;
    set((s) => ({ inspRev: s.inspRev + 1 }));
    if (adopt) adoptFiles(kind, files);
  } catch (e) { fail('errFolder', e); }
}
export async function addImages(kind: Collection, files: File[]) {
  const path = get().path;
  for (const f of files) {
    try { const name = await backend.addImage(path, FOLDERS[kind], f.name, await toBase64(f)); if (here(path)) adoptFiles(kind, [name]); }
    catch (e) { toast(`${t('errImage')} (${f.name}): ${errText(e)}`, true); }
  }
}
export async function removeImage(kind: Collection, x: ProjectImage) {
  const path = get().path;
  // Primeiro o arquivo: se ele ficasse na pasta, voltaria sozinho para a lista.
  try { await backend.removeImage(path, FOLDERS[kind], x.file); if (here(path)) edit((p) => ({ ...p, [kind]: p[kind].filter((o) => o.id !== x.id) })); } catch (e) { fail('errImage', e); }
}

/** Cria a tela e devolve o id. Com `link`, já liga a ação do componente a ela no mesmo passo. */
export function addScreen(kind: Screen['kind'], link?: { comp: string; action: string }): string {
  const p = get().project!;
  const n = p.screens.filter((s) => s.kind === kind).length + 1;
  const s = makeScreen(kind, `${t(kind)} ${n}`, p), from = get().screenId;
  edit((q) => ({ ...q, screens: [...q.screens.map((o) => (link && o.id === from ? { ...o, components: o.components.map((c) => (c.id === link.comp
    ? { ...c, actions: c.actions.map((a) => (a.id === link.action ? { ...a, target: s.id } : a)) } : c)) } : o)), s] }));
  if (!link) showScreen(s.id);
  return s.id;
}
export function renameScreen(id: string, name: string) {
  edit((p) => ({ ...p, screens: p.screens.map((s) => (s.id === id
    ? { ...s, name, slug: unique(slugify(name) || (s.kind === 'window' ? 'janela' : 'tela'), p.screens.filter((o) => o.id !== id).map((o) => o.slug)) } : s)) }), `${id}.name`);
}
export function duplicateScreen(id: string) {
  const p = get().project!, src = p.screens.find((s) => s.id === id)!;
  const base = makeScreen(src.kind, `${src.name} ${t('copySuffix')}`, p);
  const s: Screen = { ...base, description: src.description, width: src.width, height: src.height, components: src.components.map((c) => ({ ...c, id: uid() })) };
  edit((q) => ({ ...q, screens: [...q.screens, s] }));
  showScreen(s.id);
}
export function deleteScreen(id: string) {
  const p = get().project!;
  if (p.screens.length < 2) return;
  const screens = p.screens.filter((s) => s.id !== id);
  edit((q) => ({ ...q, screens, startScreenId: q.startScreenId === id ? (screens.find((s) => s.kind === 'screen') ?? screens[0]).id : q.startScreenId }));
  if (get().screenId === id) set({ screenId: screens[0].id, selection: [] });
}
