// Palavras certas para cada transporte
const PALAVRAS = {
  onibus: { nome: 'Ônibus', o: 'o ônibus', este: 'neste ônibus', no: 'no ônibus', ponto: 'ponto', pontos: 'pontos' },
  trem: { nome: 'Trem', o: 'o trem', este: 'neste trem', no: 'no trem', ponto: 'estação', pontos: 'estações' },
  metro: { nome: 'Metrô', o: 'o metrô', este: 'neste metrô', no: 'no metrô', ponto: 'estação', pontos: 'estações' }
};
export const veiculo = linha => PALAVRAS[linha?.modo] ?? PALAVRAS.onibus;
export const MODOS_PUBLICOS = { onibus: 'usarOnibus', trem: 'usarTrem', metro: 'usarMetro' };
export const nomeDoModo = m => PALAVRAS[m].nome;
/** "linha 8000-10" ou "Linha 7 Rubi". */
export const nomeDaLinha = l => (l.modo === 'onibus' ? `linha ${l.numero}` : l.nome);
/** "outro ônibus", "o trem" ou "outro trem". */
export const seguinte = (antes, depois) => (antes.modo === depois.modo ? `outro ${veiculo(depois).nome.toLowerCase()}` : veiculo(depois).o);
/** Trocar de trem ou metrô sem sair para a rua. */
export const porDentro = (antes, depois) => !!antes && !!depois && antes.modo !== 'onibus' && depois.modo !== 'onibus';
export const trocasDe = n => (n === 1 ? 'Sem troca' : n === 2 ? '1 troca' : `${n - 1} trocas`);
