import { useEffect, useRef, useState } from 'react';

const Fala = window.SpeechRecognition ?? window.webkitSpeechRecognition;
export const temVoz = !!Fala;
const RECADOS = {
  'not-allowed': 'O microfone está bloqueado. Libere nas permissões do site e tente de novo.',
  'service-not-allowed': 'O microfone está bloqueado. Libere nas permissões do site e tente de novo.',
  'audio-capture': 'Não achei o microfone deste aparelho.',
  'no-speech': 'Não ouvi nada. Toque no microfone e fale de novo.',
  network: 'A pesquisa por voz precisa de internet.'
};

/** Pesquisa por voz do próprio navegador. `escrever` recebe o texto enquanto a pessoa fala. */
export function useVoz(escrever) {
  const [ouvindo, mudar] = useState(false);
  const [recado, avisar] = useState('');
  const fala = useRef(null);
  function parar() { fala.current?.abort(); fala.current = null; mudar(false); }
  useEffect(() => parar, []);
  function ouvir() {
    parar();
    avisar('');
    const f = fala.current = new Fala();
    f.lang = 'pt-BR';
    f.interimResults = true;
    f.onresult = e => { if (fala.current === f) escrever([...e.results].map(r => r[0].transcript).join('').trim().replace(/[.!?]+$/, '')); };
    f.onerror = e => { if (fala.current === f && e.error !== 'aborted') avisar(RECADOS[e.error] ?? 'A pesquisa por voz falhou. Tente de novo.'); };
    f.onend = () => { if (fala.current === f) { fala.current = null; mudar(false); } };
    try { f.start(); mudar(true); } catch { fala.current = null; avisar(RECADOS.network); }
  }
  return { pode: !!Fala, ouvindo, recado, ouvir, parar };
}
