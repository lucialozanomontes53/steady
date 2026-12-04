// Genera el logo de Steady (anillo de tres tramos sobre degradado azul) en SVG y PNG.
// Uso: NODE_PATH=$(npm root -g) node scripts/make-icons.mjs  (usa Playwright para los PNG).
// El favicon.ico se arma con los PNG temporales de 16, 32 y 48 px (p. ej. con Pillow).
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const BG_TOP = '#3d72aa';
const BG_BOTTOM = '#1d406b';
const SOFT = '#8fb3db';
const INK = '#ffffff';

const FAINT = 'rgba(255,255,255,.32)';

/** Punto de la circunferencia (ángulo en grados, 0 = derecha, sentido horario). */
function pt(r, deg) {
  const a = (deg * Math.PI) / 180;
  return `${(512 + r * Math.cos(a)).toFixed(1)} ${(512 + r * Math.sin(a)).toFixed(1)}`;
}

/** Anillo en tres tramos (gastos fijos, ahorro, ocio) separados por un hueco. */
function ring() {
  const r = 250;
  const gap = 14;
  const tramos = [
    [-90, 30, INK],
    [30, 150, SOFT],
    [150, 270, FAINT],
  ];
  return tramos
    .map(
      ([a, b, color]) =>
        `<path d="M${pt(r, a + gap / 2)} A${r} ${r} 0 0 1 ${pt(r, b - gap / 2)}" fill="none" stroke="${color}" stroke-width="104"/>`,
    )
    .join('\n');
}

/** @param {boolean} rounded esquinas redondeadas (favicon) o cuadrado completo (iOS/PWA recortan solos) */
export function iconSvg(rounded) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BG_TOP}"/><stop offset="1" stop-color="${BG_BOTTOM}"/></linearGradient>
</defs>
<rect width="1024" height="1024"${rounded ? ' rx="230"' : ''} fill="url(#bg)"/>
${ring()}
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
