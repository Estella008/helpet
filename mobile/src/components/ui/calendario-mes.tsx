import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { IconButton } from '@/components/ui/icon-button';
import { colors, fonts, size } from '@/constants/theme';
import { TIPOS_CUIDADO, type TipoCuidado } from '@/constants/tipos-cuidado';
import { estaAtrasado, type ItemAgenda } from '@/utils/agenda';
import { celulasDoMes, NOMES_MESES, type MesVisivel } from '@/utils/calendario';

const DIAS_SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const MAX_PONTOS = 4;

type Props = {
  mes: MesVisivel;
  itensPorDia: Record<string, ItemAgenda[]>;
  hoje: string;
  selecionado: string;
  onSelecionar: (dataISO: string) => void;
  onMudarMes: (delta: number) => void;
};

export function CalendarioMes({ mes, itensPorDia, hoje, selecionado, onSelecionar, onMudarMes }: Props) {
  const celulas = celulasDoMes(mes);

  return (
    <View style={styles.cartao}>
      <View style={styles.cabecalho}>
        <IconButton
          icone="chevron-back"
          accessibilityLabel="Mês anterior"
          variante="simples"
          onPress={() => onMudarMes(-1)}
        />
        <ThemedText accessibilityRole="header" style={styles.tituloMes}>
          {NOMES_MESES[mes.mes]} {mes.ano}
        </ThemedText>
        <IconButton
          icone="chevron-forward"
          accessibilityLabel="Próximo mês"
          variante="simples"
          onPress={() => onMudarMes(1)}
        />
      </View>

      <View style={styles.linha}>
        {DIAS_SEMANA.map((dia, indice) => (
          <ThemedText key={indice} style={styles.diaSemana} importantForAccessibility="no">
            {dia}
          </ThemedText>
        ))}
      </View>

      <View style={styles.grade}>
        {celulas.map((data, indice) => {
          if (!data) return <View key={`vazio-${indice}`} style={styles.celula} />;

          const itens = itensPorDia[data] ?? [];
          const tipos = [...new Set(itens.map((item) => item.tipo))].slice(0, MAX_PONTOS) as TipoCuidado[];
          const temAtraso = itens.some((item) => estaAtrasado(item, hoje));
          const ehSelecionado = data === selecionado;
          const ehHoje = data === hoje;
          const dia = Number(data.slice(8));

          return (
            <Pressable
              key={data}
              accessibilityRole="button"
              accessibilityState={{ selected: ehSelecionado }}
              accessibilityLabel={`${dia} de ${NOMES_MESES[mes.mes].toLowerCase()}, ${itens.length} ${itens.length === 1 ? 'cuidado' : 'cuidados'}${temAtraso ? ', com atraso' : ''}`}
              onPress={() => onSelecionar(data)}
              style={styles.celula}>
              <View
                style={[
                  styles.dia,
                  temAtraso && styles.diaAtrasado,
                  ehHoje && styles.diaHoje,
                  ehSelecionado && styles.diaSelecionado,
                ]}>
                <ThemedText
                  style={[
                    styles.numero,
                    data < hoje && styles.numeroPassado,
                    (ehHoje || ehSelecionado) && styles.numeroDestaque,
                    ehSelecionado && styles.numeroSelecionado,
                  ]}>
                  {dia}
                </ThemedText>
                <View style={styles.pontos}>
                  {tipos.map((tipo) => (
                    <View
                      key={tipo}
                      style={[
                        styles.ponto,
                        { backgroundColor: ehSelecionado ? colors.white : TIPOS_CUIDADO[tipo].cor },
                      ]}
                    />
                  ))}
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: {
    padding: size.sm,
    borderRadius: size.radiusLg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tituloMes: { fontSize: size.textMd, fontWeight: fonts.bold },
  linha: { flexDirection: 'row', marginTop: size.xs },
  diaSemana: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: size.textXs,
    fontWeight: fonts.semibold,
    color: colors.textSecondary,
  },
  grade: { flexDirection: 'row', flexWrap: 'wrap', marginTop: size.xs },
  celula: { width: `${100 / 7}%`, padding: 2 },
  dia: {
    height: 46,
    borderRadius: size.radiusMd,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  diaAtrasado: { backgroundColor: colors.dangerBackground, borderColor: colors.dangerBorder },
  diaHoje: { borderColor: colors.primary },
  diaSelecionado: { backgroundColor: colors.primary, borderColor: colors.primary },
  numero: { fontSize: size.textMd, lineHeight: 18, fontWeight: fonts.medium, color: colors.text },
  numeroPassado: { color: colors.textSecondary },
  numeroDestaque: { fontWeight: fonts.bold },
  numeroSelecionado: { color: colors.white },
  pontos: { flexDirection: 'row', gap: 3, height: 6 },
  ponto: { width: 6, height: 6, borderRadius: 3 },
});