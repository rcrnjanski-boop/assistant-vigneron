/* Outils de chai : Onglet Traitements : parcelles, saisie, e-Phy, bouillie, exports, registre. */
"use strict";
/* ===== Cuivre ===== */
function curYear(){ return new Date().getFullYear(); }
function buildYears(){
  var y = curYear(), h = "";
  for(var i=0;i<9;i++){ h += '<option value="'+(y-i)+'">'+(y-i)+'</option>'; }
  $("cu_year").innerHTML = h;
}
function kg(g){ return fmt(g/1000,2); }
function fillParSelects(){
  var h = "";
  DATA.parcelles.forEach(function(p){ h += '<option value="'+esc(p.id)+'">'+esc(p.nom)+'</option>'; });
  if(!h) h = '<option value="">Ajoute d\'abord une parcelle</option>';
  var a = $("ca_par"), t = $("ct_par"), va = a.value, vt = t.value;
  a.innerHTML = h; t.innerHTML = h;
  if(va) a.value = va; if(vt) t.value = vt;
  renderParChecks();
}
var CA_SEL = {};
function renderParChecks(){
  var box = $("ca_parcs"), ps = DATA.parcelles, h = "";
  Object.keys(CA_SEL).forEach(function(k){ if(!findPar(k)) delete CA_SEL[k]; });
  if(ps.length === 1 && !Object.keys(CA_SEL).length) CA_SEL[ps[0].id] = true;
  if(!ps.length){ box.innerHTML = '<p class="note" style="margin:0">Ajoute d\'abord une parcelle (onglet Parcelles).</p>'; $("ca_surf").textContent = ""; return; }
  ps.forEach(function(p){
    h += '<label style="display:flex;align-items:center;gap:10px;margin:0 0 4px;min-height:40px;font-weight:400"><input type="checkbox" data-pid="'+esc(p.id)+'"'+(CA_SEL[p.id] ? ' checked' : '')+'> <span>'+esc(p.nom)+(p.ha > 0 ? ' <span class="sub">'+fmt(p.ha,2)+' ha</span>' : ' <span class="sub">surface à renseigner</span>')+'</span></label>';
  });
  if(ps.length > 1) h += '<div class="actions" style="margin-top:var(--s2)"><button type="button" class="btn ghost small" id="ca_all">Tout cocher</button><button type="button" class="btn ghost small" id="ca_none">Tout décocher</button></div>';
  box.innerHTML = h;
  calcBouillie();
}
function selParcelles(){
  if(CA_EDIT){ var p = findPar(CA_EDIT.p); return p ? [p] : []; }
  return DATA.parcelles.filter(function(p){ return CA_SEL[p.id]; });
}
function calcBouillie(){
  var ps = selParcelles(), ha = 0, miss = 0;
  ps.forEach(function(p){ if(p.ha > 0) ha += p.ha; else miss++; });
  var sf = $("ca_surf");
  sf.textContent = ps.length ? ps.length+" parcelle"+(ps.length > 1 ? "s" : "")+", "+fmt(ha,2)+" ha"+(miss ? " (surface manquante pour "+miss+" parcelle"+(miss > 1 ? "s" : "")+")" : "")+"." : "Aucune parcelle cochée.";
  var o = $("ca_bout"), dose = num("ca_dose"), vha = num("ca_vha"), cuve = num("ca_cuve");
  var r = bouillie(ha, dose, $("ca_unit").value, vha, cuve);
  if(!r){ o.innerHTML = '<p class="mut" style="margin:0">Coche au moins une parcelle avec une surface, et entre la dose par hectare.</p>'; return; }
  var h = '<p class="big">'+fmtQ(r.prod, r.u)+' de produit</p><p>Pour '+fmt(r.ha,2)+' ha ('+ps.length+' parcelle'+(ps.length > 1 ? 's' : '')+') à '+fmt(r.dose, 2)+' '+esc(r.unite)+'.</p>';
  if(r.vol){
    h += '<ul class="tight"><li>Bouillie totale : '+fmt(r.vol,0)+' L ('+fmt(r.vha,0)+' L/ha).</li>';
    if(r.neg) h += '<li><strong>Le volume de produit dépasse celui de la bouillie : vérifie les valeurs saisies.</strong></li>';
    else h += '<li>Eau à ajouter : '+(r.liquide ? '' : 'environ ')+fmt(r.eau,0)+' L'+(r.liquide ? ' (volume du produit déduit)' : ' (volume du produit négligé)')+'.</li>';
    h += '<li>Concentration obtenue : '+fmt(r.conc, r.conc < 10 ? 2 : 1)+' '+esc(r.u)+'/hL.</li>';
    if(r.cuve){
      h += '<li>Une cuve pleine ('+fmt(r.cuve,0)+' L) couvre '+fmt(r.haCuve,2)+' ha : '+fmtQ(r.prodCuve, r.u)+' de produit et '+fmt(Math.max(0,r.eauCuve),0)+' L d\'eau.</li>';
      if(r.pleines === 0) h += '<li>Une seule cuve suffit, remplie à '+fmt(r.vol,0)+' L.</li>';
      else h += '<li>'+r.pleines+' cuve'+(r.pleines > 1 ? 's' : '')+' pleine'+(r.pleines > 1 ? 's' : '')+(r.reste ? ', puis une cuve de '+fmt(r.reste,0)+' L avec '+fmtQ(r.prodReste, r.u)+' de produit' : '')+'.</li>';
    }
    h += '</ul>';
  }
  o.innerHTML = h;
}
var CU_TAB = null, openPar = {};
function setCuTab(k){
  CU_TAB = k;
  document.querySelectorAll("#cuseg button").forEach(function(b){ b.setAttribute("aria-pressed", b.dataset.t === k ? "true" : "false"); });
  document.querySelectorAll(".cusec").forEach(function(s){ s.hidden = (s.id !== "cs-"+k); });
}
function renderCuivre(){
  var year = parseInt($("cu_year").value, 10) || curYear();
  fillParSelects();
  if(CU_TAB === null) setCuTab(DATA.parcelles.length ? "resume" : "parcelles");
  var warn = $("cu_backupwarn"), last = store.get("chai_backup");
  var needBk = DATA.parcelles.length > 0 && (!last || (Date.now() - Date.parse(last)) > 30*24*3600*1000);
  warn.hidden = !needBk;
  if(needBk) warn.innerHTML = '<strong>Sauvegarde à faire.</strong> ' + (last ? 'Ta dernière sauvegarde date de plus de 30 jours.' : 'Tu n\'as encore exporté aucune sauvegarde.') + ' Onglet Données.' + (store.ok ? '' : ' Le stockage du navigateur semble indisponible : tes données ne seront pas conservées.');
  /* liste des parcelles */
  var pl = "";
  if(DATA.parcelles.length){
    pl = '<div class="card"><h3 style="margin-top:0">Mes parcelles</h3><div class="tablewrap"><table><tr><th>Parcelle</th><th class="num">Lignes</th></tr>';
    DATA.parcelles.forEach(function(p){
      var loc = (p.ilot && p.parc && p.insee) ? esc(p.ilot)+' / '+esc(p.parc)+' / '+esc(p.insee) : 'non renseignée';
      pl += '<tr><td><strong>'+esc(p.nom)+'</strong><br><span class="sub">'+(p.ha > 0 ? fmt(p.ha,2)+' ha' : '<strong style="color:var(--warn)">Surface à renseigner</strong>')+' &middot; localisation : '+loc+'</span>'+
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn ghost small" data-act="editp" data-p="'+esc(p.id)+'">Modifier</button><button type="button" class="btn ghost small'+(pendingDeletePar===p.id?' danger':'')+'" data-act="delp" data-p="'+esc(p.id)+'">'+(pendingDeletePar===p.id ? 'Confirmer la suppression' : 'Supprimer')+'</button></div></td><td class="num">'+(p.applis||[]).length+'</td></tr>';
    });
    pl += '</table></div></div>';
  }
  $("cu_parlist").innerHTML = pl;
  if(!DATA.parcelles.length){ $("cu_list").innerHTML = '<div class="card"><p class="mut" style="margin:0">Aucune parcelle pour le moment. Ajoute-en une dans l\'onglet Parcelles, puis saisis tes traitements.</p></div>'; return; }
  var h = '<div class="card" style="padding-top:var(--s3);padding-bottom:var(--s3)">';
  DATA.parcelles.forEach(function(p){
    var s = cuSummary(p, year, LABEL);
    var labelPct = Math.max(0, Math.min(100, 100*s.cum7/s.capLabel));
    var all = (p.applis || []), list = all.filter(function(e){ return String(e.date).slice(0,4) === String(year); }).sort(function(a,b){ return a.date < b.date ? 1 : -1; });
    h += '<details class="pitem" data-p="'+esc(p.id)+'"'+(openPar[p.id] ? ' open' : '')+'><summary>'+
      '<span><span class="chev" aria-hidden="true">&#9656;</span><span class="nm">'+esc(p.nom)+'</span>'+(p.ha ? ' <span class="sub">'+fmt(p.ha,2)+' ha</span>' : '')+'<br><span class="sub">'+year+' : '+kg(s.annual)+' kg/ha de cuivre &middot; 7 ans jusqu\'en '+year+' : '+kg(s.cum7)+' sur '+kg(s.capLabel)+passages(p, year)+'</span></span>'+
      '<span class="status sm '+s.status+'">'+esc(s.word)+'</span>'+
      '<div class="bar" role="img" aria-label="Cumul sur 7 ans : '+kg(s.cum7)+' kg sur '+kg(s.capLabel)+' kg"><i class="'+s.status+'" style="width:'+labelPct.toFixed(0)+'%"></i></div></summary><div class="body">';
    h += '<p class="note" style="margin:0">Reste sur 7 ans : '+(s.left7 >= 0 ? kg(s.left7)+' kg/ha' : 'dépassé de '+kg(-s.left7)+' kg/ha')+'. Plafond '+LABELS[LABEL]+' : '+kg(s.capLabel)+' kg/ha sur 7 ans'+(LABEL==="demeter" ? ' (3 kg/ha/an en moyenne ; la limite légale reste 28 kg)' : '')+'.'+(s.strict ? ' Produit Spe1 utilisé cette année : reste '+(s.leftYear >= 0 ? kg(s.leftYear)+' kg/ha' : 'dépassé de '+kg(-s.leftYear)+' kg/ha')+' (plafond strict 4 kg/ha/an).' : '')+'</p>';
    if(s.appWarn) h += '<p class="note" style="margin:8px 0 0"><strong>Demeter :</strong> une application dépasse 500 g/ha, valeur préférentielle maximale par pulvérisation.</p>';
    if(list.length){
      h += '<div class="tablewrap" style="margin-top:8px"><table><tr><th>Date</th><th>Type</th><th>Produit</th><th class="num">Dose</th><th class="num">g Cu/ha</th><th>Strict</th><th></th></tr>';
      list.forEach(function(e){
        h += '<tr><td>'+esc(e.annuel ? e.date.slice(0,4)+" (total)" : e.date.split("-").reverse().join("/"))+'</td><td>'+esc(TYPE_LAB[e.type||"cuivre"])+'</td><td>'+esc(e.produit||"")+(e.amm ? '<br><span class="sub">AMM '+esc(e.amm)+'</span>' : '')+(e.note ? '<br><span class="sub">'+esc(e.note)+'</span>' : '')+'</td><td class="num">'+(e.dose ? fmt(e.dose,1)+' '+esc(e.unite) : '')+'</td><td class="num">'+((e.type||"cuivre")==="cuivre" ? fmt(e.gha,0) : '')+'</td><td>'+(e.strict?"Spe1":"")+'</td>'+
          '<td><div style="display:flex;gap:6px;flex-wrap:wrap">'+(e.annuel ? '' : '<button type="button" class="btn ghost small" data-act="edita" data-p="'+esc(p.id)+'" data-a="'+esc(e.id)+'" aria-label="Modifier cette ligne">Modifier</button>')+'<button type="button" class="btn ghost small" data-act="dela" data-p="'+esc(p.id)+'" data-a="'+esc(e.id)+'" aria-label="Supprimer cette ligne">Supprimer</button></div></td></tr>';
      });
      h += '</table></div>';
    } else h += '<p class="note" style="margin:8px 0 0">Aucun traitement saisi pour la campagne '+year+'.'+(all.length ? ' Change de campagne en haut pour voir les autres années.' : '')+'</p>';
    h += '</div></details>';
  });
  h += '</div>';
  $("cu_list").innerHTML = h;
}
function passages(p, year){
  var n = {};
  (p.applis||[]).forEach(function(e){ var t = e.type||"cuivre"; if(t !== "cuivre" && !e.annuel && String(e.date).slice(0,4) === String(year)) n[t] = (n[t]||0)+1; });
  var out = "";
  Object.keys(n).forEach(function(t){ out += " &middot; "+TYPE_LAB[t].toLowerCase()+" : "+n[t]+(n[t]>1 ? " passages" : " passage"); });
  return out;
}
function findPar(id){ for(var i=0;i<DATA.parcelles.length;i++){ if(DATA.parcelles[i].id===id) return DATA.parcelles[i]; } return null; }
function todayISO(){ var d = new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }

var CP_EDIT = null, CA_EDIT = null;
function resetParForm(){
  ["cp_nom","cp_ha","cp_ilot","cp_parc","cp_insee"].forEach(function(i){ $(i).value = ""; });
  $("cp_loc").open = false;
  CP_EDIT = null; $("cp_title").textContent = "Ajouter une parcelle"; $("cp_add").textContent = "Ajouter la parcelle"; $("cp_cancel").hidden = true;
}
function addParcelle(){
  var nom = $("cp_nom").value.trim(), m = $("cp_msg"), ha = num("cp_ha"), ins = $("cp_insee").value.trim();
  m.textContent = "";
  if(!nom){ $("cp_nom").focus(); m.textContent = "Entre le nom de la parcelle."; return; }
  if(!(ha > 0)){ $("cp_ha").focus(); m.textContent = "Entre la surface en hectares (par exemple 0,85)."; return; }
  if(ins && !/^\d{5}$/.test(ins)){ $("cp_loc").open = true; $("cp_insee").focus(); m.textContent = "Le code commune Insee compte 5 chiffres."; return; }
  var now = new Date().toISOString(), ilot = cleanTxt($("cp_ilot").value, 4), parc = cleanTxt($("cp_parc").value, 3), p = CP_EDIT ? findPar(CP_EDIT) : null;
  if(p){ p.nom = nom.slice(0,80); p.ha = ha; p.ilot = ilot; p.parc = parc; p.insee = ins; p.maj = now; m.textContent = "Parcelle modifiée."; }
  else { DATA.parcelles.push({id:"p"+uid(), nom:nom.slice(0,80), ha:ha, ilot:ilot, parc:parc, insee:ins, applis:[], maj:now}); m.textContent = "Parcelle ajoutée."; }
  resetParForm(); saveData(); renderCuivre();
}
function editParcelle(p){
  CP_EDIT = p.id;
  $("cp_nom").value = p.nom; $("cp_ha").value = p.ha > 0 ? String(p.ha).replace(".", ",") : ""; $("cp_ilot").value = p.ilot || ""; $("cp_parc").value = p.parc || ""; $("cp_insee").value = p.insee || "";
  $("cp_loc").open = !!(p.ilot || p.parc || p.insee);
  $("cp_title").textContent = "Modifier la parcelle"; $("cp_add").textContent = "Enregistrer la parcelle"; $("cp_cancel").hidden = false; $("cp_msg").textContent = "";
  if($("cp_title").scrollIntoView) $("cp_title").scrollIntoView({block:"start"});
}
function resetApplForm(){
  ["ca_gha","ca_dose","ca_note","ca_prod","ca_amm","ca_tn"].forEach(function(i){ $(i).value = ""; });
  $("ca_ephy").textContent = "";
  $("ca_strict").checked = false; $("ca_par").disabled = false; $("ca_parbox").hidden = false; $("ca_parone").hidden = true;
  CA_EDIT = null; $("ca_title").textContent = "Saisir un traitement"; $("ca_add").textContent = "Enregistrer le traitement"; $("ca_cancel").hidden = true;
  renderParChecks();
}
function addApplication(){
  var ps = selParcelles(), p = ps[0], date = $("ca_date").value, m = $("ca_msg"), type = $("ca_type").value;
  var dose = num("ca_dose"), g = num("ca_gha"), amm = $("ca_amm").value.trim();
  if(!p){ m.textContent = DATA.parcelles.length ? "Coche au moins une parcelle." : "Ajoute d'abord une parcelle."; return; }
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){ m.textContent = "Entre une date."; return; }
  if(type === "cuivre" && !(g > 0)){ m.textContent = "Entre le cuivre métal en g/ha, ou calcule-le depuis la dose."; return; }
  if(type !== "cuivre" && !$("ca_prod").value.trim()){ m.textContent = "Entre le nom du produit ou de la préparation."; $("ca_prod").focus(); return; }
  if(type === "biodynamie") amm = "";
  if(amm && !/^\d{7}$/.test(amm)){ m.textContent = "Le n° d'AMM compte 7 chiffres."; $("ca_amm").focus(); return; }
  var now = new Date().toISOString(), ed = null, pass = "g"+uid();
  if(CA_EDIT){ for(var i=0;i<p.applis.length;i++){ if(p.applis[i].id === CA_EDIT.a) ed = p.applis[i]; } }
  function mk(id, keepPass){
    return {id:id, date:date, produit:$("ca_prod").value.trim().slice(0,120), gha:(type==="cuivre" ? g : 0), strict:(type==="cuivre" && $("ca_strict").checked), annuel:false,
      type:type, dose:(dose>0 ? dose : null), unite:(dose>0 ? $("ca_unit").value : ""), amm:amm, pass:(keepPass || pass), note:$("ca_note").value.trim().slice(0,200), maj:now};
  }
  if(ed){ p.applis[p.applis.indexOf(ed)] = mk(ed.id, ed.pass || ""); p.maj = now; }
  else ps.forEach(function(q){ q.applis.push(mk("a"+uid())); q.maj = now; });
  resetApplForm();
  m.textContent = ed ? "Traitement modifié." : (ps.length > 1 ? "Traitement enregistré sur "+ps.length+" parcelles." : "Traitement enregistré.");
  saveData(); renderCuivre();
}
function editApplication(p, e){
  CA_EDIT = {p:p.id, a:e.id};
  setCuTab("saisie");
  $("ca_parbox").hidden = true; $("ca_parone").hidden = false;
  $("ca_par").value = p.id; $("ca_par").disabled = true; $("ca_date").value = e.date; $("ca_type").value = e.type || "cuivre"; onTypeChange();
  $("ca_prod").value = e.produit || ""; $("ca_dose").value = e.dose ? String(e.dose).replace(".", ",") : ""; if(e.unite) $("ca_unit").value = e.unite;
  $("ca_amm").value = e.amm || ""; $("ca_tn").value = ""; $("ca_gha").value = (e.type || "cuivre") === "cuivre" ? String(Math.round(e.gha*10)/10).replace(".", ",") : "";
  $("ca_strict").checked = !!e.strict; $("ca_note").value = e.note || "";
  ephyShow(false);
  $("ca_title").textContent = "Modifier un traitement"; $("ca_add").textContent = "Enregistrer les modifications"; $("ca_cancel").hidden = false; $("ca_msg").textContent = "";
  calcBouillie();
  if($("ca_title").scrollIntoView) $("ca_title").scrollIntoView({block:"start"});
}
/* Suggestions e-Phy : extrait des produits utilisables sur vigne (données ouvertes Anses), chargé depuis data/ephy-vigne.json */
var EPHY = null, EPHY_AUTO = "", EPHY_TN = false;
var SUG_SKIP = false;
function sugHide(){ var d = $("ca_sug"); if(d){ d.hidden = true; d.innerHTML = ""; } }
function sugRender(){
  var d = $("ca_sug"); if(!d) return;
  var q = ephyNorm($("ca_prod").value);
  if(!EPHY || $("ca_type").value === "biodynamie" || q.length < 2 || SUG_SKIP){ sugHide(); return; }
  var all = $("ca_ephyall").checked, first = [], rest = [];
  EPHY.p.forEach(function(it){
    if(!all && !it.b) return;
    var n = ephyNorm(it.n);
    if(n.indexOf(q) === 0) first.push(it);
    else if(n.indexOf(q) > 0 || ephyNorm(it.s).indexOf(q) >= 0) rest.push(it);
  });
  var list = first.concat(rest).slice(0, 8);
  d.innerHTML = "";
  if(!list.length || (list.length === 1 && ephyNorm(list[0].n) === q)){ d.hidden = true; return; }
  list.forEach(function(it){
    var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "option");
    var a1 = document.createElement("span"); a1.className = "s1"; a1.textContent = it.n;
    var a2 = document.createElement("span"); a2.className = "s2"; a2.textContent = "AMM "+it.a+" · "+it.s;
    b.appendChild(a1); b.appendChild(a2);
    b.addEventListener("mousedown", function(ev){ ev.preventDefault(); });
    b.addEventListener("click", function(){
      SUG_SKIP = true; $("ca_prod").value = it.n;
      $("ca_prod").dispatchEvent(new Event("input", {bubbles:true})); $("ca_prod").dispatchEvent(new Event("change", {bubbles:true}));
      SUG_SKIP = false; sugHide();
    });
    d.appendChild(b);
  });
  d.hidden = false;
  if(d.scrollIntoView) d.scrollIntoView({block:"nearest"});
}
function ephyFill(){ sugRender(); }
function ephyLoad(){
  try { var c = store.get("chai_ephy"); if(c){ var o = JSON.parse(c); if(o && o.p && o.p.length) EPHY = o; } } catch(e){}
  ephyFill();
  if(typeof fetch !== "function") return;
  fetch("data/ephy-vigne.json", {cache:"no-cache"}).then(function(r){ if(!r.ok) throw new Error("http"); return r.text(); }).then(function(t){
    var o = JSON.parse(t);
    if(o && o.p && o.p.length){ EPHY = o; store.set("chai_ephy", t); }
  }).catch(function(){}).then(function(){ ephyFill(); ephyShow(false); });
}
function ephyDate(d){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ""); return m ? m[3]+"/"+m[2]+"/"+m[1] : (d || ""); }
function ephyShow(pick){
  var box = $("ca_ephy"), v = $("ca_prod").value;
  box.textContent = "";
  if(!EPHY || $("ca_type").value === "biodynamie" || !v.trim()) return;
  var it = ephyFind(EPHY.p, v);
  if(!it){ if(pick === "change") box.textContent = "Produit absent de la liste e-Phy pour la vigne (ou retiré) : le n° d'AMM est à saisir à la main."; return; }
  function line(t, cls){ var p = document.createElement("p"); p.style.margin = "6px 0 0"; if(cls) p.className = cls; p.textContent = t; box.appendChild(p); return p; }
  line("e-Phy (données du "+ephyDate(EPHY.date)+") : "+it.n+", AMM "+it.a+", "+it.s+".");
  if(!it.b) line("e-Phy ne donne pas à ce produit la mention « utilisable en agriculture biologique ». À vérifier avant emploi.", "warnbox");
  if(it.cu) line("Teneur en cuivre métal reprise d'e-Phy : "+String(it.cu).replace(".", ",")+" "+it.cuu+".");
  else if(it.cuivre) line("La teneur e-Phy est exprimée en composé, pas en cuivre métal : saisis la teneur en cuivre métal de l'étiquette.", "warnbox");
  var d = document.createElement("details"); d.style.marginTop = "6px";
  var sm = document.createElement("summary"); sm.style.cursor = "pointer"; sm.textContent = "Conditions d'emploi e-Phy sur vigne ("+it.u.length+")"; d.appendChild(sm);
  var ul = document.createElement("ul"); ul.style.margin = "6px 0 0"; ul.style.paddingLeft = "20px";
  it.u.forEach(function(u){ var li = document.createElement("li"); li.textContent = ephyUsage(u); ul.appendChild(li); });
  d.appendChild(ul); box.appendChild(d);
  line("Données non opposables : seules les décisions publiées par l'Anses font foi. Vérifie l'étiquette.", "note");
  if(pick !== true) return;
  $("ca_amm").value = it.a; EPHY_AUTO = it.a;
  var t = $("ca_type").value, subs = it.s.toLowerCase();
  if(t !== "biodynamie"){
    var nt = it.cuivre ? "cuivre" : (/^(soufre|sulphur)\b/.test(subs) && subs.indexOf("|") < 0 ? "soufre" : t);
    if(nt !== t){ $("ca_type").value = nt; onTypeChange(); }
  }
  var u0 = it.cu ? (it.cuu === "g/L" ? "L/ha" : "kg/ha") : (it.u[0] && ["kg/ha","L/ha","g/ha"].indexOf(it.u[0][2]) >= 0 ? it.u[0][2] : "");
  if(u0) $("ca_unit").value = u0;
  if(it.cu && $("ca_type").value === "cuivre"){ $("ca_tn").value = String(it.cu).replace(".", ","); EPHY_TN = true; calcDose(); }
  else if(EPHY_TN){ $("ca_tn").value = ""; $("ca_gha").value = ""; EPHY_TN = false; }
}
function onTypeChange(){
  var cu = ($("ca_type").value === "cuivre");
  $("ca_cubox").hidden = !cu;
  $("ca_ammbox").hidden = ($("ca_type").value === "biodynamie");
  var bio = ($("ca_type").value === "biodynamie");
  if(bio) sugHide();
  $("ca_ephybox").hidden = bio; if(bio) $("ca_ephy").textContent = "";
  $("ca_prodlab").innerHTML = bio ? 'Préparation ou tisane<span class="hint">500, 501, ortie, prêle...</span>' : 'Spécialité<span class="hint">Nom du produit : les suggestions e-Phy apparaissent en tapant</span>';
  $("ca_notelab").innerHTML = 'Remarque<span class="hint">'+(bio ? 'Facultatif : dilution, durée de dynamisation, volume d\'eau...' : 'Facultatif : volume de bouillie, météo...')+'</span>';
}
function addTotal(){
  var p = findPar($("ct_par").value), y = parseInt($("ct_year").value, 10), g = num("ct_gha"), m = $("ct_msg");
  if(!p){ m.textContent = "Choisis d'abord une parcelle."; return; }
  if(!(y >= 2000 && y <= 2100)){ m.textContent = "Entre une année valide."; return; }
  if(!(g >= 0)){ m.textContent = "Entre le total en g/ha."; return; }
  p.applis.push({id:"a"+uid(), date:y+"-12-31", produit:"Total de l'année saisi", gha:g, strict:false, annuel:true, type:"cuivre", dose:null, unite:"", note:"", maj:new Date().toISOString()});
  $("ct_gha").value = ""; $("ct_year").value = "";
  m.textContent = "Total enregistré. Si tu as aussi saisi les applications de cette année, ne les compte pas deux fois.";
  saveData(); renderCuivre();
}
function onCuivreClick(ev){
  var b = ev.target.closest("button[data-act]");
  if(!b) return;
  var act = b.dataset.act, p = findPar(b.dataset.p);
  if(act === "editp" && p){ editParcelle(p); return; }
  if(act === "edita" && p){ var le = null; p.applis.forEach(function(x){ if(x.id === b.dataset.a) le = x; }); if(le) editApplication(p, le); return; }
  if(act === "dela" && p){ p.applis = p.applis.filter(function(e){ return e.id !== b.dataset.a; }); DATA.tomb.push({id:b.dataset.a, maj:new Date().toISOString()}); saveData(); renderCuivre(); }
  if(act === "delp" && p){
    if(pendingDeletePar === p.id){ DATA.parcelles = DATA.parcelles.filter(function(x){ return x.id !== p.id; }); DATA.tomb.push({id:p.id, maj:new Date().toISOString()}); pendingDeletePar = null; saveData(); }
    else { pendingDeletePar = p.id; }
    renderCuivre();
  }
}

/* Sauvegarde */
function exportJSON(){
  return JSON.stringify({app:"outils-de-chai", version:3, exporte:new Date().toISOString(), parcelles:DATA.parcelles, tomb:DATA.tomb, cuverie:CAVE}, null, 2);
}
function doExport(){
  var txt = exportJSON();
  $("bk_text").value = txt;
  store.set("chai_backup", new Date().toISOString());
  var m = $("bk_msg"); m.textContent = "Sauvegarde générée ci-dessus. Enregistre-la dans un fichier ou copie le texte.";
  try {
    var blob = new Blob([txt], {type:"application/json"}), url = URL.createObjectURL(blob);
    var a = document.createElement("a"); a.href = url; a.download = "sauvegarde-traitements-"+todayISO()+".json";
    document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  } catch(e){}
  renderCuivre();
}
function dlFile(name, data, type){
  var blob = new Blob([data], {type:type}), url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
}
function regRun(){
  var sv = $("rg_siret").value.trim(); try { siretSet(sv); } catch(e){}
  var reg = buildRegistre(DATA.parcelles, $("rg_other").checked, sv), o = $("rg_out");
  if(!reg.total){ o.innerHTML = '<p class="note" style="margin-top:var(--s3)">Aucune ligne à exporter : saisis des traitements de cuivre ou de soufre (onglet Saisir).</p>'; return reg; }
  var h = '<p style="margin:var(--s3) 0 var(--s2)"><strong>'+reg.total+' ligne'+(reg.total > 1 ? 's' : '')+'</strong> dans le registre : '+reg.complete+' complète'+(reg.complete > 1 ? 's' : '')+', '+reg.probs.length+' avec un manque.</p>';
  if(reg.probs.length){
    h += '<ul class="tight">';
    reg.probs.slice(0, 12).forEach(function(q){ h += '<li>'+esc(q.parcelle)+', '+esc(String(q.date).split("-").reverse().join("/"))+(q.produit ? ', '+esc(q.produit) : '')+' : manque '+esc(q.manque.join(", "))+'</li>'; });
    if(reg.probs.length > 12) h += '<li>et '+(reg.probs.length - 12)+' autre'+(reg.probs.length - 12 > 1 ? 's' : '')+'</li>';
    h += '</ul><p class="note">Corrige une ligne avec son bouton Modifier (onglet Résumé), une parcelle avec Modifier dans l\'onglet Parcelles.</p>';
  }
  if(reg.noSiret) h += '<p class="note">SIRET absent ou invalide (14 chiffres attendus) : renseigne-le ci-dessus, il est obligatoire dans le registre.</p>';
  if(reg.noLoc.length) h += '<p class="note">Localisation absente pour : '+esc(reg.noLoc.join(", "))+'. Elle est obligatoire dans le registre, facultative ici pour l\'instant : complète-la dans l\'onglet Parcelles.</p>';
  o.innerHTML = h;
  return reg;
}
function doRegistre(kind){
  var reg = regRun(); if(!reg.total) return;
  try {
    if(kind === "xlsx") dlFile("registre-phyto-"+todayISO()+".xlsx", xlsxBuild("Registre", reg.head, reg.rows), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    else dlFile("registre-phyto-"+todayISO()+".csv", registreCsv(reg), "text/csv;charset=utf-8");
    $("rg_out").insertAdjacentHTML("beforeend", '<p class="note">Fichier généré. Contrôle les valeurs avant tout usage officiel.</p>');
  } catch(e){ $("rg_out").insertAdjacentHTML("beforeend", '<p class="note">Export impossible sur cet appareil.</p>'); }
}
function doCsv(){
  var m = $("bk_msg");
  if(!DATA.parcelles.length){ m.textContent = "Rien à exporter : aucune parcelle."; return; }
  try {
    var blob = new Blob([buildCsv(DATA.parcelles)], {type:"text/csv;charset=utf-8"}), url = URL.createObjectURL(blob);
    var a = document.createElement("a"); a.href = url; a.download = "cahier-traitements-"+todayISO()+".csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
    m.textContent = "Fichier Excel (CSV) généré. Il s'ouvre directement dans Excel ou Google Sheets.";
  } catch(e){ m.textContent = "Export impossible sur cet appareil."; }
}
function doCopy(){
  var t = $("bk_text"); if(!t.value) t.value = exportJSON();
  t.select();
  var m = $("bk_msg");
  try {
    navigator.clipboard.writeText(t.value).then(function(){ m.textContent = "Texte copié."; store.set("chai_backup", new Date().toISOString()); renderCuivre(); }, function(){ m.textContent = "Copie impossible ici : sélectionne le texte et copie-le à la main."; });
  } catch(e){ m.textContent = "Copie impossible ici : sélectionne le texte et copie-le à la main."; }
}
function prepImport(text){
  var m = $("bk_msg");
  var obj; try { obj = JSON.parse(text); } catch(e){ m.textContent = "Ce texte n'est pas une sauvegarde valide."; pendingImport = null; pendingCave = null; $("bk_confirm").hidden = true; return; }
  var c = cleanImport(obj);
  if(!c){ m.textContent = "Ce fichier n'a pas le format d'une sauvegarde de cet outil."; pendingImport = null; pendingCave = null; $("bk_confirm").hidden = true; return; }
  pendingImport = c; pendingCave = (obj.cuverie && typeof obj.cuverie === "object") ? cleanCave(obj.cuverie) : null; $("bk_confirm").hidden = false;
  m.textContent = "Sauvegarde lisible : "+c.length+" parcelle(s)"+(pendingCave ? ", "+pendingCave.contenants.length+" contenant(s) et "+pendingCave.evenements.length+" opération(s) de cuverie" : "")+". Confirme pour remplacer les données actuelles"+(pendingCave ? "" : " (la cuverie actuelle est conservée)")+".";
}
function onFile(ev){
  var f = ev.target.files && ev.target.files[0]; if(!f) return;
  var r = new FileReader();
  r.onload = function(){ $("bk_text").value = String(r.result); prepImport(String(r.result)); };
  r.readAsText(f);
}
function confirmImport(){
  if(!pendingImport) return;
  DATA.parcelles = pendingImport; pendingImport = null; $("bk_confirm").hidden = true;
  if(pendingCave){ CAVE = pendingCave; pendingCave = null; saveCave(true); }
  saveData(); store.set("chai_backup", new Date().toISOString());
  $("bk_msg").textContent = "Données restaurées.";
  renderCuivre(); renderCave();
}
function calcDose(){
  var d = num("ca_dose"), t = num("ca_tn");
  if(!(d > 0) || !(t > 0)) return;
  if($("ca_unit").value === "g/ha"){ $("ca_msg").textContent = "Pour le calcul automatique, la dose doit être en kg/ha ou L/ha."; return; }
  $("ca_msg").textContent = t < 100 ? "Teneur inférieure à 100 g/kg ou g/L : vérifie que tu n'as pas saisi un pourcentage (20 % = 200 g/kg)." : "";
  $("ca_gha").value = String(Math.round(cuFromDose(d, t)*10)/10).replace(".", ",");
}
