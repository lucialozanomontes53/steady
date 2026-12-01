// Genera el logo de Steady (pulso que se calma, azul) en SVG y PNG.
// Uso: NODE_PATH=$(npm root -g) node scripts/make-icons.mjs  (usa Playwright para los PNG).
// El favicon.ico se arma con los PNG temporales de 16, 32 y 48 px (p. ej. con Pillow).
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const BG_TOP = '#3d72aa';
const BG_BOTTOM = '#1d406b';
const SOFT = '#8fb3db';
const INK = '#ffffff';

/** Onda amortiguada: sale del centro, oscila y queda recta (pendiente 0) desde `calm`. */
function wave(x0, x1, calm, amp, cycles) {
  const pts = [];
  for (let i = 0; i <= 260; i++) {
    const v = i / 260;
    const x = x0 + (x1 - x0) * v;
    const e = v < calm ? 0.5 * (1 + Math.cos((Math.PI * v) / calm)) : 0;
    const y = 512 - amp * e * Math.sin((2 * Math.PI * cycles * v) / calm);
    pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return 'M' + pts.join(' L');
}

/** @param {boolean} rounded esquinas redondeadas (favicon) o cuadrado completo (iOS/PWA recortan solos) */
export function iconSvg(rounded) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BG_TOP}"/><stop offset="1" stop-color="${BG_BOTTOM}"/></linearGradient>
<linearGradient id="ln" gradientUnits="userSpaceOnUse" x1="196" y1="0" x2="828" y2="0"><stop offset="0" stop-color="${SOFT}"/><stop offset=".6" stop-color="${INK}"/></linearGradient>
</defs>
<rect width="1024" height="1024"${rounded ? ' rx="230"' : ''} fill="url(#bg)"/>
<path d="${wave(196, 828, 0.62, 190, 1.75)}" fill="none" stroke="url(#ln)" stroke-width="68" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
}

writeFileSync('public/favicon.svg', iconSvg(true));

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
const shots = [
  ['public/apple-touch-icon.png', 180, false],
  ['scripts/.favicon-48.png', 48, true],
  ['scripts/.favicon-32.png', 32, true],
  ['scripts/.favicon-16.png', 16, true],
];
for (const [path, size, rounded] of shots) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${iconSvg(rounded)}`,
  );
  await page.screenshot({ path, omitBackground: true });
}
await browser.close();
