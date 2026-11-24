import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Kelimeler's two-tone icons, drawn like the profile's: a soft fill of the colour under a rounded outline of it. */
type P = { color: string; size?: number };
const line = (color: string) => ({ fill: 'none', stroke: color, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });
const soft = (color: string) => ({ fill: color, fillOpacity: 0.26 });

export function CardsIcon({ color, size = 24 }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Rect x={8} y={5} width={14} height={18} rx={3} {...soft(color)} />
      <Rect x={8} y={5} width={14} height={18} rx={3} {...line(color)} />
      <Path d="M5 9v13a3 3 0 0 0 3 3h9" {...line(color)} />
    </Svg>
  );
}

export function AddWordIcon({ color, size = 24 }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Circle cx={14} cy={14} r={9.5} {...soft(color)} />
      <Circle cx={14} cy={14} r={9.5} {...line(color)} />
      <Path d="M14 9.5v9M9.5 14h9" {...line(color)} />
    </Svg>
  );
}

export function GameIcon({ color, size = 24 }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Rect x={4} y={9} width={20} height={12} rx={6} {...soft(color)} />
      <Rect x={4} y={9} width={20} height={12} rx={6} {...line(color)} />
      <Path d="M9 13v4M7 15h4M18 14h.01M20.5 16.5h.01" {...line(color)} />
    </Svg>
  );
}

export function MicIcon({ color, size = 24 }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Rect x={10} y={4} width={8} height={13} rx={4} {...soft(color)} />
      <Rect x={10} y={4} width={8} height={13} rx={4} {...line(color)} />
      <Path d="M6.5 13a7.5 7.5 0 0 0 15 0M14 20.5V24" {...line(color)} />
    </Svg>
  );
}
