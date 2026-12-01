
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { colors, size } from '@/constants/theme';
import {
  VACINAS_RECOMENDADAS,
  type EspecieVacina,
} from '@/constants/vacinas-recomendadas';

export type SituacaoVacina = 'tomou' | 'nao_tomou' | 'nao_sei';

type Props = {
  especie: EspecieVacina;
  respostas: Record<string, SituacaoVacina>;
  onResponder: (codigo: string, situacao: SituacaoVacina) => void;
};

const OPCOES: { valor: SituacaoVacina; texto: string }[] = [
  { valor: 'tomou', texto: 'Tomou' },
  { valor: 'nao_tomou', texto: 'Não tomou' },
  { valor: 'nao_sei', texto: 'Não sei' },
];

export function VacinasSugeridas({
  especie,
  respostas,
  onResponder,
}: Props) {
  const vacinas = VACINAS_RECOMENDADAS[especie];

  return (
    <View style={styles.container}>
      <ThemedText type="subtitle">
        Vacinas sugeridas
      </ThemedText>

      <ThemedText>
        Informe a situação de cada vacina.
      </ThemedText>

      {vacinas.map((vacina) => (
        <View key={vacina.codigo} style={styles.cartao}>
          <ThemedText style={styles.nome}>
            {vacina.nome}
          </ThemedText>

          <ThemedText>{vacina.descricao}</ThemedText>

          <View style={styles.opcoes}>
            {OPCOES.map((opcao) => {
              const selecionada =
                respostas[vacina.codigo] === opcao.valor;

              return (
                <Pressable
                  key={opcao.valor}
                  style={[
                    styles.botao,
                    selecionada && styles.selecionado,
                  ]}
                  onPress={() =>
                    onResponder(vacina.codigo, opcao.valor)
                  }
                >
                  <ThemedText>
                    {opcao.texto}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          {vacina.apenasHistorico && (
            <ThemedText style={styles.aviso}>
              Apenas para registro do histórico.
              Não gera tarefa de agendamento.
            </ThemedText>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: size.md,
  },
  cartao: {
    padding: size.lg,
    backgroundColor: colors.surface,
    borderRadius: size.radiusLg,
    gap: size.md,
  },
  nome: {
    fontWeight: '700',
    fontSize: 16,
  },
  opcoes: {
    flexDirection: 'row',
    gap: 6,
  },
  botao: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: '#BDBDBD',
    borderRadius: 8,
    alignItems: 'center',
  },
  selecionado: {
    borderColor: colors.primary,
    backgroundColor: '#DCEFE8',
    borderWidth: 2,
  },
  aviso: {
    fontSize: 12,
    opacity: 0.7,
  },
});
