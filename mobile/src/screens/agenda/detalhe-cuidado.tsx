import { useCallback, useState } from 'react';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { IconButton } from '@/components/ui/icon-button';
import { InfoRow } from '@/components/ui/info-row';
import { PrimaryButton } from '@/components/ui/primary-button';
import { colors, fonts, MaxContentWidth, size } from '@/constants/theme';
import { TIPOS_CUIDADO } from '@/constants/tipos-cuidado';
import { useAuth } from '@/context/AuthContext';
import {
  atualizarEvento,
  buscarEvento,
  cancelarEvento,
  excluirEvento,
  type Evento,
  type StatusEvento,
} from '@/services/agenda';
import { buscarAnimal, type Animal } from '@/services/animais';
import { ApiError } from '@/services/api';
import { dataCurta, dataPorExtenso, hojeISO, textoLembrete } from '@/utils/agenda';
import { avisarEmBreve } from '@/utils/em-breve';

const ROTULO_STATUS: Record<StatusEvento, string> = {
  agendado: 'Agendado',
  realizado: 'Realizado',
  cancelado: 'Cancelado',
};

const ROTULO_ESPECIE: Record<Animal['especie'], string> = {
  cachorro: 'Cachorro',
  gato: 'Gato',
};

/** Sem tela anterior (ex.: aberta por link ou notificação), volta para a Agenda. */
function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/agenda');
}

export default function DetalheCuidadoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sair } = useAuth();

  const [evento, setEvento] = useState<Evento | null>(null);
  const [animal, setAnimal] = useState<Animal | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(false);
    try {
      const dados = await buscarEvento(Number(id));
      setEvento(dados);
      // O nome do pet é complementar: se falhar, a tela continua utilizável.
      buscarAnimal(dados.animal).then(setAnimal).catch(() => setAnimal(null));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        await sair();
        return;
      }
      setErro(true);
    } finally {
      setCarregando(false);
    }
  }, [id, sair]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  async function executar(acao: () => Promise<unknown>, mensagemErro: string) {
    try {
      setSalvando(true);
      await acao();
      voltar();
    } catch (e) {
      console.log(mensagemErro, e);
      Alert.alert('Erro', mensagemErro);
    } finally {
      setSalvando(false);
    }
  }

  function confirmarRealizado() {
    if (!evento) return;
    const hoje = hojeISO();

    // Concluído antes da data prevista: registra a data real da realização.
    if (evento.data > hoje) {
      Alert.alert(
        'Marcar como realizado?',
        `Este cuidado estava previsto para ${dataCurta(evento.data)}. Ele será registrado como realizado hoje.`,
        [
          { text: 'Voltar', style: 'cancel' },
          {
            text: 'Confirmar',
            onPress: () =>
              executar(
                () => atualizarEvento(evento.id, { status: 'realizado', data: hoje }),
                'Não foi possível atualizar o cuidado.',
              ),
          },
        ],
      );
      return;
    }

    executar(
      () => atualizarEvento(evento.id, { status: 'realizado' }),
      'Não foi possível atualizar o cuidado.',
    );
  }

  function confirmarCancelamento() {
    if (!evento) return;
    Alert.alert('Cancelar cuidado?', 'Ele deixará de aparecer na agenda.', [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Cancelar cuidado',
        style: 'destructive',
        onPress: () => executar(() => cancelarEvento(evento.id), 'Não foi possível cancelar o cuidado.'),
      },
    ]);
  }

  function confirmarExclusao() {
    if (!evento) return;
    Alert.alert('Excluir cuidado?', 'Esta ação não pode ser desfeita.', [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => executar(() => excluirEvento(evento.id), 'Não foi possível excluir o cuidado.'),
      },
    ]);
  }

  if (carregando && !evento) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={colors.primary} style={styles.loading} />
      </SafeAreaView>
    );
  }

  if (erro || !evento) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.mensagem}>
          <ThemedText type="small" themeColor="textSecondary">
            Não foi possível carregar este cuidado.
          </ThemedText>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={carregar}>
            <ThemedText type="linkPrimary">Tentar novamente</ThemedText>
          </Pressable>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={voltar}>
            <ThemedText type="small" themeColor="textSecondary">
              Voltar
            </ThemedText>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const tipo = TIPOS_CUIDADO[evento.tipo];
  const agendado = evento.status === 'agendado';
  const atrasado = agendado && evento.data < hojeISO();

  const linhas = [
    { icone: 'calendar-outline', rotulo: 'Data', valor: dataPorExtenso(evento.data) },
    evento.hora && { icone: 'time-outline', rotulo: 'Hora', valor: evento.hora.slice(0, 5) },
    evento.profissional && { icone: 'person-outline', rotulo: 'Profissional', valor: evento.profissional },
    evento.local && { icone: 'location-outline', rotulo: 'Local', valor: evento.local },
    agendado && {
      icone: 'notifications-outline',
      rotulo: 'Lembrete',
      valor: textoLembrete(evento.lembrete_dias_antes),
    },
  ].filter(Boolean) as { icone: keyof typeof Ionicons.glyphMap; rotulo: string; valor: string }[];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topo}>
          <IconButton
            icone="chevron-back"
            accessibilityLabel="Voltar"
            variante="simples"
            onPress={voltar}
          />
          <IconButton
            icone="create-outline"
            accessibilityLabel="Editar cuidado"
            variante="simples"
            onPress={() =>
              router.push({ pathname: '/agenda/novo-cuidado', params: { id: String(evento.id) } })
            }
          />
        </View>

        <View style={styles.badges}>
          <View style={styles.badgeTipo}>
            <MaterialCommunityIcons name={tipo.icone} size={15} color={colors.primaryDark} />
            <ThemedText style={styles.badgeTipoTexto}>{tipo.label}</ThemedText>
          </View>
          <View style={[styles.badgeStatus, atrasado && styles.badgeAtrasado]}>
            <ThemedText style={[styles.badgeStatusTexto, atrasado && styles.badgeAtrasadoTexto]}>
              {atrasado ? 'Atrasado' : ROTULO_STATUS[evento.status]}
            </ThemedText>
          </View>
        </View>

        <ThemedText type="title" accessibilityRole="header" style={styles.titulo}>
          {evento.titulo}
        </ThemedText>

        {animal ? (
          <View style={styles.pet}>
            <View style={styles.petIcone}>
              <Ionicons name="paw" size={18} color={colors.primary} />
            </View>
            <View>
              <ThemedText style={styles.petNome}>{animal.nome}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {[ROTULO_ESPECIE[animal.especie], animal.raca].filter(Boolean).join(' · ')}
              </ThemedText>
            </View>
          </View>
        ) : null}

        <View style={styles.cartao}>
          {linhas.map((linha, indice) => (
            <InfoRow key={linha.rotulo} {...linha} divisor={indice > 0} />
          ))}
        </View>

        {evento.observacoes ? (
          <View style={styles.observacoes}>
            <ThemedText style={styles.subtitulo}>Observações</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {evento.observacoes}
            </ThemedText>
          </View>
        ) : null}

        <View style={styles.acoes}>
          {agendado ? (
            <>
              <PrimaryButton
                title={salvando ? 'Salvando...' : 'Marcar como realizado'}
                disabled={salvando}
                onPress={confirmarRealizado}
              />
              <PrimaryButton
                title="Cancelar cuidado"
                variante="perigo"
                disabled={salvando}
                onPress={confirmarCancelamento}
              />
            </>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={salvando}
            hitSlop={8}
            onPress={confirmarExclusao}
            style={styles.excluir}>
            <ThemedText style={styles.excluirTexto}>Excluir cuidado</ThemedText>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  loading: { marginTop: size.xxl },
  mensagem: { alignItems: 'center', gap: size.md, paddingTop: size.xxl, paddingHorizontal: size.xl },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: size.xl,
    paddingTop: size.md,
    gap: size.lg,
  },
  topo: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -size.md },
  badges: { flexDirection: 'row', gap: size.sm },
  badgeTipo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size.xs + 2,
    height: 28,
    paddingHorizontal: size.md,
    borderRadius: size.radiusPill,
    backgroundColor: colors.backgroundSelected,
  },
  badgeTipoTexto: { fontSize: 13, fontWeight: fonts.semibold, color: colors.primaryDark },
  badgeStatus: {
    height: 28,
    paddingHorizontal: size.md,
    borderRadius: size.radiusPill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  badgeStatusTexto: { fontSize: 13, fontWeight: fonts.semibold, color: colors.textSecondary },
  badgeAtrasado: { backgroundColor: colors.dangerBackground, borderColor: colors.dangerBorder },
  badgeAtrasadoTexto: { color: colors.danger },
  titulo: { fontWeight: fonts.bold },
  pet: { flexDirection: 'row', alignItems: 'center', gap: size.md },
  petIcone: {
    width: 36,
    height: 36,
    borderRadius: size.radiusMd,
    backgroundColor: colors.backgroundSelected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  petNome: { fontSize: size.textMd, fontWeight: fonts.semibold },
  cartao: {
    borderRadius: size.radiusLg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  observacoes: { gap: size.xs },
  subtitulo: { fontSize: size.textSm, fontWeight: fonts.semibold },
  acoes: { gap: size.md, marginTop: size.md },
  excluir: { alignSelf: 'center', paddingVertical: size.sm },
  excluirTexto: { fontSize: size.textSm, fontWeight: fonts.semibold, color: colors.danger },
});