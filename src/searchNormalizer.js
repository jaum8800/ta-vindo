// Arruma o que a pessoa digitou antes de pesquisar: tira acento, corrige erros comuns e abre siglas de São Paulo.

/** Sem acento, minúsculo e sem pontuação: "Éden, 2" vira "eden 2". */
export const semAcento = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Erros e abreviações. Valem para a palavra inteira
const CORRECOES = [
  [/\bcampos\b(?= (da|de|do|univ|unic|uni|fmu|usp|puc|anhembi|butanta|memorial|vergueiro))/g, 'campus'], [/\bcampuz?\b/g, 'campus'],
  [/\buni ?c ?sul\b|\bunicsu\b|\bunisul\b|\bunicul\b/g, 'unicsul'], [/\buni ?nove\b|\buninov\b/g, 'uninove'], [/\banhembi ?murumbi\b|\bayembi\b|\banhenbi\b/g, 'anhembi morumbi'],
  [/\bmac?ken?[sz]ie\b|\bmakenzie\b|\bmack\b/g, 'mackenzie'], [/\bpuc ?sp\b/g, 'puc'], [/\bus ?p\b(?= |$)/g, 'usp'],
  [/\be ?tec\b|\bete[ck]\b|\bet[ei]qu?e\b/g, 'etec'], [/\bfa ?te[ck]\b|\bfatequi?\b/g, 'fatec'], [/\bsena[ck]\b/g, 'senac'], [/\bcenai\b/g, 'senai'],
  [/\bunivers?\b|\buniv\b/g, 'universidade'], [/\bfacul\b|\bfac\b|\bfaculd\b/g, 'faculdade'], [/\bcol\b/g, 'colegio'], [/\besc\b/g, 'escola'], [/\btec\b/g, 'tecnica'], [/\bprof\b/g, 'professor'], [/\bprofa\b/g, 'professora'], [/\bdr\b/g, 'doutor'], [/\bdra\b/g, 'doutora'],
  [/\bterm\b|\btermi\b/g, 'terminal'], [/\best\b|\bestac\b|\bestassao\b/g, 'estacao'], [/\bmetro\b/g, 'metro'], [/\bpq\b|\bpque\b|\bparq\b/g, 'parque'], [/\bjd\b|\bjdim\b|\bjard\b/g, 'jardim'], [/\bvl\b/g, 'vila'], [/\bcid\b/g, 'cidade'], [/\bsta\b/g, 'santa'], [/\bsto\b/g, 'santo'],
  [/\bhosp\b|\bospital\b|\bhospit\b/g, 'hospital'], [/\bps\b/g, 'pronto socorro'], [/\bpronto ?s[oc]+orro\b/g, 'pronto socorro'], [/\bposto de saude\b|\bpostinho\b/g, 'ubs'],
  [/\bshop\b|\bshoping\b|\bxopp?ing\b|\bshoppin\b/g, 'shopping'], [/\bpoupa tempo\b|\bpopa ?tempo\b/g, 'poupatempo'], [/\brodov\b/g, 'rodoviaria'], [/\bbib\b/g, 'biblioteca'],
  // Jeitos de falar daqui
  [/\bibira\b|\bibirapoera\b/g, 'ibirapuera'], [/\bcongas\b/g, 'congonhas'], [/\bcumbica\b/g, 'aeroporto guarulhos'], [/\bconsola\b/g, 'consolacao'], [/\bitaquerao\b/g, 'neo quimica arena'], [/\ballianz\b/g, 'allianz parque'], [/\bjaragua do norte\b/g, 'jaragua'], [/\bbarra ?funda\b/g, 'barra funda']
];

/** Siglas conhecidas e o nome completo, com acento, do jeito que os mapas escrevem. */
export const SIGLAS = {
  etec: 'escola técnica estadual', fatec: 'faculdade de tecnologia', ee: 'escola estadual', emef: 'escola municipal de ensino fundamental', emei: 'escola municipal de educação infantil',
  cei: 'centro de educação infantil', ceu: 'centro educacional unificado', ubs: 'unidade básica de saúde', upa: 'unidade de pronto atendimento', ama: 'assistência médica ambulatorial',
  unicsul: 'universidade cruzeiro do sul', uninove: 'universidade nove de julho', usp: 'universidade de são paulo', unifesp: 'universidade federal de são paulo', unesp: 'universidade estadual paulista',
  unip: 'universidade paulista', usjt: 'universidade são judas', puc: 'pontifícia universidade católica', fmu: 'faculdades metropolitanas unidas', fgv: 'fundação getulio vargas',
  uam: 'universidade anhembi morumbi', unicid: 'universidade cidade de são paulo', unisa: 'universidade santo amaro', ifsp: 'instituto federal', masp: 'museu de arte de são paulo', hc: 'hospital das clínicas', ccsp: 'centro cultural são paulo', mis: 'museu da imagem e do som'
};
// Só para o serviço de endereços da internet, onde a rua vem por extenso
const RUAS = { av: 'avenida', r: 'rua', estr: 'estrada', pca: 'praça', pça: 'praça', al: 'alameda', jd: 'jardim', vl: 'vila', pq: 'parque', term: 'terminal', shop: 'shopping', hosp: 'hospital', ps: 'pronto socorro' };
const ABERTAS = Object.fromEntries(Object.entries(SIGLAS).map(([s, n]) => [s, semAcento(n)]));

/** Corrige a digitação, mas mantém as siglas: "Facul unic sul" vira "faculdade unicsul". */
export const corrigir = texto => CORRECOES.reduce((t, [de, para]) => t.replace(de, para), semAcento(texto)).replace(/ +/g, ' ').trim();
/** Abre as siglas de um texto já corrigido: "etec jaragua" vira "escola tecnica estadual jaragua". */
export const abrirSiglas = texto => texto.split(' ').map(p => ABERTAS[p] ?? p).join(' ');
/** O texto pronto para pesquisar, nos dois jeitos: com a sigla e por extenso. */
export function normalizar(texto) {
  const sigla = corrigir(texto);
  return { sigla, extenso: abrirSiglas(sigla) };
}
/** Para o serviço de endereços: nome completo com acento. Devolve null se não mudou nada. */
export function porExtenso(texto) {
  const novo = texto.split(/\s+/).map(p => { const k = p.toLowerCase().replace(/\.$/, ''); return SIGLAS[k] ?? RUAS[k] ?? p; }).join(' ');
  return novo === texto ? null : novo;
}
/** Rua com número, CEP, coordenada ou pergunta: a base de lugares não responde, melhor ir para a internet. */
export const pareceEndereco = texto => /\d{5}-?\d{3}|^-?\d+\.\d+|\?|^(r|rua|av|avenida|al|alameda|estr|estrada|rod|rodovia|pca|praca|praça|travessa|tv|viela|largo)\.?\s|[a-zà-ú]{3,}.*[\s,]\d{1,5}$/i.test(texto.trim());
