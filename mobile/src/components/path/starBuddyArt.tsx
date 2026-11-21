import { Circle, Ellipse, G, Path, Polygon, Rect, Text } from 'react-native-svg';

export type BuddyStage = 0 | 1 | 2 | 3;
export type StickerPass = 'shadow' | 'edge' | 'color';

// Geometry and palette from design/characters/sticker-stages.js.
const INK = '#22163B';
const WHITE = '#FFFFFF';
const BODY_SCALE = [0.78, 0.88, 0.96, 1.02];
const PAINT = { shadow: INK, edge: WHITE, color: undefined };
const LETTERING = { fontWeight: '900' } as const;
export const STAR_SLOTS = [156, 240, 324];

function star(cx: number, cy: number, radius: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const angle = ((-90 + i * 36) * Math.PI) / 180;
    const distance = i % 2 ? radius * 0.5 : radius;
    return `${(cx + distance * Math.cos(angle)).toFixed(1)},${(cy + distance * Math.sin(angle)).toFixed(1)}`;
  }).join(' ');
}

export function StarBar() {
  return (
    <>
      <Rect x={132} y={40} width={240} height={72} rx={36} fill={INK} opacity={0.18} />
      <Rect x={124} y={32} width={240} height={72} rx={36} fill={WHITE} stroke={INK} strokeWidth={6} />
    </>
  );
}

export function StarSlot({ x, filled }: { x: number; filled: boolean }) {
  return (
    <>
      <Circle cx={x} cy={70} r={30} fill={filled ? '#FFE6A3' : '#F1EEF8'} stroke={INK} strokeWidth={5} />
      <Polygon
        points={star(x, 71, filled ? 21 : 19)}
        fill={filled ? '#FFC531' : '#E4DFF0'}
        stroke={filled ? INK : '#CFC8E3'}
        strokeWidth={filled ? 5 : 4}
        strokeLinejoin="round"
      />
      {filled ? <Path d={`M${x - 7} 64 L${x - 3} 60`} stroke={WHITE} strokeWidth={4} strokeLinecap="round" /> : null}
    </>
  );
}

const ARMS = [
  ['M124 318 C102 332 98 352 104 372', 'M366 318 C388 332 392 352 386 372'],
  ['M120 300 C88 290 76 262 84 236', 'M366 318 C388 332 392 352 386 372'],
  ['M118 290 C88 270 82 238 94 210', 'M372 290 C402 270 408 238 396 210'],
  ['M124 268 C100 238 100 200 116 174', 'M366 268 C390 238 390 200 374 174'],
];

function bodyTransform(stage: BuddyStage) {
  return `translate(246 430) scale(${BODY_SCALE[stage]}) translate(-246 -430)`;
}

export function BuddyBody({ stage, pass }: { stage: BuddyStage; pass: StickerPass }) {
  const paint = PAINT[pass];
  const body = paint ?? ['#F39A7C', '#FF7A59', '#FF7A59', '#FF6A45'][stage];
  const ink = paint ?? INK;
  const white = paint ?? WHITE;
  const horn = paint ?? '#FFB43B';
  const outline = pass === 'edge' ? 30 : 7;
  const sleepy = stage === 0;
  const browY = [8, 0, -6, -12][stage];
  const arm = (d: string) => (
    <>
      <Path d={d} stroke={ink} strokeWidth={pass === 'edge' ? 30 : 26} strokeLinecap="round" fill="none" />
      {paint ? null : <Path d={d} stroke={body} strokeWidth={12} strokeLinecap="round" fill="none" />}
    </>
  );
  const mouths = [
    <Path d="M226 306 Q246 298 266 306" stroke={ink} strokeWidth={pass === 'edge' ? 30 : 8} strokeLinecap="round" fill="none" />,
    <Path d="M220 298 Q246 330 272 298" stroke={ink} strokeWidth={pass === 'edge' ? 30 : 8} strokeLinecap="round" fill="none" />,
    <>
      <Path d="M206 292 Q246 352 290 292 Z" fill={ink} stroke={ink} strokeWidth={outline} strokeLinejoin="round" />
      <Path d="M228 296 L244 296 L244 310 Q236 314 228 308 Z" fill={white} />
      <Path d="M232 322 Q248 312 264 322 Q248 334 232 322 Z" fill={paint ?? '#FF5C7A'} />
    </>,
    <>
      <Path d="M198 286 Q246 372 298 286 Z" fill={ink} stroke={ink} strokeWidth={outline} strokeLinejoin="round" />
      <Path d="M224 290 L240 290 L240 306 Q232 310 224 304 Z" fill={white} />
      <Path d="M252 290 L268 290 L268 304 Q260 310 252 306 Z" fill={white} />
      <Path d="M228 330 Q248 316 268 330 Q248 346 228 330 Z" fill={paint ?? '#FF5C7A'} />
    </>,
  ];

  return (
    <G transform={bodyTransform(stage)}>
      <Path
        d={sleepy ? 'M150 182 C118 176 100 156 104 132 C128 136 146 150 158 170 Z' : 'M150 150 C140 112 160 84 186 80 C192 104 186 124 172 140 Z'}
        fill={horn} stroke={ink} strokeWidth={outline} strokeLinejoin="round"
      />
      <Path
        d={sleepy ? 'M338 172 C352 150 372 138 394 144 C388 166 370 182 344 186 Z' : 'M300 140 C306 104 330 84 356 92 C350 118 334 136 312 148 Z'}
        fill={horn} stroke={ink} strokeWidth={outline} strokeLinejoin="round"
      />
      {arm(ARMS[stage][0])}
      <Path d="M246 120 C344 120 384 190 380 276 C376 362 322 410 244 410 C164 410 110 362 106 276 C102 190 148 120 246 120 Z" fill={body} stroke={ink} strokeWidth={outline} />
      <Path d="M246 236 C306 236 336 276 334 318 C332 362 296 390 246 390 C196 390 160 362 158 318 C156 276 186 236 246 236 Z" fill={paint ?? '#FFD9C9'} />
      {paint ? null : <Path d="M150 170 C164 150 186 138 210 134" stroke={WHITE} strokeWidth={10} strokeLinecap="round" fill="none" opacity={0.7} />}
      <Path
        d={sleepy ? `M176 ${206 + browY} Q198 ${212 + browY} 222 ${208 + browY}` : `M176 ${206 + browY} Q198 ${190 + browY} 222 ${200 + browY}`}
        stroke={ink} strokeWidth={pass === 'edge' ? 30 : 9} strokeLinecap="round" fill="none"
      />
      <Path
        d={sleepy ? `M268 ${208 + browY} Q292 ${212 + browY} 314 ${206 + browY}` : `M268 ${198 + browY} Q292 ${188 + browY} 314 ${204 + browY}`}
        stroke={ink} strokeWidth={pass === 'edge' ? 30 : 9} strokeLinecap="round" fill="none"
      />
      {[200, 292].map((x) => (
        <G key={x}>
          <Ellipse cx={x} cy={244} rx={28} ry={32} fill={white} stroke={ink} strokeWidth={outline} />
          <Circle cx={x + (sleepy ? 2 : 10)} cy={sleepy ? 256 : 250} r={stage === 3 ? 14 : 12} fill={ink} />
          <Circle cx={x + (sleepy ? -2 : 6)} cy={sleepy ? 251 : 245} r={4} fill={white} />
          {sleepy ? (
            <Path d={`M${x - 30} 244 A30 34 0 0 1 ${x + 30} 244 Z`} fill={body} stroke={ink} strokeWidth={outline} strokeLinejoin="round" />
          ) : null}
        </G>
      ))}
      {mouths[stage]}
      {[166, 326].map((x) => (
        <Ellipse key={x} cx={x} cy={292} rx={16} ry={10} fill={paint ?? '#FF4F6E'} opacity={paint ? 1 : [0.3, 0.55, 0.7, 0.8][stage]} />
      ))}
      {stage === 2 ? <Polygon points={star(334, 300, 15)} fill={paint ?? '#FFC531'} stroke={ink} strokeWidth={pass === 'edge' ? 30 : 4} strokeLinejoin="round" /> : null}
      {arm(ARMS[stage][1])}
      <Ellipse cx={200} cy={414} rx={30} ry={16} fill={horn} stroke={ink} strokeWidth={outline} />
      <Ellipse cx={292} cy={414} rx={30} ry={16} fill={horn} stroke={ink} strokeWidth={outline} />
    </G>
  );
}

export function BuddyCrown({ pass }: { pass: StickerPass }) {
  const paint = PAINT[pass];
  const ink = paint ?? INK;
  const outline = pass === 'edge' ? 30 : 7;
  const gemOutline = pass === 'edge' ? 30 : 4;
  return (
    <G transform={bodyTransform(3)}>
      <G transform="translate(246 112) rotate(-6)">
        <Path d="M-54 20 L-60 -30 L-28 -4 L0 -44 L28 -4 L60 -30 L54 20 Z" fill={paint ?? '#FFC531'} stroke={ink} strokeWidth={outline} strokeLinejoin="round" />
        <Rect x={-56} y={10} width={112} height={16} rx={7} fill={paint ?? '#FF9F1C'} stroke={ink} strokeWidth={outline} />
        <Circle cx={0} cy={-6} r={8} fill={paint ?? '#FF5C7A'} stroke={ink} strokeWidth={gemOutline} />
        <Circle cx={-32} cy={4} r={6} fill={paint ?? '#3EE6B0'} stroke={ink} strokeWidth={gemOutline} />
        <Circle cx={32} cy={4} r={6} fill={paint ?? '#7DD3FC'} stroke={ink} strokeWidth={gemOutline} />
      </G>
    </G>
  );
}

export function bubbleOrigin(stage: BuddyStage): [number, number] {
  return [stage === 0 ? 378 : 380, stage === 3 ? 214 : 196];
}

export function BuddyBubble({ stage, pass }: { stage: BuddyStage; pass: StickerPass }) {
  const paint = PAINT[pass];
  const [x, y] = bubbleOrigin(stage);
  return (
    <G transform={`translate(${x} ${y}) rotate(${stage === 0 ? 4 : 10})`}>
      <Path
        d="M-50 -40 L50 -40 Q66 -40 66 -24 L66 14 Q66 30 50 30 L-6 30 L-26 52 L-24 30 L-50 30 Q-66 30 -66 14 L-66 -24 Q-66 -40 -50 -40 Z"
        fill={paint ?? WHITE} stroke={paint ?? INK} strokeWidth={pass === 'edge' ? 30 : 7} strokeLinejoin="round"
      />
      {paint ? null : (
        <Text x={0} y={6} textAnchor="middle" {...LETTERING} fontSize={stage === 0 ? 34 : 28} fill={INK}>
          {['...', 'Hi!', 'Nice!', 'Yes!!'][stage]}
        </Text>
      )}
    </G>
  );
}

const RAYS = Array.from({ length: 12 }, (_, i) => {
  const point = (degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    return `${(246 + 196 * Math.cos(angle)).toFixed(1)} ${(300 + 196 * Math.sin(angle)).toFixed(1)}`;
  };
  return `M246 300 L${point(i * 30)} L${point(i * 30 + 12)} Z`;
});

export function BuddyRays() {
  return (
    <>
      <G opacity={0.9}>
        {RAYS.map((d) => <Path key={d} d={d} fill="#FFE6A3" />)}
      </G>
      <Circle cx={246} cy={300} r={150} fill="#FFF3CF" />
    </>
  );
}

function Sparkle({ x, y, s, color }: { x: number; y: number; s: number; color: string }) {
  const t = s * 0.2;
  const d = `M${x} ${y - s} Q${x + t} ${y - t} ${x + s} ${y} Q${x + t} ${y + t} ${x} ${y + s} Q${x - t} ${y + t} ${x - s} ${y} Q${x - t} ${y - t} ${x} ${y - s} Z`;
  return <Path d={d} fill={color} stroke={INK} strokeWidth={5} strokeLinejoin="round" />;
}

const CONFETTI = [
  [88, 160, '#3EE6B0', 25], [400, 130, '#7DD3FC', -30],
  [70, 330, '#FF5C7A', 60], [420, 330, '#FFC531', -45],
  [130, 120, '#FFC531', 10], [370, 400, '#3EE6B0', 35],
] as const;

export const BUDDY_FOREGROUNDS = [
  [
    { x: 104, y: 232, art: <Text x={104} y={232} {...LETTERING} fontSize={34} fill="#B8AEE0" stroke={INK} strokeWidth={2}>z</Text> },
    { x: 78, y: 196, art: <Text x={78} y={196} {...LETTERING} fontSize={24} fill="#D5CFEE" stroke={INK} strokeWidth={2}>z</Text> },
  ],
  [],
  [
    { x: 92, y: 190, art: <Sparkle x={92} y={190} s={18} color="#FFC531" /> },
    { x: 410, y: 330, art: <Sparkle x={410} y={330} s={14} color="#7DD3FC" /> },
    { x: 80, y: 360, art: <Sparkle x={80} y={360} s={12} color="#FF8FB4" /> },
  ],
  [
    { x: 84, y: 230, art: <Sparkle x={84} y={230} s={20} color="#FFC531" /> },
    { x: 420, y: 300, art: <Sparkle x={420} y={300} s={16} color="#FF8FB4" /> },
    ...CONFETTI.map(([x, y, color, rotation]) => ({
      x: x + 10,
      y: y + 6,
      art: <Rect x={x} y={y} width={20} height={12} rx={4} fill={color} stroke={INK} strokeWidth={4} transform={`rotate(${rotation} ${x + 10} ${y + 6})`} />,
    })),
  ],
];
