import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { colors, size } from '@/constants/theme';
import { ORDEM_TIPOS, TIPOS_CUIDADO } from '@/constants/tipos-cuidado';

/** Legenda das cores do calendário. */
export function LegendaCuidados() {
  return (
    <View style={styles.legenda}>
      {ORDEM_TIPOS.map((tipo) => (
        <View key={tipo} style={styles.item}>
          <View style={[styles.ponto, { backgroundColor: TIPOS_CUIDADO[tipo].cor }]} />
          <ThemedText type="small" themeColor="textSecondary">
            {TIPOS_CUIDADO[tipo].label}
          </ThemedText>
        </View>
      ))}
      <View style={styles.item}>
        <View style={styles.atrasado} />
        <ThemedText type="small" themeColor="textSecondary">
          Atrasado
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: size.md, rowGap: size.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: size.xs + 2 },
  ponto: { width: 10, height: 10, borderRadius: 5 },
  atrasado: {
    width: 12,
    height: 12,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerBackground,
  },
});