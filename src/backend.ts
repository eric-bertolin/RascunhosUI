import { invoke, isTauri } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';

export interface Loaded { path: string; json: string; mtime: number }
export interface Listed { folder: string; path: string; name: string; modified: number }
export interface Image { name: string; data: string }
export const native = isTauri();
// Fora do Tauri (npm run dev no navegador) os projetos ficam no localStorage, só para desenvolvimento.
const ls = globalThis.localStorage;
const mem = { insp: new Map<string, string>(), gone: new Map<string, string>(), fonts: new Map<string, string>() };
const mock: Record<string, (a: any) => unknown> = {
  load_settings: () => ls.getItem('settings'),
  save_settings: (a) => ls.setItem('settings', a.json),
  default_dir: () => 'C:\\RascunhosUI',
  create_project: (a) => { const path = `${a.parent}\\${a.name}`; ls.setItem(path, a.json); return { path, json: a.json, mtime: 0 }; },
  read_project: (a) => { const json = ls.getItem(a.path); if (!json) throw new Error('not found'); return { path: a.path, json, mtime: 0 }; },
  save_project: (a) => { ls.setItem(a.path, a.json); return 0; },
  export_project: (a) => { (window as any).lastExport = a; return `${a.path}\\export`; },
  open_folder: () => undefined,
  list_projects: (a) => Object.keys(ls).filter((k) => k.startsWith(a.parent + '\\') && !k.endsWith('_rapido')).map((k) => ({ folder: k.slice(a.parent.length + 1), path: k, name: JSON.parse(ls.getItem(k)!).name, modified: Date.now() })),
  delete_project: (a) => ls.removeItem(`${a.parent}\\${a.folder}`),
  start_quick: (a) => { const path = `${a.parent}\\_rapido`; ls.setItem(path, a.json); return { path, json: a.json, mtime: 0 }; },
  promote_quick: (a) => { ls.removeItem(a.path); const path = a.path.replace('_rapido', a.name); ls.setItem(path, a.json); return { path, json: a.json, mtime: 0 }; },
  sync_images: (a) => { for (const n of a.known) { const k = `${a.folder}/${n}`; if (mem.gone.has(k)) { mem.insp.set(k, mem.gone.get(k)!); mem.gone.delete(k); } } return [...mem.insp.keys()].filter((k) => k.startsWith(a.folder + '/')).map((k) => k.slice(a.folder.length + 1)); },
  add_image: (a) => { let n = a.name; while (mem.insp.has(`${a.folder}/${n}`)) n = '_' + n; mem.insp.set(`${a.folder}/${n}`, a.data); return n; },
  read_image: (a) => { const d = mem.insp.get(`${a.folder}/${a.name}`); if (!d) throw new Error('not found'); return d; },
  remove_image: (a) => { const k = `${a.folder}/${a.name}`; mem.gone.set(k, mem.insp.get(k)!); mem.insp.delete(k); },
  list_fonts: () => [...mem.fonts.keys()],
  add_font: (a) => { mem.fonts.set(a.name, a.data); return a.name; },
  read_font: (a) => mem.fonts.get(a.name),
  remove_font: (a) => mem.fonts.delete(a.name),
};
const call = async <T>(cmd: string, args: Record<string, unknown> = {}) => (native ? invoke<T>(cmd, args) : (mock[cmd](args) as T));
export const backend = {
  loadSettings: () => call<string | null>('load_settings'),
  saveSettings: (json: string) => call<void>('save_settings', { json }),
  defaultDir: () => call<string>('default_dir'),
  create: (parent: string, name: string, json: string) => call<Loaded>('create_project', { parent, name, json }),
  list: (parent: string) => call<Listed[]>('list_projects', { parent }),
  remove: (parent: string, folder: string) => call<void>('delete_project', { parent, folder }),
  startQuick: (parent: string, json: string) => call<Loaded>('start_quick', { parent, json }),
  promoteQuick: (path: string, name: string, json: string) => call<Loaded>('promote_quick', { path, name, json }),
  read: (path: string) => call<Loaded>('read_project', { path }),
  save: (path: string, json: string, expected: number | null) => call<number>('save_project', { path, json, expected }),
  export: (path: string, markdown: string, images: Image[], inspirations: string[], assets: string[], fonts: string[]) => call<string>('export_project', { path, markdown, images, inspirations, assets, fonts }),
  syncImages: (path: string, folder: string, known: string[]) => call<string[]>('sync_images', { path, folder, known }),
  addImage: (path: string, folder: string, name: string, data: string) => call<string>('add_image', { path, folder, name, data }),
  readImage: (path: string, folder: string, name: string) => call<string>('read_image', { path, folder, name }),
  removeImage: (path: string, folder: string, name: string) => call<void>('remove_image', { path, folder, name }),
  listFonts: () => call<string[]>('list_fonts'),
  addFont: (name: string, data: string) => call<string>('add_font', { name, data }),
  readFont: (name: string) => call<string>('read_font', { name }),
  removeFont: (name: string) => call<void>('remove_font', { name }),
  openFolder: (path: string) => call<void>('open_folder', { path }),
  pickFolder: async (defaultPath?: string) => (native ? await open({ directory: true, defaultPath }) : prompt('Pasta', defaultPath)),
};
