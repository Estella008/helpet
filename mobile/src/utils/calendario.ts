import { paraISO, type ItemAgenda } from '@/utils/agenda';

export const NOMES_MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export type MesVisivel = { ano: number; mes: number }; // mes: 0 a 11

export function mesDe(dataISO: string): MesVisivel {
  const [ano, mes] = dataISO.split('-').map(Number);
  return { ano, mes: mes - 1 };
}

export function somarMes({ ano, mes }: MesVisivel, delta: number): MesVisivel {
  const data = new Date(ano, mes + delta, 1);
  return { ano: data.getFullYear(), mes: data.getMonth() };
}

/**
 * Células da grade do mês, semana começando no domingo.
 * Posições antes do dia 1 e depois do último dia são null.
 */
export function celulasDoMes({ ano, mes }: MesVisivel): (string | null)[] {
  const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
  const totalDias = new Date(ano, mes + 1, 0).getDate();

  const celulas: (string | null)[] = Array(primeiroDiaSemana).fill(null);
  for (let dia = 1; dia <= totalDias; dia++) {
    celulas.push(paraISO(new Date(ano, mes, dia)));
  }
  while (celulas.length % 7 !== 0) celulas.push(null);
  return celulas;
}

/** { '2026-12-03': [itens do dia] } */
export function agruparPorDia(itens: ItemAgenda[]): Record<string, ItemAgenda[]> {
  const porDia: Record<string, ItemAgenda[]> = {};
  for (const item of itens) {
    (porDia[item.data] ??= []).push(item);
  }
  return porDia;
}