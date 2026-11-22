import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { playSfx } from '../../lib/sfx';

const STAR = [
  'M10.6 2.9 C11.15 1.65 12.85 1.65 13.4 2.9 L15.24 6.9 Q15.8 8.1 17.12 8.29',
  'L21.45 8.93 C22.87 9.13 23.34 10.73 22.27 11.67 L19.03 14.5 Q18.05 15.37 18.31 16.67',
  'L19.12 20.72 C19.4 22.13 18.02 23.12 16.79 22.39 L13.21 20.24 Q12 19.5 10.79 20.24',
  'L7.21 22.39 C5.98 23.12 4.6 22.13 4.88 20.72 L5.69 16.67 Q5.95 15.37 4.97 14.5',
  'L1.73 11.67 C.66 10.73 1.13 9.13 2.55 8.93 L6.88 8.29 Q8.2 8.1 8.76 6.9 Z',
].join(' ');
const DURATION = 620;
export const STAR_STAGGER = 115;

type StarProps = { earned: boolean; size: number; active?: boolean; smiling?: boolean };

export function PathRewardStar({ earned, size, active, smiling }: StarProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path
        d={STAR}
        fill={earned ? '#FFBF2D' : 'none'}
        stroke={earned ? 'none' : active ? '#242126' : '#898A93'}
        strokeWidth={1.45}
        strokeLinejoin="round"
      />
      {earned && size >= 30 ? (
        <Path d="M6.9 10.43q2.82-.21 3.96-3.36" fill="none" stroke="#FFE58D" strokeWidth={1.65} strokeLinecap="round" />
      ) : null}
      {earned && smiling ? (
        <>
          <Circle cx={9.73} cy={12.15} r={0.75} fill="#633209" />
          <Circle cx={14.27} cy={12.15} r={0.75} fill="#633209" />
          <Path d="M10.4 14.25q1.6 2 3.2 0" fill="none" stroke="#633209" strokeWidth={1} strokeLinecap="round" />
        </>
      ) : null}
    </Svg>
  );
}

export function PathStarAward({ size, delay, smiling }: { size: number; delay: number; smiling: boolean }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: DURATION,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    const start = setTimeout(() => {
      playSfx('star');
      animation.start();
    }, delay);
    return () => {
      clearTimeout(start);
      animation.stop();
    };
  }, [delay, progress]);

  const burstSize = size * (smiling ? 1.84 : 1.64);

  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[styles.burst, {
          width: burstSize,
          height: burstSize,
          left: (size - burstSize) / 2,
          top: (size - burstSize) / 2,
          opacity: progress.interpolate({ inputRange: [0, 0.18, 0.36, 1], outputRange: [0, 0.94, 0.76, 0] }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, 0.24, 1], outputRange: [0.5, 0.92, 1.18] }) }],
        }]}
      >
        <Svg width={burstSize} height={burstSize} viewBox="0 0 48 48" accessible={false}>
          <Path d="M24 2v5m17 4-4 4m9 9h-5M8 11l4 4M2 24h5m34 13-4-4M8 37l4-4" stroke="#CE8216" strokeWidth={1.7} strokeLinecap="round" />
          {smiling ? <Path d="M24 38v5m-2.5-2.5h5" stroke="#CE8216" strokeWidth={1.7} strokeLinecap="round" /> : null}
        </Svg>
      </Animated.View>
      <Animated.View style={{
        transform: [
          { translateY: progress.interpolate({ inputRange: [0, 0.32, 0.66, 1], outputRange: [1, -4, 1, 0] }) },
          { scale: progress.interpolate({ inputRange: [0, 0.32, 0.66, 1], outputRange: [0.82, 1.19, 0.96, 1] }) },
          { rotate: progress.interpolate({ inputRange: [0, 0.38, 1], outputRange: ['-12deg', '7deg', '0deg'] }) },
        ],
      }}>
        <PathRewardStar size={size} earned smiling={smiling} />
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  burst: { position: 'absolute' },
});
