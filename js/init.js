/* Outils de chai : Démarrage : branchement des événements, chargement des données, routage. Chargé en dernier. */
"use strict";
/* ===== Initialisation ===== */
function init(){
  buildTabs(); buildAssemblage(); buildYears(); loadData(); loadCave(); ephyLoad();
  try { $("rg_siret").value = store.get("chai_siret") || ""; $("rg_siret").addEventListener("change", function(){ siretSet($("rg_siret").value); }); } catch(e){}
  $("ca_date").value = todayISO(); $("cv_date").value = todayISO();
  var map = {sulfitage:calcSulf, acid:calcAcid, assemblage:calcAss, croix:calcCroix, mout:calcMout, collage:calcCollage};
  Object.keys(map).forEach(function(k){
    var p = $("p-"+k);
    p.addEventListener("input", map[k]); p.addEventListener("change", map[k]);
  });
  document.querySelectorAll("#labelseg button").forEach(function(b){ b.addEventListener("click", function(){ setLabel(b.dataset.l, true); }); });
  $("l_all").addEventListener("change", buildLimites);
  $("cu_year").addEventListener("change", renderCuivre);
  $("cu_list").addEventListener("click", onCuivreClick);
  $("cp_add").addEventListener("click", addParcelle);
  $("ca_add").addEventListener("click", addApplication);
  $("ca_dose").addEventListener("input", calcDose);
  $("ca_dose").addEventListener("input", calcBouillie);
  $("ca_unit").addEventListener("change", calcBouillie);
  ["ca_vha","ca_cuve"].forEach(function(i){
    $(i).value = store.get("chai_"+i) || "";
    $(i).addEventListener("input", function(){ store.set("chai_"+i, $(i).value); calcBouillie(); });
  });
  $("ca_parcs").addEventListener("change", function(ev){ var c = ev.target; if(c && c.dataset && c.dataset.pid){ if(c.checked) CA_SEL[c.dataset.pid] = true; else delete CA_SEL[c.dataset.pid]; calcBouillie(); } });
  $("ca_parcs").addEventListener("click", function(ev){
    var b = ev.target.closest("button"); if(!b) return;
    CA_SEL = {}; if(b.id === "ca_all") DATA.parcelles.forEach(function(p){ CA_SEL[p.id] = true; });
    renderParChecks();
  });
  $("ca_tn").addEventListener("input", calcDose);
  $("ca_unit").addEventListener("change", calcDose);
  $("ca_type").addEventListener("change", onTypeChange);
  onTypeChange();
  $("cu_parlist").addEventListener("click", onCuivreClick);
  $("p-outils").addEventListener("toggle", onToolToggle, true);
  $("cu_list").addEventListener("toggle", function(ev){ var d = ev.target; if(d.dataset && d.dataset.p) openPar[d.dataset.p] = d.open; }, true);
  document.querySelectorAll("#cuseg button").forEach(function(b){ b.addEventListener("click", function(){ setCuTab(b.dataset.t); }); });
  document.querySelectorAll("#cvseg button").forEach(function(b){ b.addEventListener("click", function(){ setCvTab(b.dataset.t); }); });
  $("cv_type").addEventListener("change", onCvType);
  $("cv_chips").addEventListener("click", function(e){ var b = e.target.closest ? e.target.closest("button") : null; if(b && b.dataset.t) setCvType(b.dataset.t); });
  $("cv_orig").addEventListener("change", onCvOrig);
  $("cv_cont").addEventListener("change", function(){ cvPrefill(); });
  $("cv_date").addEventListener("change", function(){ cvPrefill(); });
  $("cv_cuvee").addEventListener("change", function(){ cvAuto = false; });
  $("cv_mill").addEventListener("input", function(){ cvAuto = false; });
  $("cv_add").addEventListener("click", addEvent);
  $("cn_add").addEventListener("click", addContenant);
  $("cu_add").addEventListener("click", addCuvee);
  $("cv_csv").addEventListener("click", doCaveCsv);
  ["cv_list","cv_cuveelist","cv_conlist"].forEach(function(id){ $(id).addEventListener("click", onCaveClick); });
  $("cv_list").addEventListener("toggle", function(ev){ var d = ev.target; if(d.dataset && d.dataset.c) openCont[d.dataset.c] = d.open; }, true);
  $("cv_cuveelist").addEventListener("toggle", function(ev){ var d = ev.target; if(d.dataset && d.dataset.n) openCuvee[d.dataset.n] = d.open; }, true);
  renderCave(); onCvType();
  $("ct_add").addEventListener("click", addTotal);
  $("bk_export").addEventListener("click", doExport);
  $("bk_copy").addEventListener("click", doCopy);
  $("bk_csv").addEventListener("click", doCsv);
  $("rg_check").addEventListener("click", regRun);
  $("rg_xlsx").addEventListener("click", function(){ doRegistre("xlsx"); });
  $("rg_csv").addEventListener("click", function(){ doRegistre("csv"); });
  $("cp_cancel").addEventListener("click", function(){ resetParForm(); $("cp_msg").textContent = ""; });
  $("ca_cancel").addEventListener("click", function(){ resetApplForm(); $("ca_msg").textContent = ""; });
  $("ca_prod").addEventListener("input", function(){
    var hit = ephyFind(EPHY && EPHY.p, $("ca_prod").value);
    if(!hit && EPHY_AUTO && $("ca_amm").value === EPHY_AUTO){ $("ca_amm").value = ""; }
    if(!hit) EPHY_AUTO = "";
    ephyShow(hit ? true : false);
    sugRender();
  });
  $("ca_prod").addEventListener("blur", function(){ setTimeout(sugHide, 150); });
  $("ca_prod").addEventListener("keydown", function(ev){ if(ev.key === "Escape") sugHide(); });
  $("ca_ephyall").addEventListener("change", ephyFill);
  $("ca_tn").addEventListener("input", function(){ EPHY_TN = false; });
  $("ca_prod").addEventListener("change", function(){ ephyShow(ephyFind(EPHY && EPHY.p, $("ca_prod").value) ? "match" : "change"); if(!$("ca_amm").value.trim()){ var a = ammFromProduct(DATA.parcelles, $("ca_prod").value); if(a) $("ca_amm").value = a; } });
  $("bk_import").addEventListener("click", function(){ prepImport($("bk_text").value); });
  $("bk_file").addEventListener("change", onFile);
  $("bk_confirm").addEventListener("click", confirmImport);
  $("gd_btn").addEventListener("click", gdSync);
  $("syncchip").addEventListener("click", onChip);
  $("gd_off").addEventListener("click", gdLogout);
  renderGd(); renderChip(); setInterval(renderChip, 60000);
  if(store.get("chai_gd") === "1") gdLib().then(gdSilent).catch(function(){});
  document.addEventListener("visibilitychange", gdOnVisible);
  setInterval(gdTick, GD_EVERY);
  Object.keys(map).forEach(function(k){ map[k](); });
  var saved = store.get("chai_label");
  setLabel(LABELS[saved] ? saved : "bio", false);
  window.addEventListener("hashchange", route);
  route();
}
if(typeof document !== "undefined" && document.getElementById("tabs")) init();
