// Endereço do servidor que busca o tempo real (veja servidor/LEIA-ME.md).
// Sem resposta dele, o aplicativo mostra o horário programado, e avisa isso na tela.
export const SERVIDOR = import.meta.env?.VITE_SERVIDOR ?? 'https://ta-vindo.jvfsousa2006.workers.dev';
