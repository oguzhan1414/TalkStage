const fs = require('fs');
const sharp = require('sharp');
const out = 'D:/ingilizce/design/characters';

const W = 480, H = 600;
const INK = '#22163B';
const OUT = 7; // ink outline width

const star = (cx, cy, R, r = R * 0.5) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + i * 36) * Math.PI) / 180, d = i % 2 ? r : R;
    return `${(cx + d * Math.cos(a)).toFixed(1)},${(cy + d * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
const sparkle = (x, y, s, c) =>
  `<path d="M${x} ${y - s} Q${x + s * 0.2} ${y - s * 0.2} ${x + s} ${y} Q${x + s * 0.2} ${y + s * 0.2} ${x} ${y + s} Q${x - s * 0.2} ${y + s * 0.2} ${x - s} ${y} Q${x - s * 0.2} ${y - s * 0.2} ${x} ${y - s} Z" fill="${c}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;

/** The progress bar in sticker style: white pill, ink outline, gold stars that fill in. */
function bar(filled) {
  const slots = [-84, 0, 84].map((dx, i) => {
    const x = 240 + dx, y = 70, on = i < filled;
    return `<circle cx="${x}" cy="${y}" r="30" fill="${on ? '#FFE6A3' : '#F1EEF8'}" stroke="${INK}" stroke-width="5"/>
      ${on
        ? `<polygon points="${star(x, y + 1, 21)}" fill="#FFC531" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
           <path d="M${x - 7} ${y - 6} L${x - 3} ${y - 10}" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>`
        : `<polygon points="${star(x, y + 1, 19)}" fill="#E4DFF0" stroke="#CFC8E3" stroke-width="4" stroke-linejoin="round"/>`}`;
  }).join('');
  return `<rect x="132" y="40" width="240" height="72" rx="36" fill="${INK}" opacity="0.18"/>
    <rect x="124" y="32" width="240" height="72" rx="36" fill="#FFFFFF" stroke="${INK}" stroke-width="6"/>${slots}`;
}

/**
 * The orange sticker monster at a stage (0-3). Everything is drawn in a 480x480 box; `paint` swaps every fill and
 * stroke for one colour so the same drawing makes the white sticker edge and the flat shadow.
 */
function monster(stage, paint) {
  const body = paint || ['#F39A7C', '#FF7A59', '#FF7A59', '#FF6A45'][stage];
  const belly = paint || '#FFD9C9';
  const horn = paint || '#FFB43B';
  const ink = paint || INK;
  const white = paint || '#FFFFFF';
  const s = [0.78, 0.88, 0.96, 1.02][stage];

  // Ears: droop when sleepy, stand up as the stars come.
  const earL = stage === 0
    ? 'M150 182 C118 176 100 156 104 132 C128 136 146 150 158 170 Z'
    : 'M150 150 C140 112 160 84 186 80 C192 104 186 124 172 140 Z';
  const earR = stage === 0
    ? 'M338 172 C352 150 372 138 394 144 C388 166 370 182 344 186 Z'
    : 'M300 140 C306 104 330 84 356 92 C350 118 334 136 312 148 Z';
  const arms = [
    ['M124 318 C102 332 98 352 104 372', 'M366 318 C388 332 392 352 386 372'],
    ['M120 300 C88 290 76 262 84 236', 'M366 318 C388 332 392 352 386 372'],
    ['M118 290 C88 270 82 238 94 210', 'M372 290 C402 270 408 238 396 210'],
    ['M124 268 C100 238 100 200 116 174', 'M366 268 C390 238 390 200 374 174'],
  ][stage];
  const lid = (cx) => `<path d="M${cx - 30} 244 A30 34 0 0 1 ${cx + 30} 244 Z" fill="${body}" stroke="${ink}" stroke-width="${OUT}" stroke-linejoin="round"/>`;
  const eyes = `
    <ellipse cx="200" cy="244" rx="28" ry="32" fill="${white}" stroke="${ink}" stroke-width="${OUT}"/>
    <ellipse cx="292" cy="244" rx="28" ry="32" fill="${white}" stroke="${ink}" stroke-width="${OUT}"/>
    <circle cx="${stage === 0 ? 202 : 210}" cy="${stage === 0 ? 256 : 250}" r="${stage === 3 ? 14 : 12}" fill="${ink}"/>
    <circle cx="${stage === 0 ? 294 : 302}" cy="${stage === 0 ? 256 : 250}" r="${stage === 3 ? 14 : 12}" fill="${ink}"/>
    <circle cx="${stage === 0 ? 198 : 206}" cy="${stage === 0 ? 251 : 245}" r="4" fill="${white}"/>
    <circle cx="${stage === 0 ? 290 : 298}" cy="${stage === 0 ? 251 : 245}" r="4" fill="${white}"/>
    ${stage === 0 ? lid(200) + lid(292) : ''}`;
  const by = [8, 0, -6, -12][stage];
  const brows = stage === 0
    ? `<path d="M176 ${206 + by} Q198 ${212 + by} 222 ${208 + by}" stroke="${ink}" stroke-width="9" stroke-linecap="round" fill="none"/>
       <path d="M268 ${208 + by} Q292 ${212 + by} 314 ${206 + by}" stroke="${ink}" stroke-width="9" stroke-linecap="round" fill="none"/>`
    : `<path d="M176 ${206 + by} Q198 ${190 + by} 222 ${200 + by}" stroke="${ink}" stroke-width="9" stroke-linecap="round" fill="none"/>
       <path d="M268 ${198 + by} Q292 ${188 + by} 314 ${204 + by}" stroke="${ink}" stroke-width="9" stroke-linecap="round" fill="none"/>`;
  const mouth = [
    `<path d="M226 306 Q246 298 266 306" stroke="${ink}" stroke-width="8" stroke-linecap="round" fill="none"/>`,
    `<path d="M220 298 Q246 330 272 298" stroke="${ink}" stroke-width="8" stroke-linecap="round" fill="none"/>`,
    `<path d="M206 292 Q246 352 290 292 Z" fill="${ink}" stroke="${ink}" stroke-width="${OUT}" stroke-linejoin="round"/>
     <path d="M228 296 L244 296 L244 310 Q236 314 228 308 Z" fill="${white}"/>
     <path d="M232 322 Q248 312 264 322 Q248 334 232 322 Z" fill="${paint || '#FF5C7A'}"/>`,
    `<path d="M198 286 Q246 372 298 286 Z" fill="${ink}" stroke="${ink}" stroke-width="${OUT}" stroke-linejoin="round"/>
     <path d="M224 290 L240 290 L240 306 Q232 310 224 304 Z" fill="${white}"/><path d="M252 290 L268 290 L268 304 Q260 310 252 306 Z" fill="${white}"/>
     <path d="M228 330 Q248 316 268 330 Q248 346 228 330 Z" fill="${paint || '#FF5C7A'}"/>`,
  ][stage];
  const cheekOp = [0.3, 0.55, 0.7, 0.8][stage];
  const cheeks = `<ellipse cx="166" cy="292" rx="16" ry="10" fill="${paint || '#FF4F6E'}" opacity="${paint ? 1 : cheekOp}"/>
    <ellipse cx="326" cy="292" rx="16" ry="10" fill="${paint || '#FF4F6E'}" opacity="${paint ? 1 : cheekOp}"/>`;
  const cheekStar = stage === 2
    ? `<polygon points="${star(334, 300, 15)}" fill="${paint || '#FFC531'}" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>` : '';
  const crownPath = 'M-54 20 L-60 -30 L-28 -4 L0 -44 L28 -4 L60 -30 L54 20 Z';
  const crown = stage === 3
    ? `<g transform="translate(246 112) rotate(-6)">
        <path d="${crownPath}" fill="${paint || '#FFC531'}" stroke="${ink}" stroke-width="${OUT}" stroke-linejoin="round"/>
        <rect x="-56" y="10" width="112" height="16" rx="7" fill="${paint || '#FF9F1C'}" stroke="${ink}" stroke-width="${OUT}"/>
        <circle cx="0" cy="-6" r="8" fill="${paint || '#FF5C7A'}" stroke="${ink}" stroke-width="4"/>
        <circle cx="-32" cy="4" r="6" fill="${paint || '#3EE6B0'}" stroke="${ink}" stroke-width="4"/>
        <circle cx="32" cy="4" r="6" fill="${paint || '#7DD3FC'}" stroke="${ink}" stroke-width="4"/>
      </g>` : '';
  const bubbleText = ['...', 'Hi!', 'Nice!', 'Yes!!'][stage];
  const bubble = `<g transform="translate(${stage === 0 ? 378 : 380} ${stage === 3 ? 214 : 196}) rotate(${stage === 0 ? 4 : 10})">
      <path d="M-50 -40 L50 -40 Q66 -40 66 -24 L66 14 Q66 30 50 30 L-6 30 L-26 52 L-24 30 L-50 30 Q-66 30 -66 14 L-66 -24 Q-66 -40 -50 -40 Z" fill="${white}" stroke="${ink}" stroke-width="${OUT}" stroke-linejoin="round"/>
      ${paint ? '' : `<text x="0" y="6" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${stage === 0 ? 34 : 28}" fill="${INK}">${bubbleText}</text>`}
    </g>`;
  const arm = (d) => `<path d="${d}" stroke="${ink}" stroke-width="26" stroke-linecap="round" fill="none"/>${paint ? '' : `<path d="${d}" stroke="${body}" stroke-width="12" stroke-linecap="round" fill="none"/>`}`;
  const shine = paint ? '' : `<path d="M150 170 C164 150 186 138 210 134" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" fill="none" opacity="0.7"/>`;
  return `<g transform="translate(246 430) scale(${s}) translate(-246 -430)">
    <path d="${earL}" fill="${horn}" stroke="${ink}" stroke-width="${OUT}" stroke-linejoin="round"/>
    <path d="${earR}" fill="${horn}" stroke="${ink}" stroke-width="${OUT}" stroke-linejoin="round"/>
    ${arm(arms[0])}${stage === 1 || stage === 0 ? '' : ''}
    <path d="M246 120 C344 120 384 190 380 276 C376 362 322 410 244 410 C164 410 110 362 106 276 C102 190 148 120 246 120 Z" fill="${body}" stroke="${ink}" stroke-width="${OUT}"/>
    <path d="M246 236 C306 236 336 276 334 318 C332 362 296 390 246 390 C196 390 160 362 158 318 C156 276 186 236 246 236 Z" fill="${belly}"/>
    ${shine}${brows}${eyes}${mouth}${cheeks}${cheekStar}
    ${arm(arms[1])}
    <ellipse cx="200" cy="414" rx="30" ry="16" fill="${horn}" stroke="${ink}" stroke-width="${OUT}"/>
    <ellipse cx="292" cy="414" rx="30" ry="16" fill="${horn}" stroke="${ink}" stroke-width="${OUT}"/>
    ${crown}
  </g>${bubble}`;
}

/** Things around the monster: sleep z's, sparkles, a sun burst and confetti. */
function scene(stage) {
  const zz = `<text x="104" y="232" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="34" fill="#B8AEE0" stroke="${INK}" stroke-width="2">z</text>
    <text x="78" y="196" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="24" fill="#D5CFEE" stroke="${INK}" stroke-width="2">z</text>`;
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180, b = ((i * 30 + 12) * Math.PI) / 180;
    const R = 196, cx = 246, cy = 300;
    return `<path d="M${cx} ${cy} L${(cx + R * Math.cos(a)).toFixed(1)} ${(cy + R * Math.sin(a)).toFixed(1)} L${(cx + R * Math.cos(b)).toFixed(1)} ${(cy + R * Math.sin(b)).toFixed(1)} Z" fill="#FFE6A3"/>`;
  }).join('');
  const confetti = [
    [88, 160, '#3EE6B0', 25], [400, 130, '#7DD3FC', -30], [70, 330, '#FF5C7A', 60], [420, 330, '#FFC531', -45],
    [130, 120, '#FFC531', 10], [370, 400, '#3EE6B0', 35],
  ].map(([x, y, c, r]) => `<rect x="${x}" y="${y}" width="20" height="12" rx="4" fill="${c}" stroke="${INK}" stroke-width="4" transform="rotate(${r} ${x + 10} ${y + 6})"/>`).join('');
  return [
    { back: '', front: zz },
    { back: '', front: '' },
    { back: '', front: `${sparkle(92, 190, 18, '#FFC531')}${sparkle(410, 330, 14, '#7DD3FC')}${sparkle(80, 360, 12, '#FF8FB4')}` },
    { back: `<g opacity="0.9">${rays}</g><circle cx="246" cy="300" r="150" fill="#FFF3CF"/>`, front: `${sparkle(84, 230, 20, '#FFC531')}${sparkle(420, 300, 16, '#FF8FB4')}${confetti}` },
  ][stage];
}

const labels = ['0 yıldız · uykulu', '1 yıldız · uyandı', '2 yıldız · coştu', '3 yıldız · şampiyon'];
(async () => {
  const tiles = [];
  for (let st = 0; st < 4; st++) {
    const sc = scene(st);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <rect width="${W}" height="${H}" rx="32" fill="#FFF3EC"/>
      ${bar(st)}
      <g transform="translate(0 70)">
        ${sc.back}
        <g transform="translate(10 12)" opacity="0.16">${monster(st, INK)}</g>
        <g stroke-width="30">${monster(st, '#FFFFFF').replace(/stroke-width="\d+"/g, 'stroke-width="30"')}</g>
        ${monster(st)}
        ${sc.front}
      </g>
      <text x="${W / 2}" y="${H - 22}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="22" fill="#475569">${labels[st]}</text>
    </svg>`;
    fs.writeFileSync(`${out}/cikartma-${st}.svg`, svg);
    tiles.push(await sharp(Buffer.from(svg)).png().toBuffer());
  }
  await sharp({ create: { width: 4 * W + 5 * 20, height: H + 40, channels: 4, background: '#F2E6DE' } })
    .composite(tiles.map((t, i) => ({ input: t, left: 20 + i * (W + 20), top: 20 })))
    .png()
    .toFile(`${out}/cikartma-asamalar.png`);
  console.log('ok');
})();
