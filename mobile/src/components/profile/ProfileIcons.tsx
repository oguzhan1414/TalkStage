import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * The profile's two-tone icons, drawn like the tab bar's: a soft fill of the colour under a rounded outline of it.
 */
export type ProfileIconProps = { color: string; size?: number };
export type ProfileIconComponent = (props: ProfileIconProps) => React.JSX.Element;

const W = 2.2;
const line = (color: string) => ({ fill: 'none', stroke: color, strokeWidth: W, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });
const soft = (color: string) => ({ fill: color, fillOpacity: 0.26 });

export function ProgressIcon({ color, size = 22 }: ProfileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Rect x={5.5} y={14} width={4.5} height={9} rx={1.6} {...soft(color)} />
      <Rect x={11.75} y={8} width={4.5} height={15} rx={1.6} {...soft(color)} />
      <Rect x={18} y={11.5} width={4.5} height={11.5} rx={1.6} {...soft(color)} />
      <Rect x={5.5} y={14} width={4.5} height={9} rx={1.6} {...line(color)} />
      <Rect x={11.75} y={8} width={4.5} height={15} rx={1.6} {...line(color)} />
      <Rect x={18} y={11.5} width={4.5} height={11.5} rx={1.6} {...line(color)} />
    </Svg>
  );
}

export function LevelIcon({ color, size = 22 }: ProfileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Path d="M7.5 5.5h13l-3 4.5 3 4.5h-13z" {...soft(color)} />
      <Path d="M7.5 24V5.5h13l-3 4.5 3 4.5h-13" {...line(color)} />
    </Svg>
  );
}

export function BadgeIcon({ color, size = 22 }: ProfileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Circle cx={14} cy={11} r={6.5} {...soft(color)} />
      <Path d="m10.3 16.2-1.6 7.8 5.3-2.6 5.3 2.6-1.6-7.8" {...line(color)} />
      <Circle cx={14} cy={11} r={6.5} {...line(color)} />
      <Path d="M14 8.2v5.6" {...line(color)} />
    </Svg>
  );
}

export function NotebookIcon({ color, size = 22 }: ProfileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Rect x={6.5} y={4} width={15.5} height={20} rx={3} {...soft(color)} />
      <Rect x={6.5} y={4} width={15.5} height={20} rx={3} {...line(color)} />
      <Path d="M11 10h6.5M11 14h6.5M11 18h3.5" {...line(color)} />
    </Svg>
  );
}

export function MemoryIcon({ color, size = 22 }: ProfileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Path d="M14 4a7 7 0 0 0-4 12.7V19h8v-2.3A7 7 0 0 0 14 4z" {...soft(color)} />
      <Path d="M14 4a7 7 0 0 0-4 12.7V19h8v-2.3A7 7 0 0 0 14 4zM11 23h6" {...line(color)} />
    </Svg>
  );
}

export function BellIcon({ color, size = 22 }: ProfileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Path d="M8 18v-6a6 6 0 0 1 12 0v6l2 2.5H6z" {...soft(color)} />
      <Path d="M8 18v-6a6 6 0 0 1 12 0v6l2 2.5H6zM12 23.5a2 2 0 0 0 4 0" {...line(color)} />
    </Svg>
  );
}

export function GlobeIcon({ color, size = 22 }: ProfileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Circle cx={14} cy={14} r={9.5} {...soft(color)} />
      <Circle cx={14} cy={14} r={9.5} {...line(color)} />
      <Path d="M4.5 14h19M14 4.5c3.2 3 3.2 16 0 19M14 4.5c-3.2 3-3.2 16 0 19" {...line(color)} />
    </Svg>
  );
}

export function SoundIcon({ color, size = 22 }: ProfileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Circle cx={8.5} cy={19.5} r={3} {...soft(color)} />
      <Circle cx={19.5} cy={17} r={3} {...soft(color)} />
      <Path d="M11.5 19.5V7.5l11-2.5v12" {...line(color)} />
      <Circle cx={8.5} cy={19.5} r={3} {...line(color)} />
      <Circle cx={19.5} cy={17} r={3} {...line(color)} />
    </Svg>
  );
}

export function VibeIcon({ color, size = 22 }: ProfileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Rect x={9} y={4} width={10} height={20} rx={3} {...soft(color)} />
      <Rect x={9} y={4} width={10} height={20} rx={3} {...line(color)} />
      <Path d="M5 10.5v7M23 10.5v7M13 20h2" {...line(color)} />
    </Svg>
  );
}

export function RestoreIcon({ color, size = 22 }: ProfileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Circle cx={14} cy={14} r={8} {...soft(color)} />
      <Path d="M6 14a8 8 0 1 0 2.4-5.7M6.5 4.5v4.5H11" {...line(color)} />
    </Svg>
  );
}

export function HelpIcon({ color, size = 22 }: ProfileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Rect x={4} y={7} width={20} height={14.5} rx={3} {...soft(color)} />
      <Rect x={4} y={7} width={20} height={14.5} rx={3} {...line(color)} />
      <Path d="m5.5 9 8.5 6.2L22.5 9" {...line(color)} />
    </Svg>
  );
}

export function ShieldIcon({ color, size = 22 }: ProfileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Path d="m14 4 8 3v6c0 5-3.5 8.5-8 10.5C9.5 21.5 6 18 6 13V7z" {...soft(color)} />
      <Path d="m14 4 8 3v6c0 5-3.5 8.5-8 10.5C9.5 21.5 6 18 6 13V7zM10.5 14l2.5 2.5 4.5-5" {...line(color)} />
    </Svg>
  );
}
