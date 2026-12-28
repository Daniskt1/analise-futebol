"""Baixa as estatisticas por jogador (ESPN) e grava em jogadores.js. So busca jogos novos ou recentes."""
import json, os, re, sys, unicodedata, urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ARQ = Path(__file__).with_name("jogadores.js")
BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/"
INI = "window.JOGADORES="
VERSAO = 4  # mude para baixar a temporada toda de novo
FPL = "https://fantasy.premierleague.com/api/"  # lesionados, suspensos e desarmes
# nome na ESPN -> nome usado no index.html
TIMES = {"AFC Bournemouth": "Bournemouth", "Brighton & Hove Albion": "Brighton", "Coventry City": "Coventry", "Hull City": "Hull",
         "Ipswich Town": "Ipswich", "Leeds United": "Leeds", "Manchester City": "Man City", "Manchester United": "Man United",
         "Newcastle United": "Newcastle", "Nottingham Forest": "Nott'm Forest", "Tottenham Hotspur": "Tottenham",
         "West Ham United": "West Ham", "Wolverhampton Wanderers": "Wolves", "Leicester City": "Leicester", "Man Utd": "Man United", "Spurs": "Tottenham"}
STATS = ["totalShots", "shotsOnTarget", "foulsCommitted", "foulsSuffered", "offsides", "yellowCards", "redCards", "totalGoals", "goalAssists"]


def pega(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    return json.loads(urllib.request.urlopen(req, timeout=40).read())


def minuto(p, tipo):
    for x in p.get("plays", []):
        m = re.match(r"\d+", x.get("clock", {}).get("displayValue", "")) if x.get(tipo) else None
        if m:
            return min(int(m[0]), 90)


def minutos(p):
    ini = 0 if p["starter"] else minuto(p, "substitution")
    fim = minuto(p, "redCard")
    if fim is None and p["subbedOut"]:
        subs = [int(re.match(r"\d+", x["clock"]["displayValue"])[0]) for x in p.get("plays", []) if x.get("substitution") and re.match(r"\d", x["clock"]["displayValue"])]
        fim = min(max(subs), 90) if subs else None
    return max((90 if fim is None else fim) - (ini or 0), 1)


def posicao(a):
    a = a.split("-")[0]
    return "" if a == "SUB" else "Goleiro" if a == "G" else "Defensor" if a in ("CD", "LB", "RB", "SW", "D") or a.endswith("WB") else "Meia" if a.endswith("M") else "Atacante"


PARTES = {"thigh": "coxa", "knee": "joelho", "hamstring": "posterior da coxa", "ankle": "tornozelo", "back": "costas", "calf": "panturrilha", "groin": "virilha", "foot": "pé", "shoulder": "ombro", "hip": "quadril", "head": "cabeça", "muscle": "muscular", "achilles": "tendão de Aquiles", "toe": "dedo do pé", "wrist": "punho", "hand": "mão", "rib": "costela", "shin": "canela", "leg": "perna", "arm": "braço", "neck": "pescoço", "concussion": "concussão", "illness": "doença"}
MESES = dict(zip("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(), range(1, 13)))


def limpa(t):
    t = unicodedata.normalize("NFKD", t.replace("Ø", "O").replace("ø", "o").replace("ł", "l").replace("ı", "i").replace("đ", "d").replace("ß", "ss").replace("æ", "ae"))
    return re.sub(r"[^a-z ]", " ", "".join(c for c in t if not unicodedata.combining(c)).lower()).split()


def motivo(st, chance, news):
    n = news.lower()
    m = re.search(r"(?:back|until) (\d+) ([A-Z][a-z]{2})", news)
    volta = f", até {m[1]}/{MESES.get(m[2], 0):02d}" if m and st == "s" else f", volta prevista {m[1]}/{MESES.get(m[2], 0):02d}" if m else ""
    if st == "s":
        return "suspenso" + volta
    if st in "un":
        return "saiu do clube ou não pode jogar"
    parte = next((v for k, v in PARTES.items() if re.search(rf"\b{k}\b", n)), "")
    base = parte if parte in ("doença", "concussão") else f"lesão ({parte})" if parte else "lesão" if "injury" in n else "sem condição"
    return ("dúvida, " + base + (f", {chance}% de chance" if chance is not None else "") if st == "d" else base) + volta


def ausencias(jog):
    """id ESPN -> [chance de jogar, motivo] e id ESPN -> id no Fantasy Premier League, cruzando os nomes."""
    b = pega(FPL + "bootstrap-static/")
    clube = {t["id"]: TIMES.get(t["name"], t["name"]) for t in b["teams"]}
    fora, sem, par = {}, [], {}
    for t in set(clube.values()):
        el = [(e, set(limpa(e["first_name"] + " " + e["second_name"])), limpa(e["web_name"])) for e in b["elements"] if clube[e["team"]] == t]
        for k, p in jog.items():
            if p["t"] != t:
                continue
            n = limpa(p["n"])
            nota = []
            for e, tudo, web in el:
                s = 2 * sum(x in tudo or x in web for x in n) + (2 if n[-1] in web or n[-1] in tudo else 0) + any(x[:3] == n[0][:3] for x in tudo) + (len(n) == 1 and n == web)
                nota.append((s, e["minutes"], e))
            nota.sort(key=lambda x: x[:2], reverse=True)
            if not nota or nota[0][0] < 3:
                sem.append(f"{p['n']} ({t})")
                continue
            e = nota[0][2]
            par[k] = e["id"]
            if e["status"] != "a":
                c = e["chance_of_playing_next_round"]
                fora[k] = [c if e["status"] == "d" and c is not None else 50 if e["status"] == "d" else 0, motivo(e["status"], c, e["news"] or "")]
    return fora, sem, par, clube


def desarmes(jog, jogos, par, clube, corte):
    """Preenche a coluna 14 de cada jogo do jogador com os desarmes (certos ou nao). None = sem dado."""
    rodada = {(clube[f["team_h"]], clube[f["team_a"]]): f["event"] for f in pega(FPL + "fixtures/") if f["event"]}
    pend = [(k, l) for k, p in jog.items() for l in p["j"] if k in par and (l[14] is None or jogos[l[0]][0] >= corte)]
    rods = sorted({rodada.get(tuple(jogos[l[0]][1:3])) for _, l in pend} - {None})
    with ThreadPoolExecutor(4) as ex:
        vivo = dict(zip(rods, ex.map(lambda g: {e["id"]: e for e in pega(f"{FPL}event/{g}/live/")["elements"]}, rods)))
    for k, l in pend:
        e = vivo.get(rodada.get(tuple(jogos[l[0]][1:3])), {}).get(par[k])
        # com dois jogos na mesma rodada o total nao separa um do outro
        if e and len(e["explain"]) == 1 and e["stats"]["minutes"]:
            l[14] = e["stats"].get("tackles")


def main():
    hoje = date.today()
    ano = hoje.year if hoje.month >= 8 else hoje.year - 1
    jogos, jog = {}, {}
    if ARQ.exists():
        antigo = json.loads(ARQ.read_text(encoding="utf-8")[len(INI):].rstrip().rstrip(";"))
        if antigo.get("ano") == ano and antigo.get("v") == VERSAO:
            jogos, jog = antigo["jogos"], antigo["jog"]
    ids, mes = {}, date(ano, 8, 1)
    while mes <= hoje:
        for e in pega(f"{BASE}scoreboard?dates={mes:%Y%m}&limit=200")["events"]:
            if e["status"]["type"].get("completed") and e["status"]["type"]["name"] == "STATUS_FULL_TIME":
                ids[e["id"]] = e["date"][:10]
        mes = (mes + timedelta(days=32)).replace(day=1)
    corte = str((datetime.now(timezone.utc) - timedelta(days=4)).date())
    novos = [i for i, d in ids.items() if i not in jogos or d >= corte]

    def baixa(i):
        try:
            return i, pega(f"{BASE}summary?event={i}")
        except (OSError, ValueError):
            return i, None

    with ThreadPoolExecutor(4) as ex:
        baixados = list(ex.map(baixa, novos))
    falhas = 0
    for i, m in baixados:
        lados = {r["homeAway"]: r for r in (m or {}).get("rosters", []) if r.get("roster")}
        if len(lados) != 2:
            falhas += 1
            continue
        des = {t["team"]["id"]: int(float(x["displayValue"])) for t in m["boxscore"]["teams"] for x in t.get("statistics", []) if x["name"] == "totalTackles"}
        placar = {x["homeAway"]: int(x["score"]) for x in m["header"]["competitions"][0]["competitors"] if str(x.get("score", "")).isdigit()}
        nome = {k: TIMES.get(r["team"]["displayName"], r["team"]["displayName"]) for k, r in lados.items()}
        jogos[i] = [ids[i], nome["home"], nome["away"], lados["home"].get("formation") or "", lados["away"].get("formation") or ""] + [des.get(lados[x]["team"]["id"]) for x in ("home", "away")] + [placar.get(x) for x in ("home", "away")]
        for p in jog.values():
            p["j"] = [l for l in p["j"] if l[0] != i]
        for lado, r in lados.items():
            for p in r["roster"]:
                s = {x["name"]: x.get("value", 0) for x in p.get("stats", [])}
                if not (p["starter"] or p["subbedIn"]):
                    continue
                a = p["athlete"]
                o = jog.setdefault(a["id"], {"n": a["displayName"], "j": []})
                o["n"] = a["displayName"]
                o["k"] = p.get("jersey", "")
                o["j"].append([i, 0 if lado == "home" else 1, posicao(p.get("position", {}).get("abbreviation", "SUB")), minutos(p)] + [int(s.get(k, 0)) for k in STATS] + [p["position"]["abbreviation"] if p["starter"] else "", None])
    jog = {k: p for k, p in jog.items() if p["j"]}
    for p in jog.values():
        p["j"].sort(key=lambda l: jogos[l[0]][0], reverse=True)
        u = p["j"][0]
        p["t"] = jogos[u[0]][1 + u[1]]
        c = Counter(l[2] for l in p["j"] if l[2])
        p["p"] = c.most_common(1)[0][0] if c else "Reserva"
    if len(jogos) < 40:
        sys.exit("Jogadores: dados insuficientes, nada foi alterado.")
    try:
        fora, sem, par, clube = ausencias(jog)
        em = str(hoje)
        print(f"Ausencias: {len(fora)}. Jogadores nao encontrados na lista: {len(sem)} {', '.join(sem)}")
    except (OSError, KeyError, ValueError, TypeError) as e:
        fora, em = {}, ""
        print(f"Ausencias: nao consegui baixar ({type(e).__name__}). A escalacao sai sem lesionados.")
    else:
        try:
            desarmes(jog, jogos, par, clube, corte)
        except (OSError, KeyError, ValueError, TypeError) as e:
            print(f"Desarmes: nao consegui atualizar ({type(e).__name__}).")
        falta = sum(l[14] is None for p in jog.values() for l in p["j"])
        print(f"Desarmes: {falta} de {sum(len(p['j']) for p in jog.values())} linhas sem dado.")
    txt = INI + json.dumps({"ano": ano, "v": VERSAO, "foraEm": em, "fora": fora, "jogos": jogos, "jog": jog}, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace('},"', '},\n"') + ";\n"
    tmp = ARQ.with_suffix(".tmp")
    tmp.write_text(txt, encoding="utf-8")
    os.replace(tmp, ARQ)
    print(f"Jogadores: {len(jog)} em {len(jogos)} jogos, ate {max(j[0] for j in jogos.values())}. Jogos baixados: {len(novos) - falhas}. Falhas: {falhas}.")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    try:
        main()
    except (OSError, KeyError, ValueError) as e:
        sys.exit(f"Jogadores: nao consegui atualizar ({type(e).__name__}: {e}). Continuam os dados antigos.")
