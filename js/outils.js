/* Outils de chai : Outils de calcul : sulfitage, acidification, assemblage, produit en croix, moût, collage. */
"use strict";
/* ===== Sulfitage ===== */
function calcSulf(){
  var mode = $("s_mode").value;
  $("s_solbox").hidden = (mode !== "sol");
  $("s_pdrbox").hidden = (mode !== "pdr");
  var vol = num("s_vol") * ($("s_vu").value === "hl" ? 100 : 1), dose = num("s_dose") * ($("s_du").value === "ghl" ? 10 : 1);
  if(!ok(vol, dose)){ need("s_out","Entre un volume et une dose supérieurs à zéro."); }
  else if(mode === "sol"){
    var conc = num("s_conc");
    if(!ok(conc)){ need("s_out","Entre le titre de la solution."); }
    else {
      var ml = sulfSolution(vol, dose, conc);
      var big = ml >= 1000 ? fmt(ml/1000,2)+" L" : fmt(ml,0)+" mL";
      msg("s_out",'<p class="big">'+big+' de solution</p><p>Pour apporter '+fmt(dose,1)+' mg/L de SO2 ('+fmt(dose/10,2)+' g/hL) à '+fmt(vol/100,2)+' hL, soit '+fmt(dose*vol/1000,1)+' g de SO2 au total.</p>');
    }
  } else {
    var pure = num("s_pure");
    if(!ok(pure) || pure > 100){ need("s_out","Entre un pourcentage de SO2 entre 0 et 100."); }
    else {
      var g = sulfPoudre(vol, dose, pure);
      msg("s_out",'<p class="big">'+fmt(g,1)+' g de métabisulfite</p><p>Pour apporter '+fmt(dose,1)+' mg/L de SO2 ('+fmt(dose/10,2)+' g/hL) à '+fmt(vol/100,2)+' hL, soit '+fmt(dose*vol/1000,1)+' g de SO2 au total.</p>');
    }
  }
  var color = $("s_color").value, sugar = 1;
  $("s_elevbox").hidden = (LABEL !== "biodyvin");
  var lim = so2Limit(LABEL, color, sugar, $("s_elev").checked);
  if(lim.value === null){ msg("s_margin",'<p class="mut">Limite non renseignée pour ce cas. '+(lim.note||"")+'</p>'); return; }
  var tot = num("s_total");
  if(isNaN(tot)){
    msg("s_margin",'<p class="big">'+lim.value+' mg/L</p><p>Limite de SO2 total pour ce cas ('+LABELS[LABEL]+'). Entre ton SO2 total mesuré pour voir la marge restante.</p>');
    return;
  }
  var d = isNaN(dose) ? 0 : dose;
  var proj = tot + d, marge = lim.value - proj;
  var st, word;
  if(marge < 0){ st="bad"; word="Limite dépassée"; }
  else if(marge < 10){ st="warn"; word="Marge faible"; }
  else { st="ok"; word="Dans la limite"; }
  msg("s_margin",
    '<p><span class="status '+st+'">'+word+'</span></p>'+
    '<p class="big">'+fmt(proj,0)+' mg/L sur '+lim.value+' mg/L</p>'+
    '<p>SO2 total après ajout : '+fmt(tot,0)+' plus '+fmt(d,1)+' mg/L. '+(marge>=0 ? 'Il reste '+fmt(marge,0)+' mg/L avant la limite, soit une dose maximale de '+fmt(lim.value-tot,0)+' mg/L à partir de maintenant.' : 'Dépassement de '+fmt(-marge,0)+' mg/L.')+'</p>'+
    '<p class="note">Le SO2 ajouté s\'additionne au SO2 total mesuré. Limite '+LABELS[LABEL]+' issue de la page « Limites par label », vérifiée le '+VERIFIE+'.</p>');
}

/* ===== Acidification ===== */
function calcAcid(){
  var vol = num("ac_vol") * ($("ac_vu").value === "hl" ? 100 : 1), unit = $("ac_unit").value;
  var now = num("ac_now"), tgt = num("ac_target"), acid = $("ac_acid").value, titre = num("ac_titre");
  if(!ok(vol)){ need("ac_out","Entre un volume supérieur à zéro."); return; }
  if(isNaN(now) || isNaN(tgt) || now < 0 || tgt < 0){ need("ac_out","Entre l'acidité actuelle et l'acidité visée."); return; }
  if(!ok(titre) || titre > 100){ need("ac_out","Entre un titre de produit entre 0 et 100 %."); return; }
  var dm = acidToMeq(tgt, unit) - acidToMeq(now, unit);
  if(dm <= 0){ msg("ac_out",'<p><span class="status warn">Rien à ajouter</span></p><p>L\'acidité visée est inférieure ou égale à l\'acidité actuelle. Ce calcul ne couvre pas la désacidification.</p>'); return; }
  var r = acidDose(dm, vol, acid, titre);
  var prod = r.prodG >= 1000 ? fmt(r.prodG/1000,2)+" kg" : fmt(r.prodG,0)+" g";
  var name = acid === "tart" ? "acide tartrique" : "acide lactique";
  var h = '<p class="big">'+prod+' de produit</p>'+
    '<p>Soit '+fmt(r.prodG/(vol/100),0)+' g/hL de produit à '+fmt(titre,0)+' %, et '+fmt(r.gPerL,2)+' g/L d\'acide pur ('+name+').</p>'+
    '<p class="note">Écart d\'acidité : '+fmt(dm,1)+' meq/L, soit '+fmt(meqToUnit(dm,"h2so4"),2)+' g/L en H2SO4 ou '+fmt(meqToUnit(dm,"tart"),2)+' g/L en acide tartrique.</p>';
  var st = "", txt = "";
  var euBust = dm > 53.3 || (acid === "lact" && r.gPerL > 3.8);
  var euTxt = "Plafond général (IFV, règlement européen) : 4 g/L en acide tartrique (54 meq/L) cumulés sur le produit, et 400 g/hL pour le tartrique, 380 g/hL pour le lactique. Les ajouts déjà faits s'additionnent, et l'opération se déclare sous 48 h.";
  if(LABEL === "demeter"){
    if(acid === "tart"){ if(r.gPerL > 1.5){ st="bad"; txt="Plus de 1,5 g/L d'acide tartrique : au-dessus du plafond de la fiche Demeter 2026."; } else { st="ok"; txt="Sous le plafond Demeter de 1,5 g/L d'acide tartrique. L'acidification compte comme l'une des 5 interventions autorisées par cuvée."; } }
    else { st="warn"; txt="L'acide lactique n'est pas cité dans la fiche Demeter 2026 : vérifie le cahier des charges complet."; }
  } else if(LABEL === "biodyvin"){
    if(euBust){ st="bad"; txt="Au-dessus du plafond général européen. "+euTxt; }
    else { st="warn"; txt = (acid === "tart" ? "Acide tartrique autorisé s'il n'est pas de synthèse. " : "L'acide lactique n'est pas traité clairement dans le cahier des charges Biodyvin : vérifie auprès de ton organisme. ")+"Pas de plafond chiffré propre à Biodyvin ; désacidification interdite. "+euTxt; }
  } else {
    if(euBust){ st="bad"; txt="Au-dessus du plafond général européen. "+euTxt; }
    else { st="ok"; txt="Dans le plafond général pour cette addition. "+euTxt; }
  }
  h += '<p><span class="status '+st+'">'+(st==="bad" ? "Plafond dépassé" : (st==="ok" ? "Dans le plafond" : "À vérifier"))+'</span></p><p class="note">'+txt+'</p>';
  msg("ac_out", h);
}

/* ===== Assemblage ===== */
function buildAssemblage(){
  var h = '<div class="row8 mut" style="font-size:13px;font-weight:600"><span>Lot</span><span>Volume (L)</span><span>Alcool (% vol)</span><span>SO2 total (mg/L)</span></div>';
  for(var i=0;i<8;i++){
    h += '<div class="row8"><input type="text" aria-label="Nom du lot '+(i+1)+'" id="a_n'+i+'" placeholder="Lot '+(i+1)+'">'+
      '<input type="text" inputmode="decimal" aria-label="Volume du lot '+(i+1)+'" id="a_v'+i+'">'+
      '<input type="text" inputmode="decimal" aria-label="Alcool du lot '+(i+1)+'" id="a_d'+i+'">'+
      '<input type="text" inputmode="decimal" aria-label="SO2 total du lot '+(i+1)+'" id="a_s'+i+'"></div>';
  }
  $("a_rows").innerHTML = h;
  $("a_v0").value="5000"; $("a_d0").value="12,5"; $("a_s0").value="40";
  $("a_v1").value="2000"; $("a_d1").value="13,2"; $("a_s1").value="55";
}
function calcAss(){
  var lots = [], names = [];
  for(var i=0;i<8;i++){
    var v = num("a_v"+i), d = num("a_d"+i), s = num("a_s"+i);
    if(v > 0 && d >= 0){ lots.push({v:v,d:d,s:s}); names.push($("a_n"+i).value || ("Lot "+(i+1))); }
  }
  if(lots.length < 2){ need("a_out","Renseigne au moins deux lots avec un volume et un titre alcoométrique."); return; }
  var r = assemble(lots);
  var h = '<p class="big">'+fmt(r.abv,2)+' % vol sur '+fmt(r.V,0)+' L</p><p>Alcool pur : '+fmt(r.pure,1)+' L.'+(isNaN(r.so2)?'':' SO2 total moyen pondéré : '+fmt(r.so2,0)+' mg/L (avant tout ajustement).')+'</p>';
  h += '<div class="tablewrap"><table><tr><th>Lot</th><th>Part</th><th>Volume</th></tr>';
  lots.forEach(function(l,i){ h += '<tr><td>'+esc(names[i])+'</td><td>'+fmt(100*l.v/r.V,1)+' %</td><td>'+fmt(l.v,0)+' L</td></tr>'; });
  h += '</table></div>';
  msg("a_out", h);
}

/* ===== Croix ===== */
function calcCroix(){
  var a=num("c_a"), b=num("c_b"), c=num("c_c"), v=num("c_v");
  if(isNaN(a)||isNaN(b)||isNaN(c)){ need("c_out","Renseigne les trois titres."); return; }
  var r = croix(a,b,c);
  if(r.err){ msg("c_out",'<p><span class="status warn">À corriger</span></p><p>'+r.err+'</p>'); return; }
  var h = '<p class="big">'+fmt(r.pa,2)+' parts de A pour '+fmt(r.pb,2)+' parts de B</p><p>Soit '+fmt(100*r.fa,1)+' % de A et '+fmt(100*r.fb,1)+' % de B.</p>';
  if(v > 0) h += '<p>Pour '+fmt(v,0)+' L : '+fmt(v*r.fa,1)+' L de A et '+fmt(v*r.fb,1)+' L de B.</p>';
  msg("c_out", h);
}

/* ===== Moût ===== */
function calcMout(){
  var mode = $("m_mode").value;
  var labs = {d:'Densité<span class="hint">1,085 ou 1085</span>', r:'% de matières sèches<span class="hint">Lecture du réfractomètre, de 10 à 24</span>', a:'Alcool probable (% vol)<span class="hint">Échelle alcool de ton appareil, de 4,9 à 14,1</span>'};
  $("m_lab").innerHTML = labs[mode];
  var x = num("m_val"), corrNote = "";
  $("m_atcbox").hidden = (mode === "a");
  $("m_tbox").hidden = (mode === "a" || $("m_atc").value !== "corr");
  $("m_tlab").innerHTML = 'Température de l\'échantillon (°C)<span class="hint">'+(mode==="d" ? 'Table valable de 13 à 28 °C' : 'Table valable de 10 à 30 °C')+'</span>';
  if(isNaN(x)){ need("m_out","Entre une mesure."); return; }
  if(mode !== "a" && $("m_atc").value === "corr"){
    var tC = num("m_temp");
    if(isNaN(tC)){ need("m_out","Entre la température de l'échantillon."); return; }
    if(mode === "d"){
      var dc = densCorr(x, tC);
      if(dc === null){ msg("m_out",'<p><span class="status warn">Hors table</span></p><p>La correction du mustimètre couvre 13 à 28 °C et des densités de 1,000 à 1,100.</p>'); return; }
      corrNote = '<p class="note">Densité lue : '+fmt(x>10?x/1000:x,4)+' à '+fmt(tC,1)+' °C, soit '+fmt(dc.value,4)+' à 20 °C (correction '+(dc.corr>=0?"+":"")+fmt(dc.corr*1000,2)+' g/dm³).</p>';
      x = dc.value;
    } else {
      var bc = brixCorr(x, tC);
      if(bc === null){ msg("m_out",'<p><span class="status warn">Température hors table</span></p><p>La correction du réfractomètre couvre 10 à 30 °C.</p>'); return; }
      corrNote = '<p class="note">Lecture : '+fmt(x,1)+' % à '+fmt(tC,1)+' °C, soit '+fmt(bc.value,1)+' % à 20 °C (correction '+(bc.corr>=0?"+":"")+fmt(bc.corr,2)+').</p>';
      x = bc.value;
    }
  }
  var r = mode==="d" ? moutFromDensity(x) : (mode==="r" ? moutFromBrix(x) : moutFromAbv(x));
  if(r === null){ msg("m_out",'<p><span class="status warn">Hors table</span></p><p>Cette valeur sort de la table OIV (densité de 1,039 à 1,100, matières sèches de 10 à 24 %, alcool de 4,9 à 14,1 % vol). Le calcul serait une extrapolation, je ne l\'affiche pas.</p>'); return; }
  msg("m_out",'<p class="big">'+fmt(r.abv,1)+' % vol probable</p><p>Sucres : environ '+fmt(r.sugar,0)+' g/L.</p>'+
    '<div class="tablewrap"><table><tr><th>Densité à 20 °C</th><th>Alcool probable</th><th>Sucres</th></tr><tr><td>'+fmt(r.dens,4)+'</td><td>'+fmt(r.abv,1)+' % vol</td><td>'+fmt(r.sugar,0)+' g/L</td></tr></table></div>'+
    corrNote+'<p class="note">Table OIV, établie à 20 °C. Un mustimètre qui donne la densité relative 20/20 lit environ 0,002 de plus, soit à peu près 0,14 % vol d\'écart.</p>');
}

/* ===== Collage ===== */
function calcCollage(){
  var d=num("k_dose"), v=num("k_vol") * ($("k_vu").value === "hl" ? 100 : 1), c=num("k_conc");
  if(!ok(d,v)){ need("k_out","Entre une dose et un volume supérieurs à zéro."); return; }
  var r = collage(d,v,c);
  var out = '<p class="big">'+(r.m>=1000 ? fmt(r.m/1000,2)+' kg' : fmt(r.m,0)+' g')+' de produit</p><p>Pour '+fmt(d,1)+' g/hL sur '+fmt(v,0)+' L.</p>';
  if(c > 0) out += '<p>Préparation à '+fmt(c,1)+' % : '+fmt(r.prep,1)+' L de préparation (environ autant d\'eau, selon le produit).</p>';
  msg("k_out", out);
}
