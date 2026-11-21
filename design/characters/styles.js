const fs = require('fs');
const sharp = require('sharp');
const out = 'D:/ingilizce/design/characters';
const W = 480, H = 540;

/* 1 · Clay / 3D: a soft glossy blob with kawaii eyes, a glowing antenna and clay nubs for arms and feet. */
const clay = `
<defs>
  <radialGradient id="c-body" cx="200" cy="150" r="230" gradientUnits="userSpaceOnUse">
    <stop stop-color="#B4B2FF"/><stop offset="0.45" stop-color="#7B6CFF"/><stop offset="1" stop-color="#4A35D8"/>
  </radialGradient>
  <radialGradient id="c-shade" cx="240" cy="420" r="200" gradientUnits="userSpaceOnUse">
    <stop offset="0.45" stop-color="#2A1A8F" stop-opacity="0.5"/><stop offset="1" stop-color="#2A1A8F" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="c-spec" cx="180" cy="170" r="70" gradientUnits="userSpaceOnUse">
    <stop stop-color="#FFFFFF" stop-opacity="0.75"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="c-eye" x1="0" y1="0" x2="0" y2="1">
    <stop stop-color="#2E2763"/><stop offset="1" stop-color="#0E0A26"/>
  </linearGradient>
  <radialGradient id="c-cheek" cx="0.5" cy="0.5" r="0.5">
    <stop stop-color="#FF8FB4" stop-opacity="0.9"/><stop offset="1" stop-color="#FF8FB4" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="c-orb" cx="0.4" cy="0.35" r="0.65">
    <stop stop-color="#FFF7C2"/><stop offset="0.5" stop-color="#FFD43B"/><stop offset="1" stop-color="#F59E0B"/>
  </radialGradient>
  <radialGradient id="c-orbglow" cx="0.5" cy="0.5" r="0.5">
    <stop stop-color="#FFE27A" stop-opacity="0.7"/><stop offset="1" stop-color="#FFE27A" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="c-ground" cx="0.5" cy="0.5" r="0.5">
    <stop stop-color="#2A1A8F" stop-opacity="0.22"/><stop offset="1" stop-color="#2A1A8F" stop-opacity="0"/>
  </radialGradient>
  <clipPath id="c-clip"><path id="c-shape" d="M240 120 C330 120 372 178 372 262 C372 352 318 404 240 404 C162 404 108 352 108 262 C108 178 150 120 240 120 Z"/></clipPath>
</defs>
<ellipse cx="240" cy="440" rx="150" ry="22" fill="url(#c-ground)"/>
<path d="M240 124 C236 96 248 76 268 66" stroke="#5A47E6" stroke-width="9" stroke-linecap="round" fill="none"/>
<circle cx="272" cy="62" r="34" fill="url(#c-orbglow)"/>
<circle cx="272" cy="62" r="17" fill="url(#c-orb)"/>
<circle cx="266" cy="56" r="5" fill="#FFFFFF" opacity="0.85"/>
<ellipse cx="194" cy="418" rx="30" ry="18" fill="#4A35D8"/>
<ellipse cx="286" cy="418" rx="30" ry="18" fill="#4A35D8"/>
<ellipse cx="190" cy="412" rx="18" ry="7" fill="#8F84FF" opacity="0.6"/>
<ellipse cx="282" cy="412" rx="18" ry="7" fill="#8F84FF" opacity="0.6"/>
<ellipse cx="104" cy="292" rx="26" ry="34" fill="#5B47E8" transform="rotate(-24 104 292)"/>
<ellipse cx="380" cy="270" rx="26" ry="34" fill="#5B47E8" transform="rotate(30 380 270)"/>
<path d="M240 120 C330 120 372 178 372 262 C372 352 318 404 240 404 C162 404 108 352 108 262 C108 178 150 120 240 120 Z" fill="url(#c-body)"/>
<g clip-path="url(#c-clip)">
  <rect x="100" y="100" width="290" height="320" fill="url(#c-shade)"/>
  <path d="M352 200 C376 250 372 320 336 368" stroke="#D9D4FF" stroke-opacity="0.55" stroke-width="10" stroke-linecap="round" fill="none"/>
</g>
<ellipse cx="184" cy="176" rx="62" ry="40" fill="url(#c-spec)"/>
<ellipse cx="170" cy="166" rx="18" ry="10" fill="#FFFFFF" opacity="0.8" transform="rotate(-25 170 166)"/>
<ellipse cx="196" cy="264" rx="25" ry="33" fill="url(#c-eye)"/>
<ellipse cx="284" cy="264" rx="25" ry="33" fill="url(#c-eye)"/>
<ellipse cx="187" cy="250" rx="10" ry="12" fill="#FFFFFF"/>
<ellipse cx="275" cy="250" rx="10" ry="12" fill="#FFFFFF"/>
<circle cx="205" cy="280" r="4.5" fill="#FFFFFF" opacity="0.85"/>
<circle cx="293" cy="280" r="4.5" fill="#FFFFFF" opacity="0.85"/>
<ellipse cx="156" cy="312" rx="28" ry="18" fill="url(#c-cheek)"/>
<ellipse cx="324" cy="312" rx="28" ry="18" fill="url(#c-cheek)"/>
<path d="M222 312 Q240 340 258 312 Q240 318 222 312 Z" fill="#1B1240"/>
<path d="M231 324 Q240 318 249 324 Q240 332 231 324 Z" fill="#FF7FA0"/>
`;

/* 2 · Sticker: thick ink outlines, bright flat fills, a white sticker edge, a flat offset shadow. */
const INK = '#22163B';
const stickerChar = (fillBody = '#FF7A59') => `
<path d="M150 150 C140 112 160 84 186 80 C192 104 186 124 172 140 Z" fill="#FFB43B" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
<path d="M300 140 C306 104 330 84 356 92 C350 118 334 136 312 148 Z" fill="#FFB43B" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
<path d="M120 300 C88 290 76 262 84 236" stroke="${INK}" stroke-width="26" stroke-linecap="round" fill="none"/>
<path d="M120 300 C88 290 76 262 84 236" stroke="${fillBody}" stroke-width="12" stroke-linecap="round" fill="none"/>
<path d="M246 120 C344 120 384 190 380 276 C376 362 322 410 244 410 C164 410 110 362 106 276 C102 190 148 120 246 120 Z" fill="${fillBody}" stroke="${INK}" stroke-width="7"/>
<path d="M246 236 C306 236 336 276 334 318 C332 362 296 390 246 390 C196 390 160 362 158 318 C156 276 186 236 246 236 Z" fill="#FFD9C9"/>
<path d="M150 170 C164 150 186 138 210 134" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" fill="none" opacity="0.7"/>
<path d="M176 206 Q198 190 222 200" stroke="${INK}" stroke-width="9" stroke-linecap="round" fill="none"/>
<path d="M268 198 Q292 188 314 204" stroke="${INK}" stroke-width="9" stroke-linecap="round" fill="none"/>
<ellipse cx="200" cy="244" rx="28" ry="32" fill="#FFFFFF" stroke="${INK}" stroke-width="7"/>
<ellipse cx="292" cy="244" rx="28" ry="32" fill="#FFFFFF" stroke="${INK}" stroke-width="7"/>
<circle cx="210" cy="250" r="12" fill="${INK}"/><circle cx="302" cy="250" r="12" fill="${INK}"/>
<circle cx="206" cy="245" r="4" fill="#FFFFFF"/><circle cx="298" cy="245" r="4" fill="#FFFFFF"/>
<path d="M206 292 Q246 352 290 292 Z" fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
<path d="M228 296 L244 296 L244 310 Q236 314 228 308 Z" fill="#FFFFFF"/>
<path d="M232 322 Q248 312 264 322 Q248 334 232 322 Z" fill="#FF5C7A"/>
<ellipse cx="166" cy="290" rx="16" ry="10" fill="#FF4F6E" opacity="0.55"/>
<ellipse cx="326" cy="290" rx="16" ry="10" fill="#FF4F6E" opacity="0.55"/>
<g transform="translate(372 190) rotate(10)">
  <path d="M-46 -40 L46 -40 Q62 -40 62 -24 L62 14 Q62 30 46 30 L-6 30 L-26 52 L-24 30 L-46 30 Q-62 30 -62 14 L-62 -24 Q-62 -40 -46 -40 Z" fill="#FFFFFF" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
  <text x="0" y="5" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="30" fill="${INK}">Hi!</text>
</g>
<path d="M376 290 C404 270 410 240 400 220" stroke="${INK}" stroke-width="26" stroke-linecap="round" fill="none"/>
<path d="M376 290 C404 270 410 240 400 220" stroke="${fillBody}" stroke-width="12" stroke-linecap="round" fill="none"/>
<ellipse cx="200" cy="414" rx="30" ry="16" fill="#FFB43B" stroke="${INK}" stroke-width="7"/>
<ellipse cx="292" cy="414" rx="30" ry="16" fill="#FFB43B" stroke="${INK}" stroke-width="7"/>
`;
const sticker = `
<g transform="translate(10 12)" opacity="0.18">
  <g stroke="${INK}" stroke-width="40" stroke-linejoin="round" stroke-linecap="round" fill="${INK}">${stickerChar(INK)}</g>
</g>
<g stroke="#FFFFFF" stroke-width="34" stroke-linejoin="round" stroke-linecap="round" fill="#FFFFFF">${stickerChar('#FFFFFF').replace(/stroke="#22163B"/g, 'stroke="#FFFFFF"').replace(/fill="#[0-9A-Fa-f]{6}"/g, 'fill="#FFFFFF"')}</g>
${stickerChar()}
`;

/* 3 · Geometric modern: built from circles, a rounded square and half circles in a tight palette. */
const NAVY = '#1F1B4D', MINT = '#3EE6B0', SUN = '#FFC93C', LILAC = '#B7A8FF', CORAL = '#FF7A6B';
const geo = `
<circle cx="380" cy="120" r="44" fill="${LILAC}" opacity="0.5"/>
<path d="M60 430 A70 70 0 0 1 200 430 Z" fill="${SUN}" opacity="0.45"/>
<g fill="${NAVY}" opacity="0.18"><circle cx="90" cy="150" r="5"/><circle cx="110" cy="150" r="5"/><circle cx="90" cy="170" r="5"/><circle cx="110" cy="170" r="5"/></g>
<line x1="240" y1="128" x2="240" y2="86" stroke="${NAVY}" stroke-width="8" stroke-linecap="round"/>
<circle cx="240" cy="74" r="16" fill="${CORAL}"/>
<path d="M118 470 A122 122 0 0 1 362 470 Z" fill="${MINT}"/>
<path d="M240 348 L240 470" stroke="${NAVY}" stroke-width="6" opacity="0.15"/>
<path d="M86 380 A54 54 0 0 1 140 326 L140 380 Z" fill="${SUN}"/>
<path d="M394 380 A54 54 0 0 0 340 326 L340 380 Z" fill="${SUN}"/>
<rect x="128" y="128" width="224" height="210" rx="64" fill="${NAVY}" transform="rotate(-5 240 233)"/>
<rect x="150" y="150" width="180" height="150" rx="46" fill="${LILAC}" transform="rotate(-5 240 225)"/>
<circle cx="196" cy="218" r="30" fill="#FFFFFF"/>
<circle cx="282" cy="210" r="30" fill="#FFFFFF"/>
<circle cx="206" cy="222" r="15" fill="${NAVY}"/>
<circle cx="292" cy="214" r="15" fill="${NAVY}"/>
<circle cx="211" cy="216" r="5" fill="#FFFFFF"/>
<circle cx="297" cy="208" r="5" fill="#FFFFFF"/>
<path d="M210 262 A32 32 0 0 0 274 256 Z" fill="${NAVY}" transform="rotate(-5 242 259)"/>
<path d="M226 270 A14 10 0 0 0 256 268 Z" fill="${CORAL}" transform="rotate(-5 242 269)"/>
<circle cx="168" cy="262" r="12" fill="${CORAL}" opacity="0.6"/>
<circle cx="314" cy="252" r="12" fill="${CORAL}" opacity="0.6"/>
<rect x="196" y="400" width="88" height="24" rx="12" fill="${NAVY}"/>
<circle cx="214" cy="412" r="6" fill="${SUN}"/><circle cx="240" cy="412" r="6" fill="${CORAL}"/><circle cx="266" cy="412" r="6" fill="#FFFFFF"/>
`;

const tiles = [
  { svg: clay, bg: '#F3F1FF', label: '1 · Kil / 3D' },
  { svg: sticker, bg: '#FFF3EC', label: '2 · Çıkartma' },
  { svg: geo, bg: '#F4F6FB', label: '3 · Geometrik modern' },
];
(async () => {
  const bufs = [];
  for (const [i, t] of tiles.entries()) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <rect width="${W}" height="${H}" rx="32" fill="${t.bg}"/>
      ${t.svg}
      <text x="${W / 2}" y="${H - 22}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="22" fill="#475569">${t.label}</text>
    </svg>`;
    fs.writeFileSync(`${out}/tarz-${i + 1}.svg`, svg);
    bufs.push(await sharp(Buffer.from(svg)).png().toBuffer());
  }
  await sharp({ create: { width: 3 * W + 4 * 20, height: H + 40, channels: 4, background: '#E9EBF3' } })
    .composite(bufs.map((b, i) => ({ input: b, left: 20 + i * (W + 20), top: 20 })))
    .png()
    .toFile(`${out}/tarzlar.png`);
  console.log('ok');
})();
