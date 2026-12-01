import { useCallback, useEffect, useMemo, useState } from 'react';
import { PanResponder, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { HomeHeader } from '@/components/ui/home-header';
import { NoticeCard } from '@/components/ui/notice-card';
import { PetList } from '@/components/ui/pet-list';
import { SideMenu } from '@/components/ui/side-menu';
import { colors, MaxContentWidth, size } from '@/constants/theme';
import { VACINAS_RECOMENDADAS } from '@/constants/vacinas-recomendadas';
import { useAuth } from '@/context/AuthContext';
import { listarEventos } from '@/services/agenda';
import { listarAnimais, type Animal } from '@/services/animais';
import { ApiError } from '@/services/api';
import {
  listarSituacoesVacinais,
  type SituacaoVacinal,
} from '@/services/situacoes-vacinais';
import { buscarUsuarioLogado, type Usuario } from '@/services/usuarios';
import { avisarEmBreve } from '@/utils/em-breve';

type TarefaHome = {
  id: string;
  animalId: number;
  titulo: string;
  mensagem: string;
  data?: string;
};

const NOMES_TIPOS: Record<string, string> = {
  consulta: 'Consulta',
  exame: 'Exame',
  banho_tosa: 'Banho e tosa',
  outro: 'Outro cuidado',
};

function formatarData(dataISO: string) {
  const partes = dataISO.split('-');
  return partes.length === 3
    ? `${partes[2]}/${partes[1]}/${partes[0]}`
    : dataISO;
}

function descreverSituacaoVacinal(situacao: SituacaoVacinal): string {
  const vacinas = [
    ...VACINAS_RECOMENDADAS.cachorro,
    ...VACINAS_RECOMENDADAS.gato,
  ];

  const nome =
    vacinas.find((vacina) => vacina.codigo === situacao.codigo)?.nome ??
    situacao.codigo;

  const historico =
    situacao.situacao === 'nao_sei'
      ? 'Histórico desconhecido'
      : 'Não tomou';

  return `Agendar ${nome}\n${historico}`;
}

export default function HomeScreen() {
  const router = useRouter();
  const { sair } = useAuth();

  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [animais, setAnimais] = useState<Animal[]>([]);
  const [tarefas, setTarefas] = useState<TarefaHome[]>([]);
  const [indiceAtual, setIndiceAtual] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);
  const [erroTarefas, setErroTarefas] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);

  const carregarDados = useCallback(async () => {
    setCarregando(true);
    setErro(false);
    setErroTarefas(false);

    try {
      const [dadosUsuario, listaAnimais] = await Promise.all([
        buscarUsuarioLogado(),
        listarAnimais(),
      ]);

      setUsuario(dadosUsuario);
      setAnimais(listaAnimais);

      // Uma lista única: pendências sem data e eventos agendados.
      // Se uma consulta falhar, as outras tarefas ainda aparecem.
      const [resultadosVacinas, resultadoEventos] = await Promise.all([
        Promise.allSettled(
          listaAnimais.map((animal) => listarSituacoesVacinais(animal.id)),
        ),
        Promise.allSettled([listarEventos()]),
      ]);

      const novasTarefas: TarefaHome[] = [];

      resultadosVacinas.forEach((resultado, indiceAnimal) => {
        if (resultado.status !== 'fulfilled') return;

        const animal = listaAnimais[indiceAnimal];

        resultado.value
          .filter(
            (situacao) =>
              situacao.agendamento_pendente &&
              situacao.situacao !== 'tomou',
          )
          .forEach((situacao) => {
            novasTarefas.push({
              id: `vacina-${situacao.id}`,
              animalId: animal.id,
              titulo: `Vacinação pendente — ${animal.nome}`,
              mensagem: descreverSituacaoVacinal(situacao),
            });
          });
      });

      const respostaEventos = resultadoEventos[0];

      if (respostaEventos.status === 'fulfilled') {
        respostaEventos.value
          .filter((evento) => evento.status === 'agendado')
          .forEach((evento) => {
            const animal = listaAnimais.find(
              (pet) => pet.id === evento.animal,
            );
            if (!animal) return;

            const tipo = NOMES_TIPOS[evento.tipo] ?? 'Cuidado';
            const hora = evento.hora
              ? ` às ${evento.hora.slice(0, 5)}`
              : '';

            novasTarefas.push({
              id: `evento-${evento.id}`,
              animalId: animal.id,
              titulo: `Compromisso — ${animal.nome}`,
              mensagem: `${tipo}: ${evento.titulo}\n${formatarData(evento.data)}${hora}`,
              data: evento.data,
            });
          });
      }

      // Pendências sem data vêm primeiro; compromissos são ordenados por data.
      novasTarefas.sort((a, b) => {
        if (!a.data && b.data) return -1;
        if (a.data && !b.data) return 1;
        return (a.data ?? '').localeCompare(b.data ?? '');
      });

      setTarefas(novasTarefas);
      setIndiceAtual(0);
      setErroTarefas(
        resultadosVacinas.some((resultado) => resultado.status === 'rejected') ||
          respostaEventos.status === 'rejected',
      );
    } catch (e) {
      console.log('Erro ao carregar a Home:', e);

      if (e instanceof ApiError && e.status === 401) {
        await sair();
        return;
      }
      setErro(true);
    } finally {
      setCarregando(false);
    }
  }, [sair]);

  useFocusEffect(
    useCallback(() => {
      void carregarDados();
    }, [carregarDados]),
  );

  // O cartão troca sozinho a cada 7 segundos, mas continua com controles manuais.
  useEffect(() => {
    if (tarefas.length < 2) return;

    const intervalo = setInterval(() => {
      setIndiceAtual((anterior) => (anterior + 1) % tarefas.length);
    }, 7000);

    return () => clearInterval(intervalo);
  }, [tarefas.length]);

  // O gesto horizontal troca apenas o conteúdo do cartão.
  // Movimentos verticais continuam rolando a tela normalmente.
  const deslizarCartao = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesto) =>
          tarefas.length > 1 &&
          Math.abs(gesto.dx) > 15 &&
          Math.abs(gesto.dx) > Math.abs(gesto.dy) * 1.5,
        onPanResponderRelease: (_, gesto) => {
          if (Math.abs(gesto.dx) < 50) return;

          setIndiceAtual((anterior) =>
            (anterior + (gesto.dx < 0 ? 1 : -1) + tarefas.length) %
            tarefas.length,
          );
        },
      }),
    [tarefas.length],
  );

  const tarefaAtual = tarefas[indiceAtual];

  const irParaCadastro = () => router.push('/cadastro-pet');

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <HomeHeader
          nome={usuario?.nome ?? ''}
          onAvatarPress={() => setMenuAberto(true)}
        />

        {!carregando && !erro && (
          <>
            {tarefaAtual && (
              <View style={styles.areaTarefas}>
                <View {...deslizarCartao.panHandlers}>
                  <NoticeCard
                    key={tarefaAtual.id}
                    title={tarefaAtual.titulo}
                    message={tarefaAtual.mensagem}
                    actionLabel="Ver ficha"
                    onAction={() =>
                      router.push({
                        pathname: '/pet/[id]',
                        params: { id: String(tarefaAtual.animalId) },
                      })
                    }
                  />
                </View>

                {tarefas.length > 1 && (
                  <View style={styles.navegacaoDiscreta}>
                    <ThemedText style={styles.dicaDeslizar}>
                      Deslize para ver mais
                    </ThemedText>
                    <View
                      style={styles.paginacao}
                      accessible
                      accessibilityRole="adjustable"
                      accessibilityLabel={`Tarefa ${indiceAtual + 1} de ${tarefas.length}`}
                      accessibilityActions={[
                        { name: 'increment', label: 'Próxima tarefa' },
                        { name: 'decrement', label: 'Tarefa anterior' },
                      ]}
                      onAccessibilityAction={(evento) => {
                        if (evento.nativeEvent.actionName === 'increment') {
                          setIndiceAtual((atual) => (atual + 1) % tarefas.length);
                        } else if (evento.nativeEvent.actionName === 'decrement') {
                          setIndiceAtual(
                            (atual) => (atual - 1 + tarefas.length) % tarefas.length,
                          );
                        }
                      }}
                    >
                      {tarefas.length <= 8 && (
                        <View style={styles.pontos}>
                          {tarefas.map((tarefa, indice) => (
                            <View
                              key={tarefa.id}
                              style={[
                                styles.ponto,
                                indice === indiceAtual && styles.pontoAtivo,
                              ]}
                            />
                          ))}
                        </View>
                      )}
                      <ThemedText style={styles.contadorDiscreto}>
                        {indiceAtual + 1}/{tarefas.length}
                      </ThemedText>
                    </View>
                  </View>
                )}
              </View>
            )}

            {erroTarefas && (
              <ThemedText>
                Algumas tarefas não foram carregadas. Volte à tela para tentar novamente.
              </ThemedText>
            )}
          </>
        )}

        <View style={styles.section}>
          <ThemedText type="subtitle">Meus animais</ThemedText>
          <PetList
            animais={animais}
            carregando={carregando}
            erro={erro}
            onTentarNovamente={carregarDados}
            onCadastrar={irParaCadastro}
            onSelecionarAnimal={(id) =>
              router.push({
                pathname: '/pet/[id]',
                params: { id: String(id) },
              })
            }
          />
        </View>
      </ScrollView>

      <SideMenu
        visible={menuAberto}
        nome={usuario?.nome ?? ''}
        email={usuario?.email ?? ''}
        onClose={() => setMenuAberto(false)}
        onEditarConta={() => {
          setMenuAberto(false);
          router.push('/usuario/perfil-usuario');
        }}
        onConfiguracoes={() => avisarEmBreve('Configurações')}
        onSair={sair}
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
    gap: size.xl,
    padding: size.xl,
  },
  section: {
    gap: size.md,
  },
  areaTarefas: {
    gap: 5,
  },
  navegacaoDiscreta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: size.sm,
  },
  dicaDeslizar: {
    fontSize: 11,
    opacity: 0.65,
  },
  paginacao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pontos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ponto: {
    width: 5,
    height: 5,
    borderRadius: 4,
    backgroundColor: '#BBC5C4',
  },
  pontoAtivo: {
    width: 14,
    backgroundColor: colors.primary,
  },
  contadorDiscreto: {
    fontSize: 11,
    opacity: 0.65,
  },
});
