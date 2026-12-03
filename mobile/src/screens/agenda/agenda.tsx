import { useCallback, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AgendaCalendario } from '@/components/ui/agenda-calendario';
import { AgendaList } from '@/components/ui/agenda-list';
import { Chip } from '@/components/ui/chip';
import { FloatingButton } from '@/components/ui/floating-button';
import { IconButton } from '@/components/ui/icon-button';
import { ScreenHeader } from '@/components/ui/screen-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { colors, MaxContentWidth, size } from '@/constants/theme';
import { VACINAS_RECOMENDADAS } from '@/constants/vacinas-recomendadas';
import { useAuth } from '@/context/AuthContext';
import { listarEventos, listarVacinasDaAgenda, marcarComoRealizado } from '@/services/agenda';
import { listarAnimais, type Animal } from '@/services/animais';
import { ApiError } from '@/services/api';
import {
  listarSituacoesVacinais,
  type SituacaoVacinal,
} from '@/services/situacoes-vacinais';
import {
  agruparHistorico,
  agruparProximos,
  estaAtrasado,
  eventoParaItem,
  vacinasParaItens,
  type ItemAgenda,
} from '@/utils/agenda';
import { avisarEmBreve } from '@/utils/em-breve';

type Aba = 'proximos' | 'historico';

const ABAS: { label: string; value: Aba }[] = [
  { label: 'Próximos', value: 'proximos' },
  { label: 'Histórico', value: 'historico' },
];

// Usa os mesmos nomes exibidos no cadastro de vacinação.
const NOMES_VACINAS = [
  ...VACINAS_RECOMENDADAS.cachorro,
  ...VACINAS_RECOMENDADAS.gato,
];

function nomeDaVacina(codigo: string): string {
  return (
    NOMES_VACINAS.find((vacina) => vacina.codigo === codigo)?.nome ??
    codigo.replace(/_/g, ' ')
  );
}

export default function AgendaScreen() {
  const { sair } = useAuth();

  // Compromissos e doses que já possuem datas.
  const [animais, setAnimais] = useState<Animal[]>([]);
  const [itens, setItens] = useState<ItemAgenda[]>([]);
  // Pendências de vacinação: ainda não precisam ter uma data definida.
  const [pendenciasVacinais, setPendenciasVacinais] = useState<SituacaoVacinal[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);
  const [erroPendencias, setErroPendencias] = useState(false);

  const [aba, setAba] = useState<Aba>('proximos');
  const [petSelecionado, setPetSelecionado] = useState<number | null>(null);
  const [pendenciasAbertas, setPendenciasAbertas] = useState(false);
  const [modo, setModo] = useState<'lista' | 'calendario'>('lista');

  const carregarDados = useCallback(async () => {
    setCarregando(true);
    setErro(false);
    setErroPendencias(false);

    try {
      // Mantém as consultas da agenda que já existiam.
      const [listaAnimais, eventos, vacinas] = await Promise.all([
        listarAnimais(),
        listarEventos(),
        listarVacinasDaAgenda(),
      ]);

      const itensEventos = eventos
        .filter((evento) => evento.status !== 'cancelado')
        .map(eventoParaItem);
      const { proximas, aplicadas } = vacinasParaItens(vacinas);

      setAnimais(listaAnimais);
      setItens([...itensEventos, ...proximas, ...aplicadas]);

      // Consulta as mesmas pendências que alimentam o cartão da tela inicial.
      // allSettled permite mostrar os resultados disponíveis mesmo se um pet falhar.
      const resultados = await Promise.allSettled(
        listaAnimais.map((animal) => listarSituacoesVacinais(animal.id)),
      );

      const pendencias = resultados.flatMap((resultado) =>
        resultado.status === 'fulfilled'
          ? resultado.value.filter(
              (situacao) =>
                situacao.agendamento_pendente &&
                situacao.situacao !== 'tomou',
            )
          : [],
      );

      setPendenciasVacinais(pendencias);
      setErroPendencias(
        resultados.some((resultado) => resultado.status === 'rejected'),
      );
    } catch (e) {
      console.log('Erro ao carregar a Agenda:', e);

      if (e instanceof ApiError && e.status === 401) {
        await sair();
        return;
      }
      setErro(true);
    } finally {
      setCarregando(false);
    }
  }, [sair]);

  // Recarrega quando a pessoa volta para a Agenda.
  useFocusEffect(
    useCallback(() => {
      void carregarDados();
    }, [carregarDados]),
  );

  const nomesPets = useMemo(
    () => Object.fromEntries(animais.map((animal) => [animal.id, animal.nome])),
    [animais],
  );

  // Filtro de pets vale para os compromissos e também para as pendências.
  const pendenciasDoPet = useMemo(
    () =>
      petSelecionado === null
        ? pendenciasVacinais
        : pendenciasVacinais.filter(
            (situacao) => situacao.animal === petSelecionado,
          ),
    [pendenciasVacinais, petSelecionado],
  );

   const itensDoPet = useMemo(
    () => (petSelecionado ? itens.filter((item) => item.animal === petSelecionado) : itens),
    [itens, petSelecionado],
  );

  const { grupos, atrasados } = useMemo(() => {
    if (aba === 'historico') {
      return { grupos: agruparHistorico(itensDoPet), atrasados: [] };
    }
    return {
      grupos: agruparProximos(itensDoPet),
      atrasados: itensDoPet.filter((item) => estaAtrasado(item)),
    };
  }, [itensDoPet, aba]);

  const abrirNovoCuidado = () =>
    router.push({
      pathname: '/agenda/novo-cuidado',
      params: petSelecionado ? { animalId: String(petSelecionado) } : {},
    });

    const agendarNoDia = (data: string) =>
    router.push({
      pathname: '/agenda/novo-cuidado',
      params: petSelecionado ? { animalId: String(petSelecionado), data } : { data },
    });

    const abrirFichaPet = (animalId: number) =>
    router.push({
      pathname: '/pet/[id]',
      params: { id: String(animalId) },
    });

    // Uma nova dose é registrada como uma nova aplicação, na tela de vacina.
  const registrarDoseVacina = (item: ItemAgenda) =>
    router.push({ pathname: '/cadastro-vacina', params: { animalId: String(item.animal) } });

  
    function abrirDetalhe(item: ItemAgenda) {
    if (item.origem === 'evento') {
      router.push({ pathname: '/agenda/[id]', params: { id: String(item.id) } });
    } else if (item.status === 'agendado') {
      registrarDoseVacina(item);
    } else {
      avisarEmBreve('Detalhe da vacina');
    }
  }
  
  function resolverAtrasado(item: ItemAgenda) {
    if (item.origem === 'vacina') {
      registrarDoseVacina(item);
      return;
    }
    Alert.alert('Marcar como realizado?', item.titulo, [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Confirmar',
        onPress: async () => {
          try {
            await marcarComoRealizado(item.id);
            carregarDados();
          } catch (e) {
            console.log('Erro ao marcar como realizado:', e);
            Alert.alert('Erro', 'Não foi possível atualizar o cuidado.');
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          titulo="Agenda"
          subtitulo="Cuidados dos seus pets"
          direita={
            <IconButton
              icone={modo === 'lista' ? 'calendar-outline' : 'list-outline'}
              accessibilityLabel={modo === 'lista' ? 'Ver em calendário' : 'Ver em lista'}
              onPress={() => setModo((atual) => (atual === 'lista' ? 'calendario' : 'lista'))}
            />
          }
        />

        {animais.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            <Chip
              label="Todos"
              selecionado={petSelecionado === null}
              onPress={() => setPetSelecionado(null)}
            />
            {animais.map((animal) => (
              <Chip
                key={animal.id}
                label={animal.nome}
                selecionado={petSelecionado === animal.id}
                onPress={() => setPetSelecionado(animal.id)}
                inicio={
                  <View style={styles.patinha}>
                    <Ionicons name="paw" size={13} color={colors.primary} />
                  </View>
                }
              />
            ))}
          </ScrollView>
        ) : null}

                {modo === 'calendario' ? (
          <AgendaCalendario
            itens={itensDoPet}
            nomesPets={nomesPets}
            carregando={carregando}
            erro={erro}
            onTentarNovamente={carregarDados}
            onSelecionar={abrirDetalhe}
            onAgendar={agendarNoDia}
          />
        ) : (
          <>
          <SegmentedControl opcoes={ABAS} valor={aba} onChange={setAba} />

        {/* Pendências sem data ficam em um bloco discreto e expansível. */}
        {aba === 'proximos' && !carregando && !erro && (
          <View style={styles.areaPendencias}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Vacinas pendentes, ${pendenciasDoPet.length}. ${pendenciasAbertas ? 'Ocultar' : 'Mostrar'} pendências`}
              accessibilityState={{ expanded: pendenciasAbertas }}
              onPress={() => setPendenciasAbertas((abertas) => !abertas)}
              style={styles.cabecalhoRetratil}
            >
              <View style={styles.linhaResumo}>
                <Ionicons name="medical-outline" size={20} color={colors.primary} />
                <ThemedText style={styles.tituloResumo}>
                  Vacinas pendentes ({pendenciasDoPet.length})
                </ThemedText>
              </View>
              <Ionicons
                name={pendenciasAbertas ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={colors.primary}
              />
            </Pressable>

            {pendenciasAbertas && (
              <View style={styles.conteudoPendencias}>
                <ThemedText style={styles.explicacao}>
                  Vacinas sem aplicação confirmada. O tutor pode agendar a vacinação;
                  a pendência só será concluída quando a aplicação for registrada.
                </ThemedText>

                {erroPendencias && (
                  <ThemedText style={styles.avisoErro}>
                    Não foi possível carregar todas as pendências.
                  </ThemedText>
                )}

                {pendenciasDoPet.length === 0 && !erroPendencias && (
                  <ThemedText style={styles.explicacao}>
                    Nenhuma vacina pendente para os pets selecionados.
                  </ThemedText>
                )}

                {pendenciasDoPet.map((pendencia) => (
                  <Pressable
                    key={pendencia.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Ver ficha de ${nomesPets[pendencia.animal] ?? 'pet'}`}
                    onPress={() => abrirFichaPet(pendencia.animal)}
                    style={styles.cartaoPendencia}
                  >
                    <ThemedText style={styles.nomePet}>
                      {nomesPets[pendencia.animal] ?? 'Pet'}
                    </ThemedText>
                    <ThemedText style={styles.nomeVacina}>
                      Agendar vacinação: {nomeDaVacina(pendencia.codigo)}
                    </ThemedText>
                    <ThemedText style={styles.situacaoVacina}>
                      {pendencia.situacao === 'nao_sei'
                        ? 'Histórico vacinal desconhecido'
                        : 'Vacina não tomada'}
                    </ThemedText>
                    <View style={styles.linhaAcao}>
                      <ThemedText style={styles.acao}>Ver ficha do pet</ThemedText>
                      <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Mantém os eventos e o histórico já implementados pela equipe. */}
        <AgendaList
          grupos={grupos}
          atrasados={atrasados}
          nomesPets={nomesPets}
          carregando={carregando}
          erro={erro}
          onTentarNovamente={carregarDados}
          onSelecionar={abrirDetalhe}
          onResolverAtrasado={resolverAtrasado}
          mensagemVazia={
            aba === 'proximos'
              ? 'Nenhum cuidado agendado por aqui.'
              : 'Os cuidados realizados aparecem aqui.'
          }
          vazio={
            aba === 'proximos'
              ? { titulo: 'Agendar um cuidado', onPress: abrirNovoCuidado }
              : undefined
          }
        />
                </>
        )}
      </ScrollView>

      <FloatingButton
        accessibilityLabel="Novo cuidado"
        onPress={abrirNovoCuidado}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: size.lg,
    padding: size.xl,
    paddingBottom: size.xl + 56 + size.lg,
  },
  chips: {
    gap: size.sm,
  },
  patinha: {
    width: 26,
    height: 26,
    borderRadius: size.radiusPill,
    backgroundColor: colors.backgroundSelected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  areaPendencias: {
    gap: size.sm,
  },
  cabecalhoRetratil: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: size.radiusLg,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingVertical: size.md,
    paddingHorizontal: size.lg,
  },
  linhaResumo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: size.sm,
  },
  tituloResumo: {
    fontWeight: '600',
  },
  conteudoPendencias: {
    gap: size.sm,
  },
  explicacao: {
    opacity: 0.75,
  },
  avisoErro: {
    opacity: 0.8,
  },
  cartaoPendencia: {
    backgroundColor: colors.surface,
    borderRadius: size.radiusLg,
    borderWidth: 1,
    borderColor: colors.primary,
    padding: size.lg,
    gap: size.sm,
  },
  nomePet: {
    fontWeight: '700',
    fontSize: 16,
  },
  nomeVacina: {
    fontWeight: '500',
  },
  situacaoVacina: {
    opacity: 0.7,
  },
  linhaAcao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-end',
  },
  acao: {
    color: colors.primary,
    fontWeight: '600',
  },
});
