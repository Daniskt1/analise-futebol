"""Baixa os jogos da temporada (football-data.co.uk) e atualiza o index.html."""
import csv, io, json, os, re, sys, urllib.request
from datetime import date, datetime
from pathlib import Path

PAGINA = Path(__file__).with_name("index.html")
COLS = "FTHG FTAG HTHG HTAG Referee HxG AxG HS AS HST AST HF AF HC AC HY AY HR AR".split()

hoje = date.today()
ano = hoje.year if hoje.month >= 8 else hoje.year - 1
url = f"https://www.football-data.co.uk/mmz4281/{ano % 100:02d}{(ano + 1) % 100:02d}/E0.csv"
try:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    texto = urllib.request.urlopen(req, timeout=40).read().decode("utf-8-sig", "replace")
except OSError as e:
    sys.exit(f"Nao consegui baixar os dados ({e}). O site continua com os dados antigos.")

jogos, pulados = [], 0
for l in csv.DictReader(io.StringIO(texto)):
    if not l.get("HomeTeam"):
        continue
    try:
        linha = [datetime.strptime(l["Date"], "%d/%m/%Y").strftime("%Y-%m-%d"), l["HomeTeam"], l["AwayTeam"]]
        for c in COLS:
            linha.append(l[c].strip() if c == "Referee" else float(l[c]) if "xG" in c else int(l[c]))
        jogos.append(linha)
    except (KeyError, ValueError):
        pulados += 1

times = {t for j in jogos for t in j[1:3]}
if len(jogos) < 40 or len(times) != 20:
    sys.exit(f"Dados insuficientes ({len(jogos)} jogos, {len(times)} times). Nada foi alterado.")

dados = json.dumps({"jogos": jogos}, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace("],[", "],\n[")
html = PAGINA.read_text(encoding="utf-8")
novo, n = re.subn(r"/\*INICIO\*/.*?/\*FIM\*/", lambda _: f"/*INICIO*/{dados}/*FIM*/", html, count=1, flags=re.S)
if n != 1:
    sys.exit("Nao achei o lugar dos dados no index.html. Nada foi alterado.")
tmp = PAGINA.with_suffix(".tmp")
tmp.write_text(novo, encoding="utf-8")
os.replace(tmp, PAGINA)
print(f"Pronto: {len(jogos)} jogos, ate {max(j[0] for j in jogos)}. Pulados por falta de dados: {pulados}.")
