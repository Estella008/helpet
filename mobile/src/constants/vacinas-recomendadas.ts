
export type EspecieVacina = 'cachorro' | 'gato';

export type VacinaRecomendada = {
  codigo: string;
  nome: string;
  descricao: string;
  apenasHistorico?: boolean;
};

export const VACINAS_RECOMENDADAS: Record<
  EspecieVacina,
  VacinaRecomendada[]
> = {
  cachorro: [
    {
      codigo: 'polivalente_canina',
      nome: 'Polivalente (V8 ou V10)',
      descricao:
        'Protege contra cinomose, parvovirose e outras doenças.',
    },
    {
      codigo: 'raiva',
      nome: 'Antirrábica',
      descricao: 'Protege contra a raiva.',
    },
  ],

  gato: [
    {
      codigo: 'polivalente_felina',
      nome: 'Polivalente felina (V3, V4 ou V5)',
      descricao:
        'Protege contra panleucopenia, rinotraqueíte e calicivirose.',
    },
    {
      codigo: 'raiva',
      nome: 'Antirrábica',
      descricao: 'Protege contra a raiva.',
    },
  ],
};
