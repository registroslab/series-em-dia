// Textos de data, número e país. Datas são texto AAAA-MM-DD: nunca passam por new Date(texto), que muda o dia.

export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const nomesPaises = new Intl.DisplayNames('pt-BR', { type: 'region' });

export const diaDe = (data) => String(Number(data.slice(8, 10)));
export const mesDe = (data) => MESES[Number(data.slice(5, 7)) - 1];
export const dataPorExtenso = (data) => data.split('-').reverse().join('/');

export const decimal = (numero, casas = 1) => numero.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
// Espaço que não quebra: o "h" não pode ir sozinho para a linha de baixo.
export const horas = (minutos) => `${decimal(minutos / 60)}\u00a0h`;

export function notaTmdb(nota, votos) {
  if (!nota || !votos) return '';
  return `${decimal(nota)} (${votos.toLocaleString('pt-BR')} ${votos === 1 ? 'voto' : 'votos'})`;
}

export function nomePais(codigo) {
  try {
    return nomesPaises.of(codigo);
  } catch {
    return codigo;
  }
}

export const contar = (quantos, um, varios) => `${quantos} ${quantos === 1 ? um : varios}`;
export const juntar = (...partes) => partes.filter(Boolean).join(' · ');

export function emDias(dias) {
  return dias === 1 ? 'amanhã' : `em ${dias} dias`;
}

const SITUACOES_TMDB = {
  'Returning Series': 'Em andamento',
  Ended: 'Encerrada',
  Canceled: 'Cancelada',
  'In Production': 'Em produção',
  Planned: 'Planejada',
  Pilot: 'Piloto',
};
export const situacaoTmdb = (situacao) => SITUACOES_TMDB[situacao] ?? situacao;
