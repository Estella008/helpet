
import { api } from '@/services/api';

export type RespostaVacina =
  | 'tomou'
  | 'nao_tomou'
  | 'nao_sei';

export type SituacaoVacinal = {
  id: number;
  animal: number;
  codigo: string;
  situacao: RespostaVacina;
  agendamento_pendente: boolean;
  atualizado_em: string;
};

export function listarSituacoesVacinais(animalId: number) {
  return api.get<SituacaoVacinal[]>(
    `/agenda/situacoes-vacinais/?animal=${animalId}`
  );
}

export function salvarSituacaoVacinal(
  animalId: number,
  codigo: string,
  situacao: RespostaVacina
) {
  return api.post<SituacaoVacinal>(
    '/agenda/situacoes-vacinais/',
    {
      animal: animalId,
      codigo,
      situacao,
    }
  );
}
