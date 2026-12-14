/* Outils de chai : Onglet Cuverie (brouillon) : contenants, cuvées, opérations. */
"use strict";
/* ===== Cuverie (brouillon) ===== */
var CAVE = {v:2, contenants:[], cuvees:[], evenements:[], tomb:[]};
var CV_TAB = null, openCont = {}, openCuvee = {}, pendingDelCont = null, pendingDelCuv = null, cvAuto = true;
function loadCave(){
  var raw = store.get("chai_cuverie");
  if(!raw) return;
  try { CAVE = cleanCave(JSON.parse(raw)); saveCave(true); } catch(e){}
}
function saveCave(noSync){
  store.set("chai_cuverie", JSON.stringify(CAVE));
  if(!noSync){ store.set("chai_dirty","1"); gdAuto(); if(typeof renderChip === "function" && document.getElementById("syncchip")) renderChip(); }
}
function caveNames(){ var n = {}; CAVE.contenants.forEach(function(c){ n[c.id] = c.nom; }); return n; }
function cuvMap(){ var n = {}; CAVE.cuvees.forEach(function(c){ n[c.id] = c.nom; }); return n; }
function cuvLabel(id, mill){ var m = cuvMap(); return (has(m, id) ? m[id] : "cuvée supprimée") + (mill ? " "+mill : ""); }
function findCont(id){ for(var i=0;i<CAVE.contenants.length;i++){ if(CAVE.contenants[i].id === id) return CAVE.contenants[i]; } return null; }
function dfr(iso){ return String(iso).split("-").reverse().join("/"); }
function fmtHl(x){ return x.toLocaleString("fr-FR", {maximumFractionDigits:2}) + " hL"; }
function plural(n, mot){ return n+" "+mot+(n > 1 ? "s" : ""); }
function setCvTab(k){
  CV_TAB = k;
  document.querySelectorAll("#cvseg button").forEach(function(b){ b.setAttribute("aria-pressed", b.dataset.t === k ? "true" : "false"); });
  document.querySelectorAll(".cvsec").forEach(function(s){ s.hidden = (s.id !== "cv-"+k); });
}
function cvOptions(blank){
  var h = blank ? '<option value="">(aucun)</option>' : "";
  CAVE.contenants.forEach(function(c){ h += '<option value="'+esc(c.id)+'">'+esc(c.nom)+'</option>'; });
  if(!h) h = '<option value="">Ajoute d\'abord un contenant</option>';
  return h;
}
function fillCaveSelects(){
  [["cv_cont", false], ["cv_d1", true], ["cv_d2", true]].forEach(function(x){
    var el = $(x[0]), v = el.value;
    el.innerHTML = cvOptions(x[1]);
    if(v && findCont(v)) el.value = v;
  });
  var cel = $("cv_cuvee"), cv = cel.value, ch = '<option value="">(aucune)</option>';
  CAVE.cuvees.forEach(function(c){ ch += '<option value="'+esc(c.id)+'">'+esc(c.nom)+'</option>'; });
  cel.innerHTML = ch;
  if(cv && cuvMap()[cv]) cel.value = cv;
  var checked = {};
  document.querySelectorAll("#cv_parc input").forEach(function(i){ if(i.checked) checked[i.value] = true; });
  var ph = "";
  DATA.parcelles.forEach(function(p){
    ph += '<div class="check"><label style="margin:0;display:flex;align-items:center"><input type="checkbox" value="'+esc(p.id)+'" data-n="'+esc(p.nom)+'"'+(checked[p.id] ? ' checked' : '')+'> '+esc(p.nom)+'</label></div>';
  });
  $("cv_parc").innerHTML = ph || '<p class="note" style="margin:0">Aucune parcelle : ajoute-les dans l\'onglet Traitements, sous-onglet Parcelles.</p>';
}
/* Pré-remplit cuvée et millésime : d'après le contenu du contenant (sauf entrée et assemblage, où la cuvée se choisit), millésime d'après la date sinon */
function cvT(){ var v = $("cv_type").value; return has(L_SOUS, v) ? "brassage" : v; }
function setCvType(v){ $("cv_type").value = v; onCvType(); }
function cvPrefill(){
  var t = cvT(), d = $("cv_date").value, dm = /^\d{4}-/.test(d) ? String(harvestYear(d)) : "";
  if(!cvAuto && ($("cv_cuvee").value || $("cv_mill").value)) return;
  if(t === "entree" || t === "assemblage"){ $("cv_cuvee").value = ""; $("cv_mill").value = dm; return; }
  var st = caveContent(CAVE.evenements, $("cv_cont").value);
  $("cv_cuvee").value = (st.cuvee && cuvMap()[st.cuvee]) ? st.cuvee : "";
  $("cv_mill").value = (st.cuvee && st.mill) ? String(st.mill) : dm;
  cvAuto = true;
}
function setOptions(id, list){
  var el = $(id), v = el.value, h = "";
  list.forEach(function(o){ h += '<option value="'+o[0]+'">'+o[1]+'</option>'; });
  el.innerHTML = h;
  if(v && list.some(function(o){ return o[0] === v; })) el.value = v;
}
function onCvType(){
  var raw = $("cv_type").value, t = cvT();
  document.querySelectorAll("#cv_chips button").forEach(function(b){ b.setAttribute("aria-pressed", b.dataset.t === raw ? "true" : "false"); });
  var flow = EV_FLOW.indexOf(t) >= 0;
  $("cvb_entree").hidden = (t !== "entree");
  $("cvb_vol").hidden = !(t === "entree" || t === "mise");
  $("cvb_dose").hidden = !(t === "sulfitage" || t === "collage");
  $("cvb_flow").hidden = !flow;
  $("cvb_ferm").hidden = !(t === "fa_debut" || t === "fml_debut");
  $("cvb_vide").hidden = !(flow || t === "mise");
  $("cv_contlab").textContent = flow ? "Contenant d'où part le vin" : (t === "entree" ? "Contenant qui reçoit" : (t === "assemblage" ? "Contenant qui reçoit l'assemblage" : "Contenant"));
  $("cv_cuveehint").textContent = (t === "entree" || t === "assemblage") ? (CAVE.cuvees.length ? "Obligatoire" : "Obligatoire : ajoute d'abord ta cuvée (onglet Cuvées)") : "Reprise du contenu du contenant, à corriger si besoin";
  $("cv_notelab").innerHTML = 'Remarque<span class="hint">'+(t === "autre" ? "Obligatoire : décris l'opération" : (t === "assemblage" ? "Facultatif : les contenants assemblés" : "Facultatif"))+'</span>';
  $("cv_vollab").innerHTML = (t === "mise" ? "Volume mis en bouteille (hL)" : "Volume (hL)")+'<span class="hint">Facultatif</span>';
  if(t === "sulfitage"){ setOptions("cv_unit", [["mg/L","mg/L"],["g/hL","g/hL"],["g","g (total)"]]); $("cv_prodlab").innerHTML = 'Produit<span class="hint">Facultatif</span>'; }
  if(t === "collage"){ setOptions("cv_unit", [["g/hL","g/hL"],["mL/hL","mL/hL"],["g","g (total)"]]); $("cv_prodlab").innerHTML = 'Produit de collage<span class="hint">Nom du produit</span>'; }
  if(t === "fa_debut"){ $("cv_fermlab").textContent = "Levures"; setOptions("cv_ferm", [["","Non précisé"],["indigene","Indigènes"],["ajoute","Ajoutées (LSA)"]]); }
  if(t === "fml_debut"){ $("cv_fermlab").textContent = "FML"; setOptions("cv_ferm", [["","Non précisé"],["indigene","Spontanée"],["ajoute","Bactéries ajoutées"]]); }
  onCvOrig(); cvPrefill();
}
function onCvOrig(){ $("cvb_vinif").hidden = ($("cv_orig").value !== "vendange"); }
function addEvent(){
  var m = $("cv_msg"), t = cvT(), date = $("cv_date").value, cont = $("cv_cont").value, cuvee = $("cv_cuvee").value, note = $("cv_note").value.trim().slice(0,200);
  var mill = cleanMill($("cv_mill").value.trim());
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){ m.textContent = "Entre une date."; return; }
  if(!findCont(cont)){ m.textContent = "Choisis un contenant (onglet Contenants pour en ajouter)."; return; }
  if((t === "entree" || t === "assemblage") && !cuvee){ m.textContent = CAVE.cuvees.length ? "Choisis une cuvée." : "Ajoute d'abord ta cuvée dans l'onglet Cuvées."; return; }
  if(cuvee && !mill){ m.textContent = "Entre le millésime (année de récolte, sur 4 chiffres)."; $("cv_mill").focus(); return; }
  if(t === "autre" && !note){ m.textContent = "Décris l'opération dans la remarque."; $("cv_note").focus(); return; }
  var ev = {id:"e"+uid(), date:date, type:t, cont:cont, cuvee:cuvee, mill:(cuvee ? mill : null), note:note, maj:new Date().toISOString(), dest:[], vide:true,
    dose:null, unite:"", produit:"", sous:"", origine:"", vendange:"", macer:"", froid:false, parcelles:[], vol:null, ferm:""};
  if(t === "entree"){
    ev.origine = $("cv_orig").value;
    if(ev.origine === "vendange"){ ev.vendange = $("cv_vend").value; ev.macer = $("cv_macer").value; ev.froid = $("cv_froid").checked; }
    document.querySelectorAll("#cv_parc input:checked").forEach(function(i){ ev.parcelles.push({id:i.value, nom:i.dataset.n}); });
    var v = num("cv_vol"); ev.vol = v > 0 ? v : null;
  } else if(t === "sulfitage" || t === "collage"){
    var d = num("cv_dose"); ev.produit = $("cv_prod").value.trim().slice(0,120); ev.unite = $("cv_unit").value;
    if(t === "sulfitage" && !(d > 0)){ m.textContent = "Entre la dose."; $("cv_dose").focus(); return; }
    if(t === "collage" && !ev.produit){ m.textContent = "Entre le produit de collage."; $("cv_prod").focus(); return; }
    ev.dose = d > 0 ? d : null;
  } else if(t === "brassage"){
    ev.sous = $("cv_type").value;
  } else if(EV_FLOW.indexOf(t) >= 0){
    if(($("cv_d1").value && $("cv_d1").value === cont) || ($("cv_d2").value && $("cv_d2").value === cont)){ m.textContent = "La destination doit être un autre contenant."; return; }
    if($("cv_d1").value && $("cv_d1").value === $("cv_d2").value){ m.textContent = "Les deux destinations sont identiques."; return; }
    [["cv_d1","cv_v1"],["cv_d2","cv_v2"]].forEach(function(p){
      var dc = $(p[0]).value, dv = num(p[1]);
      if(dc) ev.dest.push({cont:dc, vol:dv > 0 ? dv : null});
    });
    ev.vide = $("cv_vide").checked;
  } else if(t === "fa_debut" || t === "fml_debut"){
    ev.ferm = $("cv_ferm").value;
  } else if(t === "mise"){
    var vm = num("cv_vol"); ev.vol = vm > 0 ? vm : null; ev.vide = $("cv_vide").checked;
  }
  CAVE.evenements.push(ev);
  ["cv_dose","cv_prod","cv_note","cv_vol","cv_v1","cv_v2"].forEach(function(id){ $(id).value = ""; });
  m.textContent = "Opération enregistrée : "+evLabel({type:t, sous:$("cv_type").value}).toLowerCase()+", "+findCont(cont).nom+".";
  saveCave(); renderCave();
  if(t !== "entree" && t !== "assemblage") cvAuto = true;
  cvPrefill();
}
function addContenant(){
  var nom = $("cn_nom").value.trim(), m = $("cn_msg");
  if(!nom){ $("cn_nom").focus(); return; }
  if(CAVE.contenants.some(function(c){ return c.nom.toLowerCase() === nom.toLowerCase(); })){ m.textContent = "Un contenant porte déjà ce nom."; return; }
  var v = num("cn_vol");
  CAVE.contenants.push({id:"c"+uid(), nom:nom.slice(0,60), type:$("cn_type").value, vol:(v > 0 ? v : null), maj:new Date().toISOString()});
  $("cn_nom").value = ""; $("cn_vol").value = ""; m.textContent = "Contenant ajouté.";
  saveCave(); renderCave();
}
function addCuvee(){
  var nom = $("cu_nom").value.trim(), m = $("cu_msg");
  if(!nom){ $("cu_nom").focus(); return; }
  if(CAVE.cuvees.some(function(c){ return c.nom.toLowerCase() === nom.toLowerCase(); })){ m.textContent = "Une cuvée porte déjà ce nom."; return; }
  CAVE.cuvees.push({id:"v"+uid(), nom:nom.slice(0,60), couleur:$("cu_coul").value, appel:$("cu_appel").value.trim().slice(0,60), maj:new Date().toISOString()});
  $("cu_nom").value = ""; $("cu_coul").value = ""; $("cu_appel").value = ""; m.textContent = "Cuvée ajoutée.";
  saveCave(); renderCave();
}
function evTable(list, names, cid){
  var h = '<ul class="evl">';
  list.forEach(function(e){
    var arrive = (cid !== null && e.cont !== cid), det = evDetail(e, names), cn = has(names, e.cont) ? names[e.cont] : "?";
    h += '<li><div><span class="t">'+dfr(e.date)+' &middot; '+esc(evLabel(e))+'</span>'+
      (cid === null ? ' <span class="s">&middot; '+esc(cn)+'</span>' : (arrive ? ' <span class="s">&middot; reçu de '+esc(cn)+'</span>' : ''))+
      (det ? '<br>'+esc(det) : '')+
      (cid !== null && e.cuvee ? '<br><span class="s">Cuvée : '+esc(cuvLabel(e.cuvee, e.mill))+'</span>' : '')+(e.note ? '<br><span class="s">'+esc(e.note)+'</span>' : '')+'</div>'+
      '<button type="button" class="btn ghost small" data-act="delev" data-e="'+esc(e.id)+'" aria-label="Supprimer cette opération">Supprimer</button></li>';
  });
  return h + '</ul>';
}
function renderCvSuivi(){
  var names = caveNames(), today = todayISO();
  if(!CAVE.contenants.length){ $("cv_list").innerHTML = '<div class="card"><p class="mut" style="margin:0">Aucun contenant pour le moment. Ajoute tes cuves et tes fûts dans l\'onglet Contenants, tes cuvées dans l\'onglet Cuvées, puis saisis tes opérations.</p></div>'; return; }
  var h = '<div class="card" style="padding-top:var(--s3);padding-bottom:var(--s3)">';
  CAVE.contenants.forEach(function(c){
    var st = caveContent(CAVE.evenements, c.id), evs = CAVE.evenements.filter(function(e){ return evTouches(e, c.id); }).sort(evOrder).reverse();
    var cont = !st.any ? "Aucune opération" : (st.vide ? "Vide" : (st.cuvee ? "Contient : "+cuvLabel(st.cuvee, st.mill) : "Contenu non précisé"));
    h += '<details class="pitem" data-c="'+esc(c.id)+'"'+(openCont[c.id] ? ' open' : '')+'><summary>'+
      '<span><span class="chev" aria-hidden="true">&#9656;</span><span class="nm">'+esc(c.nom)+'</span> <span class="sub">'+esc(CONT_TYPES[c.type])+(c.vol ? ' &middot; '+esc(fmtHl(c.vol)) : '')+'</span><br><span class="sub">'+esc(cont)+(evs.length ? ' &middot; dernière opération le '+dfr(evs[0].date) : '')+'</span></span>'+
      '<span class="pill'+(st.any && !st.vide && st.cuvee ? ' sage' : '')+'">'+(!st.any ? 'Rien' : (st.vide ? 'Vide' : 'Plein'))+'</span></summary><div class="body">';
    caveDurations(CAVE.evenements, c.id, today).forEach(function(d){
      h += '<p class="note" style="margin:0 0 4px">'+esc(d.label)+(d.cuvee ? ' ('+esc(cuvLabel(d.cuvee, d.mill))+')' : '')+' : '+plural(d.jours, "jour")+(d.au ? ', du '+dfr(d.du)+' au '+dfr(d.au) : ', en cours depuis le '+dfr(d.du))+'</p>';
    });
    h += evs.length ? evTable(evs, names, c.id) : '<p class="note" style="margin:8px 0 0">Aucune opération saisie pour ce contenant.</p>';
    h += '<div class="actions"><button type="button" class="btn small" data-act="goto" data-c="'+esc(c.id)+'">Saisir une opération ici</button></div></div></details>';
  });
  $("cv_list").innerHTML = h + '</div>';
}
function renderCvCuvees(){
  var names = caveNames(), h = "";
  if(CAVE.cuvees.length){
    h = '<div class="card" style="padding-top:var(--s3);padding-bottom:var(--s3)">';
    CAVE.cuvees.forEach(function(cv){
      var evs = CAVE.evenements.filter(function(e){ return e.cuvee === cv.id; }).sort(evOrder), by = {};
      evs.forEach(function(e){ var k = e.mill || 0; (by[k] = by[k] || []).push(e); });
      var keys = Object.keys(by).map(Number).sort(function(a, b){ return b - a; });
      var years = keys.filter(function(k){ return k; });
      h += '<details class="pitem" data-n="'+esc(cv.id)+'"'+(openCuvee[cv.id] ? ' open' : '')+'><summary>'+
        '<span><span class="chev" aria-hidden="true">&#9656;</span><span class="nm">'+esc(cv.nom)+'</span>'+((cv.appel || cv.couleur) ? ' <span class="sub">'+esc([cv.appel, cv.couleur ? COULEURS[cv.couleur] : ""].filter(Boolean).join(", "))+'</span>' : '')+
        '<br><span class="sub">'+(years.length ? 'Millésimes '+years.join(", ")+' &middot; ' : '')+plural(evs.length, "opération")+'</span></span><span></span></summary><div class="body">';
      keys.forEach(function(k){
        var list = by[k], parc = {}, vin = [];
        list.forEach(function(e){
          if(e.type !== "entree") return;
          e.parcelles.forEach(function(p){ parc[p.nom] = true; });
          vin.push(esc(has(names, e.cont) ? names[e.cont] : "?")+' ('+dfr(e.date)+') : '+esc(evDetail(e, names, true)));
        });
        h += '<p style="margin:12px 0 4px;font-weight:600">'+(k ? 'Millésime '+k : 'Sans millésime')+'</p>';
        if(Object.keys(parc).length) h += '<p class="note" style="margin:0 0 4px">Parcelles : '+esc(Object.keys(parc).join(", "))+'</p>';
        if(vin.length){ h += '<p class="note" style="margin:0 0 4px">Vinifications :</p><ul class="tight note">'; vin.forEach(function(v){ h += '<li>'+v+'</li>'; }); h += '</ul>'; }
        h += evTable(list, names, null);
      });
      if(!evs.length) h += '<p class="note" style="margin:8px 0 0">Aucune opération saisie pour cette cuvée.</p>';
      h += '<div class="grid" style="margin-top:12px"><div><label>Appellation</label><input type="text" class="ce_a" list="appels" maxlength="60" value="'+esc(cv.appel || "")+'"></div><div><label>Couleur</label><select class="ce_c">'+['','rouge','blanc','rose'].map(function(k){ return '<option value="'+k+'"'+(cv.couleur === k ? ' selected' : '')+'>'+(k ? COULEURS[k] : 'Non précisée')+'</option>'; }).join('')+'</select></div></div>';
      h += '<div class="actions"><button type="button" class="btn small" data-act="savecuv" data-v="'+esc(cv.id)+'">Enregistrer</button> <button type="button" class="btn ghost small'+(pendingDelCuv === cv.id ? ' danger' : '')+'" data-act="delcuv" data-v="'+esc(cv.id)+'">'+(pendingDelCuv === cv.id ? 'Confirmer la suppression' : 'Supprimer la cuvée')+'</button></div></div></details>';
    });
    h += '</div>';
  }
  $("cv_cuveelist").innerHTML = h;
}
function renderCvContenants(){
  var h = "";
  if(CAVE.contenants.length){
    h = '<div class="card"><h3 style="margin-top:0">Mes contenants</h3><div class="tablewrap"><table><tr><th>Nom</th><th>Type</th><th class="num">Volume</th><th></th></tr>';
    CAVE.contenants.forEach(function(c){
      h += '<tr><td>'+esc(c.nom)+'</td><td>'+esc(CONT_TYPES[c.type])+'</td><td class="num">'+(c.vol ? esc(fmtHl(c.vol)) : '')+'</td><td><button type="button" class="btn ghost small'+(pendingDelCont === c.id ? ' danger' : '')+'" data-act="delc" data-c="'+esc(c.id)+'">'+(pendingDelCont === c.id ? 'Confirmer la suppression' : 'Supprimer')+'</button></td></tr>';
    });
    h += '</table></div></div>';
  }
  $("cv_conlist").innerHTML = h;
}
function renderCave(){
  if(CV_TAB === null) setCvTab(CAVE.contenants.length ? (CAVE.cuvees.length ? "suivi" : "cuvees") : "contenants");
  fillCaveSelects(); renderCvSuivi(); renderCvCuvees(); renderCvContenants();
}
function onCaveClick(ev){
  var b = ev.target.closest("button[data-act]");
  if(!b) return;
  var act = b.dataset.act, now = new Date().toISOString();
  if(act === "delev"){
    CAVE.evenements = CAVE.evenements.filter(function(e){ return e.id !== b.dataset.e; });
    CAVE.tomb.push({id:b.dataset.e, maj:now}); saveCave(); renderCave();
  } else if(act === "delc"){
    var id = b.dataset.c;
    if(CAVE.evenements.some(function(e){ return evTouches(e, id); })){ pendingDelCont = null; $("cn_msg").textContent = "Ce contenant a des opérations : supprime-les d'abord (onglet Suivi)."; renderCave(); return; }
    if(pendingDelCont === id){ CAVE.contenants = CAVE.contenants.filter(function(c){ return c.id !== id; }); CAVE.tomb.push({id:id, maj:now}); pendingDelCont = null; saveCave(); $("cn_msg").textContent = "Contenant supprimé."; }
    else { pendingDelCont = id; $("cn_msg").textContent = ""; }
    renderCave();
  } else if(act === "savecuv"){
    var sv = b.dataset.v, box = b.parentNode.parentNode;
    CAVE.cuvees.forEach(function(c){ if(c.id === sv){ c.appel = box.querySelector(".ce_a").value.trim().slice(0,60); c.couleur = box.querySelector(".ce_c").value; c.maj = now; } });
    openCuvee[sv] = true; saveCave(); $("cu_msg").textContent = "Cuvée modifiée."; renderCave();
  } else if(act === "delcuv"){
    var vid = b.dataset.v;
    if(CAVE.evenements.some(function(e){ return e.cuvee === vid; })){ pendingDelCuv = null; $("cu_msg").textContent = "Cette cuvée a des opérations : supprime-les d'abord."; renderCave(); return; }
    if(pendingDelCuv === vid){ CAVE.cuvees = CAVE.cuvees.filter(function(c){ return c.id !== vid; }); CAVE.tomb.push({id:vid, maj:now}); pendingDelCuv = null; saveCave(); $("cu_msg").textContent = "Cuvée supprimée."; }
    else { pendingDelCuv = vid; $("cu_msg").textContent = ""; }
    renderCave();
  } else if(act === "goto"){
    setCvTab("saisie"); $("cv_cont").value = b.dataset.c; cvAuto = true; $("cv_cuvee").value = ""; $("cv_mill").value = ""; cvPrefill();
    if(window.scrollTo) window.scrollTo(0, 0);
  }
}
function doCaveCsv(){
  var m = $("cv_csvmsg");
  if(!CAVE.evenements.length){ m.textContent = "Rien à exporter : aucune opération."; return; }
  try {
    var blob = new Blob([buildCaveCsv(CAVE)], {type:"text/csv;charset=utf-8"}), url = URL.createObjectURL(blob);
    var a = document.createElement("a"); a.href = url; a.download = "cuverie-"+todayISO()+".csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
    m.textContent = "Fichier Excel (CSV) généré.";
  } catch(e){ m.textContent = "Export impossible sur cet appareil."; }
}
