import { Component, useEffect, useState, type ReactNode } from 'react';
import { Image, View, type StyleProp, type ViewStyle } from 'react-native';

import { subscribeMivo } from '../lib/mivoBus';

/**
 * Mivo's animated face (Rive: assets/rive/mivo.riv, made from design/mivo-face/mivo-face.svg). It breathes and
 * blinks by itself and reacts to lib/mivoBus signals: a hop and a grin on a right answer, a puzzled "oh" on a wrong
 * one, a moving mouth while a word is read.
 *
 * Rive is a native module. In Expo Go and in builds made before it was added the module is missing, and the still
 * face is shown instead, so an over-the-air update can never crash an older build.
 */
type RiveModule = typeof import('@rive-app/react-native');

let rive: RiveModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  rive = require('@rive-app/react-native') as RiveModule;
} catch {
  rive = null;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const MIVO_RIV = require('../../assets/rive/mivo.riv');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const STILL = require('../../assets/images/companion/mivo/mivo_face.webp');

export function MivoFace({ size, style }: { size: number; style?: StyleProp<ViewStyle> }) {
  const [broken, setBroken] = useState(false);
  const still = <Image source={STILL} style={{ width: size, height: size }} resizeMode="contain" />;
  return (
    <View style={[{ width: size, height: size }, style]} pointerEvents="none">
      {rive && !broken ? (
        <FaceBoundary fallback={still} onError={() => setBroken(true)}>
          <LiveFace rive={rive} size={size} still={still} onError={() => setBroken(true)} />
        </FaceBoundary>
      ) : (
        still
      )}
    </View>
  );
}

function LiveFace({ rive: r, size, still, onError }: { rive: RiveModule; size: number; still: ReactNode; onError: () => void }) {
  const { riveFile, error: fileError } = r.useRiveFile(MIVO_RIV);
  const { instance, error } = r.useViewModelInstance(riveFile, { async: true });

  useEffect(() => {
    if (fileError || error) onError();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileError, error]);

  useEffect(() => {
    if (!instance) return undefined;
    return subscribeMivo((signal) => {
      if (signal === 'correct') instance.triggerProperty('correct')?.trigger();
      else if (signal === 'wrong') instance.triggerProperty('wrong')?.trigger();
      else instance.booleanProperty('talking')?.set(signal === 'talkStart');
    });
  }, [instance]);

  // The still face until the file and its controls are ready, so nothing pops in empty.
  if (!riveFile || !instance) return <>{still}</>;
  return (
    <r.RiveView
      file={riveFile}
      dataBind={instance}
      autoPlay
      fit={r.Fit.Contain}
      style={{ width: size, height: size }}
      onError={() => onError()}
    />
  );
}

class FaceBoundary extends Component<{ fallback: ReactNode; onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
