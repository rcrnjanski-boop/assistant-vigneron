/* Outils de chai : Sources, onglets, utilitaires, stockage local, données des traitements, navigation et label. */
"use strict";
var SOURCES = [
  {t:"Règlement d'exécution (UE) 2021/1165, annexe V partie D (limites de SO2 en vin biologique)", u:"https://eur-lex.europa.eu/eli/reg_impl/2021/1165/oj/fra"},
  {t:"Note Certis sur les teneurs maximales en SO2 en agriculture biologique (rouges, blancs et rosés)", u:"https://certis.com.fr//storage/194/Note_GL_2022_SO2.pdf"},
  {t:"Programme d'inspection Kiwa, vins rouges (recoupement des valeurs rouge)", u:"https://careers.kiwa.com/globalassets/germany/downloads-bcs/d-en_09-007.1_inspection-program_wine-b1_annex-01.pdf"},
  {t:"Demeter France, fiche technique viticulture et vinification 2026", u:"https://www.demeter.fr/wp-content/uploads/2026/03/FT-2026-Viticulture-WEB.pdf"},
  {t:"Biodyvin, cahier des charges (mise à jour du 26 novembre 2024)", u:"https://www.biodyvin.com/medias/cVS61pAqjF7g/files/Cahier%20des%20charges%20Biodyvin%20-%20MAJ%2026%20novembre%202024%20-%20Formulaire%20Candidature%20&%20Intranet.pdf"},
  {t:"Vignevin et partenaires, note sur le statut du cuivre en vigne en France (27 mai 2026)", u:"https://www.vignevin.com/wp-content/uploads/2026/05/Note_synthese_cuivre_27_mai_2026_VF.pdf"},
  {t:"Chambres d'agriculture Auvergne-Rhône-Alpes, protection du vignoble bio : cuivre et mildiou (mention Spe1)", u:"https://extranet-savoie-mont-blanc.chambres-agriculture.fr/fileadmin/user_upload/National/FAL_commun/publications/Auvergne-Rhone-Alpes/ProtectionVignobleAB_cuivreContreMildiou.pdf"},
  {t:"IFV (Vignevin), pratiques œnologiques : acidification, réglementation (plafond 4 g/L, produits autorisés en bio)", u:"https://www.vignevin.com/pratiques-oeno/index.php?etape=3&operation=7&onglet=R%C3%A9glement"},
  {t:"Chantal Bonder, Analyses et décisions en œnologie : guide pratique du laboratoire et de la cave (Lavoisier, Tec &amp; Doc), annexes 10-1 (correction du réfractomètre) et 10-3 (correction du mustimètre)", u:""},
  {t:"OIV, table de conversion des moûts (densité, sucres, alcool probable)", u:"https://www.oiv.int/node/1967"},
  {t:"Arrêté du 24 décembre 2025 relatif à la tenue des registres d'utilisation des produits phytopharmaceutiques (annexes I et II), consulté le 7 décembre 2026", u:"https://aida.ineris.fr/reglementation/arrete-241225-relatif-a-tenue-registres-dutilisation-produits-phytopharmaceutiques"},
  {t:"Ministère de l'Agriculture, notice du registre électronique (22 septembre 2026) et annexe des champs, publiées sur la page ci-dessous, consultées le 10 décembre 2026", u:"https://agriculture.gouv.fr/le-registre-dutilisation-des-produits-phytopharmaceutiques-au-format-electronique"},
  {t:"Ministère de l'Agriculture, registre d'utilisation des produits phytopharmaceutiques au format électronique (page du 25 septembre 2026)", u:"https://agriculture.gouv.fr/le-registre-dutilisation-des-produits-phytopharmaceutiques-au-format-electronique"},
  {t:"Guide du viticulteur en Bourgogne, le registre phytosanitaire (page sans date de mise à jour, consultée le 7 décembre 2026)", u:"https://www.guide-viticulteur.com/ma-production/utilisation-de-produits-phytosanitaires-vos-obligations-nos-conseils/le-registre"},
  {t:"Anses, catalogue e-Phy des produits phytopharmaceutiques, données ouvertes sur data.gouv.fr (Licence Ouverte), extrait vigne des données du 9 décembre 2026 : non opposables, seules les décisions publiées par l'Anses font foi", u:"https://www.data.gouv.fr/datasets/575e9fac88ee38072a640390"},
  {t:"INAO, liste des intrants œnologiques bio 2026", u:"https://www.inao.gouv.fr/sites/default/files/2026-07/Liste%20des%20intrats%20Oeno%20UAB_2026.pdf"}
];

var TABS = [
  ["cuivre","Traitements"],["cuverie","Cuverie (brouillon)"],["donnees","Données"],["outils","Outils de calcul"],["limites","Limites et sources"]
];
var TOOLS = ["sulfitage","acid","assemblage","mout","collage","croix"];
var LABELS = {bio:"Bio UE", demeter:"Demeter", biodyvin:"Biodyvin"};

/* ===== Utilitaires ===== */
function $(id){ return document.getElementById(id); }
function num(id){ var v = $(id).value.replace(/\s/g,"").replace(",","."); return v === "" ? NaN : parseFloat(v); }
function fmt(x, d){ return x.toLocaleString("fr-FR",{minimumFractionDigits:d,maximumFractionDigits:d}); }
function ok(){ for(var i=0;i<arguments.length;i++){ if(!(arguments[i] > 0)) return false; } return true; }
function msg(el, html){ $(el).innerHTML = html; }
function need(el, text){ msg(el, '<p class="mut">'+text+'</p>'); }
function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,6); }

var store = {
  ok: true,
  get: function(k){ try { return window.localStorage.getItem(k); } catch(e){ this.ok = false; return null; } },
  set: function(k,v){ try { window.localStorage.setItem(k,v); return true; } catch(e){ this.ok = false; return false; } }
};

var LABEL = "bio";
var DATA = {parcelles:[], tomb:[]};
var pendingDeletePar = null, pendingImport = null, pendingCave = null;

function loadData(){
  try { DATA.tomb = cleanTomb(JSON.parse(store.get("chai_tomb") || "[]")); } catch(e){ DATA.tomb = []; }
  var raw = store.get("chai_cuivre");
  if(!raw) return;
  try {
    var c = cleanImport({app:"outils-de-chai", parcelles: JSON.parse(raw).parcelles});
    if(c) DATA.parcelles = c;
  } catch(e){}
}
function saveData(noSync){
  store.set("chai_cuivre", JSON.stringify({parcelles: DATA.parcelles}));
  store.set("chai_tomb", JSON.stringify(DATA.tomb));
  if(!noSync){ store.set("chai_dirty","1"); gdAuto(); if(typeof renderChip === "function" && document.getElementById("syncchip")) renderChip(); }
}

/* ===== Navigation et label ===== */
function buildTabs(){
  var h = "";
  TABS.forEach(function(t,i){ h += '<a href="#'+t[0]+'" data-t="'+t[0]+'">'+t[1]+'</a>'; if(i===TABS.length-3 || i===TABS.length-2) h +='<span class="div" aria-hidden="true"></span>'; });
  $("tabs").innerHTML = h;
}
function route(){
  var id = (location.hash || "#cuivre").slice(1), tool = null;
  if(TOOLS.indexOf(id) >= 0){ tool = id; id = "outils"; }
  if(!TABS.some(function(t){return t[0]===id;})) id = "cuivre";
  if(id === "outils"){ tool = tool || store.get("chai_tool"); openTool(tool); }
  document.querySelectorAll(".panel").forEach(function(p){ p.classList.toggle("on", p.id === "p-"+id); });
  document.querySelectorAll("#tabs a").forEach(function(a){
    if(a.dataset.t === id){ a.setAttribute("aria-current","page"); if(a.scrollIntoView) { try { a.scrollIntoView({inline:"center", block:"nearest"}); } catch(e){} } } else a.removeAttribute("aria-current");
  });
}
function openTool(k){
  TOOLS.forEach(function(t){ var d = $("p-"+t); if(d) d.open = (t === k); });
}
function onToolToggle(ev){
  var d = ev.target;
  if(!d.classList || !d.classList.contains("tool") || !d.open) return;
  var k = d.id.slice(2); store.set("chai_tool", k);
  TOOLS.forEach(function(t){ var o = $("p-"+t); if(o && o !== d && o.open) o.open = false; });
}
function setLabel(l, persist){
  if(!LABELS[l]) l = "bio";
  LABEL = l;
  document.body.setAttribute("data-label", l);
  document.querySelectorAll("#labelseg button").forEach(function(b){ b.setAttribute("aria-pressed", b.dataset.l === l ? "true" : "false"); });
  document.querySelectorAll(".curlabel").forEach(function(n){ n.textContent = LABELS[l]; });
  if(persist) store.set("chai_label", l);
  calcSulf(); calcAcid(); buildLimites(); renderCuivre();
}
