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
    # [destino, dias em que roda, minutos de viagem, metros, intervalo em segundos por hora do dia, ponto final]
    linhas[n][3][sentido] = [v["trip_headsign"], v["service_id"], round(duracao / 60), round(total), intervalos[viagem], pontos[-1]]
    for ordem, (p, m) in enumerate(zip(pontos, onde)):
        if ordem < len(pontos) - 1:  # no ponto final ninguém embarca
            passam[p] += [n * 2 + sentido, round(m)]
    pacotes[n % PACOTES].setdefault(rotas[n]["route_short_name"], [None, None])[sentido] = [
        compactar(desenho / escala), pontos, [round(m) for m in onde]]

def mapa_leve():
    """Junta os trajetos em um mapa só com as ruas por onde passa ônibus."""
    vizinhos, uso = defaultdict(set), defaultdict(int)
    for forma in precisa:
        trecho = [(round(a * 1e5), round(o * 1e5)) for _, a, o in sorted(desenhos[forma])]
        for a, b in zip(trecho, trecho[1:]):
            if a != b:
                vizinhos[a].add(b)
                vizinhos[b].add(a)
                uso[min(a, b), max(a, b)] += 1
    forte = lambda a, b: uso[min(a, b), max(a, b)] >= 10
    feitas, ruas = set(), ([], [])
    # Começa pelos cruzamentos; o que sobrar é volta fechada
    for inicio in sorted(vizinhos, key=lambda n: len(vizinhos[n]) == 2):
        for proximo in sorted(vizinhos[inicio]):
            antes, agora, tipo = inicio, proximo, forte(inicio, proximo)
            if (min(antes, agora), max(antes, agora)) in feitas:
                continue
            rua = [antes]
            while True:
                feitas.add((min(antes, agora), max(antes, agora)))
                rua.append(agora)
                seguir = [n for n in vizinhos[agora] if n != antes]
                if len(seguir) != 1 or forte(agora, seguir[0]) != tipo or (min(agora, seguir[0]), max(agora, seguir[0])) in feitas:
                    break
                antes, agora = agora, seguir[0]
            ruas[tipo].append(compactar(simplificar(np.array(rua) / 1e5 * escala) / escala))
    # Nome da rua, tirado do nome dos pontos: um a cada 900 metros
    nomes, postos = [], defaultdict(list)
    for i, p in enumerate(paradas):
        nome = re.match(r"((?:Av|R|Estr|Rod|Al|Pça|Lgo|Vd|Viad|Vda|Rua)\.? [^,/]{3,34})", p["stop_name"].strip())
        if nome and all(np.hypot(*((lugar[i] - lugar[j]) * escala)) > 900 for j in postos[nome[1]]):
            postos[nome[1]].append(i)
            nomes.append([nome[1].strip(), round(lugar[i, 0] * 1e5), round(lugar[i, 1] * 1e5), min(9, len(passam[i]) // 4)])
    return {"fracas": ruas[0], "fortes": ruas[1], "nomes": nomes}


def estacoes():
    trilhos = {r["route_id"]: r["route_short_name"].replace("METRÔ", "Metrô ").replace("  ", " ") for r in ler("routes") if r["route_type"] != "3"}
    de = {v["trip_id"]: trilhos[v["route_id"]] for v in ler("trips") if v["route_id"] in trilhos}
    linhas_da = defaultdict(set)
    for h in ler("stop_times"):
        if h["trip_id"] in de:
            linhas_da[h["stop_id"]].add(de[h["trip_id"]])
    juntas = {}
    for p in ler("stops"):
        if p["stop_id"] in linhas_da:
            chave = nome_certo(p["stop_name"])
            e = juntas.setdefault(chave, [chave, round(float(p["stop_lat"]) * 1e5), round(float(p["stop_lon"]) * 1e5), set()])
            e[3] |= linhas_da[p["stop_id"]]
    return [[*e[:3], sorted(e[3])] for e in juntas.values()]


NOMES = {1: "Azul", 2: "Verde", 3: "Vermelha", 4: "Amarela", 5: "Lilás", 6: "Laranja", 7: "Rubi", 8: "Diamante",
         9: "Esmeralda", 10: "Turquesa", 11: "Coral", 12: "Safira", 13: "Jade", 15: "Prata", 17: "Ouro"}


def nome_certo(texto):
    """O GTFS traz os nomes das estações sem alguns acentos e com maiúsculas trocadas."""
    texto = texto.strip().title()
    for errado, certo in (("Jundiai", "Jundiaí"), ("Capao", "Capão"), ("Julio", "Júlio"), ("Bras", "Brás"), ("Oratorio", "Oratório"), ("Moóca", "Mooca"),
                          ("Usp", "USP"), ("Aacd", "AACD"), ("Lobos-", "Lobos -"), ("Cecap", "Cecap"), ("S. N. Sra. De", "Santuário N. Sra. de")):
        texto = re.sub(rf"\b{re.escape(errado)}(?!\w)", certo, texto)
    texto = re.sub(r"\b(Da|De|Do|Das|Dos)\b", lambda m: m[0].lower(), texto)
    texto = re.sub(r"\bIi\b", "II", texto)
    texto = texto.replace("(Linha", "(linha").replace("(Monotrilho", "(monotrilho")
    return re.sub(r"\s*-\s*", " - ", texto)


def trilhos():
    """Trem e metrô, no mesmo formato das linhas de ônibus, em um arquivo só."""
    rotas = [r for r in ler("routes") if r["route_type"] in "12"]
    onde_esta = {r["route_id"]: i for i, r in enumerate(rotas)}
    viagens = {v["trip_id"]: v for v in ler("trips") if v["route_id"] in onde_esta}
    horarios, intervalos, desenhos = defaultdict(list), {v: [0] * 24 for v in viagens}, defaultdict(list)
    for h in ler("stop_times"):
        if h["trip_id"] in viagens:
            horarios[h["trip_id"]].append((int(h["stop_sequence"]), h["stop_id"], segundos(h["arrival_time"])))
    for f in ler("frequencies"):
        if f["trip_id"] in viagens:
            intervalos[f["trip_id"]][int(f["start_time"][:2]) % 24] = int(f["headway_secs"])
    precisa = {v["shape_id"] for v in viagens.values()}
    for s in ler("shapes"):
        if s["shape_id"] in precisa:
            desenhos[s["shape_id"]].append((int(s["shape_pt_sequence"]), float(s["shape_pt_lat"]), float(s["shape_pt_lon"])))
    usadas = {p for lista in horarios.values() for _, p, _ in lista}
    paradas = [p for p in ler("stops") if p["stop_id"] in usadas]
    indice = {p["stop_id"]: i for i, p in enumerate(paradas)}
    lugar = np.array([[float(p["stop_lat"]), float(p["stop_lon"])] for p in paradas])
    linhas, trajetos, passam = [], [], [[] for _ in paradas]
    for r in rotas:
        n, letra = re.search(r"0*(\d+)([A-Z]?)$", r["route_short_name"]).groups()
        # [código, letreiro, nome, modo, cor, sentidos]
        linhas.append([f"L{n}{letra}", f"L{n}", f"Linha {n} {NOMES[int(n)]}", "trem" if r["route_type"] == "2" else "metro", r["route_color"], [None, None]])
        trajetos.append([None, None])
    for viagem, v in viagens.items():
        n, sentido, lista = onde_esta[v["route_id"]], int(v["direction_id"]), sorted(horarios[viagem])
        pontos = [indice[p] for _, p, _ in lista]
        desenho = simplificar(np.array([x[1:] for x in sorted(desenhos[v["shape_id"]])]) * escala)
        onde, total = distancias(desenho, lugar[pontos] * escala)
        linhas[n][5][sentido] = [nome_certo(v["trip_headsign"]), v["service_id"], round((lista[-1][2] - lista[0][2]) / 60), round(total), intervalos[viagem], pontos[-1]]
        for p, m in list(zip(pontos, onde))[:-1]:
            passam[p] += [n * 2 + sentido, round(m)]
        trajetos[n][sentido] = [compactar(desenho / escala), pontos, [round(m) for m in onde]]
    return {
        "linhas": linhas, "trajetos": trajetos, "codigo": [int(p["stop_id"]) for p in paradas], "nome": [nome_certo(p["stop_name"]) for p in paradas],
        "lat": np.rint(lugar[:, 0] * 1e5).astype(int).tolist(), "lon": np.rint(lugar[:, 1] * 1e5).astype(int).tolist(), "passam": passam,
    }


gravar(SAIDA / "trilhos.json", trilhos())
gravar(SAIDA / "ruas.json", mapa_leve())
gravar(SAIDA / "estacoes.json", estacoes())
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
