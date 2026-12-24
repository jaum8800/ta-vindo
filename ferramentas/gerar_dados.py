"""Transforma o GTFS da SPTrans nos arquivos pequenos que o aplicativo usa.

Uso: python ferramentas/gerar_dados.py PASTA_DO_GTFS
O GTFS é baixado em https://www.sptrans.com.br/desenvolvedores/ (precisa de cadastro).
"""
import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

GTFS = Path(sys.argv[1])
SAIDA = Path(__file__).resolve().parent.parent / "public" / "dados"
PACOTES = 16          # em quantos arquivos os trajetos são divididos
TOLERANCIA = 6        # metros de desvio aceitos ao simplificar o desenho
M_LAT, M_LON = 110_900, 102_050  # metros por grau em São Paulo


def ler(nome):
    with open(GTFS / f"{nome}.txt", encoding="utf-8-sig", newline="") as arquivo:
        yield from csv.DictReader(arquivo)


def segundos(texto):
    h, m, s = map(int, texto.split(":"))
    return h * 3600 + m * 60 + s


def simplificar(p):
    """Douglas-Peucker: tira os pontos que quase não mudam o desenho."""
    fica = np.zeros(len(p), bool)
    fica[[0, -1]] = True
    pilha = [(0, len(p) - 1)]
    while pilha:
        a, b = pilha.pop()
        if b - a < 2:
            continue
        meio, d = p[a + 1:b], p[b] - p[a]
        t = np.clip((meio - p[a]) @ d / max(d @ d, 1e-9), 0, 1)
        longe = np.hypot(*(meio - p[a] - t[:, None] * d).T)
        i = int(longe.argmax())
        if longe[i] > TOLERANCIA:
            c = a + 1 + i
            fica[c] = True
            pilha += [(a, c), (c, b)]
    return p[fica]


def distancias(linha, pontos):
    """Quantos metros depois do início da linha fica cada ponto, sempre avançando.

    Escolhe o encaixe com a menor soma de afastamentos, para não errar
    quando a linha passa duas vezes pela mesma rua.
    """
    a, d = linha[:-1], np.diff(linha, axis=0)
    tamanho = np.hypot(*d.T)
    inicio = np.concatenate([[0], np.cumsum(tamanho)])
    custo, opcoes, volta = None, [], []
    for p in pontos:
        t = np.clip(((p - a) * d).sum(1) / np.maximum(tamanho**2, 1e-9), 0, 1)
        longe = np.hypot(*(p - a - t[:, None] * d).T)
        onde = inicio[:-1] + t * tamanho
        bons = np.flatnonzero(longe <= longe.min() + 60)
        onde, longe = onde[bons], longe[bons]
        if custo is None:
            custo, de = longe, np.zeros(len(bons), int)
        else:
            ordem = np.where(opcoes[-1][None, :] <= onde[:, None] + 1, custo[None, :], custo.min() + 1e6)
            de = ordem.argmin(1)
            custo = longe + ordem.min(1)
        opcoes.append(onde)
        volta.append(de)
    i, saida = int(custo.argmin()), []
    for onde, de in zip(reversed(opcoes), reversed(volta)):
        saida.append(onde[i])
        i = de[i]
    return np.maximum.accumulate(saida[::-1]), inicio[-1]


def compactar(p):
    """Mesmo formato de polilinha do Google: texto curto em vez de números."""
    texto, antes = [], [0, 0]
    for par in np.rint(p * 1e5).astype(int).tolist():
        for k in (0, 1):
            v = par[k] - antes[k]
            antes[k] = par[k]
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 32:
                texto.append(chr((32 | v & 31) + 63))
                v >>= 5
            texto.append(chr(v + 63))
    return "".join(texto)


def gravar(caminho, dados):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


rotas = [r for r in ler("routes") if r["route_type"] == "3"]
posicao = {r["route_id"]: i for i, r in enumerate(rotas)}
viagens = {v["trip_id"]: v for v in ler("trips") if v["route_id"] in posicao}

horarios = defaultdict(list)
for h in ler("stop_times"):
    if h["trip_id"] in viagens:
        horarios[h["trip_id"]].append((int(h["stop_sequence"]), h["stop_id"], segundos(h["arrival_time"])))

intervalos = {v: [0] * 24 for v in viagens}
for f in ler("frequencies"):
    if f["trip_id"] in viagens:
        assert f["start_time"].endswith(":00:00"), f
        intervalos[f["trip_id"]][int(f["start_time"][:2]) % 24] = int(f["headway_secs"])

usadas = {p for lista in horarios.values() for _, p, _ in lista}
paradas = sorted((p for p in ler("stops") if p["stop_id"] in usadas), key=lambda p: int(p["stop_id"]))
indice = {p["stop_id"]: i for i, p in enumerate(paradas)}
lugar = np.array([[float(p["stop_lat"]), float(p["stop_lon"])] for p in paradas])

desenhos = defaultdict(list)
precisa = {v["shape_id"] for v in viagens.values()}
for s in ler("shapes"):
    if s["shape_id"] in precisa:
        desenhos[s["shape_id"]].append((int(s["shape_pt_sequence"]), float(s["shape_pt_lat"]), float(s["shape_pt_lon"])))

escala = np.array([M_LAT, M_LON])
linhas = [[r["route_short_name"], r["route_long_name"], r["route_color"], [None, None]] for r in rotas]
passam = [[] for _ in paradas]
pacotes = [{} for _ in range(PACOTES)]
for viagem, v in viagens.items():
    n, sentido = posicao[v["route_id"]], int(v["direction_id"])
    assert linhas[n][3][sentido] is None, viagem
    lista = sorted(horarios[viagem])
    pontos = [indice[p] for _, p, _ in lista]
    desenho = simplificar(np.array([x[1:] for x in sorted(desenhos[v["shape_id"]])]) * escala)
    onde, total = distancias(desenho, lugar[pontos] * escala)
    duracao = lista[-1][2] - lista[0][2]
    # [destino, dias em que roda, minutos de viagem, metros, intervalo em segundos por hora do dia]
    linhas[n][3][sentido] = [v["trip_headsign"], v["service_id"], round(duracao / 60), round(total), intervalos[viagem]]
    for ordem, (p, m) in enumerate(zip(pontos, onde)):
        if ordem < len(pontos) - 1:  # no ponto final ninguém embarca
            passam[p] += [n * 2 + sentido, round(m)]
    pacotes[n % PACOTES].setdefault(rotas[n]["route_short_name"], [None, None])[sentido] = [
        compactar(desenho / escala), pontos, [round(m) for m in onde]]

endereco = next(ler("agency"))["agency_url"]
versao = re.search(r"versao=(\d\d)(\d\d)(\d\d)", endereco)
gravar(SAIDA / "linhas.json", {"versao": "{}/{}/20{}".format(*versao.groups()) if versao else "", "pacotes": PACOTES, "linhas": linhas})
gravar(SAIDA / "paradas.json", {
    "codigo": [int(p["stop_id"]) for p in paradas],
    "nome": [re.sub(r"\s*Ref\.?:\s*", ", ", p["stop_name"]).strip(" ,") for p in paradas],
    "referencia": [re.sub(r"\s*Ref\.?:\s*", " · ", p["stop_desc"]).strip(" ·") for p in paradas],
    "lat": np.rint(lugar[:, 0] * 1e5).astype(int).tolist(),
    "lon": np.rint(lugar[:, 1] * 1e5).astype(int).tolist(),
    "passam": passam,
})
for i, pacote in enumerate(pacotes):
    gravar(SAIDA / "trajetos" / f"{i}.json", pacote)
print(f"{len(linhas)} linhas, {len(paradas)} pontos, {len(viagens)} trajetos")
