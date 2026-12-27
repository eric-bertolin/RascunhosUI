export type Lang = 'pt' | 'en';
export type Format = 'desktop' | 'web' | 'mobile';
export type ActionKind = 'goto' | 'open' | 'close' | 'back' | 'custom';
export interface Option { id: string; text: string }
export interface Action {
  id: string; kind: ActionKind;
  /** id da tela ou janela de destino (goto/open) */
  target?: string;
  /** "se o login der certo" */
  condition: string;
  /** o que acontece (obrigatório em custom) */
  description: string;
  /** id do item que dispara a ação (abas, menu, lista...); vazio = o componente todo */
  item?: string;
}
export interface Comp {
  id: string; type: CompType; name: string;
  /** enquanto true, o nome acompanha o texto */
  autoName: boolean;
  x: number; y: number; w: number; h: number;
  text: string; description: string;
  options: Option[]; actions: Action[];
  color?: string; group?: string; icon?: string; checked?: boolean; value?: number;
}
export interface Screen {
  id: string; kind: 'screen' | 'window'; name: string; slug: string; description: string;
  width: number; height: number; flow: { x: number; y: number }; components: Comp[];
}
export type Role = 'background' | 'surface' | 'text' | 'primary' | 'secondary' | 'accent';
export type Target = 'button' | 'input' | 'card' | 'menu' | 'tabs' | 'data' | 'window' | 'other';
export interface CompStyle { target: Target; radius: string; fill: string; shadow: string; description: string }
export interface Style {
  /** recomendações gerais, em texto livre */
  notes: string;
  /** vazio = a IA escolhe */
  fontTitle: string; fontBody: string;
  palette: Partial<Record<Role, string>>; extra: { id: string; name: string; hex: string }[];
  components: CompStyle[];
  /** pede à IA para fugir do visual genérico */
  avoidGeneric: boolean;
  /** mostra o estilo nos rascunhos e nas imagens */
  apply: boolean;
}
/** Pasta de cada coleção de imagens do projeto. */
export const FOLDERS = { inspirations: 'inspiracoes', assets: 'autorais' } as const;
export type Collection = keyof typeof FOLDERS;
export interface ProjectImage { id: string; file: string; description: string; /** id da tela; ausente = app inteiro */ screen?: string }
export interface Project {
  version: 1; name: string; format: Format; description: string; instructions: string;
  startScreenId: string; screens: Screen[]; style: Style; /** referências de terceiros: inspirar, não copiar */
  inspirations: ProjectImage[];
  /** imagens do próprio autor: usar como estão */
  assets: ProjectImage[];
  /** antes de começar, a IA deve tirar dúvidas / sugerir melhorias, e só programar com aprovação */
  askQuestions: boolean; askSuggestions: boolean;
  /** rascunho rápido: uma tela só, sem fluxo */
  quick?: true;
}

type Two = [string, string];
interface Def {
  group: 'structure' | 'media' | 'actions' | 'input' | 'data' | 'free';
  label: Two; slug: Two; w: number; h: number; text: Two; options?: [string[], string[]];
  container?: boolean;
  /** espera-se que tenha ação: sem ela, gera aviso */
  needsAction?: boolean;
  /** dispensa descrição sem gerar aviso */
  selfExplained?: boolean;
  noText?: boolean;
}
const defs = {
  panel: { group: 'structure', label: ['Área / painel', 'Area / panel'], slug: ['painel', 'panel'], w: 320, h: 240, text: ['', ''], container: true },
  card: { group: 'structure', label: ['Card', 'Card'], slug: ['card', 'card'], w: 240, h: 160, text: ['Card', 'Card'], container: true },
  tabs: { group: 'structure', label: ['Abas', 'Tabs'], slug: ['abas', 'tabs'], w: 400, h: 240, text: ['', ''], noText: true, container: true, options: [['Aba 1', 'Aba 2', 'Aba 3'], ['Tab 1', 'Tab 2', 'Tab 3']] },
  divider: { group: 'structure', label: ['Divisor', 'Divider'], slug: ['divisor', 'divider'], w: 320, h: 8, text: ['', ''], noText: true, selfExplained: true },
  title: { group: 'media', label: ['Título', 'Title'], slug: ['titulo', 'title'], w: 280, h: 40, text: ['Título', 'Title'], selfExplained: true },
  text: { group: 'media', label: ['Texto', 'Text'], slug: ['texto', 'text'], w: 240, h: 48, text: ['Texto de exemplo', 'Sample text'], selfExplained: true },
  image: { group: 'media', label: ['Imagem', 'Image'], slug: ['imagem', 'image'], w: 200, h: 144, text: ['', ''] },
  icon: { group: 'media', label: ['Ícone', 'Icon'], slug: ['icone', 'icon'], w: 40, h: 40, text: ['', ''], noText: true, selfExplained: true },
  button: { group: 'actions', label: ['Botão', 'Button'], slug: ['botao', 'button'], w: 136, h: 40, text: ['Botão', 'Button'], needsAction: true, selfExplained: true },
  iconButton: { group: 'actions', label: ['Botão de ícone', 'Icon button'], slug: ['botao_icone', 'icon_button'], w: 40, h: 40, text: ['', ''], noText: true, needsAction: true, selfExplained: true },
  link: { group: 'actions', label: ['Link', 'Link'], slug: ['link', 'link'], w: 120, h: 24, text: ['Link', 'Link'], needsAction: true, selfExplained: true },
  menu: { group: 'actions', label: ['Menu', 'Menu'], slug: ['menu', 'menu'], w: 200, h: 200, text: ['', ''], noText: true, needsAction: true, selfExplained: true, options: [['Início', 'Item 2', 'Item 3'], ['Home', 'Item 2', 'Item 3']] },
  input: { group: 'input', label: ['Campo de texto', 'Text field'], slug: ['campo', 'field'], w: 240, h: 64, text: ['Rótulo', 'Label'] },
  textarea: { group: 'input', label: ['Texto longo', 'Long text'], slug: ['texto_longo', 'long_text'], w: 280, h: 136, text: ['Rótulo', 'Label'] },
  search: { group: 'input', label: ['Busca', 'Search'], slug: ['busca', 'search'], w: 240, h: 40, text: ['Buscar...', 'Search...'] },
  password: { group: 'input', label: ['Senha', 'Password'], slug: ['senha', 'password'], w: 240, h: 64, text: ['Senha', 'Password'], selfExplained: true },
  number: { group: 'input', label: ['Número', 'Number'], slug: ['numero', 'number'], w: 136, h: 64, text: ['Quantidade', 'Quantity'] },
  date: { group: 'input', label: ['Data', 'Date'], slug: ['data', 'date'], w: 176, h: 64, text: ['Data', 'Date'] },
  select: { group: 'input', label: ['Lista suspensa', 'Dropdown'], slug: ['lista_suspensa', 'dropdown'], w: 240, h: 64, text: ['Rótulo', 'Label'], options: [['Opção 1', 'Opção 2'], ['Option 1', 'Option 2']] },
  checkbox: { group: 'input', label: ['Checkbox', 'Checkbox'], slug: ['checkbox', 'checkbox'], w: 200, h: 24, text: ['Opção', 'Option'] },
  radio: { group: 'input', label: ['Opção única', 'Radio group'], slug: ['opcao_unica', 'radio'], w: 200, h: 96, text: ['', ''], options: [['Opção 1', 'Opção 2', 'Opção 3'], ['Option 1', 'Option 2', 'Option 3']] },
  toggle: { group: 'input', label: ['Toggle', 'Toggle'], slug: ['toggle', 'toggle'], w: 200, h: 32, text: ['Ativar', 'Enable'] },
  slider: { group: 'input', label: ['Slider', 'Slider'], slug: ['slider', 'slider'], w: 240, h: 56, text: ['Valor', 'Value'] },
  file: { group: 'input', label: ['Envio de arquivo', 'File upload'], slug: ['arquivo', 'file'], w: 280, h: 112, text: ['Solte o arquivo aqui', 'Drop a file here'] },
  list: { group: 'data', label: ['Lista', 'List'], slug: ['lista', 'list'], w: 280, h: 200, text: ['', ''], options: [['Item 1', 'Item 2', 'Item 3'], ['Item 1', 'Item 2', 'Item 3']] },
  table: { group: 'data', label: ['Tabela', 'Table'], slug: ['tabela', 'table'], w: 480, h: 216, text: ['', ''], options: [['Coluna 1', 'Coluna 2', 'Coluna 3'], ['Column 1', 'Column 2', 'Column 3']] },
  chart: { group: 'data', label: ['Gráfico', 'Chart'], slug: ['grafico', 'chart'], w: 320, h: 200, text: ['Gráfico', 'Chart'] },
  progress: { group: 'data', label: ['Progresso', 'Progress'], slug: ['progresso', 'progress'], w: 240, h: 40, text: ['Progresso', 'Progress'] },
  badge: { group: 'data', label: ['Etiqueta', 'Badge'], slug: ['etiqueta', 'badge'], w: 80, h: 24, text: ['Novo', 'New'] },
  generic: { group: 'free', label: ['Genérico', 'Generic'], slug: ['componente', 'component'], w: 240, h: 160, text: ['', ''], container: true },
  note: { group: 'free', label: ['Nota para a IA', 'Note to the AI'], slug: ['nota', 'note'], w: 200, h: 120, text: ['Nota', 'Note'], selfExplained: true },
} satisfies Record<string, Def>;
export type CompType = keyof typeof defs;
export const DEFS: Record<CompType, Def> = defs;
export const TYPES = Object.keys(defs) as CompType[];
export const GROUPS: Record<Def['group'], Two> = {
  structure: ['Estrutura', 'Structure'], media: ['Texto e mídia', 'Text and media'], actions: ['Ações', 'Actions'],
  input: ['Entrada', 'Input'], data: ['Dados', 'Data'], free: ['Livre', 'Free'],
};
export const COLORS: Record<string, { hex: string; label: Two }> = {
  blue: { hex: '#2f5bea', label: ['azul', 'blue'] }, green: { hex: '#1f9254', label: ['verde', 'green'] },
  red: { hex: '#d13438', label: ['vermelho', 'red'] }, orange: { hex: '#d9730d', label: ['laranja', 'orange'] },
  purple: { hex: '#7c4ddb', label: ['roxo', 'purple'] }, gray: { hex: '#5f6673', label: ['cinza', 'gray'] },
};
export const ROLES: Record<Role, Two> = {
  background: ['Fundo', 'Background'], surface: ['Superfície (cards, campos)', 'Surface (cards, fields)'], text: ['Texto', 'Text'],
  primary: ['Principal (botões, links)', 'Primary (buttons, links)'], secondary: ['Secundária (bordas, apoio)', 'Secondary (borders, support)'], accent: ['Destaque', 'Accent'],
};
export const PALETTES: { name: Two; colors: Record<Role, string> }[] = [
  ['Mata', 'Forest', '#eef3ea', '#ffffff', '#16261c', '#1f6b45', '#8aa392', '#e2a72e'],
  ['Meia-noite', 'Midnight', '#0e1420', '#182233', '#e8edf6', '#4cc2ff', '#53637d', '#ffcf5c'],
  ['Cítrico', 'Citrus', '#fbfde8', '#ffffff', '#23260f', '#5f7f00', '#a9b36b', '#ff6a3d'],
  ['Maré', 'Tide', '#e9f4f6', '#ffffff', '#0d2b33', '#00728a', '#86a9b1', '#ff7d66'],
  ['Cereja', 'Cherry', '#fdf0f2', '#ffffff', '#2e0f18', '#b3123f', '#c497a3', '#1c7c74'],
  ['Papel e tinta', 'Paper and ink', '#ffffff', '#f2f2f2', '#111111', '#111111', '#8c8c8c', '#e10600'],
  ['Arcade', 'Arcade', '#17122b', '#231b40', '#f4f0ff', '#ff4fa3', '#6a5c99', '#3df2c0'],
  ['Argila', 'Clay', '#f0e9e4', '#faf6f3', '#2d211c', '#8a3f24', '#ad978b', '#2f6f73'],
].map(([pt, en, background, surface, text, primary, secondary, accent]) => ({ name: [pt, en] as Two, colors: { background, surface, text, primary, secondary, accent } }));
export const TARGETS: Record<Target, Two> = {
  button: ['Botões', 'Buttons'], input: ['Campos de entrada', 'Input fields'], card: ['Cards e painéis', 'Cards and panels'], menu: ['Menus', 'Menus'],
  tabs: ['Abas', 'Tabs'], data: ['Listas, tabelas e gráficos', 'Lists, tables and charts'], window: ['Janelas / modais', 'Windows / modals'], other: ['Outros', 'Other'],
};
export const LOOKS: Record<'radius' | 'fill' | 'shadow', Record<string, Two>> = {
  radius: { square: ['cantos retos', 'square corners'], soft: ['cantos suaves', 'soft corners'], round: ['cantos bem arredondados', 'very rounded corners'], pill: ['formato de pílula', 'pill shape'] },
  fill: { solid: ['preenchido', 'solid fill'], outline: ['só contorno', 'outline only'], soft: ['fundo suave', 'soft tint'], ghost: ['sem fundo nem borda', 'no fill or border'], gradient: ['degradê', 'gradient'] },
  shadow: { none: ['sem sombra', 'no shadow'], soft: ['sombra suave', 'soft shadow'], strong: ['sombra forte', 'strong shadow'], hard: ['sombra dura, deslocada', 'hard offset shadow'] },
};
export const TARGET_OF: Partial<Record<CompType, Target>> = {
  button: 'button', iconButton: 'button', input: 'input', textarea: 'input', search: 'input', password: 'input', number: 'input', date: 'input', select: 'input', file: 'input',
  panel: 'card', card: 'card', menu: 'menu', tabs: 'tabs', list: 'data', table: 'data', chart: 'data',
};
export const newStyle = (font = ''): Style => ({ notes: '', fontTitle: font, fontBody: font, palette: {}, extra: [], components: [], avoidGeneric: true, apply: true });
export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
/** Contraste WCAG entre duas cores. */
export function contrast(a: string, b: string): number {
  const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export const L = (lang: Lang) => (lang === 'pt' ? 0 : 1);

export const uid = () => crypto.randomUUID().slice(0, 8);
export function slugify(s: string, max = 28): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, max).replace(/_+$/, '');
}
export function unique(base: string, taken: Iterable<string>): string {
  const set = new Set(taken);
  if (!set.has(base)) return base;
  let n = 2;
  while (set.has(`${base}_${n}`)) n++;
  return `${base}_${n}`;
}
export function autoCompName(c: Pick<Comp, 'type' | 'text' | 'id'>, comps: Comp[], lang: Lang): string {
  const base = DEFS[c.type].slug[L(lang)];
  const txt = c.type === 'note' ? '' : slugify(c.text);
  const isDefault = DEFS[c.type].text.includes(c.text);
  return unique(txt && !isDefault && txt !== base ? `${base}_${txt}` : base, comps.filter((o) => o.id !== c.id).map((o) => o.name));
}
export function makeComp(type: CompType, x: number, y: number, comps: Comp[], lang: Lang): Comp {
  const d = DEFS[type], i = L(lang);
  const c: Comp = {
    id: uid(), type, name: '', autoName: true, x: Math.round(x), y: Math.round(y), w: d.w, h: d.h, text: d.text[i], description: '',
    options: (d.options?.[i] ?? []).map((text) => ({ id: uid(), text })), actions: [],
  };
  if (type === 'slider' || type === 'progress') c.value = 50;
  if (type === 'icon' || type === 'iconButton') c.icon = 'star';
  c.name = autoCompName(c, comps, lang);
  return c;
}
export const SIZES: Record<Format, { screen: [number, number]; window: [number, number] }> = {
  desktop: { screen: [1280, 800], window: [560, 400] },
  web: { screen: [1440, 900], window: [560, 400] },
  mobile: { screen: [390, 844], window: [340, 320] },
};
export function nodeSize(s: Pick<Screen, 'width' | 'height'>) {
  const scale = Math.min(240 / s.width, 260 / s.height);
  return { scale, w: s.width * scale, h: s.height * scale };
}
export function makeScreen(kind: Screen['kind'], name: string, p: Pick<Project, 'format' | 'screens'>): Screen {
  const [width, height] = SIZES[p.format][kind];
  const x = p.screens.length ? Math.max(...p.screens.map((s) => s.flow.x + nodeSize(s).w)) + 100 : 0;
  return {
    id: uid(), kind, name, slug: unique(slugify(name) || (kind === 'window' ? 'janela' : 'tela'), p.screens.map((s) => s.slug)),
    description: '', width, height, flow: { x, y: 0 }, components: [],
  };
}
export function makeProject(name: string, format: Format, description: string, lang: Lang, font = ''): Project {
  const s = makeScreen('screen', lang === 'pt' ? 'Tela inicial' : 'Home', { format, screens: [] });
  return { version: 1, name, format, description, instructions: '', startScreenId: s.id, screens: [s], style: newStyle(font), inspirations: [], assets: [], askQuestions: false, askSuggestions: false };
}

export const makeQuick = (lang: Lang, font = ''): Project => {
  const p = makeProject(lang === 'pt' ? 'Rascunho rápido' : 'Quick draft', 'desktop', '', lang, font);
  return { ...p, quick: true, screens: [{ ...p.screens[0], name: lang === 'pt' ? 'Tela' : 'Screen', slug: lang === 'pt' ? 'tela' : 'screen' }] };
};
export interface Rect { x: number; y: number; w: number; h: number }
export const inside = (a: Rect, b: Rect) => a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.w <= b.x + b.w + 1 && a.y + a.h <= b.y + b.h + 1;
/** Menor recipiente desenhado atrás do componente que o contém por inteiro. */
export function parentOf(c: Comp, comps: Comp[]): Comp | undefined {
  const idx = comps.indexOf(c);
  let best: Comp | undefined;
  comps.forEach((o, i) => {
    if (i < idx && DEFS[o.type].container && inside(c, o) && (!best || o.w * o.h <= best.w * best.h)) best = o;
  });
  return best;
}
/** Os ids dados mais tudo que está dentro dos recipientes entre eles. */
export function withContents(ids: string[], comps: Comp[]): string[] {
  const out = new Set(ids);
  // parentOf sempre aponta para trás na ordem, então uma passada basta.
  for (const c of comps) { const p = parentOf(c, comps); if (p && out.has(p.id)) out.add(c.id); }
  return [...out];
}
export interface Node { comp: Comp; num: number; children: Node[] }
/** Componentes aninhados em ordem de leitura e numerados (os números aparecem nas imagens). */
export function outline(s: Screen): Node[] {
  const kids = new Map<string | undefined, Comp[]>();
  for (const c of s.components) {
    const p = parentOf(c, s.components)?.id;
    kids.set(p, [...(kids.get(p) ?? []), c]);
  }
  let num = 0;
  const readingOrder = (list: Comp[]) => {
    const rest = [...list].sort((a, b) => a.y - b.y || a.x - b.x);
    const out: Comp[] = [];
    while (rest.length) {
      const first = rest[0], limit = first.y + Math.min(first.h / 2, 24);
      const row = rest.filter((c) => c.y <= limit).sort((a, b) => a.x - b.x);
      out.push(...row);
      row.forEach((c) => rest.splice(rest.indexOf(c), 1));
    }
    return out;
  };
  const build = (id?: string): Node[] => readingOrder(kids.get(id) ?? []).map((comp) => ({ comp, num: ++num, children: build(comp.id) }));
  return build();
}
export function flatten(nodes: Node[]): Node[] { return nodes.flatMap((n) => [n, ...flatten(n.children)]); }

const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const num = (v: unknown, d: number, min = -20000) => (typeof v === 'number' && isFinite(v) ? Math.min(20000, Math.max(min, v)) : d);
const arr = (v: unknown): any[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
function normalizeStyle(raw: any): Style {
  const s = newStyle();
  if (!raw || typeof raw !== 'object') return s;
  const look = (k: keyof typeof LOOKS, v: unknown) => (typeof v === 'string' && Object.hasOwn(LOOKS[k], v) ? v : '');
  for (const r of Object.keys(ROLES) as Role[]) if (isHex(raw.palette?.[r])) s.palette[r] = raw.palette[r];
  return { ...s, notes: str(raw.notes), fontTitle: str(raw.fontTitle), fontBody: str(raw.fontBody),
    extra: arr(raw.extra).filter((e) => isHex(e.hex)).map((e) => ({ id: str(e.id) || uid(), name: str(e.name), hex: e.hex })),
    components: arr(raw.components).filter((c, i, all) => Object.hasOwn(TARGETS, c.target) && all.findIndex((o) => o.target === c.target) === i)
      .map((c) => ({ target: c.target, radius: look('radius', c.radius), fill: look('fill', c.fill), shadow: look('shadow', c.shadow), description: str(c.description) })),
    avoidGeneric: raw.avoidGeneric !== false, apply: raw.apply !== false };
}
/** Aceita projetos escritos à mão ou por uma IA: completa o que falta e recusa o que não dá para entender. */
export function normalizeProject(raw: any, lang: Lang): Project {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.screens)) throw new Error('INVALID');
  if (typeof raw.version === 'number' && raw.version > 1) throw new Error('VERSION');
  const format: Format = ['desktop', 'web', 'mobile'].includes(raw.format) ? raw.format : 'desktop';
  const p: Project = { version: 1, name: str(raw.name, 'Projeto'), format, description: str(raw.description), instructions: str(raw.instructions), startScreenId: '', screens: [], style: normalizeStyle(raw.style), inspirations: [], assets: [], askQuestions: raw.askQuestions === true, askSuggestions: raw.askSuggestions === true, ...(raw.quick === true && raw.screens.length < 2 ? { quick: true as const } : {}) };
  const ids = new Set<string>();
  const newId = (v: unknown) => { let id = str(v) || uid(); while (ids.has(id)) id = uid(); ids.add(id); return id; };
  for (const r of arr(raw.screens)) {
    const kind = r.kind === 'window' ? 'window' : 'screen';
    const base = makeScreen(kind, str(r.name) || (kind === 'window' ? 'Janela' : 'Tela'), p);
    const s: Screen = {
      ...base, id: newId(r.id), description: str(r.description), width: num(r.width, base.width, 100), height: num(r.height, base.height, 100),
      slug: unique(slugify(str(r.slug)) || base.slug, p.screens.map((o) => o.slug)),
      flow: { x: num(r.flow?.x, base.flow.x), y: num(r.flow?.y, base.flow.y) },
    };
    for (const k of arr(r.components)) {
      const type: CompType = Object.hasOwn(DEFS, k.type) ? k.type : 'generic';
      const d = makeComp(type, num(k.x, 0), num(k.y, 0), s.components, lang);
      const c: Comp = {
        ...d, id: newId(k.id), w: num(k.w, d.w, 8), h: num(k.h, d.h, 8), text: str(k.text, d.text), description: str(k.description),
        options: Array.isArray(k.options) ? k.options.map((o: any) => ({ id: str(o?.id) || uid(), text: str(typeof o === 'string' ? o : o?.text) })) : d.options,
        actions: arr(k.actions).map((a) => ({
          id: str(a.id) || uid(), kind: ['goto', 'open', 'close', 'back', 'custom'].includes(a.kind) ? a.kind : 'custom',
          target: str(a.target) || undefined, condition: str(a.condition), description: str(a.description), item: str(a.item) || undefined,
        })),
        color: Object.hasOwn(COLORS, k.color) ? k.color : undefined, group: str(k.group) || undefined, icon: str(k.icon) || d.icon,
        checked: k.checked === true || undefined, value: d.value === undefined ? undefined : Math.min(100, num(k.value, d.value, 0)),
      };
      const given = slugify(str(k.name), 60);
      c.autoName = typeof k.autoName === 'boolean' ? k.autoName : !given;
      c.name = given ? unique(given, s.components.map((o) => o.name)) : autoCompName(c, s.components, lang);
      s.components.push(c);
    }
    p.screens.push(s);
  }
  if (!p.screens.length) p.screens.push(makeScreen('screen', lang === 'pt' ? 'Tela inicial' : 'Home', p));
  // Destinos também podem vir pelo slug, mais fácil de escrever à mão.
  const byRef = (ref?: string) => p.screens.find((s) => s.id === ref)?.id ?? p.screens.find((s) => s.slug === ref)?.id;
  for (const s of p.screens) for (const c of s.components) for (const a of c.actions) if (a.target) a.target = byRef(a.target) ?? a.target;
  for (const k of Object.keys(FOLDERS) as Collection[]) for (const r of arr(raw[k])) {
    const file = str(r.file);
    if (!file || p[k].some((x) => x.file === file)) continue;
    p[k].push({ id: str(r.id) || uid(), file, description: str(r.description), screen: byRef(str(r.screen)) });
  }
  p.startScreenId = byRef(str(raw.startScreenId)) ?? (p.screens.find((s) => s.kind === 'screen') ?? p.screens[0]).id;
  return p;
}
/** Organiza o fluxo em colunas pela distância até a tela inicial. */
export function autoLayout(p: Project): Project {
  const depth = new Map([[p.startScreenId, 0]]);
  const queue = [p.startScreenId];
  while (queue.length) {
    const id = queue.shift()!;
    for (const c of p.screens.find((s) => s.id === id)?.components ?? []) for (const a of c.actions)
      if ((a.kind === 'goto' || a.kind === 'open') && a.target && !depth.has(a.target) && p.screens.some((s) => s.id === a.target)) {
        depth.set(a.target, depth.get(id)! + 1); queue.push(a.target);
      }
  }
  const last = Math.max(...depth.values()) + 1, ys: Record<number, number> = {};
  return { ...p, screens: p.screens.map((s) => {
    const d = depth.get(s.id) ?? last, y = ys[d] ?? 0;
    ys[d] = y + nodeSize(s).h + 90;
    return { ...s, flow: { x: d * 360, y } };
  }) };
}
