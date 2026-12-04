import { Pressable, StyleSheet, View } from 'react-native';
 
import { ThemedText } from '@/components/themed-text';
import { FormField } from '@/components/ui/form-field';
import { colors, fonts, size } from '@/constants/theme';
 
type Option<T extends string> = { label: string; value: T };
 
type Props<T extends string> = {
  label: string;
  options: Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
  flex?: boolean;
  /**
   * 'row' (padrão): opções lado a lado — bom para 2 ou 3 opções curtas.
   * 'column': opções empilhadas — use quando houver muitas opções
   * ou textos longos, para o texto não ficar espremido/cortado.
   */
  direction?: 'row' | 'column';
};

/** Grupo de botões de escolha única: Macho/Fêmea, Sim/Não, Pequeno/Médio/Grande, Espécie. */
export function ChoiceGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  flex,
  direction = 'row',
}: Props<T>) {
  const vertical = direction === 'column';
  return (
    <FormField label={label} flex={flex}>
      <View style={vertical ? styles.column : styles.row}>
        {options.map((opt) => {
          const selected = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(opt.value)}
              style={[
                styles.choice,
                vertical && styles.choiceVertical,
                selected && styles.choiceSelected,
              ]}>
              <ThemedText
                style={[styles.text, selected && styles.textSelected]}
                numberOfLines={vertical ? undefined : 1}
                adjustsFontSizeToFit={!vertical}>
                {opt.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </FormField>
  );
}
 
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: size.sm },
  choice: {
    flex: 1,
    height: size.choiceHeight,
    borderRadius: size.radiusLg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  column: { flexDirection: 'column', gap: size.sm },
  // No modo vertical, o botão ocupa a largura toda e cresce se o texto quebrar linha.
  choiceVertical: {
    flex: 0,
    height: undefined,
    minHeight: size.choiceHeight,
    paddingHorizontal: size.md,
    paddingVertical: size.sm,
  },
  choiceSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  text: { fontSize: size.textSm, fontWeight: fonts.semibold, color: colors.text },
  textSelected: { color: colors.white },
});