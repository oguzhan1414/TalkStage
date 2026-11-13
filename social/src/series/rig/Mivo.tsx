// Doodle Mivo for the social series, drawn in SVG so every part can move.
// Design reference: brand/social/mivo/mivo-doodle-*.png. Local coordinates:
// origin = hips centre, y up is negative; head centre sits ~330 px above.
import React from "react";

export const MC = {
  ink: "#1B1647",
  hair: "#422C1E",
  hairDark: "#2E1E14",
  streak: "#4B48D5",
  skin: "#C87F54",
  skinShade: "#B26E47",
  blush: "#E79A7E",
  pyjama: "#A9D4F5",
  pyjamaShade: "#8DBFE8",
  jacket: "#4F4BD0",
  tee: "#FDEECF",
  phones: "#FFCB3D",
  white: "#FFFFFF",
};

export type Mouth = "smile" | "flat" | "open" | "o" | "yawn" | "grin" | "sleep";
export type Eyes = "open" | "closed" | "happy" | "squeeze" | "tired";
export type Arm = { shoulder: number; elbow: number; stretch?: number }; // degrees; 0 = hanging down; stretch = rubber-arm length factor

export type MivoPose = {
  headTilt?: number; // deg
  headDx?: number;
  headDy?: number;
  lean?: number; // torso lean (deg)
  breathe?: number; // 0..1 phase-applied scale
  eyes?: Eyes;
  blink?: number; // 0 open .. 1 shut
  look?: [number, number]; // pupil offset px
  brows?: number; // -1 frown .. 1 raised
  mouth?: Mouth;
  mouthOpen?: number; // 0..1 for "open"/"yawn"
  armL?: Arm;
  armR?: Arm;
  outfit?: "pyjama" | "jacket";
  headphones?: boolean;
  showLegs?: boolean;
  holdL?: React.ReactNode; // drawn at the hand, under the fist
  holdR?: React.ReactNode;
};

const S = 6; // outline width

/** Outlined tube from (x1,y1) to (x2,y2). */
const Tube: React.FC<{ x1: number; y1: number; x2: number; y2: number; w: number; fill: string }> = ({ x1, y1, x2, y2, w, fill }) => (
  <>
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={MC.ink} strokeWidth={w + S * 2} strokeLinecap="round" />
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={fill} strokeWidth={w} strokeLinecap="round" />
  </>
);

const rad = (d: number) => (d * Math.PI) / 180;

/** Arm from a shoulder point; shoulder angle 0 = straight down, positive = forward/outward. */
export const SHOULDER = { x: 72, y: -156 };
const UPPER = 92;
const FORE = 84;

/** Hand centre (local rig coords) for an arm pose. */
export const handPoint = (side: -1 | 1, arm: Arm) => {
  const st = arm.stretch ?? 1;
  const a1 = rad(arm.shoulder) * side;
  const a2 = a1 + rad(arm.elbow) * side;
  const ex = side * SHOULDER.x + Math.sin(a1) * UPPER * st;
  const ey = SHOULDER.y + Math.cos(a1) * UPPER * st;
  return { x: ex + Math.sin(a2) * (FORE * st + 14), y: ey + Math.cos(a2) * (FORE * st + 14) };
};

/** Two-bone IK: arm pose that puts the hand on (tx, ty) in local rig coords.
 *  Stretches (rubber arm) when the target is out of reach. bend = elbow direction. */
export const reach = (side: -1 | 1, tx: number, ty: number, bend: 1 | -1 = 1): Arm => {
  const sx = side * SHOULDER.x;
  const dx = tx - sx;
  const dy = ty - SHOULDER.y;
  let d = Math.hypot(dx, dy);
  const full = UPPER + FORE + 14;
  const stretch = d > full * 0.98 ? d / (full * 0.98) : 1;
  const u = UPPER * stretch;
  const f = (FORE + 14) * stretch;
  d = Math.max(Math.abs(u - f) + 1, Math.min(d, u + f - 0.5));
  const theta = Math.atan2(dx, dy);
  const alpha = Math.acos((u * u + d * d - f * f) / (2 * u * d));
  const beta = Math.acos((u * u + f * f - d * d) / (2 * u * f));
  const a1 = theta + bend * alpha;
  const a2 = a1 - bend * (Math.PI - beta);
  const deg = (r: number) => (r * 180) / Math.PI;
  return { shoulder: deg(a1) * side, elbow: deg(a2 - a1) * side, stretch };
};

const ArmShape: React.FC<{ sx: number; sy: number; side: -1 | 1; arm: Arm; sleeve: string; hold?: React.ReactNode }> = ({ sx, sy, side, arm, sleeve, hold }) => {
  const upper = UPPER * (arm.stretch ?? 1);
  const fore = FORE * (arm.stretch ?? 1);
  const a1 = rad(arm.shoulder) * side;
  const ex = sx + Math.sin(a1) * upper;
  const ey = sy + Math.cos(a1) * upper;
  const a2 = a1 + rad(arm.elbow) * side;
  const hx = ex + Math.sin(a2) * fore;
  const hy = ey + Math.cos(a2) * fore;
  const hcx = hx + Math.sin(a2) * 16;
  const hcy = hy + Math.cos(a2) * 16;
  const rot = (-a2 * 180) / Math.PI; // hand's local +y points away from the elbow
  const pts = `${sx},${sy} ${ex},${ey} ${hx},${hy}`;
  return (
    <g>
      {/* one continuous sleeve: outline pass, then fill pass (no seam at the elbow) */}
      <polyline points={pts} fill="none" stroke={MC.ink} strokeWidth={38 + S * 2} strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={pts} fill="none" stroke={sleeve} strokeWidth={38} strokeLinecap="round" strokeLinejoin="round" />
      {hold ? <g transform={`translate(${hcx} ${hcy})`}>{hold}</g> : null}
      <g transform={`translate(${hcx} ${hcy}) rotate(${rot})`}>
        {/* thumb sits behind the palm edge */}
        <ellipse cx={-side * 21} cy={-4} rx={10} ry={17} transform={`rotate(${side * 28} ${-side * 21} -4)`} fill={MC.skin} stroke={MC.ink} strokeWidth={S - 1} />
        <ellipse cx={0} cy={8} rx={24} ry={27} fill={MC.skin} stroke={MC.ink} strokeWidth={S - 1} />
        <path d="M -9 33 v -10 M 5 34 v -10" stroke={MC.ink} strokeWidth={3.5} strokeLinecap="round" />
      </g>
    </g>
  );
};

/** Big curly hair cloud: outlined circles merged by drawing fills over strokes. */
const HAIR: [number, number, number][] = [
  [0, -118, 70],
  [-70, -100, 66],
  [70, -100, 66],
  [-118, -48, 62],
  [118, -48, 62],
  [-128, 18, 56],
  [128, 18, 56],
  [-112, 70, 48],
  [112, 70, 48],
  [-40, -132, 56],
  [40, -132, 56],
  [0, -40, 100],
];

const Hair: React.FC<{ back?: boolean }> = () => (
  <g>
    {HAIR.map(([x, y, r], i) => (
      <circle key={`o${i}`} cx={x} cy={y} r={r} fill={MC.hair} stroke={MC.ink} strokeWidth={S * 2} />
    ))}
    {HAIR.map(([x, y, r], i) => (
      <circle key={`f${i}`} cx={x} cy={y} r={r} fill={MC.hair} />
    ))}
    {/* curl hints */}
    {[
      [-90, -60],
      [80, -70],
      [-20, -150],
      [110, 30],
      [-120, 40],
    ].map(([x, y], i) => (
      <path key={i} d={`M ${x - 14} ${y} q 8 -14 18 -2 q 6 10 -4 14`} fill="none" stroke={MC.hairDark} strokeWidth={5} strokeLinecap="round" />
    ))}
  </g>
);

const FACE_R = 92;

const Face: React.FC<{ p: MivoPose }> = ({ p }) => {
  const eyes = p.eyes ?? "open";
  const blink = Math.min(1, Math.max(0, p.blink ?? 0));
  const [lx, ly] = p.look ?? [0, 0];
  const brow = p.brows ?? 0;
  const mouth = p.mouth ?? "smile";
  const mo = p.mouthOpen ?? 1;
  const eyeY = -6;
  const eye = (x: number) => {
    if (eyes === "closed" || blink > 0.85) return <path d={`M ${x - 13} ${eyeY} q 13 9 26 0`} fill="none" stroke={MC.ink} strokeWidth={S} strokeLinecap="round" />;
    if (eyes === "tired")
      return (
        <g>
          <path d={`M ${x - 11} ${eyeY - 1} a 11 9 0 0 0 22 0 z`} fill={MC.ink} />
          <path d={`M ${x - 15} ${eyeY - 2} h 30`} stroke={MC.ink} strokeWidth={S} strokeLinecap="round" />
          <path d={`M ${x - 12} ${eyeY + 16} q 12 6 24 0`} fill="none" stroke={MC.skinShade} strokeWidth={4} strokeLinecap="round" />
        </g>
      );
    if (eyes === "happy") return <path d={`M ${x - 13} ${eyeY + 4} q 13 -14 26 0`} fill="none" stroke={MC.ink} strokeWidth={S} strokeLinecap="round" />;
    if (eyes === "squeeze") return <path d={`M ${x - 13} ${eyeY - 6} l 22 7 l -22 7`} fill="none" stroke={MC.ink} strokeWidth={S} strokeLinecap="round" strokeLinejoin="round" />;
    return (
      <g transform={`translate(${x + lx} ${eyeY + ly}) scale(1 ${1 - blink})`}>
        <ellipse rx={10} ry={13} fill={MC.ink} />
        <circle cx={-3} cy={-5} r={3.4} fill={MC.white} />
      </g>
    );
  };
  let mouthEl: React.ReactNode;
  switch (mouth) {
    case "flat":
      mouthEl = <path d="M -16 44 h 32" stroke={MC.ink} strokeWidth={S} strokeLinecap="round" />;
      break;
    case "o":
      mouthEl = <ellipse cx={0} cy={46} rx={11 * mo + 4} ry={14 * mo + 4} fill="#7A2E3B" stroke={MC.ink} strokeWidth={S} />;
      break;
    case "sleep":
      mouthEl = <ellipse cx={4} cy={46} rx={6} ry={7} fill="#7A2E3B" stroke={MC.ink} strokeWidth={S - 1} />;
      break;
    case "open":
      mouthEl = (
        <g>
          <path d={`M -26 38 q 26 ${10 + 30 * mo} 52 0 z`} fill="#7A2E3B" stroke={MC.ink} strokeWidth={S} strokeLinejoin="round" />
          <path d={`M -14 ${44 + 14 * mo} q 14 -10 28 0`} fill="#E77B8A" />
        </g>
      );
      break;
    case "yawn":
      mouthEl = (
        <g>
          <ellipse cx={0} cy={50} rx={22 + 6 * mo} ry={10 + 30 * mo} fill="#7A2E3B" stroke={MC.ink} strokeWidth={S} />
          <ellipse cx={0} cy={58 + 18 * mo} rx={12 + 4 * mo} ry={6 + 6 * mo} fill="#E77B8A" />
        </g>
      );
      break;
    case "grin":
      mouthEl = (
        <g>
          <path d="M -32 36 q 32 40 64 0 z" fill={MC.white} stroke={MC.ink} strokeWidth={S} strokeLinejoin="round" />
          <path d="M -28 40 h 56" stroke={MC.ink} strokeWidth={3} />
        </g>
      );
      break;
    default:
      mouthEl = <path d="M -24 38 q 24 22 48 0" fill="none" stroke={MC.ink} strokeWidth={S} strokeLinecap="round" />;
  }
  return (
    <g>
      <circle r={FACE_R} fill={MC.skin} stroke={MC.ink} strokeWidth={S} />
      <ellipse cx={-50} cy={22} rx={16} ry={10} fill={MC.blush} opacity={0.85} />
      <ellipse cx={50} cy={22} rx={16} ry={10} fill={MC.blush} opacity={0.85} />
      {eye(-34)}
      {eye(34)}
      {/* brows */}
      <path d={`M -48 ${-34 - brow * 10} q 14 ${-6 - brow * 4} 28 ${brow > 0 ? -2 : 4}`} fill="none" stroke={MC.ink} strokeWidth={S} strokeLinecap="round" />
      <path d={`M 20 ${-34 - brow * 10 + (brow > 0 ? -2 : 4)} q 14 ${-6 - brow * 4} 28 ${brow > 0 ? 2 : -4}`} fill="none" stroke={MC.ink} strokeWidth={S} strokeLinecap="round" />
      {/* nose: the hooked "5" */}
      <path d="M 4 -6 q -14 18 0 26 q 10 4 8 -6" fill="none" stroke={MC.ink} strokeWidth={S - 1} strokeLinecap="round" strokeLinejoin="round" />
      {mouthEl}
    </g>
  );
};

/** Indigo streak sweeping over the forehead, drawn on top of the face. */
const Streak: React.FC = () => (
  <g>
    {/* fringe: same hair as the cloud (no outline where they meet); only the
        hairline across the forehead is drawn */}
    <path
      d="M -110 10 L -110 -130 L 110 -130 L 110 -30 Q 70 -78 10 -72 Q -50 -64 -96 -2 Z"
      fill={MC.hair}
    />
    <path d="M 102 -30 Q 70 -78 10 -72 Q -50 -64 -96 -2" fill="none" stroke={MC.ink} strokeWidth={S} strokeLinecap="round" />
    {/* the indigo lock across the forehead, falling to a point past the right temple */}
    <path
      d="M -58 -52 Q -20 -108 52 -102 Q 112 -92 132 -14 Q 116 -6 104 -22 Q 88 -54 56 -62 Q 4 -72 -40 -40 Q -60 -36 -58 -52 Z"
      fill={MC.streak}
      stroke={MC.ink}
      strokeWidth={S}
      strokeLinejoin="round"
    />
    <path d="M -10 -86 Q 50 -96 88 -50" fill="none" stroke="#7774E6" strokeWidth={6} strokeLinecap="round" />
  </g>
);

export const Mivo: React.FC<{ pose: MivoPose; x: number; y: number; scale?: number; flip?: boolean; rotate?: number }> = ({
  pose: p,
  x,
  y,
  scale = 1,
  flip = false,
  rotate = 0,
}) => {
  const lean = p.lean ?? 0;
  const breathe = p.breathe ?? 0;
  const pyjama = (p.outfit ?? "pyjama") === "pyjama";
  const top = pyjama ? MC.pyjama : MC.jacket;
  const neckY = -196;
  const headX = (p.headDx ?? 0);
  const headY = neckY - 112 + (p.headDy ?? 0);
  const armL = p.armL ?? { shoulder: 12, elbow: 8 };
  const armR = p.armR ?? { shoulder: 12, elbow: 8 };
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale * (flip ? -1 : 1)} ${scale})`}>
      {p.showLegs ? (
        <g>
          <Tube x1={-34} y1={0} x2={-38} y2={170} w={48} fill={pyjama ? MC.pyjama : "#3A424F"} />
          <Tube x1={34} y1={0} x2={38} y2={170} w={48} fill={pyjama ? MC.pyjama : "#3A424F"} />
          <ellipse cx={-44} cy={190} rx={36} ry={20} fill={pyjama ? MC.skin : "#2E3350"} stroke={MC.ink} strokeWidth={S} />
          <ellipse cx={44} cy={190} rx={36} ry={20} fill={pyjama ? MC.skin : "#2E3350"} stroke={MC.ink} strokeWidth={S} />
        </g>
      ) : null}
      <g transform={`rotate(${lean}) scale(${1 + breathe * 0.015} ${1 + breathe * 0.025})`}>
        {/* torso */}
        <path
          d={`M -78 ${neckY + 26} q 0 -24 30 -28 h 96 q 30 4 30 28 l 14 ${-neckY - 40} q 0 16 -16 16 h -152 q -16 0 -16 -16 z`}
          fill={top}
          stroke={MC.ink}
          strokeWidth={S}
          strokeLinejoin="round"
        />
        {pyjama ? (
          <g>
            <path d={`M -26 ${neckY - 2} l 26 34 l 26 -34`} fill={MC.pyjamaShade} stroke={MC.ink} strokeWidth={S - 1} strokeLinejoin="round" />
            <line x1={0} y1={neckY + 32} x2={0} y2={-6} stroke={MC.ink} strokeWidth={S - 2} />
            {[neckY + 70, neckY + 120, neckY + 166].map((by) => (
              <circle key={by} cx={12} cy={by} r={6} fill={MC.white} stroke={MC.ink} strokeWidth={3} />
            ))}
          </g>
        ) : (
          <path d={`M -30 ${neckY - 2} l 0 ${-neckY - 10} h 60 l 0 ${neckY + 10} z`} fill={MC.tee} stroke={MC.ink} strokeWidth={S - 1} />
        )}
        {/* neck */}
        <rect x={-20} y={neckY - 26} width={40} height={34} fill={MC.skin} stroke={MC.ink} strokeWidth={S} />
        {/* head */}
        <g transform={`translate(${headX} ${headY}) rotate(${p.headTilt ?? 0} 0 90)`}>
          <Hair />
          <Face p={p} />
          <Streak />
        </g>
        {p.headphones ? (
          <g>
            <path d={`M -50 ${neckY - 6} q 50 40 100 0`} fill="none" stroke={MC.ink} strokeWidth={14} strokeLinecap="round" />
            <g transform={`translate(-52 ${neckY - 10}) rotate(-12)`}>
              <ellipse rx={22} ry={27} fill={MC.phones} stroke={MC.ink} strokeWidth={S} />
              <ellipse cx={8} rx={10} ry={18} fill={MC.ink} />
            </g>
            <g transform={`translate(52 ${neckY - 10}) rotate(12)`}>
              <ellipse rx={22} ry={27} fill={MC.phones} stroke={MC.ink} strokeWidth={S} />
              <ellipse cx={-8} rx={10} ry={18} fill={MC.ink} />
            </g>
          </g>
        ) : null}
        <ArmShape sx={72} sy={neckY + 40} side={1} arm={armR} sleeve={top} hold={p.holdR} />
        {/* front arm */}
        <ArmShape sx={-72} sy={neckY + 40} side={-1} arm={armL} sleeve={top} hold={p.holdL} />
      </g>
    </g>
  );
};
