/** Endereço da tela de um lugar, para abrir ou mandar para alguém. */
export const ligacao = (nome, [lat, lon], modo) => `#/lugar?${new URLSearchParams({ n: nome, ll: `${lat.toFixed(5)},${lon.toFixed(5)}`, ...(modo && { modo }) })}`;
