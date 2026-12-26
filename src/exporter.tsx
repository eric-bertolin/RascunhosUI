import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { toPng } from 'html-to-image';
import { backend, type Image } from './backend';
import { ScreenView } from './Wire';
import { fontFaceCss } from './fonts';
import { useStore } from './store';
import type { Lang, Project, Screen, Style } from './model';
import { buildPrompt } from './prompt';

/** Desenha a tela fora da área visível e devolve o PNG em base64. */
export async function renderPng(screen: Screen, badges: boolean, look?: Style, fontCss = ''): Promise<string> {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-100000px;top:0';
  document.body.append(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(<ScreenView screen={screen} badges={badges} look={look} />));
    const draw = () => toPng(host.firstElementChild as HTMLElement, { fontEmbedCSS: fontCss || undefined, width: screen.width, height: screen.height, pixelRatio: screen.width < 700 ? 1.5 : 1, skipFonts: true });
    // O navegador pode desenhar a primeira imagem antes de decodificar as fontes embutidas.
    if (fontCss) await draw();
    const url = await draw();
    return url.slice(url.indexOf(',') + 1);
  } finally { root.unmount(); host.remove(); }
}
export async function exportProject(p: Project, path: string, lang: Lang, badges: boolean): Promise<string> {
  const used = useStore.getState().fonts.filter((f) => f.family === p.style.fontTitle || f.family === p.style.fontBody);
  const css = p.style.apply ? fontFaceCss(used) : '';
  const images: Image[] = [];
  for (const s of p.screens) images.push({ name: `${s.slug}.png`, data: await renderPng(s, badges, p.style, css) });
  // Sem os números nas imagens, também não os citamos no texto.
  const md = buildPrompt(p, lang, true, used);
  return backend.export(path, badges ? md : md.replace(/^(\s*- |> )\[\d+\] /gm, '$1').replace(/^(Os números entre colchetes|Numbers in brackets).*\n\n?/m, ''), images, p.inspirations.map((x) => x.file), p.assets.map((x) => x.file), used.map((f) => f.file));
}
