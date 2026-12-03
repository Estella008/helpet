import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { CalendarioMes } from '@/components/ui/calendario-mes';
import { EventoCard } from '@/components/ui/evento-card';
import { LegendaCuidados } from '@/components/ui/legenda-cuidados';
import { colors, fonts, size } from '@/constants/theme';
import { dataPorExtenso, hojeISO, type ItemAgenda } from '@/utils/agenda';
import { agruparPorDia, mesDe, somarMes, type MesVisivel } from '@/utils/calendario';

type Props = {
  itens: ItemAgenda[];
  nomesPets: Record<number, string>;
  carregando: boolean;
  erro: boolean;
  onTentarNovamente: () => void;
  onSelecionar: (item: ItemAgenda) => void;
  /** Abre o cadastro com a data do dia selecionado. */
  onAgendar: (dataISO: string) => void;
};

export function AgendaCalendario({
  itens,
  nomesPets,
  carregando,
  erro,
  onTentarNovamente,
  onSelecionar,
  onAgendar,
}: Props) {
  const hoje = hojeISO();
  const [mes, setMes] = useState<MesVisivel>(() => mesDe(hoje));
  const [selecionado, setSelecionado] = useState(hoje);

  const itensPorDia = useMemo(() => agruparPorDia(itens), [itens]);
  const itensDoDia = useMemo(
    () => [...(itensPorDia[selecionado] ?? [])].sort((a, b) => (a.hora ?? '').localeCompare(b.hora ?? '')),
    [itensPorDia, selecionado],
  );

  if (carregando && itens.length === 0) {
    return <ActivityIndicator color={colors.primary} style={styles.loading} />;
  }

  if (erro) {
    return (
      <View style={styles.mensagem}>
        <ThemedText type="small" themeColor="textSecondary">
          Não foi possível carregar a agenda.
        </ThemedText>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onTentarNovamente}>
          <ThemedText type="linkPrimary">Tentar novamente</ThemedText>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CalendarioMes
        mes={mes}
        itensPorDia={itensPorDia}
        hoje={hoje}
        selecionado={selecionado}
        onSelecionar={setSelecionado}
        onMudarMes={(delta) => setMes((atual) => somarMes(atual, delta))}
      />

      <LegendaCuidados />

      <View style={styles.dia}>
        <ThemedText accessibilityRole="header" style={styles.tituloDia}>
          {dataPorExtenso(selecionado)}
        </ThemedText>

        {itensDoDia.length === 0 ? (
          <View style={styles.vazio}>
            <ThemedText type="small" themeColor="textSecondary">
              Nenhum cuidado neste dia.
            </ThemedText>
            {selecionado >= hoje ? (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => onAgendar(selecionado)}>
                <ThemedText type="linkPrimary">Agendar neste dia</ThemedText>
              </Pressable>
            ) : null}
          </View>
        ) : (
          itensDoDia.map((item) => (
            <EventoCard
              key={item.chave}
              item={item}
              nomePet={nomesPets[item.animal]}
              onPress={() => onSelecionar(item)}
            />
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: size.lg },
  loading: { marginTop: size.xxl },
  mensagem: { alignItems: 'center', gap: size.md, paddingVertical: size.xxl },
  dia: { gap: size.sm },
  tituloDia: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: fonts.bold,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.textSecondary,
  },
  vazio: {
    alignItems: 'center',
    gap: size.sm,
    padding: size.lg,
    borderRadius: size.radiusLg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
});