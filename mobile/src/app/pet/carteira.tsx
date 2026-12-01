import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { colors, MaxContentWidth, size } from '@/constants/theme';
import { VACINAS_RECOMENDADAS } from '@/constants/vacinas-recomendadas';
import { buscarAnimal, type Animal } from '@/services/animais';
import { listarVacinas, type VacinaAplicada, type FrequenciaVacina } from '@/services/vacinas';
import {
  listarSituacoesVacinais,
  type SituacaoVacinal,
} from '@/services/situacoes-vacinais';

const FREQUENCIAS: Record<FrequenciaVacina, string> = {
  unica: 'Dose única',
  anual: 'Anual',
  serie_unica: 'Várias doses, sem repetição',
  serie_anual: 'Várias doses, repetição anual',
  personalizada: 'Personalizada',
};

const NOMES_VACINAS = [
  ...VACINAS_RECOMENDADAS.cachorro,
  ...VACINAS_RECOMENDADAS.gato,
];

function nomeDaVacina(codigo: string) {
  return NOMES_VACINAS.find((item) => item.codigo === codigo)?.nome
    ?? codigo.replace(/_/g, ' ');
}

function formatarData(valor: string | null | undefined) {
  if (!valor) return 'Não definida';
  const partes = valor.split('-');
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : valor;
}

export default function CarteiraVacinacaoScreen() {
  const { animalId } = useLocalSearchParams<{ animalId?: string }>();
  const id = Number(animalId);
  const idValido = Number.isInteger(id) && id > 0;

  const [animal, setAnimal] = useState<Animal | null>(null);
  const [vacinas, setVacinas] = useState<VacinaAplicada[]>([]);
  const [pendencias, setPendencias] = useState<SituacaoVacinal[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      setCarregando(true);
      setErro(false);

      if (!idValido) {
        setErro(true);
        setCarregando(false);
        return () => { ativo = false; };
      }

      Promise.all([
        buscarAnimal(id),
        listarVacinas(id),
        listarSituacoesVacinais(id),
      ])
        .then(([dadosAnimal, registros, situacoes]) => {
          if (!ativo) return;
          setAnimal(dadosAnimal);
          setVacinas(registros);
          setPendencias(situacoes.filter((item) =>
            item.agendamento_pendente && item.situacao !== 'tomou',
          ));
        })
        .catch((error) => {
          console.log('Erro ao carregar carteira de vacinação:', error);
          if (ativo) setErro(true);
        })
        .finally(() => {
          if (ativo) setCarregando(false);
        });

      return () => { ativo = false; };
    }, [id, idValido]),
  );

  const adicionarVacina = () => {
    if (!animal) return;
    router.push({
      pathname: '/cadastro-vacina',
      params: { animalId: String(animal.id) },
    });
  };

  const editarVacina = (vacina: VacinaAplicada) => {
    if (!animal) return;
    router.push({
      pathname: '/cadastro-vacina',
      params: {
        animalId: String(animal.id),
        vacinaId: String(vacina.id),
      },
    });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.conteudo}>
        <Pressable onPress={() => router.back()} style={styles.voltar} accessibilityRole="button">
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
          <ThemedText style={styles.link}>Voltar</ThemedText>
        </Pressable>

        <ThemedText type="title">Carteira de vacinação</ThemedText>

        {carregando ? (
          <ActivityIndicator color={colors.primary} />
        ) : erro || !animal ? (
          <View style={styles.caixa}>
            <ThemedText>Não foi possível carregar a carteira de vacinação.</ThemedText>
          </View>
        ) : (
          <>
            {/* Identificação do animal: a foto faz parte da carteira. */}
            <View style={styles.identificacao}>
              {animal.foto ? (
                <Image source={{ uri: animal.foto }} style={styles.foto} />
              ) : (
                <View style={styles.fotoVazia}>
                  <Ionicons name="paw" size={38} color={colors.primary} />
                </View>
              )}
              <View style={styles.identificacaoTexto}>
                <ThemedText type="subtitle">{animal.nome}</ThemedText>
                <ThemedText>
                  {animal.especie === 'cachorro' ? 'Cachorro' : 'Gato'}
                  {animal.raca ? ` • ${animal.raca}` : ''}
                </ThemedText>
                {animal.data_nascimento && (
                  <ThemedText>Nascimento: {formatarData(animal.data_nascimento)}</ThemedText>
                )}
              </View>
            </View>

            <View style={styles.cabecalhoSecao}>
              <ThemedText type="subtitle">Vacinas registradas ({vacinas.length})</ThemedText>
              <Pressable
                onPress={adicionarVacina}
                style={styles.linkComIcone}
                accessibilityRole="button"
                accessibilityLabel="Adicionar vacina"
              >
                <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
                <ThemedText style={styles.link}>Adicionar</ThemedText>
              </Pressable>
            </View>

            {vacinas.length === 0 ? (
              <View style={styles.caixa}>
                <ThemedText>Nenhuma aplicação registrada para este pet.</ThemedText>
              </View>
            ) : (
              vacinas.map((vacina) => (
                <View key={vacina.id} style={styles.cartao}>
                  <View style={styles.linhaTitulo}>
                    <View style={styles.tituloVacina}>
                      <Ionicons name="medical-outline" size={21} color={colors.primary} />
                      <ThemedText style={styles.nomeVacina}>{vacina.nome}</ThemedText>
                    </View>
                    <Pressable
                      onPress={() => editarVacina(vacina)}
                      accessibilityRole="button"
                      accessibilityLabel={`Editar vacina ${vacina.nome}`}
                    >
                      <Ionicons name="pencil-outline" size={23} color={colors.primary} />
                    </Pressable>
                  </View>
                  <ThemedText>Aplicação: {formatarData(vacina.data_aplicacao)}</ThemedText>
                  <ThemedText>Laboratório: {vacina.laboratorio || 'Não informado'}</ThemedText>
                  <ThemedText>Frequência: {FREQUENCIAS[vacina.frequencia]}</ThemedText>
                  {(vacina.frequencia === 'serie_unica' ||
                    vacina.frequencia === 'serie_anual' ||
                    vacina.frequencia === 'personalizada') && (
                    <ThemedText>
                      Dose: {vacina.numero_dose}{vacina.total_doses ? ` de ${vacina.total_doses}` : ''}
                    </ThemedText>
                  )}
                  {!!vacina.proxima_dose && (
                    <ThemedText>Próxima dose: {formatarData(vacina.proxima_dose)}</ThemedText>
                  )}
                  {!!vacina.observacoes && (
                    <ThemedText>Observações: {vacina.observacoes}</ThemedText>
                  )}
                </View>
              ))
            )}

            <View style={styles.cabecalhoSecao}>
              <ThemedText type="subtitle">Vacinas pendentes ({pendencias.length})</ThemedText>
            </View>
            {pendencias.length === 0 ? (
              <View style={styles.caixa}>
                <ThemedText>Nenhuma pendência de vacinação registrada.</ThemedText>
              </View>
            ) : (
              pendencias.map((pendencia) => (
                <View key={pendencia.id} style={styles.pendencia}>
                  <ThemedText style={styles.nomeVacina}>{nomeDaVacina(pendencia.codigo)}</ThemedText>
                  <ThemedText>
                    {pendencia.situacao === 'nao_sei' ? 'Histórico desconhecido' : 'Não tomou'}
                  </ThemedText>
                  <ThemedText style={styles.textoSecundario}>Pendente até registrar a aplicação.</ThemedText>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  conteudo: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: size.xl,
    paddingBottom: size.xxxl,
    gap: size.lg,
  },
  voltar: { flexDirection: 'row', alignItems: 'center', gap: size.xs, alignSelf: 'flex-start' },
  link: { color: colors.primary, fontWeight: '600' },
  identificacao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size.md,
    padding: size.lg,
    backgroundColor: colors.surface,
    borderRadius: size.radiusLg,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  foto: { width: 92, height: 92, borderRadius: 46 },
  fotoVazia: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identificacaoTexto: { flex: 1, gap: size.xs },
  cabecalhoSecao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: size.sm },
  linkComIcone: { flexDirection: 'row', alignItems: 'center', gap: size.xs },
  caixa: { padding: size.lg, backgroundColor: colors.surface, borderRadius: size.radiusLg },
  cartao: {
    padding: size.lg,
    gap: size.sm,
    backgroundColor: colors.surface,
    borderRadius: size.radiusLg,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  linhaTitulo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: size.sm },
  tituloVacina: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: size.sm },
  nomeVacina: { fontWeight: '600' },
  pendencia: {
    padding: size.lg,
    gap: size.xs,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: size.radiusLg,
    backgroundColor: colors.surface,
  },
  textoSecundario: { opacity: 0.7 },
});
