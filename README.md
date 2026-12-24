# Tá Vindo

Aplicativo web para quem pega ônibus na cidade de São Paulo. Mostra quando o ônibus chega, como está o trânsito até o ponto e por onde a linha passa. Pode ser instalado no Android e no iPhone pelo navegador.

> Projeto em desenvolvimento. O tempo real depende de uma chave da SPTrans. Sem ela, o aplicativo mostra o horário da tabela e avisa na tela.

## O que faz

- **Meus pontos:** salvar pontos, dar apelido, colocar na ordem e escolher as linhas de cada um
- **Chegada:** minutos, distância do ônibus e as próximas passagens
- **Trânsito:** compara a velocidade até o ponto com a média programada da linha
- **GPS parado:** avisa quando o ônibus parou de mandar a posição e pode não vir
- **Trajeto:** desenho da linha no mapa, todos os pontos e onde está cada ônibus
- **Mapa:** pontos perto de você. A localização não sai do aparelho
- **Sem internet:** abre e mostra os horários da tabela

## Limites

- Só linhas municipais (SPTrans). Não tem linhas intermunicipais, metrô nem trem.
- Não monta rota de um lugar a outro.
- O trânsito é uma estimativa feita com a previsão da SPTrans, não uma medição da rua.
- A tabela informa o intervalo entre as saídas. O horário no ponto é calculado a partir disso.

## Como funciona

| Parte | O que é |
| --- | --- |
| `src/` | Aplicativo em React, com mapa em Leaflet |
| `src/tempo.js` | Contas de horário, feriado, distância e trânsito |
| `servidor/worker.js` | Servidor que guarda a chave e consulta a API Olho Vivo |
| `ferramentas/gerar_dados.py` | Transforma o GTFS da SPTrans (cerca de 70 MB) em 5 MB |
| `testes/` | Testes das contas, dos dados e do servidor |

## Rodar no computador

```bash
npm install
npm run dev
npm test
```

No Windows, também dá para abrir o `abrir.bat`. Para ligar o tempo real, siga [servidor/LEIA-ME.md](servidor/LEIA-ME.md).

## Atualizar as linhas

Baixe o GTFS na área de desenvolvedores da SPTrans, descompacte e rode:

```bash
pip install numpy
python ferramentas/gerar_dados.py PASTA_DO_GTFS
```

Depois, mude o número da `VERSAO` em `public/sw.js`, para os celulares baixarem os dados novos.

## Fontes

Linhas, pontos e previsões: [SPTrans](https://www.sptrans.com.br/desenvolvedores/). Mapa: [OpenStreetMap](https://www.openstreetmap.org/copyright). Fonte Archivo, licença OFL. Aplicativo independente, sem ligação com a SPTrans.

## Autor

João Vitor Sousa, [@jaum8800](https://github.com/jaum8800)
