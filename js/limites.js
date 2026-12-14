/* Outils de chai : Onglet Limites et sources. */
"use strict";
/* ===== Limites ===== */
var LIM_RED = [
  {k:"moins de 2", bio:"100", demeter:"70 (moins de 5)", biodyvin:"80 (5 ou moins)"},
  {k:"2 à moins de 5", bio:"120", demeter:"70", biodyvin:"80"},
  {k:"5 à 35", bio:"170", demeter:"130", biodyvin:"105 (plus de 5, demi-secs)"},
  {k:"plus de 35", bio:"170", demeter:"non défini", biodyvin:"voir cahier"},
  {k:"Élevage de plus de 9 mois", elev:true, bio:"sans objet", demeter:"sans objet", biodyvin:"110 (5 ou moins) ; 135 (plus de 5)"}
];
var LIM_WHITE = [
  {k:"moins de 2", bio:"150", demeter:"90 (moins de 5)", biodyvin:"105 (5 ou moins)"},
  {k:"2 à moins de 5", bio:"170", demeter:"90", biodyvin:"105"},
  {k:"5 à 35", bio:"220", demeter:"130", biodyvin:"130 (plus de 5, demi-secs)"},
  {k:"plus de 35", bio:"220", demeter:"200", biodyvin:"voir cahier (moelleux : 175 dès 30 g/L, 200 botrytisés dès 50 g/L)"},
  {k:"Élevage de plus de 9 mois", elev:true, bio:"sans objet", demeter:"sans objet", biodyvin:"135 (5 ou moins) ; 160 (plus de 5)"}
];
function limTable(rows, cols){
  var h = '<tr><th>Sucres (g/L)</th>';
  cols.forEach(function(c){ h += '<th>'+LABELS[c]+'</th>'; });
  h += '</tr>';
  rows.forEach(function(r){
    if(r.elev && cols.indexOf("biodyvin") < 0) return;
    h += '<tr><td>'+r.k+'</td>';
    cols.forEach(function(c){ h += '<td>'+(r[c] === null ? '<span class="mut">non vérifié</span>' : (/^\d/.test(r[c]) ? '<strong>'+r[c]+'</strong>' : '<span class="mut">'+r[c]+'</span>'))+'</td>'; });
    h += '</tr>';
  });
  return h;
}
function buildLimites(){
  $("l_date").textContent = VERIFIE;
  var all = $("l_all").checked;
  document.body.classList.toggle("all", all);
  var cols = all ? ["bio","demeter","biodyvin"] : (LABEL === "bio" ? ["bio"] : [LABEL,"bio"]);
  $("l_red").innerHTML = limTable(LIM_RED, cols);
  $("l_white").innerHTML = limTable(LIM_WHITE, cols);
  var s = ""; SOURCES.forEach(function(x){ s += '<li>'+(x.u ? '<a href="'+x.u+'" rel="noopener">'+x.t+'</a>' : x.t)+'</li>'; });
  $("l_src").innerHTML = s;
}
