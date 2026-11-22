import Svg, { Circle, Path } from 'react-native-svg';

/**
 * The tab bar's own two-tone icons: a soft coloured fill under a rounded ink outline (white on the black active pill).
 */
type IconProps = { fill: string; ink: string; size?: number };

export function HomeIcon({ fill, ink, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Path d="M5 13.5 14 6l9 7.5V22a2 2 0 0 1-2 2h-4.5v-6h-5v6H7a2 2 0 0 1-2-2z" fill={fill} />
      <Path d="M3.5 13 14 4.5 24.5 13M6.5 11.5V22a2 2 0 0 0 2 2h3v-6h5v6h3a2 2 0 0 0 2-2V11.5" fill="none" stroke={ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function TalkIcon({ fill, ink, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Path d="M8.5 4h11A3.5 3.5 0 0 1 23 7.5v7a3.5 3.5 0 0 1-3.5 3.5H13l-5 4.5V18A3.5 3.5 0 0 1 5 14.5v-7A3.5 3.5 0 0 1 8.5 4z" fill={fill} />
      <Path d="M8.5 4h11A3.5 3.5 0 0 1 23 7.5v7a3.5 3.5 0 0 1-3.5 3.5H13l-5 4.5V18A3.5 3.5 0 0 1 5 14.5v-7A3.5 3.5 0 0 1 8.5 4z" fill="none" stroke={ink} strokeWidth={2.2} strokeLinejoin="round" />
      <Path d="M10 11h.01M14 11h.01M18 11h.01" stroke={ink} strokeWidth={2.8} strokeLinecap="round" />
    </Svg>
  );
}

export function BookIcon({ fill, ink, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Path d="M6 5.5h12.5a3 3 0 0 1 3 3V23H9a3 3 0 0 1-3-3z" fill={fill} />
      <Path d="M6 20V6.5a2 2 0 0 1 2-2h13.5V20M6 20a3 3 0 0 0 3 3h12.5M6 20a3 3 0 0 1 3-3h12.5" fill="none" stroke={ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M11 9.5h6" stroke={ink} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

export function ProfileIcon({ fill, ink, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Circle cx={14} cy={10} r={4.8} fill={fill} />
      <Path d="M5.5 23.5a8.5 8.5 0 0 1 17 0z" fill={fill} />
      <Circle cx={14} cy={10} r={4.8} fill="none" stroke={ink} strokeWidth={2.2} />
      <Path d="M5.5 23.5a8.5 8.5 0 0 1 17 0" fill="none" stroke={ink} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}
