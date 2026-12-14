/* Tests des fonctions de calcul de js/calc.js (lancer : node --test, depuis la racine du dépôt).
   Les valeurs attendues sont calculées à la main ou tirées des tables sources (OIV, annexes du livre de C. Bonder),
   pas recopiées depuis le code. */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// calc.js est un script de navigateur (variables globales) : on le charge dans le contexte courant.
// fmt() vient de commun.js et sert seulement à fmtQ.
globalThis.fmt = (x, d) => x.toLocaleString("fr-FR", {minimumFractionDigits: d, maximumFractionDigits: d});
vm.runInThisContext(fs.readFileSync(path.join(__dirname, "..", "js", "calc.js"), "utf8"), {filename: "calc.js"});

const proche = (a, b, tol = 1e-9, msg) => assert.ok(Math.abs(a - b) <= tol, msg || `${a} au lieu de ${b} (tolérance ${tol})`);
const maintenant = () => new Date().toISOString();

test("moût : points de la table OIV et bornes", () => {
  const r = moutFromDensity(1.0818);
  proche(r.sugar, 191.9); proche(r.abv, 11.40); proche(r.brix, 20);
  proche(moutFromDensity(1081.8).sugar, 191.9, 1e-9, "densité saisie en g/L (1081,8) acceptée");
  proche(moutFromDensity(1.08405).sugar, (191.9 + 203.3) / 2, 1e-6, "interpolation au milieu de deux lignes");
  proche(moutFromBrix(24).sugar, 237.8);
  proche(moutFromAbv(12.76).dens, 1.0908);
  assert.equal(moutFromDensity(1.030), null, "hors table");
  assert.equal(moutFromBrix(30), null, "hors table");
});

test("SO2 : limites par label, couleur et sucres", () => {
  assert.equal(so2Limit("bio", "rouge", 1).value, 100);
  assert.equal(so2Limit("bio", "rouge", 3).value, 120);
  assert.equal(so2Limit("bio", "rouge", 6).value, 170);
  assert.equal(so2Limit("bio", "blanc", 1).value, 150);
  assert.equal(so2Limit("bio", "rose", 4).value, 170);
  assert.equal(so2Limit("demeter", "rouge", 2).value, 70);
  assert.equal(so2Limit("demeter", "rouge", 35).value, 130);
  assert.equal(so2Limit("demeter", "rouge", 40).value, null);
  assert.ok(so2Limit("demeter", "rouge", 40).note);
  assert.equal(so2Limit("demeter", "blanc", 40).value, 200);
  assert.equal(so2Limit("biodyvin", "rouge", 2, false).value, 80);
  assert.equal(so2Limit("biodyvin", "rouge", 2, true).value, 110);
  assert.equal(so2Limit("biodyvin", "blanc", 8, false).value, 130);
  assert.equal(so2Limit("inconnu", "rouge", 1).value, null);
});

test("sulfitage : solution et métabisulfite", () => {
  // 10 hL à 40 mg/L = 40 g de SO2 ; solution à 80 g/L : 0,5 L = 500 mL
  proche(sulfSolution(1000, 40, 80), 500);
  // 40 g de SO2 avec un métabisulfite à 57,6 % de SO2 : 69,44 g
  proche(sulfPoudre(1000, 40, 57.6), 40 / 0.576);
});

test("assemblage : volume, titre moyen, alcool pur et SO2 pondéré", () => {
  const r = assemble([{v: 100, d: 12, s: 30}, {v: 300, d: 14, s: NaN}]);
  assert.equal(r.V, 400);
  proche(r.abv, 13.5);
  proche(r.pure, 54);
  assert.equal(r.so2, 30, "SO2 pondéré sur les seuls lots renseignés");
  assert.ok(Number.isNaN(assemble([]).abv));
});

test("produit en croix", () => {
  const r = croix(12, 14, 13.5);
  proche(r.fa, 0.25); proche(r.fb, 0.75); proche(r.pa, 0.5); proche(r.pb, 1.5);
  assert.ok(croix(12, 12, 12).err);
  assert.ok(croix(12, 14, 15).err);
});

test("collage : produit pur et préparation", () => {
  // 5 g/hL sur 20 hL = 100 g ; préparation à 10 % (100 g/L) : 1 L
  const r = collage(5, 2000, 10);
  proche(r.m, 100); proche(r.prep, 1);
});

test("correction de température du mustimètre (annexe 10-3)", () => {
  assert.equal(densCorr(1.050, 20).corr, 0);
  proche(densCorr(1.080, 13).corr, -0.00196, 1e-12, "valeur 1,96 retenue à 13 °C pour 1080");
  proche(densCorr(1080, 13).value, 1.080 - 0.00196, 1e-12);
  proche(densCorr(1.000, 13).corr, -0.00103, 1e-12);
  assert.equal(densCorr(1.050, 30), null, "hors table en température");
  assert.equal(densCorr(1.120, 20), null, "hors table en densité");
});

test("correction de température du réfractomètre (annexe 10-1)", () => {
  assert.equal(brixCorr(20, 20).corr, 0);
  proche(brixCorr(20, 25).corr, 0.3);
  proche(brixCorr(15, 10).corr, -0.5);
  proche(brixCorr(25, 30).value, 25.9);
  assert.equal(brixCorr(20, 31), null);
});

test("acidification : conversions et dose", () => {
  proche(acidToMeq(1, "h2so4"), 1000 / 49.04);
  proche(meqToUnit(acidToMeq(1, "h2so4"), "tart"), 75.04 / 49.04, 1e-12, "1 g H2SO4 = 1,53 g d'acide tartrique");
  assert.equal(acidToMeq(12, "meq"), 12);
  // +0,8 g/L H2SO4 sur 50 hL en acide tartrique à 99 %
  const d = acidDose(acidToMeq(0.8, "h2so4"), 5000, "tart", 99);
  proche(d.pureG, 0.8 * 75.04 / 49.04 * 5000, 1e-6);
  proche(d.prodG, d.pureG / 0.99, 1e-6);
  proche(d.gPerL, 0.8 * 75.04 / 49.04, 1e-9);
});

test("cuivre : cumul sur 7 années civiles et plafonds", () => {
  const p = (applis) => ({applis});
  const a = (date, gha, extra) => Object.assign({date, gha}, extra || {});
  // fenêtre 2020 à 2026 pour la campagne 2026 : 2019 exclu
  let r = cuSummary(p([a("2019-06-01", 5000), a("2020-06-01", 4000), a("2026-05-10", 1500)]), 2026, "bio");
  assert.equal(r.cum7, 5500); assert.equal(r.annual, 1500); assert.equal(r.status, "ok");
  assert.equal(r.left7, 28000 - 5500);
  // dépassement des 28 kg
  r = cuSummary(p([2020, 2021, 2022, 2023, 2024, 2025, 2026].map(y => a(y + "-06-01", 4100))), 2026, "bio");
  assert.equal(r.cum7, 28700); assert.equal(r.status, "bad");
  // marge faible : 85 % de 28 kg = 23,8 kg
  r = cuSummary(p([a("2025-06-01", 23800)]), 2026, "bio");
  assert.equal(r.status, "warn"); assert.equal(r.word, "Marge faible");
  // lissage strict : 4 kg par an
  r = cuSummary(p([a("2026-05-01", 2500, {strict: true}), a("2026-06-01", 2000)]), 2026, "bio");
  assert.equal(r.status, "bad"); assert.match(r.word, /annuel strict/);
  r = cuSummary(p([a("2026-05-01", 1000, {strict: true})]), 2026, "bio");
  assert.equal(r.leftYear, 3000, "reste annuel limité par les 4 kg");
  // Demeter : référence 21 kg et 500 g par passage
  r = cuSummary(p([a("2024-06-01", 22000)]), 2026, "demeter");
  assert.equal(r.status, "warn"); assert.equal(r.capLabel, 21000);
  r = cuSummary(p([a("2026-06-01", 600)]), 2026, "demeter");
  assert.equal(r.appWarn, true); assert.equal(r.maxApp, 600);
  r = cuSummary(p([a("2026-06-01", 600, {annuel: true})]), 2026, "demeter");
  assert.equal(r.appWarn, false, "un total annuel n'est pas un passage");
  proche(cuFromDose(2, 200), 400);
});

test("import : contrôle et nettoyage des données", () => {
  assert.equal(cleanImport({app: "autre", parcelles: []}), null);
  assert.equal(cleanImport({app: "outils-de-chai", parcelles: [{nom: "A", applis: [{date: "10/05/2026", gha: 1}]}]}), null, "date invalide refusée");
  const r = cleanImport({app: "outils-de-chai", parcelles: [{nom: "A", ha: "1.5", insee: "69-163x", ilot: "12\n", applis: [
    {date: "2026-05-10", gha: 10, type: "bizarre", unite: "t/ha", amm: "20-00-418", dose: ""}]}]});
  assert.equal(r[0].ha, 1.5); assert.equal(r[0].insee, "69163"); assert.equal(r[0].ilot, "12");
  const e = r[0].applis[0];
  assert.equal(e.type, "autre"); assert.equal(e.unite, ""); assert.equal(e.amm, "2000418"); assert.equal(e.dose, null);
});

test("synchro : fusion des traitements (le plus récent gagne, suppressions propagées)", () => {
  const t1 = "2026-12-01T10:00:00.000Z", t2 = "2026-12-02T10:00:00.000Z";
  const L = {parcelles: [{id: "p1", nom: "Ancien nom", ha: 1, maj: t1, applis: [{id: "a1", date: "2026-05-10", gha: 100, maj: t1}]}], tomb: []};
  const R = {parcelles: [{id: "p1", nom: "Nouveau nom", ha: 1, maj: t2, applis: [{id: "a1", date: "2026-05-10", gha: 200, maj: t2}, {id: "a2", date: "2026-06-01", gha: 50, maj: t1}]},
                         {id: "p2", nom: "Supprimée", ha: 2, maj: t1, applis: []}],
             tomb: [{id: "p2", maj: maintenant()}]};
  const m = mergeData(L, R);
  assert.equal(m.parcelles.length, 1, "parcelle supprimée retirée");
  assert.equal(m.parcelles[0].nom, "Nouveau nom");
  assert.deepEqual(m.parcelles[0].applis.map(e => [e.id, e.gha]), [["a1", 200], ["a2", 50]]);
  assert.deepEqual(m.tomb.map(t => t.id), ["p2"]);
  // une modification postérieure à la suppression la fait revivre
  const m2 = mergeData({parcelles: [{id: "p3", nom: "X", maj: "2999-01-01T00:00:00.000Z", applis: []}], tomb: []}, {parcelles: [], tomb: [{id: "p3", maj: maintenant()}]});
  assert.equal(m2.parcelles.length, 1);
  // les pierres tombales de plus d'un an sont purgées
  assert.equal(cleanTomb([{id: "vieux", maj: "2000-01-01T00:00:00.000Z"}]).length, 0);
});

test("synchro : fusion de la cuverie", () => {
  const t = maintenant();
  const m = mergeCave({contenants: [{id: "c1", nom: "Cuve", maj: "1"}], cuvees: [], evenements: [{id: "e1", maj: "1"}], tomb: []},
                      {contenants: [{id: "c1", nom: "Cuve 1", maj: "2"}], cuvees: [{id: "v1", nom: "Régnié", maj: "1"}], evenements: [], tomb: [{id: "e1", maj: t}]});
  assert.equal(m.contenants[0].nom, "Cuve 1");
  assert.equal(m.cuvees.length, 1);
  assert.equal(m.evenements.length, 0);
});

test("export CSV pour Excel (cahier de traitements)", () => {
  assert.equal(csvText("=1+1"), "'=1+1", "formule neutralisée");
  assert.equal(csvText('a;"b"'), '"a;""b"""');
  assert.equal(csvNum(1.256), "1,26");
  assert.equal(csvNum(""), "");
  const csv = buildCsv([{nom: "B", ha: 1.25, applis: [
    {date: "2026-06-01", type: "cuivre", produit: "Kocide", dose: 1.5, unite: "kg/ha", gha: 600, strict: true},
    {date: "2026-05-01", type: "soufre", produit: "Thiovit", dose: 5, unite: "kg/ha", gha: 0}]}]);
  assert.ok(csv.startsWith("﻿Parcelle;Surface (ha);Date;"));
  const lignes = csv.trim().split("\r\n");
  assert.equal(lignes.length, 3);
  assert.equal(lignes[1], "B;1,25;01/05/2026;Soufre;Thiovit;;5;kg/ha;;;", "trié par date, cuivre métal vide pour le soufre");
  assert.equal(lignes[2], "B;1,25;01/06/2026;Cuivre;Kocide;;1,5;kg/ha;600;Oui;");
});

test("registre phytosanitaire : modèle officiel à 26 colonnes", () => {
  const parcelles = [
    {id: "p1", nom: "Les Vignes", ha: 1.255, ilot: "12", parc: "7", insee: "69163", applis: [
      {id: "a1", date: "2026-05-10", type: "cuivre", produit: "Bouillie", amm: "2000418", dose: 2, unite: "kg/ha"},
      {id: "a2", date: "2026-05-10", type: "soufre", produit: "Thiovit", amm: "8800209", dose: 5000, unite: "g/ha"},
      {id: "a3", date: "2026-04-20", type: "biodynamie", produit: "500"},
      {id: "a4", date: "2019-01-01", type: "cuivre", annuel: true, gha: 5000}]},
    {id: "p2", nom: "Sans loc", ha: 0, applis: [{id: "b1", date: "2026-06-02", type: "cuivre", produit: "", dose: 1}]}];
  const r = buildRegistre(parcelles, false, "123 456 789 01234");
  assert.equal(r.head.length, 28, "26 colonnes du modèle + 2 hors modèle");
  assert.equal(r.head[0], "idTraitement"); assert.equal(r.head[25], "commentaire");
  assert.equal(r.total, 3, "total annuel et biodynamie exclus");
  assert.equal(r.noSiret, false);
  const [l1, l2] = r.rows.filter(x => x[26] === "Les Vignes");
  const col = n => r.head.indexOf(n);
  assert.equal(l1[col("idIntervention")], l2[col("idIntervention")], "même parcelle, même date : même intervention");
  assert.equal(l1[col("siretApplicateur")], "12345678901234");
  assert.equal(l1[col("dateIntervention")], "10/05/2026");
  const soufre = l1[col("nomProduit")] === "Thiovit" ? l1 : l2;
  assert.equal(soufre[col("doseProduitValeur")], 5); assert.equal(soufre[col("doseProduitUnite")], "kg/ha", "g/ha converti en kg/ha");
  assert.equal(l1[col("surfaceTraitee")], 1.26); assert.equal(l1[col("surfaceUnite")], "ha");
  assert.equal(l1[col("numIlot")], "0012"); assert.equal(l1[col("numParcelle")], "007"); assert.equal(l1[col("codeCommuneInsee")], "69163");
  assert.equal(l1[col("cultureOepp")], "VITVI"); assert.equal(l1[col("modeDeConduite")], "Oui");
  assert.deepEqual(r.noLoc, ["Sans loc"]);
  assert.equal(r.probs.length, 1);
  assert.deepEqual(r.probs[0].manque, ["n° d'AMM", "dose", "surface de la parcelle", "nom du produit"]);
  assert.equal(buildRegistre(parcelles, true, "").total, 4, "biodynamie incluse sur option");
  assert.equal(buildRegistre(parcelles, false, "123").noSiret, true);
  const csv = registreCsv(r);
  assert.ok(csv.startsWith("﻿idTraitement;idIntervention;"));
  assert.ok(csv.includes(";1.26;ha;"), "point décimal dans le CSV officiel");
});

test("registre : arrondi des valeurs en 5 (1,255 ha donne 1,26)", () => {
  assert.equal(regNum(1.255, 2), 1.26);
  assert.equal(regNum(0.12345, 4), 0.1235);
  assert.equal(regNum(2.675, 2), 2.68);
  assert.equal(regNum(1.2549, 2), 1.25);
  assert.equal(regNum(5, 4), 5);
  assert.equal(regNum("0,5", 2), NaN, "les nombres arrivent déjà convertis");
});

test("xlsx : archive ZIP valide", () => {
  assert.equal(crc32(u8("123456789")), 0xCBF43926, "CRC-32 de référence");
  const z = xlsxBuild("Registre", ["a", "b"], [[1.5, "x & <y>"]]);
  assert.ok(z instanceof Uint8Array);
  assert.deepEqual([...z.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04], "signature PK");
  const txt = Buffer.from(z).toString("utf8");
  assert.ok(txt.includes("xl/worksheets/sheet1.xml"));
  assert.ok(txt.includes("<v>1.5</v>")); assert.ok(txt.includes("x &amp; &lt;y&gt;"));
  assert.equal(colName(0), "A"); assert.equal(colName(25), "Z"); assert.equal(colName(26), "AA"); assert.equal(colName(27), "AB");
});

test("cuverie : millésime, durées et contenu des contenants", () => {
  assert.equal(harvestYear("2026-09-10"), 2026);
  assert.equal(harvestYear("2027-03-01"), 2026, "janvier à juillet : année précédente");
  assert.equal(daysBetween("2026-10-20", "2026-10-30"), 10, "passage à l'heure d'hiver sans effet");
  const ev = (id, date, type, extra) => Object.assign({id, date, type, cont: "c1", dest: [], maj: id}, extra || {});
  const evs = [
    ev("1", "2026-09-10", "entree", {cuvee: "v1", mill: 2026, origine: "vendange", macer: "semi"}),
    ev("2", "2026-09-12", "fa_debut"),
    ev("3", "2026-09-20", "ecoulage", {dest: [{cont: "c2", vol: 2}], vide: true, cuvee: "v1", mill: 2026}),
    ev("4", "2026-09-25", "fa_fin")];
  const d = caveDurations(evs, "c1", "2026-12-14");
  assert.deepEqual(d.map(x => [x.label, x.jours]), [["Macération", 10], ["Fermentation alcoolique", 13]]);
  assert.equal(caveContent(evs, "c1").vide, true);
  const c2 = caveContent(evs, "c2");
  assert.equal(c2.vide, false); assert.equal(c2.cuvee, "v1"); assert.equal(c2.mill, 2026);
  const enCours = caveDurations([ev("1", "2026-12-01", "fml_debut")], "c1", "2026-12-14");
  assert.equal(enCours[0].au, null); assert.equal(enCours[0].jours, 13);
});

test("cuverie : reprise de l'ancien format (v1, volumes en L)", () => {
  const c = cleanCave({contenants: [{id: "c1", nom: " Cuve 1 ", type: "inox", vol: 2000}],
                       evenements: [{id: "e1", date: "2026-09-10", type: "entree", cont: "c1", cuvee: "Régnié VV", couleur: "rouge", vol: 1800}]});
  assert.equal(c.v, 2);
  assert.equal(c.contenants[0].nom, "Cuve 1"); assert.equal(c.contenants[0].vol, 20, "2000 L = 20 hL");
  assert.equal(c.evenements[0].vol, 18);
  assert.equal(c.cuvees.length, 1); assert.equal(c.cuvees[0].nom, "Régnié VV"); assert.equal(c.cuvees[0].couleur, "rouge");
  assert.equal(c.evenements[0].cuvee, c.cuvees[0].id); assert.equal(c.evenements[0].mill, 2026);
});

test("bouillie : quantités, cuves pleines et cuve partielle", () => {
  // 2 ha à 1,5 kg/ha avec 200 L/ha, cuve de 300 L
  const r = bouillie(2, 1.5, "kg/ha", 200, 300);
  proche(r.prod, 3); proche(r.vol, 400); proche(r.conc, 0.75); assert.equal(r.eau, 400, "poudre : volume du produit négligé");
  proche(r.haCuve, 1.5); proche(r.prodCuve, 2.25);
  assert.equal(r.pleines, 1); proche(r.reste, 100); proche(r.prodReste, 0.75);
  const l = bouillie(1, 2, "L/ha", 100, 0);
  proche(l.eau, 98, 1e-9, "liquide : volume déduit de l'eau");
  assert.equal(bouillie(0, 1, "kg/ha", 100, 0), null);
  assert.equal(bouillie(1, 1, "t/ha", 100, 0), null);
  assert.equal(fmtQ(0.75, "kg"), "750 g");
  assert.equal(fmtQ(1500, "g"), "1,50 kg");
});

test("e-Phy et reprise de l'AMM", () => {
  const items = [{n: "Bouillie  Bordelaise RSR"}, {n: "Kocide 2000"}];
  assert.equal(ephyFind(items, " bouillie bordelaise rsr ").n, "Bouillie  Bordelaise RSR");
  assert.equal(ephyFind(items, "inconnu"), null);
  assert.match(ephyUsage(["Mildiou", 2.5, "kg/ha", 6, 21, 7]), /^Mildiou : dose retenue 2,5 kg\/ha, 6 applications au plus, délai avant récolte 21 j, intervalle d'au moins 7 j$/);
  const parcelles = [{applis: [{produit: "Kocide 2000", amm: "1111111", date: "2025-05-01"}, {produit: "kocide 2000 ", amm: "2010466", date: "2026-05-01"}]}];
  assert.equal(ammFromProduct(parcelles, "KOCIDE 2000"), "2010466", "AMM la plus récente");
  assert.equal(ammFromProduct(parcelles, ""), "");
});
