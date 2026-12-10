#!/usr/bin/env python3
"""Mise à jour automatique de data/ephy-vigne.json depuis les données ouvertes e-Phy (Anses, data.gouv.fr).
Lancé chaque semaine par .github/workflows/maj-donnees.yml. Écrit le fichier seulement si les contrôles passent.
Test local : python3 tools/maj_ephy.py --zip chemin/vers/archive.zip --date 2026-12-09"""
import io, json, os, re, sys, tempfile, urllib.request, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import extract_ephy

API = "https://www.data.gouv.fr/api/1/datasets/575e9fac88ee38072a640390/"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "ephy-vigne.json")
UA = {"User-Agent": "chai-bio-maj-donnees (+https://chai-bio.netsui.fr)"}

def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read()

def trouver():
    d = json.loads(get(API))
    best = None
    for r in d.get("resources", []):
        m = re.search(r"decisionamm-intrant-format-csv-(\d{8})-utf8\.zip$", r.get("title", "") or r.get("url", ""))
        if m and (best is None or m.group(1) > best[0]): best = (m.group(1), r["url"])
    if not best: raise SystemExit("ERREUR : archive CSV UTF-8 introuvable dans le jeu de données")
    s = best[0]
    return s[:4] + "-" + s[4:6] + "-" + s[6:], best[1]

def controle(doc, ancien):
    p = doc["p"]
    if len(p) < 300: raise SystemExit("ERREUR : seulement %d produits (300 attendus au moins)" % len(p))
    if sum(1 for x in p if x["b"]) < 100: raise SystemExit("ERREUR : moins de 100 produits bio")
    if sum(1 for x in p if x.get("cu")) < 5: raise SystemExit("ERREUR : moins de 5 produits avec teneur en cuivre métal")
    for x in p:
        if not (x["a"] and x["n"] and x["u"]): raise SystemExit("ERREUR : produit incomplet " + str(x.get("a")))
    if ancien and len(p) < 0.8 * len(ancien["p"]):
        raise SystemExit("ERREUR : %d produits contre %d avant (baisse de plus de 20 %%)" % (len(p), len(ancien["p"])))

def main():
    args = sys.argv[1:]
    if "--zip" in args:
        data = open(args[args.index("--zip") + 1], "rb").read(); date = args[args.index("--date") + 1]
    else:
        date, url = trouver(); data = get(url)
    ancien = None
    if os.path.exists(OUT):
        ancien = json.load(open(OUT, encoding="utf-8"))
        if ancien.get("date") == date:
            print("Déjà à jour (données du %s)" % date); return
    with tempfile.TemporaryDirectory() as tmp:
        zipfile.ZipFile(io.BytesIO(data)).extractall(tmp)
        doc = extract_ephy.build(tmp, date)
    controle(doc, ancien)
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=False, separators=(",", ":"))
    chg = "" if not ancien else " (%+d produits)" % (len(doc["p"]) - len(ancien["p"]))
    print("Mis à jour : %d produits, données du %s%s" % (len(doc["p"]), date, chg))

if __name__ == "__main__":
    main()
