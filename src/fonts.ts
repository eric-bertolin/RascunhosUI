import { backend } from './backend';

export interface Font { file: string; family: string; weight: string; style: string; data: string; face: FontFace }
export const WINDOWS_FONTS = ['Arial', 'Bahnschrift', 'Calibri', 'Cambria', 'Candara', 'Cascadia Code', 'Comic Sans MS', 'Consolas', 'Constantia', 'Corbel', 'Courier New', 'Franklin Gothic Medium', 'Georgia', 'Impact', 'Palatino Linotype', 'Segoe UI', 'Sitka Text', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
const FALLBACK = "'Segoe UI', system-ui, sans-serif";
const quoted = (f: string) => `"${f.replace(/["\\\n\r]/g, '')}"`;
export const fontStack = (f: string) => (f.trim() ? `${quoted(f.trim())}, ${FALLBACK}` : FALLBACK);

export const toBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
export const toBase64 = (f: Blob) => new Promise<string>((ok, no) => {
  const r = new FileReader();
  r.onload = () => { const s = String(r.result); ok(s.slice(s.indexOf(',') + 1)); };
  r.onerror = () => no(r.error);
  r.readAsDataURL(f);
});

const WEIGHTS: [RegExp, string][] = [[/thin|hairline/i, '100'], [/(extra|ultra)[-_ ]?light/i, '200'], [/light/i, '300'], [/medium/i, '500'], [/(semi|demi)[-_ ]?bold/i, '600'], [/(extra|ultra)[-_ ]?bold/i, '800'], [/black|heavy/i, '900'], [/bold/i, '700']];
/** Família, peso e itálico. Lê as tabelas de .ttf/.otf; nos .woff, comprimidos, usa o nome do arquivo. */
export function describeFont(file: string, bytes: Uint8Array): { family: string; weight: string; style: string } {
  const stem = file.replace(/\.[^.]+$/, '');
  const out = {
    family: stem.replace(/[-_ ]*(variable\w*|regular|thin|hairline|(extra|ultra|semi|demi)?[-_ ]?(light|bold)|medium|black|heavy|italic|oblique)(?=[-_ ]|$|[A-Z])/gi, '').replace(/[-_]+/g, ' ').trim() || stem,
    weight: /variable|\[wght/i.test(stem) ? '100 900' : WEIGHTS.find(([re]) => re.test(stem))?.[1] ?? '400', style: /italic|oblique/i.test(stem) ? 'italic' : 'normal',
  };
  try {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), tag = v.getUint32(0);
    if (tag !== 0x00010000 && tag !== 0x4f54544f && tag !== 0x74727565) return out;
    const tables = new Map<string, number>();
    for (let i = 0; i < v.getUint16(4); i++) { const p = 12 + i * 16; tables.set(String.fromCharCode(...bytes.subarray(p, p + 4)), v.getUint32(p + 8)); }
    const name = tables.get('name'), os2 = tables.get('OS/2');
    if (os2 !== undefined) { out.weight = String(Math.min(1000, Math.max(1, v.getUint16(os2 + 4)))); out.style = v.getUint16(os2 + 62) & 1 ? 'italic' : 'normal'; }
    if (tables.has('fvar')) out.weight = '100 900';
    if (name !== undefined) {
      const base = name + v.getUint16(name + 4); let best = 0;
      for (let i = 0; i < v.getUint16(name + 2); i++) {
        const p = name + 6 + i * 12, id = v.getUint16(p + 6);
        if (v.getUint16(p) !== 3 || (id !== 1 && id !== 16)) continue;
        const score = (id === 16 ? 2 : 0) + (v.getUint16(p + 4) === 0x409 ? 2 : 1);
        const at = base + v.getUint16(p + 10), s = new TextDecoder('utf-16be').decode(bytes.subarray(at, at + v.getUint16(p + 8))).trim();
        if (s && score > best) { best = score; out.family = s; }
      }
    }
  } catch { /* tabela fora do padrão: fica o que veio do nome do arquivo */ }
  return out;
}
export async function loadFont(file: string, data: string): Promise<Font> {
  const bytes = toBytes(data), d = describeFont(file, bytes);
  const face = new FontFace(quoted(d.family), bytes, { weight: d.weight, style: d.style });
  try { await face.load(); } catch { throw new Error('BADFONT'); }
  document.fonts.add(face);
  return { file, ...d, data, face };
}
export async function loadFonts(): Promise<Font[]> {
  const files = await backend.listFonts();
  const all = await Promise.allSettled(files.map(async (f) => loadFont(f, await backend.readFont(f))));
  return all.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
}
/** Fonte disponível aqui? Compara a largura com a de duas famílias genéricas. */
export function hasFont(family: string): boolean {
  const c = document.createElement('canvas').getContext('2d')!, w = (f: string) => { c.font = `72px ${f}`; return c.measureText('mmmMMiiil10QW@').width; };
  return ['monospace', 'serif'].some((g) => w(`${quoted(family)}, ${g}`) !== w(g));
}
export const fontFaceCss = (fonts: Font[]) => fonts.map((f) => `@font-face{font-family:${quoted(f.family)};font-weight:${f.weight};font-style:${f.style};src:url(data:font/${f.file.split('.').pop()!.toLowerCase()};base64,${f.data})}`).join('');
