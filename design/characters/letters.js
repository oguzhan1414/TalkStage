// Harf Arkadaşları: letter characters in the approved sticker style, built from the app font's own outlines
// (Plus Jakarta Sans ExtraBold, glyphs.json made with fontTools). Run: NODE_PATH=../../node_modules node letters.js
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const glyphs = JSON.parse(fs.readFileSync(path.join(__dirname, 'letters-glyphs.json'), 'utf8'));
const INK = '#22163B';
const W = 240, H = 280, BASE = 222, CAP = 745, S = 168 / CAP; // letter about 168 px tall

const LETTERS = {
  A: { color: '#FF7A59', dark: '#E2553A', light: '#FFE3DA', fy: 0.5, mouthDy: 30, mouth: 'open', arms: 'wave', wink: false },
  B: { color: '#8B5CF6', dark: '#6D3FE0', light: '#EDE5FF', fy: 0.74, mouthDy: 56, dx: 6, mouth: 'smile', arms: 'hips', wink: true },
  C: { color: '#2DD4A7', dark: '#16B08A', light: '#D8F8EE', mouth: 'smile', arms: 'oneUp', wink: false },
  G: { color: '#FFC531', dark: '#F0A500', light: '#FFF2C7', fy: 0.68, mouthDy: 24, dx: -12, mouth: 'grin', arms: 'bothUp', wink: false },
  O: { color: '#38BDF8', dark: '#0EA5E9', light: '#DDF3FE', mouth: 'oh', arms: 'out', wink: false },
};

function face(cx, cy, l) {
  cx += l.dx || 0;
  const eye = (x, wink) =>
    wink
      ? `<path d="M${x - 11} ${cy} Q${x} ${cy - 10} ${x + 11} ${cy}" stroke="${INK}" stroke-width="5" stroke-linecap="round" fill="none"/>`
      : `<ellipse cx="${x}" cy="${cy}" rx="12" ry="14" fill="#FFFFFF" stroke="${INK}" stroke-width="5"/>
         <circle cx="${x + 2}" cy="${cy + 2}" r="6" fill="${INK}"/><circle cx="${x}" cy="${cy - 1}" r="2.2" fill="#FFFFFF"/>`;
  const my = cy + (l.mouthDy || 26);
  const mouth = {
    open: `<path d="M${cx - 13} ${my} Q${cx} ${my + 22} ${cx + 13} ${my} Z" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M${cx - 6} ${my + 9} Q${cx} ${my + 4} ${cx + 6} ${my + 9} Q${cx} ${my + 14} ${cx - 6} ${my + 9} Z" fill="#FF6B8A"/>`,
    smile: `<path d="M${cx - 11} ${my} Q${cx} ${my + 12} ${cx + 11} ${my}" stroke="${INK}" stroke-width="5" stroke-linecap="round" fill="none"/>`,
    grin: `<path d="M${cx - 16} ${my - 2} Q${cx} ${my + 24} ${cx + 16} ${my - 2} Z" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><rect x="${cx - 7}" y="${my - 1}" width="6" height="7" rx="1.5" fill="#FFFFFF"/><rect x="${cx + 1}" y="${my - 1}" width="6" height="7" rx="1.5" fill="#FFFFFF"/>`,
    oh: `<ellipse cx="${cx}" cy="${my + 4}" rx="8" ry="10" fill="${INK}"/>`,
  }[l.mouth];
  const cheeks = `<ellipse cx="${cx - 30}" cy="${cy + 18}" rx="8" ry="5" fill="#FF6B8A" opacity="0.55"/><ellipse cx="${cx + 30}" cy="${cy + 18}" rx="8" ry="5" fill="#FF6B8A" opacity="0.55"/>`;
  return `${eye(cx - 20, false)}${eye(cx + 20, l.wink)}${cheeks}${mouth}`;
}

function arms(kind, l, lx, rx, y) {
  const d = {
    wave: [`M${lx} ${y} C${lx - 18} ${y + 10} ${lx - 26} ${y + 26} ${lx - 22} ${y + 42}`, `M${rx} ${y} C${rx + 18} ${y - 8} ${rx + 26} ${y - 30} ${rx + 20} ${y - 50}`],
    hips: [`M${lx} ${y} C${lx - 22} ${y + 4} ${lx - 22} ${y + 26} ${lx - 4} ${y + 30}`, `M${rx} ${y} C${rx + 22} ${y + 4} ${rx + 22} ${y + 26} ${rx + 4} ${y + 30}`],
    oneUp: [`M${lx} ${y} C${lx - 18} ${y + 10} ${lx - 24} ${y + 26} ${lx - 20} ${y + 42}`, `M${rx} ${y} C${rx + 20} ${y - 10} ${rx + 26} ${y - 30} ${rx + 18} ${y - 48}`],
    bothUp: [`M${lx} ${y} C${lx - 20} ${y - 10} ${lx - 26} ${y - 30} ${lx - 18} ${y - 48}`, `M${rx} ${y} C${rx + 20} ${y - 10} ${rx + 26} ${y - 30} ${rx + 18} ${y - 48}`],
    out: [`M${lx} ${y} C${lx - 22} ${y - 4} ${lx - 34} ${y + 4} ${lx - 42} ${y - 6}`, `M${rx} ${y} C${rx + 22} ${y - 4} ${rx + 34} ${y + 4} ${rx + 42} ${y - 6}`],
  }[kind];
  return d
    .map((p) => `<path d="${p}" stroke="${INK}" stroke-width="15" stroke-linecap="round" fill="none"/><path d="${p}" stroke="${l.color}" stroke-width="6" stroke-linecap="round" fill="none"/>`)
    .join('');
}

function letter(ch) {
  const l = LETTERS[ch];
  const g = glyphs[ch];
  const lw = g.adv * S;
  const tx = (W - lw) / 2;
  const glyph = (fill, stroke, sw) =>
    `<path d="${g.d}" transform="translate(${tx.toFixed(1)} ${BASE}) scale(${S.toFixed(4)} ${(-S).toFixed(4)})" fill="${fill}" stroke="${stroke}" stroke-width="${(sw / S).toFixed(1)}" stroke-linejoin="round"/>`;
  const cx = W / 2, cy = BASE - CAP * S * (l.fy || 0.6);
  const feet = `<ellipse cx="${cx - 26}" cy="${BASE + 8}" rx="17" ry="9" fill="${l.dark}" stroke="${INK}" stroke-width="5"/><ellipse cx="${cx + 26}" cy="${BASE + 8}" rx="17" ry="9" fill="${l.dark}" stroke="${INK}" stroke-width="5"/>`;
  const shine = `<clipPath id="clip${ch}">${`<path d="${g.d}" transform="translate(${tx.toFixed(1)} ${BASE}) scale(${S.toFixed(4)} ${(-S).toFixed(4)})"/>`}</clipPath>
    <g clip-path="url(#clip${ch})"><rect x="${tx}" y="${BASE - CAP * S}" width="${lw}" height="${CAP * S * 0.16}" fill="#FFFFFF" opacity="0.28"/></g>`;
  // every contour filled on its own makes a solid silhouette: the letter's holes become a light "belly" for the face
  const belly = g.d
    .split(/(?=M)/)
    .filter(Boolean)
    .map((sub) => `<path d="${sub}" transform="translate(${tx.toFixed(1)} ${BASE}) scale(${S.toFixed(4)} ${(-S).toFixed(4)})" fill="${l.light}"/>`)
    .join('');
  const body = `${arms(l.arms, l, tx + lw * 0.12, tx + lw * 0.88, cy + 30)}${feet}${belly}${glyph(l.color, INK, 7)}${shine}${face(cx, cy, l)}`;
  // white sticker edge and a flat offset shadow, made from the same drawing painted in one colour
  const flat = (c) => `${arms(l.arms, { ...l, color: c }, tx + lw * 0.12, tx + lw * 0.88, cy + 30).replace(/stroke="#[0-9A-F]{6}"/gi, `stroke="${c}"`)}<ellipse cx="${cx - 26}" cy="${BASE + 8}" rx="17" ry="9" fill="${c}"/><ellipse cx="${cx + 26}" cy="${BASE + 8}" rx="17" ry="9" fill="${c}"/>${g.d.split(/(?=M)/).filter(Boolean).map((sub) => `<path d="${sub}" transform="translate(${tx.toFixed(1)} ${BASE}) scale(${S.toFixed(4)} ${(-S).toFixed(4)})" fill="${c}" stroke="${c}" stroke-width="${(7 / S).toFixed(1)}" stroke-linejoin="round"/>`).join('')}`;
  const edge = flat('#FFFFFF').replace(/stroke-width="[\d.]+"/g, (m) => {
    const v = parseFloat(m.match(/[\d.]+/)[0]);
    return `stroke-width="${(v + (v > 50 ? 26 / S : 26)).toFixed(1)}"`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    <g transform="translate(6 8)" opacity="0.16">${flat(INK)}</g>
    ${edge}
    ${body}
  </svg>`;
}

(async () => {
  const out = __dirname;
  const tiles = [];
  for (const ch of Object.keys(LETTERS)) {
    const svg = letter(ch);
    fs.writeFileSync(path.join(out, `harf-${ch}.svg`), svg);
    tiles.push(await sharp(Buffer.from(svg)).png().toBuffer());
  }
  await sharp({ create: { width: 5 * W + 6 * 16, height: H + 32, channels: 4, background: '#F6F5FD' } })
    .composite(tiles.map((t, i) => ({ input: t, left: 16 + i * (W + 16), top: 16 })))
    .png()
    .toFile(path.join(out, 'harf-arkadaslari.png'));
  console.log('ok');
})();
