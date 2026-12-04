import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { colors, fonts, size } from '@/constants/theme';

type Props = {
  icone: keyof typeof Ionicons.glyphMap;
  rotulo: string;
  valor: string;
  /** Desenha o divisor acima da linha. Use false na primeira linha do grupo. */
  divisor?: boolean;
};

export function InfoRow({ icone, rotulo, valor, divisor = true }: Props) {
  return (
    <View
      accessible
      accessibilityLabel={`${rotulo}: ${valor}`}
      style={[styles.linha, divisor && styles.divisor]}>
      <View style={styles.icone}>
        <Ionicons name={icone} size={18} color={colors.primary} />
      </View>
      <View style={styles.textos}>
        <ThemedText type="small" themeColor="textSecondary">
          {rotulo}
        </ThemedText>
        <ThemedText style={styles.valor}>{valor}</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size.md,
    paddingVertical: size.md,
    paddingHorizontal: size.lg,
  },
  divisor: { borderTopWidth: 1, borderTopColor: colors.divider },
  icone: {
    width: 36,
    height: 36,
    borderRadius: size.radiusSm,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textos: { flex: 1 },
  valor: { fontSize: size.textMd, fontWeight: fonts.medium },
});