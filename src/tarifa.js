import { tipoDoDia } from './tempo.js';

// Conferido em 24/12/2026. A Prefeitura pode mudar o valor em janeiro de 2027: atualize aqui.
export const TARIFA = {
  desde: '06/01/2026', conferida: '24/12/2026',
  onibus: 5.3, trilho: 5.4, integracao: 9.38,
  embarques: 4, horas: 3
};
export const reais = v => (v === 0 ? 'Grátis' : `R$ ${v.toFixed(2).replace('.', ',')}`);

/** Domingo, Natal, Ano Novo e aniversário da cidade não têm cobrança. Os outros feriados têm. */
export function gratis(dia) {
  const domingo = new Date(`${dia}T12:00:00Z`).getUTCDay() === 0;
  return tipoDoDia(dia) === 'domingo' && (domingo || ['12-25', '01-01', '01-25'].includes(dia.slice(5)));
}

/** Custo de uma viagem só de ônibus municipal, pagando com Bilhete Único comum. */
export function custo(embarques, minutos, dia) {
  if (gratis(dia)) return 0;
  const vezes = minutos > TARIFA.horas * 60 ? 2 : Math.ceil(embarques / TARIFA.embarques);
  return vezes * TARIFA.onibus;
}
