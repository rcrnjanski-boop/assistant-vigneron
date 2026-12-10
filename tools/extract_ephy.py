#!/usr/bin/env python3
"""Extrait de e-Phy pour la vigne : produits professionnels autorisés ayant un usage sur vigne.
Usage : python3 tools/extract_ephy.py <dossier des CSV décompressés> data/ephy-vigne.json <AAAA-MM-JJ>
Source : Anses, catalogue e-Phy, données ouvertes data.gouv.fr (Licence Ouverte). Les données ne sont pas opposables."""
import csv, json, re, sys, os
csv.field_size_limit(10**8)
def build(src, date):
    def rd(name):
        with open(os.path.join(src, name), encoding="utf-8-sig", newline="") as fh:
            return list(csv.DictReader(fh, delimiter=";"))
    def num(v):
        try: return float(str(v).replace(",", "."))
        except Exception: return None
    def fmt(x):
        return ("%g" % x) if x is not None else None
    prods = {r["numero AMM"]: r for r in rd("produits_utf8.csv")}
    usages = {}
    for r in rd("produits_usages_utf8.csv"):
        if not r["identifiant usage"].startswith("Vigne"): continue
        if not r["etat usage"].startswith("Autoris"): continue
        parts = r["identifiant usage"].split("*")
        cible = parts[2] if len(parts) > 2 else ""
        meth = parts[1] if len(parts) > 1 else ""
        lab = cible if meth.startswith("Trt Part.Aer") else (meth + " " + cible).strip()
        u = [lab, num(r["dose retenue"]), r["dose retenue unite"], num(r["nombre max d'application"]), num(r["delai avant recolte jour"]), num(r["intervalle minimum entre applications (jour)"])]
        usages.setdefault(r["numero AMM"], [])
        if u not in usages[r["numero AMM"]]: usages[r["numero AMM"]].append(u)
    SUB = re.compile(r"^(.*?)\s*\(([^)]*(?:\([^)]*\))?[^)]*)\)\s*([\d.,]+)?\s*(g/kg|g/L|%)?\s*$")
    items = []
    for a, us in usages.items():
        p = prods.get(a)
        if not p or p["Etat d’autorisation"] != "AUTORISE" or p["gamme usage"] != "Professionnel": continue
        subs = []
        for s in p["Substances actives"].split("|"):
            s = s.strip()
            if not s: continue
            m = SUB.match(s)
            if m: subs.append((m.group(1).strip(), num(m.group(3)), m.group(4) or ""))
            else: subs.append((s, None, ""))
        seen, txt = set(), []
        for n, t, u in subs:
            k = (n, t, u)
            if k in seen: continue
            seen.add(k); txt.append((n + (" " + fmt(t) + " " + u if t is not None else "")).strip())
        ment = p["mentions autorisees"]
        it = {"a": a, "n": p["nom produit"], "f": p["fonctions"], "s": " | ".join(txt)[:160],
              "b": int("agriculture biologique" in ment), "c": int("biocontr" in ment), "u": us}
        cu = [x for x in seen if re.search(r"cuivre|copper", x[0], re.I)]
        it["cuivre"] = int(bool(cu))
        # teneur en cuivre METAL : seulement si la substance s'appelle « cuivre » ou « cuivre de/du ... » (les autres sont exprimées en composé)
        if len(cu) == 1 and re.match(r"^cuivre( d[eu]\b.*)?$", cu[0][0], re.I) and cu[0][1]:
            t, u = cu[0][1], cu[0][2]
            form = p["formulations"].lower()
            if u == "g/kg": it["cu"], it["cuu"] = t, "g/kg"
            elif u == "g/L": it["cu"], it["cuu"] = t, "g/L"
            elif u == "%" and ("granul" in form or "poudre" in form): it["cu"], it["cuu"] = t * 10, "g/kg"
        items.append(it)
    items.sort(key=lambda x: x["n"])

    return {"src": "Anses, catalogue e-Phy (data.gouv.fr), Licence Ouverte", "date": date, "p": items}


if __name__ == "__main__":
    src, out, date = sys.argv[1], sys.argv[2], sys.argv[3]
    doc = build(src, date)
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=False, separators=(",", ":"))
    print(len(doc["p"]), "produits,", os.path.getsize(out), "octets")
