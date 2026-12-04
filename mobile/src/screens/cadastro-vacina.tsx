import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Pressable,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ChoiceGroup } from '@/components/ui/choice-group';
import { PrimaryButton } from '@/components/ui/primary-button';
import { SelectOpcao } from '@/components/ui/select-opcao';
import { TextField } from '@/components/ui/text-field';
import {
  VacinasSugeridas,
  type SituacaoVacina,
} from '@/components/ui/vacinas-sugeridas';
import { colors, MaxContentWidth, size } from '@/constants/theme';
import { VACINAS_RECOMENDADAS } from '@/constants/vacinas-recomendadas';
import { buscarAnimal, type Animal } from '@/services/animais';
import { ApiError } from '@/services/api';


import {
  atualizarVacina,
  buscarVacina,
  cadastrarVacina,
  excluirVacina,
  type FrequenciaVacina,
  type VacinaAplicada,
} from '@/services/vacinas';


import { maskDate } from '@/utils/masks';
import {
  listarSituacoesVacinais,
  salvarSituacaoVacinal,
} from '@/services/situacoes-vacinais';

export default function CadastroVacinaScreen() {
  // Cadastro: /cadastro-vacina?animalId=5
  // Edição: /cadastro-vacina?vacinaId=10 (animalId é opcional)
  const { animalId, vacinaId } = useLocalSearchParams<{
    animalId?: string;
    vacinaId?: string;
  }>();
  const editando = Boolean(vacinaId);

  const [animalSelecionadoId, setAnimalSelecionadoId] = useState<number | null>(null);
  const [especie, setEspecie] = useState<Animal['especie'] | null>(null);
  const [carregandoDados, setCarregandoDados] = useState(true);
  const [erroCarregamento, setErroCarregamento] = useState('');

  const [nome, setNome] = useState('');
  const [laboratorio, setLaboratorio] = useState('');
  const [dataAplicacao, setDataAplicacao] = useState('');
  const [frequencia, setFrequencia] =
    useState<FrequenciaVacina>('unica');

  const [numeroDose, setNumeroDose] = useState('1');
  const [totalDoses, setTotalDoses] = useState('');
  const [intervaloDoses, setIntervaloDoses] = useState('');
  const [intervaloReforco, setIntervaloReforco] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [salvando, setSalvando] = useState(false);
  // Identificação persistida da vacina: usada na edição sem deduzir pelo nome.
  const [codigoSugeridaSalvo, setCodigoSugeridaSalvo] = useState('');

  // Respostas salvas no Django e respostas exibidas na tela.
  const [respostasVacinas, setRespostasVacinas] = useState<
    Record<string, SituacaoVacina>
  >({});
  const [respostasSalvas, setRespostasSalvas] = useState<
    Record<string, SituacaoVacina>
  >({});
  const [salvandoSituacao, setSalvandoSituacao] = useState(false);
  // Duas etapas distintas: selecionar situações, depois registrar as aplicações.
  const [etapa, setEtapa] = useState<'escolha' | 'registro'>(
    editando ? 'registro' : 'escolha'
  );
  const [filaVacinas, setFilaVacinas] = useState<string[]>([]);
  const [vacinaSugeridaSelecionada, setVacinaSugeridaSelecionada] =
    useState<string | null>(null);
  // Na edição, reconhece nomes de vacinas sugeridas para manter
  // o nome fixo (ou restrito às versões permitidas).
  const [restricaoNomeEdicao, setRestricaoNomeEdicao] =
    useState<string | null>(null);
  const tipoNome = editando
    ? restricaoNomeEdicao
    : vacinaSugeridaSelecionada;

  const temVariasDoses =
    frequencia === 'serie_unica' ||
    frequencia === 'serie_anual' ||
    frequencia === 'personalizada';

  const personalizada = frequencia === 'personalizada';

  // Busca o pet e, quando houver vacinaId, preenche o formulário para edição.
  useEffect(() => {
    let ativo = true;

    async function carregarDados() {
      setCarregandoDados(true);
      setErroCarregamento('');
      setAnimalSelecionadoId(null);
      setEspecie(null);

      try {
        let idPet: number;
        let vacina: VacinaAplicada | null = null;

        if (vacinaId) {
          const idVacina = Number(vacinaId);
          if (!Number.isInteger(idVacina) || idVacina <= 0) {
            throw new Error('ID da vacina inválido.');
          }
          vacina = await buscarVacina(idVacina);
          idPet = vacina.animal;
        } else {
          idPet = Number(animalId);
          if (!Number.isInteger(idPet) || idPet <= 0) {
            throw new Error('ID do pet inválido.');
          }
        }

        // A API permite acessar somente dados dos pets do tutor logado.
        const animal = await buscarAnimal(idPet);
        const situacoes = vacina ? [] : await listarSituacoesVacinais(idPet);
        if (!ativo) return;

        setAnimalSelecionadoId(idPet);
        setEspecie(animal.especie);
        if (!vacina) {
          const respostas: Record<string, SituacaoVacina> = {};
          situacoes.forEach((item) => {
            respostas[item.codigo] = item.situacao;
          });
          setRespostasVacinas(respostas);
          setRespostasSalvas(respostas);
        }

        if (vacina) {
          // Não confundir uma vacina adicionada manualmente com uma sugerida.
          // O identificador vem do registro salvo na API.
          setCodigoSugeridaSalvo(vacina.codigo_sugerida ?? '');
          const nomeRegistrado = vacina.nome.trim().toLocaleLowerCase('pt-BR');
          if (['antirrábica', 'antirrabica', 'antirrábica (raiva)', 'raiva'].includes(nomeRegistrado)) {
            setRestricaoNomeEdicao('raiva');
          } else if (['v8', 'v10'].includes(nomeRegistrado)) {
            setRestricaoNomeEdicao('polivalente_canina');
          } else if (['v3', 'v4', 'v5'].includes(nomeRegistrado)) {
            setRestricaoNomeEdicao('polivalente_felina');
          } else if (nomeRegistrado === 'leishmaniose') {
            setRestricaoNomeEdicao('leishmaniose');
          } else {
            setRestricaoNomeEdicao(null);
          }
          setNome(vacina.nome);
          setLaboratorio(vacina.laboratorio ?? '');
          const [ano, mes, dia] = vacina.data_aplicacao.split('-');
          setDataAplicacao(`${dia}/${mes}/${ano}`);
          setFrequencia(vacina.frequencia);
          setNumeroDose(String(vacina.numero_dose ?? 1));
          setTotalDoses(vacina.total_doses == null ? '' : String(vacina.total_doses));
          setIntervaloDoses(
            vacina.intervalo_doses_dias == null
              ? ''
              : String(vacina.intervalo_doses_dias)
          );
          setIntervaloReforco(
            vacina.intervalo_reforco_meses == null
              ? ''
              : String(vacina.intervalo_reforco_meses)
          );
          setObservacoes(vacina.observacoes ?? '');
          setEtapa('registro');
        } else {
          // Evita reaproveitar dados ao cadastrar uma vacina para outro pet.
          setNome('');
          setLaboratorio('');
          setDataAplicacao('');
          setFrequencia('unica');
          setNumeroDose('1');
          setTotalDoses('');
          setIntervaloDoses('');
          setIntervaloReforco('');
          setObservacoes('');
          setEtapa('escolha');
          setFilaVacinas([]);
          setVacinaSugeridaSelecionada(null);
          setRestricaoNomeEdicao(null);
          setCodigoSugeridaSalvo('');
        }
      } catch (erro) {
        console.log('Erro ao carregar dados da vacina:', erro);
        if (ativo) {
          setErroCarregamento('Não foi possível carregar os dados do pet ou da vacina.');
        }
      } finally {
        if (ativo) setCarregandoDados(false);
      }
    }

    carregarDados();

    return () => {
      ativo = false;
    };
  }, [animalId, vacinaId]);

  function limparFormulario() {
    setNome('');
    setLaboratorio('');
    setDataAplicacao('');
    setFrequencia('unica');
    setNumeroDose('1');
    setTotalDoses('');
    setIntervaloDoses('');
    setIntervaloReforco('');
    setObservacoes('');
  }

  // Aqui o tutor somente seleciona as respostas. O botão "Avançar"
  // confirma as respostas e inicia, uma por vez, as aplicações marcadas "Tomou".
  function responderVacina(codigo: string, situacao: SituacaoVacina) {
    if (salvandoSituacao || salvando) return;
    setRespostasVacinas((anteriores) => ({
      ...anteriores,
      [codigo]: situacao,
    }));
  }

  function prepararRegistro(codigo: string | null) {
    limparFormulario();
    setVacinaSugeridaSelecionada(codigo);
    if (codigo === 'raiva') setNome('Antirrábica');
    if (codigo === 'leishmaniose') setNome('Leishmaniose');
    // Para V8/V10 e V3/V4/V5, a pessoa precisa selecionar qual recebeu.
    setEtapa('registro');
  }

  async function avancar() {
    if (salvandoSituacao || animalSelecionadoId === null || !especie) return;
    const vacinasDaEspecie = VACINAS_RECOMENDADAS[especie];
    const selecionadas = vacinasDaEspecie.filter(
      (vacina) => respostasVacinas[vacina.codigo] !== undefined
    );

    if (selecionadas.length === 0) {
      Alert.alert('Nenhuma resposta', 'Selecione pelo menos uma opção ou use Adicionar outra vacina.');
      return;
    }

    // Respostas "Não tomou"/"Não sei" só são enviadas ao avançar.
    // "Tomou" é confirmado apenas depois de registrar a aplicação.
    const atualizadas = { ...respostasSalvas };
    try {
      setSalvandoSituacao(true);
      for (const vacina of selecionadas) {
        const resposta = respostasVacinas[vacina.codigo];
        if (resposta !== 'tomou' && resposta !== atualizadas[vacina.codigo]) {
          await salvarSituacaoVacinal(animalSelecionadoId, vacina.codigo, resposta);
          atualizadas[vacina.codigo] = resposta;
          setRespostasSalvas({ ...atualizadas });
        }
      }
    } catch (erro) {
      console.log('Erro ao salvar situações vacinais:', erro);
      Alert.alert('Erro', 'Não foi possível salvar todas as respostas. Tente novamente.');
      return;
    } finally {
      setSalvandoSituacao(false);
    }

    // Não pedir novamente os dados de vacinas já registradas como "Tomou".
    // Novas aplicações ou reforços podem ser incluídos em "Adicionar outra vacina".
    const paraRegistrar = vacinasDaEspecie
      .filter(
        (vacina) =>
          respostasVacinas[vacina.codigo] === 'tomou' &&
          atualizadas[vacina.codigo] !== 'tomou'
      )
      .map((vacina) => vacina.codigo);

    if (paraRegistrar.length > 0) {
      setFilaVacinas(paraRegistrar);
      prepararRegistro(paraRegistrar[0]);
    } else {
      Alert.alert('Respostas salvas', 'As situações das vacinas foram registradas.', [
        { text: 'Adicionar outra vacina', onPress: () => adicionarOutraVacina() },
        { text: 'Concluir', onPress: () => router.back() },
      ]);
    }
  }

  function adicionarOutraVacina() {
    setFilaVacinas([]);
    prepararRegistro(null);
  }

  function voltarParaRespostas() {
    setFilaVacinas([]);
    setVacinaSugeridaSelecionada(null);
    setRespostasVacinas({ ...respostasSalvas });
    setEtapa('escolha');
  }

  async function salvar() {
    if (salvando || carregandoDados) return;

    const id = animalSelecionadoId;

    if (id === null || !especie) {
      Alert.alert('Erro', 'Não foi possível identificar o pet.');
      return;
    }

    if (!nome.trim()) {
      Alert.alert('Campo obrigatório', 'Selecione a vacina.');
      return;
    }

    // Vacinas sugeridas têm nome fixo ou uma lista restrita de versões.
    // A restrição também é aplicada ao editar um registro existente.
    const nomeParaSalvar =
      tipoNome === 'raiva'
        ? 'Antirrábica'
        : tipoNome === 'leishmaniose'
          ? 'Leishmaniose'
          : nome.trim();

    if (
      (tipoNome === 'polivalente_canina' &&
        !['V8', 'V10'].includes(nomeParaSalvar)) ||
      (tipoNome === 'polivalente_felina' &&
        !['V3', 'V4', 'V5'].includes(nomeParaSalvar))
    ) {
      Alert.alert('Selecione a vacina', 'Escolha uma das versões disponíveis.');
      return;
    }

    // Valida a data informada.
    const partes = dataAplicacao.match(
      /^(\d{2})\/(\d{2})\/(\d{4})$/
    );

    if (!partes) {
      Alert.alert(
        'Data inválida',
        'Informe a data no formato dd/mm/aaaa.'
      );
      return;
    }

    const dia = Number(partes[1]);
    const mes = Number(partes[2]);
    const ano = Number(partes[3]);

    const data = new Date(Date.UTC(ano, mes - 1, dia));

    if (
      data.getUTCFullYear() !== ano ||
      data.getUTCMonth() !== mes - 1 ||
      data.getUTCDate() !== dia
    ) {
      Alert.alert('Data inválida', 'Confira a data de aplicação.');
      return;
    }

    const dataISO =
      `${partes[3]}-${partes[2]}-${partes[1]}`;

    const dose = temVariasDoses ? Number(numeroDose) : 1;
    const total = totalDoses ? Number(totalDoses) : null;
    const intervalo = intervaloDoses
      ? Number(intervaloDoses)
      : null;

    const reforco =
      frequencia === 'anual' ||
        frequencia === 'serie_anual'
        ? 12
        : personalizada && intervaloReforco
          ? Number(intervaloReforco)
          : null;

    if (temVariasDoses) {
      if (!Number.isInteger(dose) || dose < 1) {
        Alert.alert('Dose inválida', 'Informe o número da dose.');
        return;
      }

      if (total !== null && (total < 1 || dose > total)) {
        Alert.alert(
          'Doses inválidas',
          'Confira o número e o total de doses.'
        );
        return;
      }

      if (
        intervalo !== null &&
        (!Number.isInteger(intervalo) || intervalo < 1)
      ) {
        Alert.alert(
          'Intervalo inválido',
          'Informe um intervalo de dias válido.'
        );
        return;
      }

      if (frequencia !== 'personalizada') {
        if (total === null || intervalo === null) {
          Alert.alert(
            'Campos obrigatórios',
            'Informe o total de doses e o intervalo entre elas.'
          );
          return;
        }
      }
    }

    if (personalizada && intervalo === null && reforco === null) {
      Alert.alert(
        'Frequência personalizada',
        'Informe um intervalo entre doses ou um intervalo de reforço.'
      );
      return;
    }

    const dados = {
      nome: nomeParaSalvar,
      // Para vacinas sugeridas, salva o código correspondente à primeira tela.
      // Para vacinas adicionadas pelo tutor, usa string vazia.
      // Na edição, preserva o código original, mesmo se o nome mudar.
      codigo_sugerida: editando
        ? codigoSugeridaSalvo
        : (vacinaSugeridaSelecionada ?? ''),
      laboratorio: laboratorio.trim(),
      data_aplicacao: dataISO,
      frequencia,
      numero_dose: dose,
      total_doses: temVariasDoses ? total : null,
      intervalo_doses_dias: temVariasDoses ? intervalo : null,
      intervalo_reforco_meses: reforco,
      observacoes: observacoes.trim(),
    };

    try {
      setSalvando(true);

      if (editando) {
        const idVacina = Number(vacinaId);
        if (!Number.isInteger(idVacina) || idVacina <= 0) {
          throw new Error('ID da vacina inválido.');
        }

        // A próxima dose será calculada na etapa de integração com a agenda.
        await atualizarVacina(idVacina, dados);
        Alert.alert('Sucesso!', 'Vacina atualizada com sucesso.', [
          { text: 'Concluir', onPress: () => router.back() },
        ]);
      } else {
        await cadastrarVacina({
          animal: id,
          ...dados,
          proxima_dose: null,
        });

        if (vacinaSugeridaSelecionada) {
          const codigoRegistrado = vacinaSugeridaSelecionada;

          setRespostasSalvas((anteriores) => ({
            ...anteriores,
            [codigoRegistrado]: 'tomou',
          }));

          setRespostasVacinas((anteriores) => ({
            ...anteriores,
            [codigoRegistrado]: 'tomou',
          }));
        }


        // Ao salvar uma aplicação, abrir o formulário da próxima da fila.
        const restantes = vacinaSugeridaSelecionada
          ? filaVacinas.filter((codigo) => codigo !== vacinaSugeridaSelecionada)
          : [];

        if (restantes.length > 0) {
          setFilaVacinas(restantes);
          prepararRegistro(restantes[0]);
          Alert.alert(
            'Vacina salva!',
            'Agora preencha os dados da próxima vacina marcada como tomada.'
          );
        } else {
          setFilaVacinas([]);
          setVacinaSugeridaSelecionada(null);
          setEtapa('escolha');
          Alert.alert('Sucesso!', 'Registro de vacina salvo com sucesso.', [
            {
              text: 'Adicionar outra vacina',
              onPress: adicionarOutraVacina,
            },
            { text: 'Concluir', onPress: () => router.back() },
          ]);
        }
      }
    } catch (erro) {
      console.log('Erro ao salvar vacina:', erro);
      if (erro instanceof ApiError) {
        console.log('Detalhes da API:', erro.data);
      }
      Alert.alert(
        'Erro',
        editando
          ? 'Não foi possível atualizar a vacina.'
          : 'Não foi possível cadastrar a vacina.'
      );
    } finally {
      setSalvando(false);
    }
  }


  function confirmarExclusao() {
    if (!editando || salvando) return;

    const idVacina = Number(vacinaId);

    if (!Number.isInteger(idVacina) || idVacina <= 0) {
      Alert.alert('Erro', 'Não foi possível identificar a vacina.');
      return;
    }

    Alert.alert(
      'Excluir vacina?',
      'Tem certeza de que deseja excluir este registro de vacinação?',
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            try {
              setSalvando(true);

              await excluirVacina(idVacina);

              Alert.alert(
                'Vacina excluída',
                'O registro foi excluído com sucesso.',
                [
                  {
                    text: 'OK',
                    onPress: () => router.back(),
                  },
                ]
              );
            } catch (erro) {
              console.log('Erro ao excluir vacina:', erro);

              Alert.alert(
                'Erro',
                'Não foi possível excluir a vacina.'
              );
            } finally {
              setSalvando(false);
            }
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        key={`${etapa}-${vacinaSugeridaSelecionada ?? 'outra'}`}
        contentContainerStyle={styles.content}
      >
        <ThemedText type="title">
          {editando
            ? 'Editar vacina'
            : etapa === 'escolha'
              ? 'Situação das vacinas'
              : 'Registrar vacina aplicada'}
        </ThemedText>
        {carregandoDados ? (
          <ActivityIndicator color={colors.primary} />
        ) : erroCarregamento || !especie ? (
          <ThemedText>
            {erroCarregamento || 'Não foi possível identificar o animal.'}
          </ThemedText>
        ) : (
          <>
            {!editando && etapa === 'escolha' && (
              <>
                <VacinasSugeridas
                  especie={especie}
                  respostas={respostasVacinas}
                  onResponder={responderVacina}
                />
                <ThemedText style={styles.aviso}>
                  Marque a situação das vacinas e toque em Avançar.
                  As marcadas como "Tomou" serão registradas uma por vez.
                  "Não tomou" e "Não sei" ficam como pendências de agendamento.
                </ThemedText>
                {salvandoSituacao && (
                  <ActivityIndicator color={colors.primary} />
                )}
                <PrimaryButton
                  title={salvandoSituacao ? 'Salvando respostas...' : 'Avançar'}
                  onPress={avancar}
                />

                <PrimaryButton
                  title="Adicionar outra vacina"
                  onPress={adicionarOutraVacina}
                />
              </>
            )}


            {(editando || etapa === 'registro') && (
              <>
                {!editando && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={voltarParaRespostas}
                  >
                    <ThemedText style={styles.voltar}>
                      ← Voltar às situações das vacinas
                    </ThemedText>
                  </Pressable>
                )}
                <ThemedText style={styles.subtitulo}>
                  {editando ? 'Dados da vacina' : 'Preencha os dados da aplicação'}
                </ThemedText>
                {tipoNome === 'raiva' || tipoNome === 'leishmaniose' ? (
                  <>
                    <ThemedText style={styles.rotuloVacina}>
                      Nome da vacina
                    </ThemedText>
                    <ThemedText style={styles.nomeFixo}>
                      {tipoNome === 'raiva' ? 'Antirrábica' : 'Leishmaniose'}
                    </ThemedText>
                    <ThemedText style={styles.aviso}>
                      Este nome foi definido na etapa anterior e não pode ser alterado.
                    </ThemedText>
                  </>
                ) : tipoNome === 'polivalente_canina' ? (
                  <ChoiceGroup
                    label="Qual polivalente o pet tomou?"
                    value={nome === 'V8' || nome === 'V10' ? nome : null}
                    onChange={setNome}
                    options={[
                      { label: 'V8', value: 'V8' },
                      { label: 'V10', value: 'V10' },
                    ]}
                  />
                ) : tipoNome === 'polivalente_felina' ? (
                  <ChoiceGroup
                    label="Qual polivalente o pet tomou?"
                    value={['V3', 'V4', 'V5'].includes(nome) ? nome : null}
                    onChange={setNome}
                    options={[
                      { label: 'V3', value: 'V3' },
                      { label: 'V4', value: 'V4' },
                      { label: 'V5', value: 'V5' },
                    ]}
                  />
                ) : (
                  <SelectOpcao
                    label="Nome da vacina"
                    tipo="vacina"
                    especie={especie}
                    value={nome}
                    onChange={setNome}
                    placeholder="Selecione a vacina"
                  />
                )}

                <SelectOpcao
                  label="Laboratório"
                  tipo="laboratorio"
                  value={laboratorio}
                  onChange={setLaboratorio}
                  placeholder="Selecione o laboratório"
                  optional
                />

                <TextField
                  label="Data de aplicação"
                  placeholder="dd/mm/aaaa"
                  keyboardType="number-pad"
                  value={dataAplicacao}
                  onChangeText={(texto) =>
                    setDataAplicacao(maskDate(texto))
                  }
                />

                <ChoiceGroup
                  label="Frequência"
                  value={frequencia}
                  onChange={setFrequencia}
                  // 5 opções com texto longo: empilhadas para não ficarem espremidas.
                  direction="column"
                  options={[
                    { label: 'Dose única', value: 'unica' },
                    { label: 'Anual', value: 'anual' },
                    {
                      label: 'Várias doses, sem repetição',
                      value: 'serie_unica',
                    },
                    {
                      label: 'Várias doses, repetição anual',
                      value: 'serie_anual',
                    },
                    {
                      label: 'Personalizada',
                      value: 'personalizada',
                    },
                  ]}
                />

                {temVariasDoses && (
                  <>
                    <TextField
                      label="Número da dose aplicada"
                      placeholder="Ex.: 1"
                      keyboardType="number-pad"
                      value={numeroDose}
                      onChangeText={(texto) =>
                        setNumeroDose(texto.replace(/\D/g, ''))
                      }
                    />

                    <TextField
                      label="Total de doses"
                      placeholder="Ex.: 3"
                      keyboardType="number-pad"
                      value={totalDoses}
                      onChangeText={(texto) =>
                        setTotalDoses(texto.replace(/\D/g, ''))
                      }
                      optional={personalizada}
                    />

                    <TextField
                      label="Intervalo entre doses (dias)"
                      placeholder="Ex.: 30"
                      keyboardType="number-pad"
                      value={intervaloDoses}
                      onChangeText={(texto) =>
                        setIntervaloDoses(texto.replace(/\D/g, ''))
                      }
                      optional={personalizada}
                    />
                  </>
                )}

                {personalizada && (
                  <TextField
                    label="Intervalo de reforço (meses)"
                    placeholder="Ex.: 6"
                    keyboardType="number-pad"
                    value={intervaloReforco}
                    onChangeText={(texto) =>
                      setIntervaloReforco(texto.replace(/\D/g, ''))
                    }
                    optional
                  />
                )}

                <TextField
                  label="Observações"
                  placeholder="Informações adicionais..."
                  multiline
                  value={observacoes}
                  onChangeText={setObservacoes}
                  optional
                />

                <PrimaryButton
                  title={salvando ? 'Salvando...' : editando ? 'Salvar alterações' : 'Salvar vacina'}
                  onPress={salvar}
                />

                {editando && (
                  <PrimaryButton
                    title="Excluir vacina"
                    onPress={confirmarExclusao}
                  />
                )}

                <PrimaryButton
                  title="Adicionar outra vacina"
                  onPress={adicionarOutraVacina}
                />
              </>
            )}
          </>
        )}


      </ScrollView>
    </SafeAreaView >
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
    padding: size.xxl,
    paddingBottom: size.xxxl,
    gap: size.md,
  },
  aviso: {
    opacity: 0.75,
    fontSize: 12,
  },
  voltar: {
    color: colors.primary,
    fontWeight: '600',
  },
  subtitulo: {
    fontSize: 18,
    fontWeight: '700',
  },
  rotuloVacina: {
    fontWeight: '600',
  },
  nomeFixo: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
  },
});