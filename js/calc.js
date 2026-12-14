/* Outils de chai : Fonctions de calcul pures, sans accès à la page (testées par tests/calc.test.js). */
"use strict";
/* ===== BEGIN CALC ===== */
var VERIFIE = "29 novembre 2026";

var OIV = {
  brix:[10,12,14,16,18,20,21,22,23,24],
  dens:[1.0391,1.0472,1.0556,1.0641,1.0729,1.0818,1.0863,1.0908,1.0954,1.1001],
  sug:[82.2,103.5,125.2,147.1,169.4,191.9,203.3,214.7,226.2,237.8],
  abv:[4.89,6.15,7.44,8.74,10.07,11.40,12.08,12.76,13.44,14.13]
};

function interp(x, xs, ys){
  var n = xs.length;
  if(!(x >= xs[0] && x <= xs[n-1])) return null;
  for(var i=0;i<n-1;i++){
    if(x >= xs[i] && x <= xs[i+1]){
      var t = (x - xs[i])/(xs[i+1]-xs[i]);
      return ys[i] + t*(ys[i+1]-ys[i]);
    }
  }
  return null;
}
function moutFromDensity(d){
  if(d > 10) d = d/1000;
  var s = interp(d, OIV.dens, OIV.sug);
  if(s === null) return null;
  return {sugar:s, abv:interp(d, OIV.dens, OIV.abv), brix:interp(d, OIV.dens, OIV.brix), dens:d};
}
function moutFromAbv(a){
  var s = interp(a, OIV.abv, OIV.sug);
  if(s === null) return null;
  return {sugar:s, abv:a, brix:interp(a, OIV.abv, OIV.brix), dens:interp(a, OIV.abv, OIV.dens)};
}
function moutFromBrix(b){
  var s = interp(b, OIV.brix, OIV.sug);
  if(s === null) return null;
  return {sugar:s, abv:interp(b, OIV.brix, OIV.abv), brix:b, dens:interp(b, OIV.brix, OIV.dens)};
}

function so2Limit(label, color, sugar, elev){
  var red = (color === "rouge");
  if(label === "bio"){
    if(red) return {value: sugar < 2 ? 100 : (sugar < 5 ? 120 : 170)};
    return {value: sugar < 2 ? 150 : (sugar < 5 ? 170 : 220)};
  }
  if(label === "demeter"){
    if(red){
      if(sugar < 5) return {value:70};
      if(sugar <= 35) return {value:130};
      return {value:null, note:"Demeter ne fixe pas de valeur pour un rouge au-delà de 35 g/L de sucres dans la fiche consultée."};
    }
    if(sugar < 5) return {value:90};
    if(sugar <= 35) return {value:130};
    return {value:200};
  }
  if(label === "biodyvin"){
    if(sugar <= 5) return {value: red ? (elev ? 110 : 80) : (elev ? 135 : 105)};
    return {value: red ? (elev ? 135 : 105) : (elev ? 160 : 130), note:"Vins demi-secs. Moelleux et liquoreux : valeurs plus élevées dans le cahier des charges."};
  }
  return {value:null};
}

function sulfSolution(volL, doseMgL, concGL){ return (doseMgL*volL)/concGL; }
function sulfPoudre(volL, doseMgL, pctSO2){ return (doseMgL*volL/1000)/(pctSO2/100); }

function assemble(lots){
  var V=0, alc=0, so2n=0, so2v=0;
  lots.forEach(function(l){
    V += l.v; alc += l.v*l.d;
    if(!isNaN(l.s)){ so2n += l.v*l.s; so2v += l.v; }
  });
  return {V:V, abv: V>0 ? alc/V : NaN, pure: alc/100, so2: so2v>0 ? so2n/so2v : NaN};
}

function croix(a,b,c){
  if(a === b) return {err:"Les deux titres sont identiques."};
  var lo = Math.min(a,b), hi = Math.max(a,b);
  if(c < lo || c > hi) return {err:"Le titre visé doit se situer entre les titres A et B."};
  var pa = Math.abs(c-b), pb = Math.abs(a-c), tot = pa+pb;
  return {pa:pa, pb:pb, fa:pa/tot, fb:pb/tot};
}

function collage(dosegHl, volL, concPct){
  var m = dosegHl*volL/100;
  var prep = m/(concPct*10);
  return {m:m, prep:prep};
}

/* Correction de température du mustimètre (densité). Annexe 10-3 d'un ouvrage de cours de technicien œnologue.
   Valeurs en g/dm3 (= 0,001 de densité), lignes 13 à 28 °C, colonnes densité 1000 à 1100. Soustraire sous 20 °C, ajouter au-dessus, rien à 20 °C.
   Une valeur du livre est incohérente avec sa ligne (1080 à 13 °C imprimée 1,85, tendance 1,96) : 1,96 est utilisée. */
var DENS_COLS = [1000,1010,1020,1030,1040,1050,1060,1070,1080,1090,1100];
var DENS_T = {
  13:[-1.03,-1.16,-1.28,-1.40,-1.52,-1.62,-1.74,-1.85,-1.96,-2.07,-2.17],
  14:[-0.92,-1.03,-1.14,-1.24,-1.34,-1.44,-1.54,-1.64,-1.73,-1.82,-1.92],
  15:[-0.77,-0.87,-0.96,-1.04,-1.13,-1.21,-1.29,-1.37,-1.45,-1.53,-1.60],
  16:[-0.65,-0.72,-0.79,-0.86,-0.93,-1.00,-1.06,-1.12,-1.19,-1.25,-1.31],
  17:[-0.50,-0.56,-0.61,-0.66,-0.72,-0.76,-0.82,-0.86,-0.91,-0.96,-1.00],
  18:[-0.35,-0.39,-0.43,-0.47,-0.49,-0.53,-0.56,-0.59,-0.63,-0.65,-0.69],
  19:[-0.19,-0.21,-0.23,-0.25,-0.27,-0.28,-0.30,-0.31,-0.33,-0.35,-0.36],
  20:[0,0,0,0,0,0,0,0,0,0,0],
  21:[0.19,0.21,0.23,0.24,0.26,0.28,0.29,0.31,0.33,0.34,0.36],
  22:[0.39,0.42,0.45,0.49,0.52,0.55,0.58,0.61,0.64,0.67,0.70],
  23:[0.61,0.66,0.71,0.76,0.80,0.85,0.90,0.95,0.99,1.04,1.08],
  24:[0.85,0.91,0.97,1.03,1.09,1.15,1.19,1.25,1.31,1.37,1.43],
  25:[1.08,1.15,1.23,1.30,1.37,1.44,1.52,1.59,1.67,1.74,1.81],
  26:[1.30,1.40,1.49,1.58,1.67,1.76,1.84,1.93,2.02,2.10,2.18],
  27:[1.57,1.68,1.77,1.88,1.98,2.07,2.16,2.26,2.36,2.46,2.56],
  28:[1.82,1.93,2.05,2.16,2.29,2.39,2.51,2.63,2.74,2.85,2.96]};
function densCorr(d, tC){
  if(d > 10) d = d/1000;
  var D = d*1000;
  if(!(tC >= 13 && tC <= 28) || D < 1000 || D > 1100) return null;
  var lo = Math.floor(tC), hi = Math.ceil(tC), ft = hi === lo ? 0 : (tC - lo)/(hi - lo);
  var i = Math.min(DENS_COLS.length-2, Math.floor((D-1000)/10)), fd = (D - DENS_COLS[i])/10;
  function atT(row){ return row[i] + fd*(row[i+1]-row[i]); }
  var c = (atT(DENS_T[lo]) + ft*(atT(DENS_T[hi]) - atT(DENS_T[lo])))/1000;
  return {corr:c, value:d + c};
}

/* Correction de température du réfractomètre sans compensation (% de matières sèches, ou Brix). Annexe 10-1 du même ouvrage.
   Colonnes 15, 20, 25 % ; lignes 10 à 30 °C ; aucune correction de 19 à 21 °C. Soustraire sous 20 °C, ajouter au-dessus. */
var BRIX_T = {10:[-0.5,-0.6,-0.6],11:[-0.5,-0.5,-0.5],12:[-0.4,-0.4,-0.5],13:[-0.4,-0.4,-0.4],14:[-0.3,-0.3,-0.4],15:[-0.2,-0.3,-0.3],16:[-0.2,-0.2,-0.2],17:[-0.1,-0.1,-0.2],18:[-0.1,-0.1,-0.1],
  19:[0,0,0],20:[0,0,0],21:[0,0,0],
  22:[0.1,0.1,0.1],23:[0.2,0.2,0.2],24:[0.2,0.3,0.3],25:[0.3,0.3,0.4],26:[0.4,0.4,0.5],27:[0.5,0.6,0.6],28:[0.6,0.6,0.7],29:[0.7,0.7,0.8],30:[0.8,0.8,0.9]};
function brixCorr(reading, tC){
  if(!(tC >= 10 && tC <= 30)) return null;
  var lo = Math.floor(tC), hi = Math.ceil(tC), ft = hi === lo ? 0 : (tC - lo)/(hi - lo);
  var cols = [15,20,25], b = Math.min(25, Math.max(15, reading)), i = Math.min(1, Math.floor((b-15)/5)), fb = (b - cols[i])/5;
  function atT(row){ return row[i] + fb*(row[i+1]-row[i]); }
  var c = atT(BRIX_T[lo]) + ft*(atT(BRIX_T[hi]) - atT(BRIX_T[lo]));
  return {corr:c, value:reading + c};
}

/* Acidité : équivalents (g d'acide par équivalent-gramme) */
var EQ = {h2so4:49.04, tart:75.04, lact:90.08};
function acidToMeq(v, unit){ return unit === "meq" ? v : v*1000/EQ[unit]; }
function meqToUnit(m, unit){ return unit === "meq" ? m : m*EQ[unit]/1000; }
function acidDose(deltaMeq, volL, acid, titrePct){
  var pureG = deltaMeq*volL*EQ[acid]/1000;
  return {pureG:pureG, prodG:pureG/(titrePct/100), gPerL:deltaMeq*EQ[acid]/1000};
}

/* Cuivre : g/ha -> kg/ha ; plafonds en g/ha */
var CU_LEGAL_7 = 28000, CU_DEMETER_7 = 21000, CU_STRICT_YEAR = 4000, CU_DEMETER_APP = 500;
function cuSummary(p, year, label){
  var annual = 0, cum7 = 0, strict = false, maxApp = 0;
  (p.applis || []).forEach(function(e){
    var y = parseInt(String(e.date).slice(0,4), 10), g = Number(e.gha);
    if(isNaN(y) || isNaN(g)) return;
    if(y === year){ annual += g; if(e.strict) strict = true; if(!e.annuel && g > maxApp) maxApp = g; }
    if(y >= year-6 && y <= year) cum7 += g;
  });
  var capLabel = (label === "demeter") ? CU_DEMETER_7 : CU_LEGAL_7;
  var st, word;
  if(cum7 > CU_LEGAL_7){ st="bad"; word="Plafond de 28 kg sur 7 ans dépassé"; }
  else if(strict && annual > CU_STRICT_YEAR){ st="bad"; word="Plafond annuel strict de 4 kg dépassé"; }
  else if(label === "demeter" && cum7 > CU_DEMETER_7){ st="warn"; word="Au-dessus de la référence Demeter de 21 kg sur 7 ans"; }
  else if(cum7 >= 0.85*capLabel){ st="warn"; word="Marge faible"; }
  else { st="ok"; word="Dans les plafonds"; }
  var left7 = capLabel - cum7;
  var leftYear = strict ? Math.min(left7, CU_STRICT_YEAR - annual) : left7;
  return {annual:annual, cum7:cum7, strict:strict, maxApp:maxApp, capLabel:capLabel, capLegal:CU_LEGAL_7,
          left7:left7, leftYear:leftYear, status:st, word:word,
          appWarn:(label === "demeter" && maxApp > CU_DEMETER_APP)};
}
function cuFromDose(doseHa, tenGperUnit){ return doseHa * tenGperUnit; }

/* Types de traitement et unités autorisés */
var TYPES = ["cuivre","soufre","biodynamie","autre"], UNITES = ["kg/ha","L/ha","g/ha"];
var TYPE_LAB = {cuivre:"Cuivre", soufre:"Soufre", biodynamie:"Biodynamie", autre:"Autre"};

/* Sauvegarde : validation d'un import */
function cleanTxt(v, n){ return String(v == null ? "" : v).replace(/[\r\n\t]/g, " ").trim().slice(0, n); }
function cleanDigits(v, n){ return String(v == null ? "" : v).replace(/\D/g, "").slice(0, n); }
function cleanImport(obj){
  if(!obj || obj.app !== "outils-de-chai" || !Array.isArray(obj.parcelles)) return null;
  var out = [];
  for(var i=0;i<obj.parcelles.length;i++){
    var p = obj.parcelles[i];
    if(!p || typeof p.nom !== "string") return null;
    var ap = [];
    var list = Array.isArray(p.applis) ? p.applis : [];
    for(var j=0;j<list.length;j++){
      var e = list[j];
      if(!e || !/^\d{4}-\d{2}-\d{2}$/.test(String(e.date)) || !(Number(e.gha) >= 0)) return null;
      var ty = String(e.type||"cuivre"); if(TYPES.indexOf(ty) < 0) ty = "autre";
      var un = String(e.unite||""); if(UNITES.indexOf(un) < 0) un = "";
      var dz = (e.dose===null||e.dose===undefined||e.dose==="") ? null : Number(e.dose);
      ap.push({id:String(e.id||("a"+i+"_"+j)), date:String(e.date), produit:String(e.produit||"").slice(0,120), gha:Number(e.gha), strict:!!e.strict, annuel:!!e.annuel,
               type:ty, dose:(dz!==null && dz>=0 ? dz : null), unite:un, amm:cleanDigits(e.amm,7), pass:cleanTxt(e.pass,24), note:String(e.note||"").slice(0,200), maj:String(e.maj||"").slice(0,30)});
    }
    out.push({id:String(p.id||("p"+i)), nom:p.nom.slice(0,80), ha:(p.ha===null||p.ha===undefined||p.ha==="")?null:Number(p.ha), ilot:cleanTxt(p.ilot,4), parc:cleanTxt(p.parc,3), insee:cleanDigits(p.insee,5), applis:ap, maj:String(p.maj||"").slice(0,30)});
  }
  return out;
}
/* Fusion de deux jeux de données (synchronisation). Identifiants uniques, date de modification (maj, ISO), pierres tombales (tomb) pour les suppressions.
   Le plus récent gagne, à égalité on garde la version locale. Une suppression gagne si elle est au moins aussi récente que la ligne. */
function newerThan(a, b){ return String(a||"") > String(b||""); }
function cleanTomb(list){
  var out = [], lim = new Date(Date.now() - 365*24*3600*1000).toISOString();
  (Array.isArray(list) ? list : []).forEach(function(t){
    if(t && typeof t.id === "string" && typeof t.maj === "string" && t.maj > lim) out.push({id:t.id.slice(0,40), maj:t.maj.slice(0,30)});
  });
  return out;
}
function mergeData(L, R){
  var tomb = {};
  [L.tomb, R.tomb].forEach(function(list){ (list||[]).forEach(function(t){ if(!(t.id in tomb) || newerThan(t.maj, tomb[t.id])) tomb[t.id] = t.maj; }); });
  var pm = {}, order = [];
  function add(p){
    var cur = pm[p.id];
    if(!cur){ cur = pm[p.id] = {id:p.id, nom:p.nom, ha:p.ha, ilot:p.ilot||"", parc:p.parc||"", insee:p.insee||"", maj:p.maj||"", applis:{}, ord:[]}; order.push(p.id); }
    else if(newerThan(p.maj, cur.maj)){ cur.nom = p.nom; cur.ha = p.ha; cur.ilot = p.ilot||""; cur.parc = p.parc||""; cur.insee = p.insee||""; cur.maj = p.maj; }
    (p.applis||[]).forEach(function(e){
      var c = cur.applis[e.id];
      if(!c){ cur.applis[e.id] = e; cur.ord.push(e.id); }
      else if(newerThan(e.maj, c.maj)) cur.applis[e.id] = e;
    });
  }
  (L.parcelles||[]).forEach(add); (R.parcelles||[]).forEach(add);
  var out = [];
  order.forEach(function(id){
    var p = pm[id];
    if((id in tomb) && !newerThan(p.maj, tomb[id])) return;
    var ap = [];
    p.ord.forEach(function(aid){ var e = p.applis[aid]; if((aid in tomb) && !newerThan(e.maj, tomb[aid])) return; ap.push(e); });
    out.push({id:p.id, nom:p.nom, ha:p.ha, ilot:p.ilot, parc:p.parc, insee:p.insee, maj:p.maj, applis:ap});
  });
  var tl = []; Object.keys(tomb).forEach(function(id){ tl.push({id:id, maj:tomb[id]}); });
  return {parcelles:out, tomb:cleanTomb(tl)};
}
/* Export lisible dans Excel (CSV français : point-virgule, virgule décimale, UTF-8 avec BOM) */
function csvText(v){
  var t = String(v == null ? "" : v);
  if(/^[=+@\t\r]/.test(t)) t = "'" + t;
  return /[;"\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
function csvNum(v){ return (v == null || v === "" || isNaN(Number(v))) ? "" : String(Math.round(Number(v)*100)/100).replace(".", ","); }
function buildCsv(parcelles){
  var rows = [];
  (parcelles||[]).forEach(function(p){
    (p.applis||[]).forEach(function(e){
      var ty = e.type || "cuivre";
      rows.push({d:e.date, p:p.nom, cols:[
        csvText(p.nom), csvNum(p.ha),
        csvText(e.annuel ? String(e.date).slice(0,4)+" (total de l'année)" : String(e.date).split("-").reverse().join("/")),
        csvText(TYPE_LAB[ty] || "Autre"), csvText(e.produit||""), csvText(e.amm||""), csvNum(e.dose), csvText(e.unite||""),
        ty === "cuivre" ? csvNum(e.gha) : "", e.strict ? "Oui" : "", csvText(e.note||"")]});
    });
  });
  rows.sort(function(a,b){ return a.d < b.d ? -1 : (a.d > b.d ? 1 : (a.p < b.p ? -1 : 1)); });
  var head = ["Parcelle","Surface (ha)","Date","Type","Produit","N° AMM","Dose","Unité","Cuivre métal (g/ha)","Produit Spe1","Remarque"].join(";");
  return "\ufeff" + [head].concat(rows.map(function(r){ return r.cols.join(";"); })).join("\r\n") + "\r\n";
}
/* ===== Cuverie (brouillon) : contenants, cuvées et événements ===== */
var CONT_TYPES = {inox:"Cuve inox", beton:"Cuve béton", fibre:"Cuve fibre", bois:"Foudre ou cuve bois", fut:"Fût", autre:"Autre"};
var COULEURS = {rouge:"Rouge", blanc:"Blanc", rose:"Rosé"};
var EV_TYPES = {entree:"Entrée dans un contenant", sulfitage:"Sulfitage", brassage:"Brassage", soutirage:"Soutirage ou transfert",
  fa_debut:"Début de FA", fa_fin:"Fin de FA", fml_debut:"Début de FML", fml_fin:"Fin de FML", ecoulage:"Écoulage", pressurage:"Pressurage",
  collage:"Collage", assemblage:"Assemblage", mise:"Mise en bouteille", autre:"Autre opération"};
var L_SOUS_UP = {remontage:"Remontage", pigeage:"Pigeage", delestage:"Délestage"};
function evLabel(e){ return (e.type === "brassage" && e.sous && has(L_SOUS_UP, e.sous)) ? L_SOUS_UP[e.sous] : EV_TYPES[e.type]; }
var EV_FLOW = ["soutirage","ecoulage","pressurage"];
var L_SOUS = {remontage:"remontage", pigeage:"pigeage", delestage:"délestage"};
var L_ORIG = {vendange:"vendange", mout:"moût", vin:"vin"};
var L_VEND = {entiere:"vendange entière", egrappee:"égrappée", partielle:"partiellement égrappée"};
var L_MACER = {carbo:"carbonique", semi:"semi-carbonique", trad:"traditionnelle", aucune:"sans macération", autre:"autre macération"};
function has(o, k){ return Object.prototype.hasOwnProperty.call(o, k); }
function numOrNull(v){ if(v === null || v === undefined || v === "") return null; var n = Number(v); return (isFinite(n) && n >= 0) ? n : null; }
function oneOf(v, list, def){ return list.indexOf(v) >= 0 ? v : def; }
/* Millésime par défaut : récolte d'août à décembre = année en cours, de janvier à juillet = année précédente */
function harvestYear(date){ var y = parseInt(String(date).slice(0,4), 10), m = parseInt(String(date).slice(5,7), 10); return m >= 8 ? y : y-1; }
function slugId(s){ return "v_" + String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0,30); }
function toHl(v, legacy){ var n = numOrNull(v); return (n === null || !legacy) ? n : Math.round(n*10)/1000; }
function cleanMill(v){ var n = parseInt(v, 10); return (n >= 1900 && n <= 2100) ? n : null; }
/* Schéma courant : v = 2 (volumes en hL, cuvées déclarées, événements rattachés à une cuvée par identifiant et à un millésime).
   Données plus anciennes (sans v) : volumes en litres et cuvée en texte libre, converties ici de façon déterministe pour que deux appareils produisent les mêmes identifiants. */
function cleanCave(o){
  var out = {v:2, contenants:[], cuvees:[], evenements:[], tomb:[]};
  if(!o || typeof o !== "object") return out;
  var legacy = (o.v !== 2), legacyCol = [];
  (Array.isArray(o.contenants) ? o.contenants : []).forEach(function(c, i){
    if(!c || typeof c.nom !== "string" || !c.nom.trim()) return;
    out.contenants.push({id:String(c.id || ("c"+i)).slice(0,40), nom:c.nom.trim().slice(0,60), type:(typeof c.type === "string" && has(CONT_TYPES, c.type)) ? c.type : "autre", vol:toHl(c.vol, legacy), maj:String(c.maj || "").slice(0,30)});
  });
  if(!legacy){
    (Array.isArray(o.cuvees) ? o.cuvees : []).forEach(function(c, i){
      if(!c || typeof c.nom !== "string" || !c.nom.trim()) return;
      out.cuvees.push({id:String(c.id || ("v"+i)).slice(0,40), nom:c.nom.trim().slice(0,60), couleur:oneOf(c.couleur, ["rouge","blanc","rose"], ""), appel:String(c.appel || "").trim().slice(0,60), maj:String(c.maj || "").slice(0,30)});
    });
  }
  (Array.isArray(o.evenements) ? o.evenements : []).forEach(function(e, i){
    if(!e || !/^\d{4}-\d{2}-\d{2}$/.test(String(e.date)) || typeof e.type !== "string" || !has(EV_TYPES, e.type)) return;
    var cuv = String(e.cuvee || "").trim().slice(0,60);
    legacyCol.push(legacy ? oneOf(e.couleur, ["rouge","blanc","rose"], "") : "");
    out.evenements.push({
      id:String(e.id || ("e"+i)).slice(0,40), date:String(e.date), type:e.type, cont:String(e.cont || "").slice(0,40),
      cuvee:cuv, mill:(legacy ? (cuv ? harvestYear(e.date) : null) : cleanMill(e.mill)),
      note:String(e.note || "").slice(0,200), maj:String(e.maj || "").slice(0,30),
      dest:(Array.isArray(e.dest) ? e.dest : []).slice(0,4).map(function(d){ return {cont:String(d && d.cont || "").slice(0,40), vol:toHl(d && d.vol, legacy)}; }).filter(function(d){ return d.cont; }),
      vide:e.vide !== false,
      dose:numOrNull(e.dose), unite:oneOf(String(e.unite || ""), ["mg/L","g/hL","g","mL/hL"], ""), produit:String(e.produit || "").slice(0,120),
      sous:oneOf(e.sous, ["remontage","pigeage","delestage"], ""),
      origine:oneOf(e.origine, ["vendange","mout","vin"], ""),
      vendange:oneOf(e.vendange, ["entiere","egrappee","partielle"], ""), macer:oneOf(e.macer, ["carbo","semi","trad","aucune","autre"], ""), froid:!!e.froid,
      parcelles:(Array.isArray(e.parcelles) ? e.parcelles : []).slice(0,30).map(function(p){ return {id:String(p && p.id || "").slice(0,40), nom:String(p && p.nom || "").slice(0,80)}; }).filter(function(p){ return p.nom; }),
      vol:toHl(e.vol, legacy), ferm:oneOf(e.ferm, ["indigene","ajoute"], "")});
  });
  if(legacy){
    var byName = {};
    out.evenements.forEach(function(ev, i){
      if(!ev.cuvee) return;
      var key = ev.cuvee.toLowerCase();
      if(!byName[key]){ byName[key] = {id:slugId(ev.cuvee), nom:ev.cuvee, couleur:"", appel:"", maj:""}; out.cuvees.push(byName[key]); }
      if(!byName[key].couleur && legacyCol[i]) byName[key].couleur = legacyCol[i];
      ev.cuvee = byName[key].id;
    });
  }
  out.tomb = cleanTomb(o.tomb);
  return out;
}
function caveEmpty(c){ return !c.contenants.length && !c.cuvees.length && !c.evenements.length && !c.tomb.length; }
function mergeById(a, b, tomb){
  var map = {}, order = [];
  [a, b].forEach(function(list){ (list || []).forEach(function(x){
    if(!(x.id in map)){ map[x.id] = x; order.push(x.id); } else if(newerThan(x.maj, map[x.id].maj)) map[x.id] = x;
  }); });
  var out = [];
  order.forEach(function(id){ var x = map[id]; if((id in tomb) && !newerThan(x.maj, tomb[id])) return; out.push(x); });
  return out;
}
function mergeCave(L, R){
  var tomb = {};
  [L.tomb, R.tomb].forEach(function(list){ (list || []).forEach(function(t){ if(!(t.id in tomb) || newerThan(t.maj, tomb[t.id])) tomb[t.id] = t.maj; }); });
  var tl = []; Object.keys(tomb).forEach(function(id){ tl.push({id:id, maj:tomb[id]}); });
  return {v:2, contenants:mergeById(L.contenants, R.contenants, tomb), cuvees:mergeById(L.cuvees, R.cuvees, tomb), evenements:mergeById(L.evenements, R.evenements, tomb), tomb:cleanTomb(tl)};
}
function daysBetween(a, b){
  var pa = a.split("-"), pb = b.split("-");
  return Math.max(0, Math.round((Date.UTC(+pb[0], +pb[1]-1, +pb[2]) - Date.UTC(+pa[0], +pa[1]-1, +pa[2])) / 86400000));
}
function evOrder(a, b){
  if(a.date !== b.date) return a.date < b.date ? -1 : 1;
  var ma = String(a.maj), mb = String(b.maj);
  return ma < mb ? -1 : (ma > mb ? 1 : 0);
}
function evTouches(e, cid){ return e.cont === cid || e.dest.some(function(d){ return d.cont === cid; }); }
/* Contenu d'un contenant d'après ses événements : vide ou non, cuvée et millésime du dernier apport. Le volume n'est pas suivi. */
function caveContent(evs, cid){
  var st = {any:false, vide:false, cuvee:"", mill:null};
  function take(e){ if(e.cuvee){ st.cuvee = e.cuvee; st.mill = e.mill; } }
  evs.filter(function(e){ return evTouches(e, cid); }).sort(evOrder).forEach(function(e){
    st.any = true;
    if(e.cont !== cid){ st.vide = false; take(e); return; }
    if(EV_FLOW.indexOf(e.type) >= 0 || e.type === "mise"){ if(e.vide){ st.vide = true; st.cuvee = ""; st.mill = null; } return; }
    if(e.type === "entree" || e.type === "assemblage"){ st.vide = false; take(e); return; }
    if(!st.vide) take(e);
  });
  return st;
}
/* Durées déduites des événements d'un même contenant : macération (entrée de vendange jusqu'à l'écoulage ou au pressurage), FA, FML */
function caveDurations(evs, cid, today){
  var mine = evs.filter(function(e){ return e.cont === cid; }).sort(evOrder), out = [];
  function pair(startType, endTypes, label, cond){
    mine.forEach(function(s, i){
      if(s.type !== startType || (cond && !cond(s))) return;
      var end = null;
      for(var j = i+1; j < mine.length; j++){
        if(endTypes.indexOf(mine[j].type) >= 0){ end = mine[j]; break; }
        if(mine[j].type === startType) break;
      }
      out.push({label:label, du:s.date, au:end ? end.date : null, jours:daysBetween(s.date, end ? end.date : today), cuvee:s.cuvee, mill:s.mill});
    });
  }
  pair("entree", ["ecoulage","pressurage"], "Macération", function(s){ return (s.origine === "vendange" || !s.origine) && s.macer && s.macer !== "aucune"; });
  pair("fa_debut", ["fa_fin"], "Fermentation alcoolique");
  pair("fml_debut", ["fml_fin"], "Fermentation malolactique");
  return out;
}
function evDetail(e, names, noParc){
  var p = [];
  function nm(id){ return has(names, id) ? names[id] : "contenant supprimé"; }
  if(e.type === "entree"){
    p.push(L_ORIG[e.origine] || "vendange");
    if(e.origine === "vendange" || !e.origine){ if(e.vendange) p.push(L_VEND[e.vendange]); if(e.macer) p.push(L_MACER[e.macer]); }
    if(e.froid) p.push("pré-fermentaire à froid");
    if(e.parcelles.length && !noParc) p.push("parcelles : " + e.parcelles.map(function(x){ return x.nom; }).join(", "));
    if(e.vol) p.push(csvNum(e.vol) + " hL");
  } else if(e.type === "sulfitage" || e.type === "collage"){
    if(e.produit) p.push(e.produit);
    if(e.dose) p.push(csvNum(e.dose) + " " + e.unite);
  } else if(e.type === "brassage"){
  } else if(EV_FLOW.indexOf(e.type) >= 0){
    if(e.dest.length) p.push("vers " + e.dest.map(function(d){ return nm(d.cont) + (d.vol ? " (" + csvNum(d.vol) + " hL)" : ""); }).join(", "));
    if(!e.vide) p.push("contenant non vidé");
  } else if(e.type === "fa_debut"){
    if(e.ferm) p.push(e.ferm === "indigene" ? "levures indigènes" : "levures ajoutées");
  } else if(e.type === "fml_debut"){
    if(e.ferm) p.push(e.ferm === "indigene" ? "spontanée" : "bactéries ajoutées");
  } else if(e.type === "mise"){
    if(e.vol) p.push(csvNum(e.vol) + " hL");
    if(!e.vide) p.push("contenant non vidé");
  }
  return p.join(", ");
}
function buildCaveCsv(cave){
  var names = {}, cn = {}, ca = {};
  cave.contenants.forEach(function(c){ names[c.id] = c.nom; });
  cave.cuvees.forEach(function(c){ cn[c.id] = c.nom; ca[c.id] = c.appel || ""; });
  var rows = cave.evenements.slice().sort(evOrder).map(function(e){
    return [csvText(e.date.split("-").reverse().join("/")), csvText(evLabel(e)), csvText(has(names, e.cont) ? names[e.cont] : ""),
      csvText(e.cuvee ? (has(cn, e.cuvee) ? cn[e.cuvee] : "") : ""), csvText(e.cuvee && has(ca, e.cuvee) ? ca[e.cuvee] : ""), e.mill ? String(e.mill) : "", csvText(evDetail(e, names)), csvText(e.note)].join(";");
  });
  return "﻿" + ["Date","Opération","Contenant","Cuvée","Appellation","Millésime","Détail","Remarque"].join(";") + "\r\n" + rows.join("\r\n") + (rows.length ? "\r\n" : "");
}
/* Registre phytosanitaire : colonnes et intitulés du modèle officiel (notice du ministère du 22 septembre 2026, traitement de surfaces) */
var REG_HEAD = ["idTraitement","idIntervention","siretApplicateur","siretBeneficiaire","nomProduit","numeroAMMProduit","dateIntervention","heureDebut","heureFin","delaiRentree",
  "doseProduitValeur","doseProduitUnite","volumeDeBouillie","uniteBouillie","usageCible","modeApplication","surfaceTraitee","surfaceUnite","numIlot","numParcelle","codeCommuneInsee",
  "coordonneesGps","cultureOepp","codeBbch","modeDeConduite","commentaire","Parcelle (hors modèle)","Type de traitement (hors modèle)"];
function regNum(v, dec){ var k = Math.pow(10, dec); return Math.round(Number((Number(v) * k).toPrecision(12))) / k; } // toPrecision : 1,255 x 100 vaut 125,4999... en flottant, arrondi à 126 comme attendu
function regPad(v, n){ v = String(v||"").trim(); return /^\d+$/.test(v) && v.length < n ? ("0000000000" + v).slice(-n) : v; }
function regSiret(v){ var d = String(v||"").replace(/\s/g, ""); return /^\d{14}$/.test(d) ? d : ""; }
function buildRegistre(parcelles, withOther, siret){
  var rows = [], probs = [], noLoc = {}, complete = 0, sir = regSiret(siret);
  (parcelles||[]).forEach(function(p){
    (p.applis||[]).forEach(function(e){
      var ty = e.type || "cuivre";
      if(e.annuel) return;
      if(!withOther && ty !== "cuivre" && ty !== "soufre") return;
      var miss = [];
      if(!/^\d{7}$/.test(String(e.amm||""))) miss.push("n° d'AMM");
      if(!(Number(e.dose) > 0) || !e.unite) miss.push("dose");
      if(!(Number(p.ha) > 0)) miss.push("surface de la parcelle");
      if(!String(e.produit||"").trim()) miss.push("nom du produit");
      if(!(p.ilot && p.parc && /^\d{5}$/.test(String(p.insee||"")))) noLoc[p.id] = p.nom;
      if(miss.length) probs.push({parcelle:p.nom, date:e.date, produit:e.produit||"", manque:miss}); else complete++;
      var dd = String(e.date).split("-").reverse().join("/"), dv = "", du = e.unite || "";
      if(Number(e.dose) > 0){ dv = Number(e.dose); if(du === "g/ha"){ dv = dv / 1000; du = "kg/ha"; } dv = regNum(dv, 4); }
      var idt = String(e.id || ""), idi = "I" + String(p.id || "") + String(e.date).replace(/\D/g, "");
      rows.push({d:e.date, p:p.nom, cells:[idt, idi, sir, "", e.produit||"", e.amm||"", dd, "", "", "",
        dv, du, "", "", "", "", Number(p.ha) > 0 ? regNum(p.ha, 2) : "", Number(p.ha) > 0 ? "ha" : "", regPad(p.ilot, 4), regPad(p.parc, 3), regPad(p.insee, 5),
        "", "VITVI", "", "Oui", e.note||"", p.nom, TYPE_LAB[ty]||"Autre"]});
    });
  });
  rows.sort(function(a,b){ return a.d < b.d ? -1 : (a.d > b.d ? 1 : (a.p < b.p ? -1 : (a.p > b.p ? 1 : 0))); });
  return {head:REG_HEAD, rows:rows.map(function(r){ return r.cells; }), probs:probs, complete:complete, total:rows.length, noSiret:!sir, noLoc:Object.keys(noLoc).map(function(k){ return noLoc[k]; })};
}
function registreCsv(reg){
  var lines = [reg.head.map(csvText).join(";")];
  reg.rows.forEach(function(r){ lines.push(r.map(function(v){ return typeof v === "number" ? String(v) : csvText(v); }).join(";")); });
  return "﻿" + lines.join("\r\n") + "\r\n";
}
/* Écriture d'un classeur .xlsx minimal (archive ZIP sans compression, chaînes en ligne) */
var CRC_T = null;
function crc32(b){
  if(!CRC_T){ CRC_T = []; for(var n=0;n<256;n++){ var c0 = n; for(var k=0;k<8;k++) c0 = (c0 & 1) ? (0xEDB88320 ^ (c0 >>> 1)) : (c0 >>> 1); CRC_T[n] = c0 >>> 0; } }
  var c = 0xFFFFFFFF; for(var i=0;i<b.length;i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function u8(str){ var e = unescape(encodeURIComponent(str)), o = new Uint8Array(e.length); for(var i=0;i<e.length;i++) o[i] = e.charCodeAt(i); return o; }
function zipStore(files){
  var parts = [], cd = [], off = 0, cs = 0, total = 0;
  files.forEach(function(f){
    var nm = u8(f.name), d = f.data, crc = crc32(d);
    var h = new Uint8Array(30 + nm.length), v = new DataView(h.buffer);
    v.setUint32(0,0x04034b50,true); v.setUint16(4,20,true); v.setUint16(6,0x0800,true); v.setUint16(8,0,true); v.setUint16(10,0,true); v.setUint16(12,0x21,true);
    v.setUint32(14,crc,true); v.setUint32(18,d.length,true); v.setUint32(22,d.length,true); v.setUint16(26,nm.length,true); v.setUint16(28,0,true); h.set(nm,30);
    var c = new Uint8Array(46 + nm.length), w = new DataView(c.buffer);
    w.setUint32(0,0x02014b50,true); w.setUint16(4,20,true); w.setUint16(6,20,true); w.setUint16(8,0x0800,true); w.setUint16(10,0,true); w.setUint16(12,0,true); w.setUint16(14,0x21,true);
    w.setUint32(16,crc,true); w.setUint32(20,d.length,true); w.setUint32(24,d.length,true); w.setUint16(28,nm.length,true); w.setUint32(42,off,true); c.set(nm,46);
    parts.push(h, d); cd.push(c); off += h.length + d.length; cs += c.length;
  });
  var e = new Uint8Array(22), ev = new DataView(e.buffer);
  ev.setUint32(0,0x06054b50,true); ev.setUint16(8,files.length,true); ev.setUint16(10,files.length,true); ev.setUint32(12,cs,true); ev.setUint32(16,off,true);
  parts = parts.concat(cd, [e]);
  parts.forEach(function(p){ total += p.length; });
  var out = new Uint8Array(total), pos = 0; parts.forEach(function(p){ out.set(p, pos); pos += p.length; });
  return out;
}
function xmlEsc(t){ return String(t).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function colName(i){ var s2 = ""; i++; while(i > 0){ var m = (i - 1) % 26; s2 = String.fromCharCode(65 + m) + s2; i = Math.floor((i - 1) / 26); } return s2; }
function xlsxBuild(sheet, head, rows){
  var all = [head].concat(rows), sx = "";
  all.forEach(function(r, ri){
    sx += '<row r="'+(ri+1)+'">';
    r.forEach(function(v, ci){
      var ref = colName(ci) + (ri+1);
      if(v === "" || v == null) return;
      if(typeof v === "number") sx += '<c r="'+ref+'"><v>'+String(v)+'</v></c>';
      else sx += '<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xmlEsc(v)+'</t></is></c>';
    });
    sx += '</row>';
  });
  var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  return zipStore([
    {name:"[Content_Types].xml", data:u8(X+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')},
    {name:"_rels/.rels", data:u8(X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')},
    {name:"xl/workbook.xml", data:u8(X+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="'+xmlEsc(sheet)+'" sheetId="1" r:id="rId1"/></sheets></workbook>')},
    {name:"xl/_rels/workbook.xml.rels", data:u8(X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')},
    {name:"xl/worksheets/sheet1.xml", data:u8(X+'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+sx+'</sheetData></worksheet>')}
  ]);
}
/* Mémoire produit -> n° d'AMM (dernière ligne saisie avec ce produit) */
function ammFromProduct(parcelles, produit){
  var key = String(produit||"").trim().toLowerCase(), best = "", bd = "";
  if(!key) return "";
  (parcelles||[]).forEach(function(p){ (p.applis||[]).forEach(function(e){
    if(e.amm && String(e.produit||"").trim().toLowerCase() === key && String(e.date) >= bd){ best = e.amm; bd = String(e.date); }
  }); });
  return best;
}
/* Préparation de la bouillie : quantités pour une surface, une dose par hectare et un volume de bouillie par hectare */
function bouillie(ha, dose, unite, vha, cuve){
  if(!(ha > 0) || !(dose > 0) || ["kg/ha","L/ha","g/ha"].indexOf(unite) < 0) return null;
  var u = unite.split("/")[0], r = {ha:ha, dose:dose, unite:unite, u:u, prod:dose*ha};
  if(vha > 0){
    r.vha = vha; r.vol = vha*ha; r.conc = r.prod / (r.vol/100); r.liquide = (u === "L");
    r.eau = r.liquide ? r.vol - r.prod : r.vol; r.neg = r.eau < 0;
    if(cuve > 0){
      r.cuve = cuve; r.haCuve = cuve/vha; r.prodCuve = dose*r.haCuve; r.eauCuve = r.liquide ? cuve - r.prodCuve : cuve;
      r.pleines = Math.floor(r.vol/cuve + 1e-9); r.reste = r.vol - r.pleines*cuve; if(r.reste < 0.5) r.reste = 0;
      r.prodReste = dose*(r.reste/vha);
    }
  }
  return r;
}
function fmtQ(v, u){
  if(u === "kg" && v < 1) return fmt(v*1000, 0)+" g";
  if(u === "g" && v >= 1000) return fmt(v/1000, 2)+" kg";
  if(u === "L" && v < 1) return fmt(v*1000, 0)+" mL";
  return fmt(v, v < 10 ? 2 : 1)+" "+u;
}
/* e-Phy (Anses) : recherche d'un produit dans l'extrait vigne et texte d'un usage */
function ephyNorm(s){ return String(s||"").trim().toLowerCase().replace(/\s+/g, " "); }
function ephyFind(items, name){
  var k = ephyNorm(name); if(!k) return null;
  for(var i = 0; i < (items||[]).length; i++){ if(ephyNorm(items[i].n) === k) return items[i]; }
  return null;
}
function ephyUsage(u){
  var parts = [];
  if(u[1] != null) parts.push("dose retenue "+String(u[1]).replace(".", ",")+" "+(u[2] || ""));
  if(u[3] != null) parts.push(u[3]+" application"+(u[3] > 1 ? "s" : "")+" au plus");
  if(u[4] != null) parts.push("délai avant récolte "+u[4]+" j");
  if(u[5] != null) parts.push("intervalle d'au moins "+u[5]+" j");
  return (u[0] || "Usage")+" : "+(parts.length ? parts.join(", ") : "pas de limite chiffrée dans e-Phy");
}
/* ===== END CALC ===== */
