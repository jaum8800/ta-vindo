# Tá Vindo

Aplicativo web para quem pega ônibus na cidade de São Paulo. Mostra quando o ônibus chega, como está o trânsito até o ponto e por onde a linha passa. Pode ser instalado no Android e no iPhone pelo navegador.

> Projeto em desenvolvimento. O tempo real depende de uma chave da SPTrans. Sem ela, o aplicativo mostra o horário da tabela e avisa na tela.

## O que faz

- **Abre no mapa**, já com você no centro e os ônibus dos 2 pontos mais perto
- **Mapa leve:** desenhado no aparelho, só com as ruas por onde passa ônibus. Funciona sem internet. Dá para trocar por Ruas ou Cinza
- **Pontos no mapa:** toque em um para ver a chegada, o trajeto e os ônibus que vão passar
- **Chegada:** minutos, distância, trânsito, idade do sinal do GPS e aviso de dois ônibus colados
- **Pressa:** avisa quando dá tempo saindo agora ou correndo
- **Para onde:** rotas com até dois ônibus, tempo e custo. Casa e trabalho ficam salvos
- **À noite:** opção de rota mais cautelosa e sugestão das linhas noturnas
- **Viagem:** conta os pontos, toca e vibra 2 pontos antes de descer e manda um link para a família
- **Bilhete Único:** contagem das 3 horas e dos 4 ônibus
- **Leitura fácil:** sol forte, tema preto, tela discreta e modo só texto
- **Meus pontos:** apelido, ordem e linhas favoritas, com os trajetos guardados para usar sem internet

O histórico está em [CHANGELOG.md](CHANGELOG.md).

## Limites

- Só linhas municipais (SPTrans). Não tem linha intermunicipal, e metrô e trem aparecem só como estação mais próxima.
- As rotas usam a tabela, sem contar o trânsito, e vão até dois ônibus.
- O trânsito é uma estimativa feita com a previsão da SPTrans, não uma medição da rua.
- O alarme de descida precisa do aplicativo aberto e da tela acesa. No iPhone toca, mas não vibra.
- A rota cautelosa olha a distância a pé e o movimento de ônibus. Ela não usa dados de crime e não garante segurança.
- As tarifas ficam em `src/tarifa.js` e precisam ser atualizadas quando a Prefeitura mudar o valor.

## Como funciona

| Parte | O que é |
| --- | --- |
| `src/` | Aplicativo em React, com mapa em Leaflet |
| `src/tempo.js` | Contas de horário, feriado, distância e trânsito |
| `src/rotas.js` | Busca de caminhos, linhas parecidas e noturnas |
| `src/CamadaLeve.js` | Mapa leve desenhado no aparelho |
| `servidor/worker.js` | Servidor que guarda a chave e consulta a API Olho Vivo |
| `ferramentas/gerar_dados.py` | Transforma o GTFS da SPTrans (cerca de 70 MB) em 6 MB |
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

Depois, aumente a versão em `package.json`, para os celulares baixarem os dados novos.

## Fontes

Linhas, pontos e previsões: [SPTrans](https://www.sptrans.com.br/desenvolvedores/). Mapa: [OpenStreetMap](https://www.openstreetmap.org/copyright). Fonte Archivo, licença OFL. Aplicativo independente, sem ligação com a SPTrans.

## Autor

João Vitor Sousa, [@jaum8800](https://github.com/jaum8800)
