/* Outils de chai : Synchronisation Google Drive (dossier privé de l'appli), sauvegarde et restauration. */
"use strict";
/* ===== Synchronisation Google Drive (dossier privé de l'appli) ===== */
var GD_CLIENT_ID = "71447950925-sfo5bbbc7bvmtghfi3tbqjag2b7p4d21.apps.googleusercontent.com";
var GD_SCOPE = "https://www.googleapis.com/auth/drive.appdata", GD_FILE = "chai-traitements.json", GD_FILE_CAVE = "chai-cuverie-2.json", GD_FILE_CAVE_OLD = "chai-cuverie.json";
var GD = {info:{}, err:false, token:null, exp:0, busy:false, client:null, cb:null, cbErr:null, timer:null};
function gdLib(){
  return new Promise(function(res, rej){
    if(window.google && window.google.accounts && window.google.accounts.oauth2) return res();
    var sc = document.createElement("script");
    sc.src = "https://accounts.google.com/gsi/client"; sc.async = true;
    sc.onload = function(){ res(); };
    sc.onerror = function(){ rej(new Error("lib")); };
    document.head.appendChild(sc);
  });
}
function gdToken(silent){
  if(GD.token && Date.now() < GD.exp - 60000) return Promise.resolve(GD.token);
  return gdLib().then(function(){
    return new Promise(function(res, rej){
      if(!GD.client){
        GD.client = window.google.accounts.oauth2.initTokenClient({client_id:GD_CLIENT_ID, scope:GD_SCOPE,
          callback:function(r){ if(GD.cb) GD.cb(r); }, error_callback:function(e){ if(GD.cbErr) GD.cbErr(e); }});
      }
      GD.cb = function(r){
        if(r && r.access_token){ GD.token = r.access_token; GD.exp = Date.now() + (Number(r.expires_in)||3600)*1000; store.set("chai_gd","1"); res(GD.token); }
        else rej(new Error((r && r.error) || "refus"));
      };
      GD.cbErr = function(e){ rej(new Error((e && e.type) || "refus")); };
      GD.client.requestAccessToken(silent ? {prompt:"none"} : {});
      if(silent) setTimeout(function(){ rej(new Error("delai")); }, 8000);
    });
  });
}
function gdApi(url, opts, token){
  opts = opts || {}; opts.headers = opts.headers || {}; opts.headers.Authorization = "Bearer "+token;
  return fetch(url, opts).then(function(r){
    if(!r.ok){ var e = new Error("http"); e.status = r.status; throw e; }
    return r;
  });
}
/* SIRET de l'exploitation : une valeur avec sa date de modification, la plus récente l'emporte entre appareils */
function siretGet(){ return {v:store.get("chai_siret") || "", maj:store.get("chai_siretmaj") || ""}; }
function siretSet(v){
  v = String(v||"").trim().slice(0, 20);
  if(v === (store.get("chai_siret") || "")) return;
  store.set("chai_siret", v); store.set("chai_siretmaj", new Date().toISOString()); store.set("chai_dirty", "1");
  if(typeof gdAuto === "function") gdAuto();
  if(typeof renderChip === "function" && document.getElementById("syncchip")) renderChip();
}
function siretPick(list){
  var cur = siretGet(), best = cur;
  (list||[]).forEach(function(x){ if(x && typeof x.maj === "string" && x.maj > best.maj && typeof x.v === "string" && x.v.length <= 20) best = x; });
  if(best !== cur){ store.set("chai_siret", best.v); store.set("chai_siretmaj", best.maj); var f = document.getElementById("rg_siret"); if(f) f.value = best.v; }
  return siretGet();
}
function parseTrait(o){ var c = cleanImport(o); var r = c ? {parcelles:c, tomb:cleanTomb(o.tomb)} : {parcelles:[], tomb:[]}; r.siret = (o && typeof o.siret === "string") ? {v:o.siret, maj:String(o.siretMaj || "")} : null; return r; }
function gdRemote(token, name, parse){
  /* Lit TOUTES les copies du fichier (si deux appareils en ont créé chacun une, elles sont fusionnées) : id = la plus récente, extra = les autres */
  var q = encodeURIComponent("name='"+name+"'");
  return gdApi("https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&pageSize=20&fields=files(id,modifiedTime)&q="+q, {}, token).then(function(r){ return r.json(); }).then(function(j){
    var fl = (j.files || []).slice().sort(function(x, y){ return String(y.modifiedTime || "").localeCompare(String(x.modifiedTime || "")); });
    if(!fl.length) return {id:null, data:null, extra:[]};
    return Promise.all(fl.map(function(f){
      return gdApi("https://www.googleapis.com/drive/v3/files/"+f.id+"?alt=media", {}, token).then(function(r){ return r.text(); }).then(function(t){
        var o = null; try { o = JSON.parse(t); } catch(e){}
        return {id:f.id, data:parse(o)};
      });
    })).then(function(all){ return {id:all[0].id, data:all[0].data, extra:all.slice(1)}; });
  });
}
/* Supprime les copies en trop, seulement après que la fusion a été envoyée dans la copie gardée */
function gdClean(token, extra){
  return (extra || []).reduce(function(p, x){
    return p.then(function(){ return gdApi("https://www.googleapis.com/drive/v3/files/"+x.id, {method:"DELETE"}, token).catch(function(){}); });
  }, Promise.resolve());
}
function gdUpload(token, id, payload, name){
  var body = JSON.stringify(payload);
  if(id) return gdApi("https://www.googleapis.com/upload/drive/v3/files/"+id+"?uploadType=media", {method:"PATCH", headers:{"Content-Type":"application/json"}, body:body}, token);
  var bd = "chai"+uid(), meta = JSON.stringify({name:(name || GD_FILE), parents:["appDataFolder"]});
  var mp = "--"+bd+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+meta+"\r\n--"+bd+"\r\nContent-Type: application/json\r\n\r\n"+body+"\r\n--"+bd+"--";
  return gdApi("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart", {method:"POST", headers:{"Content-Type":"multipart/related; boundary="+bd}, body:mp}, token);
}
function ago(iso){
  var m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if(!(m >= 0)) return "";
  if(m < 1) return "à l'instant";
  if(m < 60) return "il y a "+m+" min";
  if(m < 24*60) return "il y a "+Math.round(m/60)+" h";
  return "le "+new Date(iso).toLocaleDateString("fr-FR");
}
function renderChip(){
  var c = $("syncchip"), on = store.get("chai_gd") === "1", last = store.get("chai_gdlast"), live = GD.token && Date.now() < GD.exp - 60000, t, st;
  if(!on){ st = "off"; t = "Drive non connecté"; }
  else if(GD.busy){ st = "busy"; t = "Synchronisation..."; }
  else if(GD.err){ st = "warn"; t = "Échec : réessayer"; }
  else if(store.get("chai_dirty") === "1"){ st = "warn"; t = "À envoyer sur Drive"; }
  else { st = "ok"; t = "Drive à jour"; }
  c.setAttribute("data-s", st); c.textContent = t; var who = store.get("chai_gdmail"); c.title = (who && on ? "Compte : "+who+". " : "") + ((st === "ok" && !live) ? "Tes modifications sont envoyées. Appuie pour récupérer celles faites sur un autre appareil." : (st === "warn" && !GD.err ? "Appuie pour envoyer tes modifications vers ton Drive." : (st === "off" ? "Appuie pour connecter ton Google Drive." : "")));
}
function onChip(){
  if(store.get("chai_gd") !== "1"){
    location.hash = "#donnees"; route();
    var b = $("gd_btn"); if(b){ if(b.scrollIntoView) b.scrollIntoView({block:"center"}); b.focus(); }
    return;
  }
  gdSync();
}
function gdWho(token){
  return gdApi("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)", {}, token).then(function(r){ return r.json(); }).then(function(j){
    var m = j && j.user && j.user.emailAddress;
    if(m){ store.set("chai_gdmail", String(m).slice(0,120)); renderGd(); }
  }).catch(function(){});
}
var GD_OFF_ASK = false;
function gdLogout(){
  if(!GD_OFF_ASK){ GD_OFF_ASK = true; renderGd(); return; }
  GD_OFF_ASK = false;
  var tk = GD.token;
  try { if(tk && window.google && window.google.accounts && window.google.accounts.oauth2.revoke) window.google.accounts.oauth2.revoke(tk, function(){}); } catch(e){}
  GD.token = null; GD.exp = 0; GD.err = false; GD.busy = false; clearTimeout(GD.timer);
  ["chai_gd","chai_gdmail","chai_gdlast","chai_dirty"].forEach(function(k){ store.set(k, ""); });
  renderGd();
  gdStatus("Déconnecté de Drive. Tes données restent sur cet appareil, et le fichier déjà envoyé reste dans ton Drive. Pour une autre connexion, tu pourras choisir un autre compte.", false);
}
function gdStatus(html, bad){ var m = $("gd_msg"); m.innerHTML = html; m.className = bad ? "warnbox" : "note"; renderChip(); }
function renderGd(){
  var on = store.get("chai_gd") === "1", last = store.get("chai_gdlast");
  var go = $("gd_off"); go.hidden = !on; go.textContent = GD_OFF_ASK ? "Confirmer la déconnexion" : "Se déconnecter de Drive";
  if(!on) GD_OFF_ASK = false;
  $("gd_btn").textContent = on ? "Synchroniser maintenant" : "Activer la synchronisation Google Drive";
  var who = store.get("chai_gdmail"), a = $("gd_acct");
  a.hidden = !on; a.textContent = ""; 
  if(on){ a.appendChild(document.createTextNode("Compte Google : ")); if(who){ var b = document.createElement("strong"); b.textContent = who; a.appendChild(b); } else a.appendChild(document.createTextNode("affiché après la prochaine synchronisation")); }
  $("gd_last").textContent = last ? "Dernière synchronisation : "+new Date(last).toLocaleString("fr-FR")+"." : (on ? "Pas encore synchronisé sur cet appareil." : "Non activée : rien n'est envoyé.");
  var di = GD.info || {}, dt = [];
  if(on && di.tr) dt.push("Traitements dans le Drive : "+plural(di.tr.n, "parcelle")+(di.tr.files > 1 ? " ("+di.tr.files+" copies fusionnées)" : "")+".");
  if(on && di.cave) dt.push("Cuverie dans le Drive : "+plural(di.cave.c, "contenant")+", "+plural(di.cave.v, "cuvée")+", "+plural(di.cave.e, "opération")+(di.cave.files > 1 ? " ("+di.cave.files+" copies fusionnées)" : "")+".");
  else if(on && di.tr) dt.push("Cuverie : rien à envoyer, aucun fichier créé.");
  $("gd_detail").textContent = dt.join(" ");
  renderChip();
}
function gdSync(){
  if(GD.busy) return Promise.resolve();
  GD.busy = true; GD.err = false; GD.info = {}; gdStatus("Synchronisation en cours...", false);
  return gdToken().then(function(token){
    gdWho(token);
    return gdRemote(token, GD_FILE, parseTrait).then(function(rem){
      var m = mergeData({parcelles:DATA.parcelles, tomb:DATA.tomb}, rem.data || {parcelles:[], tomb:[]});
      (rem.extra || []).forEach(function(x){ m = mergeData(m, x.data || {parcelles:[], tomb:[]}); });
      var sr = siretPick([rem.data && rem.data.siret].concat((rem.extra || []).map(function(x){ return x.data && x.data.siret; })));
      GD.info.tr = {files:(rem.id ? 1 : 0) + (rem.extra || []).length, n:m.parcelles.length};
      DATA.parcelles = m.parcelles; DATA.tomb = m.tomb; saveData(true);
      return gdUpload(token, rem.id, {app:"outils-de-chai", version:2, maj:new Date().toISOString(), parcelles:m.parcelles, tomb:m.tomb, siret:sr.v, siretMaj:sr.maj}, GD_FILE).then(function(){ return gdClean(token, rem.extra); });
    }).then(function(){
      /* Cuverie : fichier à part, créé seulement si elle sert, pour ne jamais toucher au fichier des traitements */
      return gdRemote(token, GD_FILE_CAVE, cleanCave).then(function(rc){
        /* Premier passage : l'ancien fichier (volumes en litres, cuvées en texte libre) est lu et converti, puis laissé intact */
        var old = rc.id ? Promise.resolve({id:null, data:null}) : gdRemote(token, GD_FILE_CAVE_OLD, cleanCave);
        return old.then(function(lg){
          if(!rc.id && !lg.id && caveEmpty(CAVE)) return;
          var mc = mergeCave(CAVE, rc.data || lg.data || cleanCave(null));
          (rc.extra || []).forEach(function(x){ mc = mergeCave(mc, x.data || cleanCave(null)); });
          CAVE = mc; saveCave(true);
          GD.info.cave = {files:(rc.id ? 1 : 0) + (rc.extra || []).length, c:mc.contenants.length, v:mc.cuvees.length, e:mc.evenements.length};
          return gdUpload(token, rc.id, {app:"outils-de-chai", type:"cuverie", v:2, maj:new Date().toISOString(), contenants:mc.contenants, cuvees:mc.cuvees, evenements:mc.evenements, tomb:mc.tomb}, GD_FILE_CAVE).then(function(){ return gdClean(token, rc.extra); });
        });
      });
    });
  }).then(function(){
    store.set("chai_gdlast", new Date().toISOString()); store.set("chai_dirty", "0");
    gdStatus("Synchronisé avec ton Drive.", false); renderGd(); renderCuivre(); renderCave();
  }).catch(function(e){
    if(e && e.status === 401) GD.token = null;
    var t = "La synchronisation a échoué. Tes données locales sont intactes.";
    if(e && e.message === "lib") t = "Impossible de joindre Google (connexion ?). Tes données locales sont intactes.";
    else if(e && e.status === 401) t = "La connexion Google a expiré : appuie à nouveau sur le bouton.";
    else if(e && e.status === 403) t = "Google a refusé l'accès (compte non autorisé pour ce test, ou accès Drive refusé). Tes données locales sont intactes.";
    else if(e && e.message && e.message !== "http") t = "Connexion Google annulée ou refusée. Tes données locales sont intactes.";
    GD.err = true; gdStatus(t, true);
  }).then(function(){ GD.busy = false; renderChip(); });
}
/* Renouvellement silencieux : sans clic, Google peut rendre un jeton si la session Google est ouverte et l'accès déjà accordé. Sinon on ne fait rien, sans message d'erreur. */
var gdSilentAt = 0;
function gdSilent(){
  if(store.get("chai_gd") !== "1" || GD.busy || (GD.token && Date.now() < GD.exp - 60000)) return;
  if(Date.now() - gdSilentAt < 600000) return;
  gdSilentAt = Date.now();
  gdToken(true).then(function(){ renderChip(); return gdSync(); }).catch(function(){});
}
/* Synchro automatique : toutes les 5 minutes tant que la page est ouverte (récupère aussi ce qui a été fait sur l'autre appareil), et au retour sur l'onglet si la dernière date de plus de 2 minutes. Sans jeton valide, on tente le renouvellement silencieux. */
var GD_EVERY = 5*60000;
function gdTick(){
  if(store.get("chai_gd") !== "1" || GD.busy || document.visibilityState === "hidden") return;
  if(GD.token && Date.now() < GD.exp - 60000) gdSync(); else gdSilent();
}
function gdOnVisible(){
  if(document.visibilityState !== "visible" || store.get("chai_gd") !== "1") return;
  var last = Date.parse(store.get("chai_gdlast") || "");
  if(GD.token && Date.now() < GD.exp - 60000){ if(!(Date.now() - last < 120000)) gdSync(); } else gdSilent();
}
function gdAuto(){
  if(!GD.token || Date.now() >= GD.exp - 60000) return;
  clearTimeout(GD.timer); GD.timer = setTimeout(function(){ gdSync(); }, 1500);
}
