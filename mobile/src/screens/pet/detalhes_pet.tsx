import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { listarEventos } from '@/services/agenda';
import { buscarAnimal, excluirAnimal, type Animal } from '@/services/animais';

type EventoAgenda = Awaited<ReturnType<typeof listarEventos>>[number];

const NOMES_TIPOS: Record<string, string> = {
  consulta: 'Consulta',
  exame: 'Exame',
  banho_tosa: 'Banho e tosa',
  outro: 'Outro cuidado',
};

function formatarData(valor: string | null | undefined) {
  if (!valor) return 'Não definida';
  const partes = valor.split('-');
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : valor;
}

export default function DetalhesPetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const petId = Number(id);
  const idValido = Number.isInteger(petId) && petId > 0;

  const [animal, setAnimal] = useState<Animal | null>(null);
  const [carregandoAnimal, setCarregandoAnimal] = useState(true);
  const [erroAnimal, setErroAnimal] = useState(false);

  const [eventos, setEventos] = useState<EventoAgenda[]>([]);
  const [carregandoTarefas, setCarregandoTarefas] = useState(true);
  const [erroTarefas, setErroTarefas] = useState(false);
  const [tarefasAbertas, setTarefasAbertas] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      setCarregandoAnimal(true);
      setErroAnimal(false);

      if (!idValido) {
        setErroAnimal(true);
        setCarregandoAnimal(false);
        return () => { ativo = false; };
      }

      buscarAnimal(petId)
        .then((dados) => {
          if (ativo) setAnimal(dados);
        })
        .catch((error) => {
          console.log('Erro ao buscar pet:', error);
          if (ativo) setErroAnimal(true);
        })
        .finally(() => {
          if (ativo) setCarregandoAnimal(false);
        });

      return () => { ativo = false; };
    }, [petId, idValido]),
  );

  // Busca apenas os compromissos do pet; pendências vacinais ficam na carteira.
  // Recarrega ao voltar do cadastro, da carteira ou da agenda.
  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      setCarregandoTarefas(true);
      setErroTarefas(false);

      if (!idValido) {
        setEventos([]);
        setCarregandoTarefas(false);
        return () => { ativo = false; };
      }

      listarEventos()
        .then((todosEventos) => {
          if (!ativo) return;

          setEventos(
            todosEventos
              .filter((item) => item.animal === petId && item.status === 'agendado')
              .sort((a, b) => a.data.localeCompare(b.data)),
          );
        })
        .catch((error) => {
          console.log('Erro ao buscar tarefas do pet:', error);
          if (ativo) setErroTarefas(true);
        })
        .finally(() => {
          if (ativo) setCarregandoTarefas(false);
        });

      return () => { ativo = false; };
    }, [petId, idValido]),
  );

  const totalTarefas = eventos.length;
  const [excluindo, setExcluindo] = useState(false);

  function confirmarExclusao() {
    if (!animal || excluindo) return;

    Alert.alert(
      'Excluir pet?',
      `Tem certeza de que deseja excluir ${animal.nome}? ` +
        'As vacinas e os eventos da agenda dele também serão excluídos. ' +
        'Essa ação não pode ser desfeita.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            try {
              setExcluindo(true);
              await excluirAnimal(animal.id);
              Alert.alert('Pet excluído', `${animal.nome} foi excluído com sucesso.`);
              // Volta para a tela inicial: esta ficha não existe mais.
              router.replace('/(tabs)');
            } catch (erro) {
              console.log('Erro ao excluir pet:', erro);
              Alert.alert('Erro', 'Não foi possível excluir o pet.');
            } finally {
              setExcluindo(false);
            }
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.conteudo}>
        <Pressable onPress={() => router.back()} style={styles.voltar} accessibilityRole="button">
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
          <ThemedText style={styles.link}>Voltar</ThemedText>
        </Pressable>

        {carregandoAnimal ? (
          <ActivityIndicator color={colors.primary} />
        ) : erroAnimal || !animal ? (
          <ThemedText>Não foi possível carregar os dados do pet.</ThemedText>
        ) : (
          <>
            {animal.foto ? (
              <Image source={{ uri: animal.foto }} style={styles.foto} />
            ) : (
              <View style={styles.semFoto}>
                <Ionicons name="paw" size={44} color={colors.primary} />
              </View>
            )}

            <View style={styles.cabecalho}>
              <ThemedText type="title" style={styles.nomePet}>{animal.nome}</ThemedText>
              <View style={styles.acoes}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Editar dados do pet"
                  onPress={() => router.push({
                    pathname: '/cadastro-pet',
                    params: { editarId: String(animal.id) },
                  })}
                >
                  <Ionicons name="pencil-outline" size={26} color={colors.primary} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Excluir ${animal.nome}`}
                  onPress={confirmarExclusao}
                  disabled={excluindo}
                >
                  {excluindo ? (
                    <ActivityIndicator color={colors.danger} />
                  ) : (
                    <Ionicons name="trash-outline" size={26} color={colors.danger} />
                  )}
                </Pressable>
              </View>
            </View>

            <View style={styles.dados}>
              <ThemedText>Espécie: {animal.especie === 'cachorro' ? 'Cachorro' : 'Gato'}</ThemedText>
              <ThemedText>Raça: {animal.raca || 'Não informada'}</ThemedText>
              <ThemedText>
                Nascimento: {animal.data_nascimento ? formatarData(animal.data_nascimento) : 'Não informado'}
              </ThemedText>
              <ThemedText>Sexo: {animal.sexo === 'macho' ? 'Macho' : 'Fêmea'}</ThemedText>
              <ThemedText>Castrado: {animal.castrado ? 'Sim' : 'Não'}</ThemedText>
              <ThemedText>Porte: {animal.porte}</ThemedText>
              <ThemedText>Peso: {animal.peso != null ? `${animal.peso} kg` : 'Não informado'}</ThemedText>
              <ThemedText>Observações: {animal.observacoes || 'Nenhuma'}</ThemedText>
            </View>

            {/* A carteira abre em uma NOVA página, com foto e vacinas. */}
            <Pressable
              style={styles.blocoNavegacao}
              accessibilityRole="button"
              accessibilityLabel={`Abrir carteira de vacinação de ${animal.nome}`}
              onPress={() => router.push({
                pathname: '/pet/carteira',
                params: { animalId: String(animal.id) },
              })}
            >
              <View style={styles.linhaPrincipal}>
                <Ionicons name="medical-outline" size={25} color={colors.primary} />
                <View style={styles.textoBloco}>
                  <ThemedText type="subtitle">Carteira de vacinação</ThemedText>
                  <ThemedText style={styles.textoSecundario}>Ver doses aplicadas e vacinas pendentes</ThemedText>
                </View>
                <Ionicons name="chevron-forward" size={23} color={colors.primary} />
              </View>
            </Pressable>

            {/* Tarefas ficam NA ficha, mas são recolhíveis. */}
            <View style={styles.secaoTarefas}>
              <Pressable
                style={styles.blocoNavegacao}
                onPress={() => setTarefasAbertas((atual) => !atual)}
                accessibilityRole="button"
                accessibilityLabel="Expandir ou recolher tarefas do pet"
                accessibilityState={{ expanded: tarefasAbertas }}
              >
                <View style={styles.linhaPrincipal}>
                  <Ionicons name="calendar-outline" size={25} color={colors.primary} />
                  <View style={styles.textoBloco}>
                    <ThemedText type="subtitle">Tarefas e compromissos</ThemedText>
                    <ThemedText style={styles.textoSecundario}>
                      {carregandoTarefas ? 'Carregando...' : `${totalTarefas} compromisso(s) agendado(s)`}
                    </ThemedText>
                  </View>
                  <Ionicons
                    name={tarefasAbertas ? 'chevron-up' : 'chevron-down'}
                    size={23}
                    color={colors.primary}
                  />
                </View>
              </Pressable>

              {tarefasAbertas && (
                <View style={styles.conteudoTarefas}>
                  {carregandoTarefas ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : erroTarefas ? (
                    <ThemedText>Não foi possível carregar as tarefas do pet.</ThemedText>
                  ) : totalTarefas === 0 ? (
                    <ThemedText>Nenhum compromisso agendado para este pet.</ThemedText>
                  ) : (
                    <>
                      {eventos.map((evento) => (
                        <View key={`evento-${evento.id}`} style={styles.itemTarefa}>
                          <ThemedText style={styles.nomeTarefa}>
                            {NOMES_TIPOS[evento.tipo] ?? 'Cuidado'}: {evento.titulo}
                          </ThemedText>
                          <ThemedText style={styles.textoSecundario}>
                            {formatarData(evento.data)}
                            {evento.hora ? ` às ${evento.hora.slice(0, 5)}` : ''}
                          </ThemedText>
                        </View>
                      ))}
                    </>
                  )}
                  <Pressable onPress={() => router.push('/(tabs)/agenda')} accessibilityRole="button">
                    <ThemedText style={styles.link}>Ver agenda</ThemedText>
                  </Pressable>
                </View>
              )}
            </View>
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
  foto: { width: 180, height: 180, borderRadius: 90, alignSelf: 'center' },
  semFoto: { height: 150, alignItems: 'center', justifyContent: 'center' },
  cabecalho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: size.md },
  nomePet: { flex: 1 },
  acoes: { flexDirection: 'row', alignItems: 'center', gap: size.lg },
  dados: {
    padding: size.lg,
    gap: size.md,
    backgroundColor: colors.surface,
    borderRadius: size.radiusLg,
  },
  blocoNavegacao: {
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    borderRadius: size.radiusLg,
    padding: size.lg,
  },
  linhaPrincipal: { flexDirection: 'row', alignItems: 'center', gap: size.md },
  textoBloco: { flex: 1, gap: size.xs },
  textoSecundario: { opacity: 0.75 },
  secaoTarefas: { gap: size.sm },
  conteudoTarefas: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: size.radiusLg,
    padding: size.lg,
    gap: size.md,
  },
  subtituloLista: { fontWeight: '700' },
  itemTarefa: { padding: size.md, borderWidth: 1, borderColor: colors.primary, borderRadius: size.radiusLg, gap: size.xs },
  nomeTarefa: { fontWeight: '600' },
});