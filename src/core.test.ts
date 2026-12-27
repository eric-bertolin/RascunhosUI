import { describe, expect, it } from 'vitest';
import { describeFont } from './fonts';
import { autoLayout, contrast, makeQuick, flatten, makeComp, makeProject, makeScreen, normalizeProject, outline, parentOf, slugify, withContents, type Project } from './model';
import { buildPrompt, describePos, warnings } from './prompt';

function sample(): Project {
  const p = makeProject('Loja', 'desktop', 'Vende coisas', 'pt');
  const home = p.screens[0], win = makeScreen('window', 'Erro de login', p);
  p.screens.push(win);
  const panel = makeComp('panel', 0, 0, home.components, 'pt'); home.components.push(panel);
  const b = makeComp('button', 20, 150, home.components, 'pt'); b.text = 'Entrar'; home.components.push(b);
  const a = makeComp('input', 20, 20, home.components, 'pt'); home.components.push(a);
  b.actions = [{ id: 'a', kind: 'open', target: win.id, condition: 'se a senha estiver errada', description: '' }];
  return p;
}
describe('modelo', () => {
  it('gera nomes', () => { expect(slugify('Botão: Ação 1!')).toBe('botao_acao_1'); });
  it('entende recipientes e ordem de leitura', () => {
    const s = sample().screens[0], [panel, b, a] = s.components;
    expect(parentOf(b, s.components)).toBe(panel);
    expect(withContents([panel.id], s.components)).toHaveLength(3);
    expect(flatten(outline(s)).map((n) => n.comp.id)).toEqual([panel.id, a.id, b.id]);
  });
  it('ida e volta em JSON preserva o projeto', () => {
    const p = sample();
    expect(JSON.parse(JSON.stringify(normalizeProject(JSON.parse(JSON.stringify(p)), 'pt')))).toEqual(JSON.parse(JSON.stringify(p)));
  });
  it('completa um projeto escrito à mão', () => {
    const p = normalizeProject({ name: 'X', screens: [
      { name: 'Início', components: [{ type: 'button', text: 'Ir', actions: [{ kind: 'goto', target: 'lista' }] }, { type: '???' }, { type: 'constructor' }, null] }, { name: 'Lista' }] }, 'pt');
    expect(p.screens[0].components.map((c) => c.type)).toEqual(['button', 'generic', 'generic']);
    expect(p.screens[0].components[0].actions[0].target).toBe(p.screens[1].id);
    expect(p.screens[0].components[0].name).toBe('botao_ir');
    expect(() => normalizeProject({ a: 1 }, 'pt')).toThrow('INVALID');
    expect(() => normalizeProject({ version: 9, screens: [] }, 'pt')).toThrow('VERSION');
  });
  it('organiza o fluxo em colunas', () => { expect(autoLayout(sample()).screens.map((s) => s.flow.x)).toEqual([0, 360]); });
});
describe('prompt', () => {
  it('descreve posições', () => {
    expect(describePos({ x: 0, y: 0, w: 200, h: 800 }, { w: 1000, h: 800 }, 'pt')).toBe('à esquerda; ~20% da largura × altura total');
    expect(describePos({ x: 0, y: 0, w: 1000, h: 80 }, { w: 1000, h: 800 }, 'en')).toBe('top; full width × ~10% height');
  });
  it('avisa e deixa de avisar', () => {
    const p = sample();
    expect(warnings(p, 'pt').some((w) => w.message.includes('nenhum caminho'))).toBe(false);
    p.screens[0].components[1].actions = [];
    const m = warnings(p, 'pt').map((w) => w.message);
    expect(m.some((x) => x.includes('sem ação nem descrição'))).toBe(true);
    expect(m.some((x) => x.includes('nenhum caminho'))).toBe(true);
  });
  it('monta o documento nos dois idiomas', () => {
    const pt = buildPrompt(sample(), 'pt');
    expect(pt).toContain('se a senha estiver errada → abrir por cima a janela **Erro de login** (`erro_de_login`)');
    expect(pt).toContain('s1 -.->|"Entrar (se a senha estiver errada)"| s2');
    expect(pt).toContain('  - [2] `tela_inicial.campo`');
    expect(buildPrompt(sample(), 'en', false)).not.toMatch(/telas\/|\[\d+\]|Função/);
  });
});
describe('estilo', () => {
  it('projetos antigos ganham o estilo padrão e valores inválidos somem', () => {
    const p = normalizeProject({ screens: [{ name: 'A' }], style: { palette: { primary: 'red;}', text: '#112233' }, components: [{ target: 'button', radius: 'pill', fill: 'x' }, { target: '?' }] }, inspirations: [{ file: 'a.png', screen: 'a' }, { file: 'a.png' }, {}] }, 'pt');
    expect(p.style.palette).toEqual({ text: '#112233' });
    expect(p.style.components).toEqual([{ target: 'button', radius: 'pill', fill: '', shadow: '', description: '' }]);
    expect(p.inspirations).toHaveLength(1);
    expect(p.inspirations[0].screen).toBe(p.screens[0].id);
    expect(normalizeProject({ screens: [] }, 'pt').style.avoidGeneric).toBe(true);
  });
  it('leva tudo para o prompt', () => {
    const p = sample();
    p.style = { ...p.style, notes: 'Cara de jornal', fontTitle: 'Minha', palette: { primary: '#ff0000' }, components: [{ target: 'button', radius: 'square', fill: 'outline', shadow: '', description: 'borda grossa' }] };
    p.inspirations = [{ id: 'i', file: 'foto boa.png', description: 'os cards', screen: p.screens[0].id }, { id: 'j', file: 'b.png', description: '' }];
    const md = buildPrompt(p, 'pt', true, [{ file: 'Minha-Bold.ttf', family: 'Minha' }]);
    for (const x of ['Cara de jornal', '[Minha-Bold.ttf](<fontes/Minha-Bold.ttf>)', '`#ff0000`', 'cantos retos, só contorno. borda grossa', 'Não copie o design diretamente', '![foto boa.png](<inspiracoes/foto boa.png>)', 'Tela inicial (`tela_inicial`)', '**O que aproveitar:** os cards', 'Evite o visual genérico', '`b.png`: inspiração sem descrição']) expect(md).toContain(x);
    const en = buildPrompt(p, 'en', false);
    expect(en).toContain('Do not copy the design directly');
    expect(en).toContain('ask the author');
    expect(en).not.toContain('](<');
    p.style.avoidGeneric = false;
    expect(buildPrompt(p, 'pt')).not.toContain('visual genérico');
  });
  it('só pede dúvidas, sugestões e aprovação quando marcado', () => {
    const p = sample();
    expect(buildPrompt(p, 'pt')).not.toContain('Antes de começar');
    p.askSuggestions = true;
    const one = buildPrompt(p, 'pt');
    expect(one).toContain('1. **Sugira melhorias**');
    expect(one).toContain('2. **Apresente o escopo final**');
    expect(one).not.toContain('Tire suas dúvidas');
    p.askQuestions = true;
    const both = buildPrompt(normalizeProject(JSON.parse(JSON.stringify(p)), 'pt'), 'en', false);
    for (const x of ['Do not start the project yet', '1. **Ask your questions.**', '2. **Suggest improvements**', '3. **Present the final scope**']) expect(both).toContain(x);
  });
  it('separa imagens autorais das inspirações', () => {
    const p = sample();
    p.assets = [{ id: 'i', file: 'logo.svg', description: 'Será o ícone do app' }, { id: 'j', file: 'b.png', description: '' }];
    const md = buildPrompt(normalizeProject(JSON.parse(JSON.stringify(p)), 'pt'), 'pt');
    for (const x of ['### Imagens autorais', '![logo.svg](<autorais/logo.svg>)', '**Uso:** Será o ícone do app', 'sem redesenhar', '`b.png`: imagem autoral sem dizer onde usar']) expect(md).toContain(x);
    expect(md).not.toContain('### Inspirações');
    expect(buildPrompt(p, 'en', false)).toContain('Actually use these images');
  });
  it('rascunho rápido vira um prompt de uma tela só', () => {
    const p = normalizeProject(JSON.parse(JSON.stringify(makeQuick('pt'))), 'pt');
    expect(p.quick).toBe(true);
    const md = buildPrompt(p, 'pt');
    expect(md).toContain('# Rascunho de tela: Tela');
    expect(md).toContain('uma única tela');
    expect(md).not.toMatch(/mermaid|Fluxo de navegação|tela inicial|Tela inicial/);
    expect(buildPrompt(sample(), 'pt')).toMatch(/Fluxo de navegação[\s\S]*mermaid[\s\S]*## Telas/);
  });
  it('mede contraste e lê nomes de fontes', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
    expect(describeFont('OpenSans-SemiBoldItalic.woff2', new Uint8Array())).toEqual({ family: 'OpenSans', weight: '600', style: 'italic' });
    expect(describeFont('Inter-Regular.ttf', new Uint8Array(4)).family).toBe('Inter');
  });
});
