# Tá Vindo

Aplicativo web para quem pega ônibus na cidade de São Paulo. Mostra quando o ônibus chega, como está o trânsito até o ponto e por onde a linha passa. Pode ser instalado no Android e no iPhone pelo navegador.

> Projeto em desenvolvimento. Os ônibus aparecem ao vivo, com o GPS da SPTrans. Quando falta sinal, o aplicativo mostra o horário da tabela e avisa na tela.

## O que faz

- **Abre no mapa**, com a sua posição e os ônibus dos pontos mais perto. As telas abrem por cima dele
- **Pesquisa:** endereço, lugar, CEP, ponto, estação ou linha, com sugestões e recentes
- **Caminhos:** a pé, de carro, de moto ou com até dois ônibus, com tempo e custo
- **Navegação:** mapa inclinado, seta, próxima curva, velocidade e tempo que falta
- **No ônibus:** pontos que faltam, hora de chegada, aviso na barra do celular e alarme 2 pontos antes
- **Ônibus no mapa:** com GPS quando o tempo real está ligado, ou na posição prevista pela tabela
- **Chegada:** minutos, distância, trânsito, idade do sinal do GPS e aviso de dois ônibus colados
- **Meus pontos:** apelido, ordem e linhas favoritas, com os trajetos guardados para usar sem internet
- **Bilhete Único:** contagem das 3 horas e dos 4 ônibus
- **Aparência:** seis cores pastel, tema claro, escuro ou preto, sol forte e modo só texto
- **Saída:** de onde a pessoa está ou de outro lugar que ela escolher
- **Pesquisa:** 4 mil lugares guardados no aplicativo, com siglas, apelidos e tolerância a erro de digitação
- **Tempos:** transporte, a pé, bicicleta, moto e carro, lado a lado
- **Ônibus, trem e metrô:** rotas com até 4 embarques, escolhendo o que usar
- **Troca de ônibus:** onde descer, quanto andar até o próximo e cada linha com a cor da sua região
- **Tipos de mapa:** Padrão, Satélite e Relevo

O histórico está em [CHANGELOG.md](CHANGELOG.md).

## Limites

- Só linhas municipais (SPTrans). Não tem linha intermunicipal, e metrô e trem aparecem só como estação mais próxima.
- A situação do trem e do metrô vem da página da CPTM. Se ela ficar sem atualizar por 45 minutos, o aplicativo mostra a data do aviso e não trata como atual.
- As rotas usam a tabela, sem contar o trânsito, e vão até 4 embarques. Trem e metrô usam o intervalo da tabela da SPTrans, sem posição dos trens. O aviso de falha vem da página da CPTM e só vale quando ela está atualizada.
- O trânsito é uma estimativa feita com a previsão da SPTrans, não uma medição da rua.
- Um site não consegue acender a tela do celular. Com a tela apagada, o alarme conta pelo tempo previsto e depende de o sistema não fechar o navegador. No iPhone toca, mas não vibra.
- O ônibus marcado como "previsto" está onde a tabela diz que ele deveria estar. Não é o GPS dele.
- Carro e moto não contam o trânsito.
- A rota cautelosa olha a distância a pé e o movimento de ônibus. Ela não usa dados de crime e não garante segurança.
- As tarifas ficam em `src/tarifa.js` e precisam ser atualizadas quando a Prefeitura mudar o valor.

## Como funciona

| Parte | O que é |
| --- | --- |
| `src/` | Aplicativo em React, com mapa em MapLibre |
| `src/tempo.js` | Contas de horário, feriado, distância e trânsito |
| `src/rotas.js` | Busca de caminhos, linhas parecidas e noturnas |
| `src/jornada.js` | Andamento da viagem e contagem dos pontos |
| `src/servicos.js` | Endereços, CEP e caminhos pela rua |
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

Linhas, pontos e previsões: [SPTrans](https://www.sptrans.com.br/desenvolvedores/). Mapa: [OpenStreetMap](https://www.openstreetmap.org/copyright), servido pelo [OpenFreeMap](https://openfreemap.org). Relevo: Mapzen Terrain Tiles. Fotos aéreas de 2020: Prefeitura de São Paulo, [GeoSampa](https://geosampa.prefeitura.sp.gov.br). Satélite em volta: [EOxCloudless](https://cloudless.eox.at) 2016, da EOX (contém dados modificados do Copernicus Sentinel 2016 e 2017), CC BY 4.0. Lugares da pesquisa (`public/dados/pois_sp.json`): OpenStreetMap, pela Overpass API, licença ODbL, coletados em 28/12/2026. Endereços: [Photon](https://photon.komoot.io), [Nominatim](https://nominatim.org) e [ViaCEP](https://viacep.com.br). Caminhos: [Valhalla](https://valhalla1.openstreetmap.de), em servidor público com uso limitado. Fonte Archivo, licença OFL. Aplicativo independente, sem ligação com a SPTrans.

## Autor

João Vitor Sousa, [@jaum8800](https://github.com/jaum8800)
