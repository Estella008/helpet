import { Pressable, StyleSheet, type PressableProps } from 'react-native';
 
import { ThemedText } from '@/components/themed-text';
import { colors, fonts, size } from '@/constants/theme';
 
type Props = Omit<PressableProps, 'children'> & {
  title: string;
  /** 'perigo': ações destrutivas, como cancelar ou excluir. */
  variante?: 'primario' | 'perigo';
};
 
export function PrimaryButton({ title, disabled, style, variante = 'primario', ...rest }: Props) {
  const perigo = variante === 'perigo';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={(state) => [
        styles.button,
        perigo && styles.perigo,
        state.pressed && (perigo ? styles.perigoPressed : styles.pressed),
        disabled && styles.disabled,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      <ThemedText style={[styles.label, perigo && styles.perigoLabel]}>{title}</ThemedText>
    </Pressable>
  );
}
 
const styles = StyleSheet.create({
  button: {
    height: size.buttonHeight,
    borderRadius: size.radiusLg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.primaryDark },
  disabled: { opacity: 0.5 },
  label: { color: colors.white, fontWeight: fonts.bold, fontSize: size.textMd },
    perigo: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  perigoPressed: { backgroundColor: colors.dangerBackground },
  perigoLabel: { color: colors.danger },
});