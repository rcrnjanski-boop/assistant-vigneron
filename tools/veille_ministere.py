#!/usr/bin/env python3
"""Veille de la page du ministère sur le registre phytosanitaire électronique.
Compare le texte de la page et la liste de ses liens à la dernière version connue (data/veille-ministere.json).
S'il y a un changement, écrit tools/alerte.md (le workflow en fait une issue GitHub) et met à jour le fichier de référence.
Test local : python3 tools/veille_ministere.py --html page.html"""
import hashlib, html, json, os, re, sys, urllib.request
URL = "https://agriculture.gouv.fr/le-registre-dutilisation-des-produits-phytopharmaceutiques-au-format-electronique"
D = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(D, "..", "data", "veille-ministere.json")
ALERTE = os.path.join(D, "alerte.md")
UA = {"User-Agent": "Mozilla/5.0 (compatible; chai-bio-veille; +https://chai-bio.netsui.fr)"}

def analyser(h):
    m = re.search(r"<main\b.*?</main>", h, re.S | re.I)
    corps = m.group(0) if m else h
    corps = re.sub(r"<(script|style|nav|header|footer)\b.*?</\1>", " ", corps, flags=re.S | re.I)
    liens = sorted(set(l for l in re.findall(r'href="([^"#]+)"', corps) if re.search(r"\.(xlsx?|ods|csv|json|xml|pdf|zip)(\?|$)", l, re.I) or "registre" in l.lower() or "phyto" in l.lower()))
    texte = html.unescape(re.sub(r"<[^>]+>", " ", corps))
    texte = re.sub(r"\s+", " ", texte).strip()
    return {"hash": hashlib.sha256(texte.encode()).hexdigest(), "longueur": len(texte), "liens": liens}

def main():
    if "--html" in sys.argv:
        h = open(sys.argv[sys.argv.index("--html") + 1], encoding="utf-8").read()
    else:
        h = urllib.request.urlopen(urllib.request.Request(URL, headers=UA), timeout=60).read().decode("utf-8", "replace")
    cur = analyser(h)
    if cur["longueur"] < 500: raise SystemExit("ERREUR : page vide ou illisible (%d caractères), blocage possible du site" % cur["longueur"])
    old = json.load(open(REF, encoding="utf-8")) if os.path.exists(REF) else None
    if old is None:
        json.dump(cur, open(REF, "w", encoding="utf-8"), ensure_ascii=False, indent=1); print("Référence créée"); return
    if cur["hash"] == old["hash"]: print("Page inchangée"); return
    nouveaux = [l for l in cur["liens"] if l not in old["liens"]]
    perdus = [l for l in old["liens"] if l not in cur["liens"]]
    lignes = ["La page du ministère sur le registre phytosanitaire électronique a changé.", "", URL, ""]
    if nouveaux: lignes += ["Nouveaux liens (tableur modèle ou notice possible) :"] + ["- " + l for l in nouveaux] + [""]
    if perdus: lignes += ["Liens disparus :"] + ["- " + l for l in perdus] + [""]
    if not nouveaux and not perdus: lignes += ["Seul le texte a changé (aucun lien nouveau ou disparu) : probablement une précision, à lire quand même.", ""]
    lignes += ["Prochaine étape : ouvrir la page, voir si un tableur modèle, une notice de format ou une date a changé, puis recaler l'export du registre."]
    open(ALERTE, "w", encoding="utf-8").write("\n".join(lignes) + "\n")
    json.dump(cur, open(REF, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("Changement détecté")

if __name__ == "__main__":
    main()
