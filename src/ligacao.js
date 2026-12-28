/** Endereço da tela de um lugar, para abrir ou mandar para alguém. */
export const ligacao = (nome, [lat, lon], modo) => `#/lugar?${new URLSearchParams({ n: nome, ll: `${lat.toFixed(5)},${lon.toFixed(5)}`, ...(modo && { modo }) })}`;
/** Mostra o lugar no mapa antes de calcular o caminho. */
export const previa = (nome, [lat, lon], detalhe) => `#/aqui?${new URLSearchParams({ n: nome, ...(detalhe && { d: detalhe }), ll: `${lat.toFixed(5)},${lon.toFixed(5)}` })}`;
