import type { CSSProperties } from 'react';
import { fontStack } from './fonts';
import { COLORS, TARGET_OF, contrast, isHex, type Comp, type Style } from './model';

type Vars = Record<string, string>;
const on = (hex: string) => (contrast(hex, '#ffffff') >= contrast(hex, '#111111') ? '#ffffff' : '#111111');
/** Variáveis de cor e fonte da tela inteira. Vazio = visual neutro de rascunho. */
export function paperVars(s?: Style): CSSProperties {
  if (!s?.apply) return {};
  const p = s.palette, v: Vars = {};
  const put = (k: string, hex?: string) => { if (isHex(hex)) v[k] = hex; };
  put('--p-bg', p.background); put('--p-surface', p.surface ?? p.background); put('--p-text', p.text); put('--p-line', p.secondary); put('--p-primary', p.primary); put('--p-accent', p.accent);
  if (p.primary) v['--p-on'] = on(p.primary);
  // Só o fundo escuro foi definido: o texto precisa continuar legível.
  if (!p.text && p.background) v['--p-text'] = on(p.background);
  if (s.fontBody) v['--p-font'] = fontStack(s.fontBody);
  if (s.fontTitle) v['--p-font-title'] = fontStack(s.fontTitle);
  return v as CSSProperties;
}
const RADIUS: Vars = { square: '0px', soft: '6px', round: '16px', pill: '999px' };
const SHADOW: Vars = { none: 'none', soft: '0 2px 8px #0003', strong: '0 6px 18px #0006', hard: '4px 4px 0 var(--p-text,#1d212b)' };
/** Estilo por tipo de componente, aplicado sobre o desenho. */
export function compVars(c: Pick<Comp, 'type' | 'color'>, s?: Style): CSSProperties {
  const v: Vars = c.color ? { '--w': COLORS[c.color].hex, '--on': '#fff' } : {};
  const k = s?.apply ? s.components.find((x) => x.target === TARGET_OF[c.type]) : undefined;
  if (k) {
    // Pílula só faz sentido em peças baixas; nas grandes vira um canto bem redondo.
    if (k.radius) v['--r'] = k.radius === 'pill' && (k.target !== 'button' && k.target !== 'input' || c.type === 'textarea' || c.type === 'file') ? '24px' : RADIUS[k.radius];
    if (k.shadow) v['--sh'] = SHADOW[k.shadow];
  }
  return v as CSSProperties;
}
export const fillOf = (c: Pick<Comp, 'type'>, s?: Style) => (s?.apply && TARGET_OF[c.type] === 'button' ? s.components.find((x) => x.target === 'button')?.fill : '') || '';
export const compClass = (c: Comp, s?: Style) => `comp t-${c.type}` + (fillOf(c, s) ? ` f-${fillOf(c, s)}` : '');
