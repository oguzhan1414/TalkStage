import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { fonts } from '../../theme/tokens';

/** Soft tile colour and ink of each field's icon. */
export const FIELD_TINTS = {
  lav: ['#EFEAFF', '#7A5AF0'],
  peach: ['#FFEDE0', '#E8833F'],
  sky: ['#E3F0FF', '#3B8BE0'],
  mint: ['#E3F6EB', '#2FA568'],
} as const;

type Props = {
  icon: ComponentProps<typeof Ionicons>['name'];
  tint: readonly [string, string];
  /** Small label above the value. */
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  /** Password field: adds the show/hide eye. */
  secure?: boolean;
  autoComplete?: ComponentProps<typeof TextInput>['autoComplete'];
  keyboardType?: ComponentProps<typeof TextInput>['keyboardType'];
  autoCapitalize?: ComponentProps<typeof TextInput>['autoCapitalize'];
  returnKeyType?: ComponentProps<typeof TextInput>['returnKeyType'];
  onSubmitEditing?: () => void;
};

/**
 * One input of the sign-in / sign-up forms: a coloured icon tile, a small label over the value, and a ring in the
 * tile's colour while focused.
 */
export function AuthField({ icon, tint, label, value, onChangeText, placeholder, secure, autoComplete, keyboardType, autoCapitalize = 'none', returnKeyType, onSubmitEditing }: Props) {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <View style={[styles.ring, focused && { borderColor: tint[0] }]}>
      <View style={[styles.wrap, focused && { borderColor: tint[1], borderWidth: 2 }]}>
        <View style={[styles.tile, { backgroundColor: tint[0] }]}>
          <Ionicons name={icon} size={20} color={tint[1]} />
        </View>
        <View style={styles.texts}>
          <Text style={styles.label} maxFontSizeMultiplier={1.2}>
            {label}
          </Text>
          <TextInput
            style={styles.input}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor="#B4B2BA"
            secureTextEntry={secure && !shown}
            autoCapitalize={autoCapitalize}
            autoCorrect={false}
            autoComplete={autoComplete}
            keyboardType={keyboardType}
            returnKeyType={returnKeyType}
            onSubmitEditing={onSubmitEditing}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityLabel={label}
            maxFontSizeMultiplier={1.2}
          />
        </View>
        {secure ? (
          <Pressable onPress={() => setShown((v) => !v)} hitSlop={10} style={styles.eye} accessibilityRole="button">
            <Ionicons name={shown ? 'eye-off-outline' : 'eye-outline'} size={21} color="#8A8A90" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderRadius: 22, borderWidth: 4, borderColor: 'transparent', margin: -4 },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 60,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#ECEAF0',
    backgroundColor: '#FFFFFF',
    paddingLeft: 9,
    paddingRight: 14,
  },
  tile: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, justifyContent: 'center' },
  label: { fontFamily: fonts.bodyRegular, fontSize: 11.5, color: '#8A8A90' },
  input: { fontFamily: fonts.bodyMedium, fontSize: 15, color: '#111111', paddingVertical: 0, height: 24 },
  eye: { height: '100%', justifyContent: 'center' },
});
