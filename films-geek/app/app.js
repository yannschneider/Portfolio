// GeekReel — appli des films geek à venir
"use strict";

const GENRES = {all:"Tous",superhero:"Super-héros",sf:"Science-fiction",fantasy:"Fantasy",jeuvideo:"Jeu vidéo",animation:"Animation",horreur:"Horreur",monstres:"Monstres"};
const MOIS = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
const CINE_JOURS = 60; // un film reste dans « Au ciné » 60 jours après sa sortie
const DAY = 86400000;

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const slug = s => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const parse = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
const today = () => { const t = new Date(); t.setHours(0,0,0,0); return t; };
const daysTo = f => Math.round((parse(f.d) - today()) / DAY);
const fmt = s => { const x = parse(s); return x.getDate() + " " + MOIS[x.getMonth()].toLowerCase() + " " + x.getFullYear(); };
const yt = f => "https://www.youtube.com/results?search_query=" + encodeURIComponent(f.t + " bande annonce VF");
const ac = f => "https://www.allocine.fr/rechercher/?q=" + encodeURIComponent(f.o);

// Stockage local (liste perso) — protégé si le navigateur le refuse
const store = {
  get(k, def){ try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

let FILMS = [];
let favs = new Set(store.get("geekreel-favs", []));
let tab = "avenir", genre = "all", query = "", timer = null;

function label(n){
  if (n === 0) return "Aujourd'hui";
  if (n === 1) return "Demain";
  if (n > 1) return n < 31 ? "J-" + n : "dans " + n + " j";
  if (n === -1) return "Sorti hier";
  return "Sorti il y a " + (-n) + " j";
}

function toast(msg){
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2200);
}

function saveFavs(){ store.set("geekreel-favs", [...favs]); updateBadge(); }
function updateBadge(){
  const n = FILMS.filter(f => favs.has(f.id) && daysTo(f) >= 0).length;
  const b = $("#badge"); b.textContent = n; b.hidden = !n;
}
function toggleFav(id){
  if (favs.has(id)) { favs.delete(id); toast("Retiré de ta liste"); }
  else { favs.add(id); toast("⭐ Ajouté à ta liste"); }
  saveFavs();
}

// ---------- Rendu des listes ----------
function filtered(list){
  const q = norm(query);
  return list.filter(f => (genre === "all" || f.g === genre) &&
    (!q || norm(f.t + " " + f.o + " " + f.r + " " + f.c).includes(q)));
}

function row(f){
  const n = daysTo(f), on = favs.has(f.id);
  return `<div class="row" data-id="${f.id}">
    <div class="thumb g-${f.g}" aria-hidden="true">${f.e}</div>
    <div class="info"><h3>${esc(f.t)}</h3><p>${esc(f.r)}</p>
      <div class="when">${fmt(f.d)}${f.us ? " 🇺🇸" : ""}</div></div>
    <div class="side"><button class="star${on ? " on" : ""}" data-fav="${f.id}" aria-label="${on ? "Retirer de" : "Ajouter à"} ma liste">${on ? "★" : "☆"}</button>
      <span class="days${n >= 0 && n <= 14 ? " soon" : ""}">${label(n)}</span></div>
  </div>`;
}

function grouped(list){
  let html = "", cur = "";
  list.forEach(f => {
    const x = parse(f.d), key = MOIS[x.getMonth()] + " " + x.getFullYear();
    if (key !== cur) { html += `<h3 class="month">${key}</h3>`; cur = key; }
    html += row(f);
  });
  return html;
}

function hero(f){
  const same = FILMS.filter(x => x.d === f.d && daysTo(x) >= 0).map(x => esc(x.t)).join(" + ");
  return `<div class="hero g-${f.g}" data-id="${f.id}">
    <span class="em" aria-hidden="true">${f.e}</span>
    <small>Prochaine sortie</small><h2>${same}</h2><div class="d">${fmt(f.d)}${f.us ? " 🇺🇸" : ""}</div>
    <div class="clock" id="clock" data-date="${f.d}"></div></div>`;
}

function tick(){
  const el = $("#clock"); if (!el) return;
  let ms = parse(el.dataset.date) - new Date();
  if (ms <= 0) { el.innerHTML = `<div><b>🎬</b><span>En salle</span></div>`; return; }
  const j = Math.floor(ms / DAY); ms -= j * DAY;
  const h = Math.floor(ms / 3600000); ms -= h * 3600000;
  const m = Math.floor(ms / 60000); const s = Math.floor((ms - m * 60000) / 1000);
  const p = n => String(n).padStart(2, "0");
  el.innerHTML = `<div><b>${j}</b><span>jours</span></div><div><b>${p(h)}</b><span>h</span></div><div><b>${p(m)}</b><span>min</span></div><div><b>${p(s)}</b><span>s</span></div>`;
}

function render(){
  const view = $("#view");
  const byDate = (a, b) => a.d.localeCompare(b.d);
  let html = "";

  if (tab === "avenir") {
    const all = FILMS.filter(f => daysTo(f) >= 0).sort(byDate);
    const list = filtered(all);
    if (all.length && genre === "all" && !query) html += hero(all[0]);
    html += list.length ? grouped(list) : empty("🔭", query || genre !== "all" ? "Aucun film ne correspond." : "Pas de sortie annoncée pour l'instant.");
    html += `<p class="note">Date française quand elle est annoncée, sinon date américaine (🇺🇸). Les dates bougent : vérifie avant d'aller en salle.</p>`;
  }

  if (tab === "cine") {
    const list = filtered(FILMS.filter(f => { const n = daysTo(f); return n < 0 && n >= -CINE_JOURS; }).sort((a, b) => b.d.localeCompare(a.d)));
    html += list.length ? `<h3 class="month">Sortis ces ${CINE_JOURS} derniers jours</h3>` + list.map(row).join("")
                        : empty("🍿", "Aucun film geek sorti ces dernières semaines.");
  }

  if (tab === "liste") {
    const mine = FILMS.filter(f => favs.has(f.id));
    const next = filtered(mine.filter(f => daysTo(f) >= 0).sort(byDate));
    const past = filtered(mine.filter(f => daysTo(f) < 0).sort((a, b) => b.d.localeCompare(a.d)));
    if (!mine.length) html += empty("⭐", "Ta liste est vide.<br>Touche l'étoile ☆ d'un film pour le suivre.");
    else {
      html += next.length ? grouped(next) : "";
      if (past.length) html += `<h3 class="month">Déjà sortis</h3>` + past.map(row).join("");
      if (!next.length && !past.length) html += empty("🔍", "Aucun film de ta liste ne correspond.");
    }
  }

  view.innerHTML = html;
  clearInterval(timer);
  if ($("#clock")) { tick(); timer = setInterval(tick, 1000); }
}

const empty = (icon, txt) => `<div class="empty"><b>${icon}</b>${txt}</div>`;

function renderChips(){
  $("#chips").innerHTML = Object.entries(GENRES).map(([k, v]) =>
    `<button class="chip${k === genre ? " on" : ""}" data-g="${k}">${v}</button>`).join("");
}

function setTab(t){
  tab = t;
  document.querySelectorAll("nav button").forEach(b => b.classList.toggle("on", b.dataset.tab === t));
  render(); window.scrollTo(0, 0);
}

// ---------- Fiche film ----------
function openSheet(id, push = true){
  const f = FILMS.find(x => x.id === id); if (!f) return;
  const n = daysTo(f), on = favs.has(f.id);
  $("#sheet").innerHTML = `
    <div class="banner g-${f.g}"><span class="grab"></span><button class="close" data-close aria-label="Fermer">✕</button>
      <span class="genre">${GENRES[f.g]}</span><span class="em" aria-hidden="true">${f.e}</span></div>
    <div class="sbody">
      <div><h2>${esc(f.t)}</h2>${f.o !== f.t ? `<div class="orig">${esc(f.o)}</div>` : ""}</div>
      <div class="facts"><div class="fact">📅 <b>${fmt(f.d)}</b>${f.us ? " 🇺🇸" : ""}</div><div class="fact">${label(n)}</div></div>
      ${f.us ? `<div class="meta" style="font-size:.8rem;color:var(--mute)">🇺🇸 Date de sortie américaine : la date française n'est pas encore annoncée.</div>` : ""}
      <div class="meta"><strong>Réalisation</strong>${esc(f.r)}</div>
      <div class="meta"><strong>Casting</strong>${esc(f.c)}</div>
      <div class="meta"><strong>Synopsis</strong>${esc(f.s)}</div>
      <div class="acts">
        <a class="act yt" href="${yt(f)}" target="_blank" rel="noopener">▶ Bande-annonce</a>
        <button class="act fav${on ? " on" : ""}" data-fav="${f.id}">${on ? "★ Dans ma liste" : "☆ Ma liste"}</button>
        ${n >= 0 ? `<button class="act" data-ics="${f.id}">🗓️ Agenda</button>` : `<a class="act" href="${ac(f)}" target="_blank" rel="noopener">🎟️ Séances</a>`}
        <button class="act" data-share="${f.id}">↗ Partager</button>
        <a class="act" href="${ac(f)}" target="_blank" rel="noopener">Fiche AlloCiné</a>
      </div>
    </div>`;
  $("#sheet").classList.add("open"); $("#veil").classList.add("open");
  $("#sheet").scrollTop = 0;
  if (push) history.pushState({film: id}, "", "#film/" + id);
}
function closeSheet(fromHistory = false){
  if (!$("#sheet").classList.contains("open")) return;
  $("#sheet").classList.remove("open"); $("#veil").classList.remove("open");
  if (!fromHistory && location.hash.startsWith("#film/")) history.back();
}

// Ajout à l'agenda du téléphone (.ics) avec rappel la veille
function addToCalendar(f){
  const ymd = s => s.replace(/-/g, "");
  const end = new Date(parse(f.d).getTime() + DAY);
  const endS = end.getFullYear() + String(end.getMonth() + 1).padStart(2, "0") + String(end.getDate()).padStart(2, "0");
  const txt = s => s.replace(/[\\;,]/g, m => "\\" + m).replace(/\n/g, "\\n");
  const ics = [
    "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//GeekReel//FR","CALSCALE:GREGORIAN","BEGIN:VEVENT",
    "UID:" + f.id + "-" + f.d + "@geekreel",
    "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z",
    "DTSTART;VALUE=DATE:" + ymd(f.d), "DTEND;VALUE=DATE:" + endS,
    "SUMMARY:" + txt("🎬 Sortie : " + f.t),
    "DESCRIPTION:" + txt("Réalisation : " + f.r + "\nCasting : " + f.c + (f.us ? "\n(Date américaine)" : "")),
    "BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:" + txt(f.t + " sort demain !"),"TRIGGER:-P1D","END:VALARM",
    "END:VEVENT","END:VCALENDAR"
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], {type: "text/calendar;charset=utf-8"}));
  a.download = "sortie-" + f.id + ".ics";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast("🗓️ Ouvre le fichier pour l'ajouter à ton agenda");
}

async function share(f){
  const url = location.origin + location.pathname + "#film/" + f.id;
  const text = `${f.t} — au cinéma le ${fmt(f.d)}`;
  try {
    if (navigator.share) { await navigator.share({title: f.t, text, url}); return; }
    await navigator.clipboard.writeText(text + " " + url); toast("Lien copié");
  } catch (e) { if (e && e.name !== "AbortError") toast("Partage impossible"); }
}

// ---------- Événements ----------
document.addEventListener("click", e => {
  const fav = e.target.closest("[data-fav]");
  if (fav) {
    e.stopPropagation(); toggleFav(fav.dataset.fav);
    if ($("#sheet").classList.contains("open")) openSheet(fav.dataset.fav, false);
    render(); return;
  }
  const ics = e.target.closest("[data-ics]"); if (ics) return addToCalendar(FILMS.find(f => f.id === ics.dataset.ics));
  const sh = e.target.closest("[data-share]"); if (sh) return share(FILMS.find(f => f.id === sh.dataset.share));
  if (e.target.closest("[data-close]") || e.target.id === "veil") return closeSheet();
  const item = e.target.closest(".row, .hero"); if (item) return openSheet(item.dataset.id);
  const tabBtn = e.target.closest("nav button");
  if (tabBtn) { history.replaceState(null, "", "#" + tabBtn.dataset.tab); return setTab(tabBtn.dataset.tab); }
  const chip = e.target.closest(".chip"); if (chip) { genre = chip.dataset.g; renderChips(); render(); }
});
$("#q").addEventListener("input", e => { query = e.target.value.trim(); render(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
window.addEventListener("popstate", () => {
  const m = location.hash.match(/^#film\/(.+)$/);
  if (m) openSheet(m[1], false); else closeSheet(true);
});

// Glisser la fiche vers le bas pour la fermer (mobile)
(() => {
  const sh = $("#sheet"); let y0 = null;
  sh.addEventListener("touchstart", e => { y0 = sh.scrollTop <= 0 ? e.touches[0].clientY : null; }, {passive: true});
  sh.addEventListener("touchmove", e => {
    if (y0 === null) return; const dy = e.touches[0].clientY - y0;
    if (dy > 0) { sh.style.transition = "none"; sh.style.transform = `translateY(${dy}px)`; }
  }, {passive: true});
  sh.addEventListener("touchend", e => {
    if (y0 === null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null;
    sh.style.transition = ""; sh.style.transform = "";
    if (dy > 110) closeSheet();
  });
})();

// ---------- Installation ----------
let deferred = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("#install").classList.add("show"); });
window.addEventListener("appinstalled", () => { $("#install").classList.remove("show"); toast("GeekReel est installée 🎉"); });
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
if (isIOS && !standalone) $("#install").classList.add("show");
$("#install").addEventListener("click", async () => {
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; $("#install").classList.remove("show"); return; }
  $("#sheet").innerHTML = `<div class="sbody" style="padding-top:26px"><span class="grab"></span>
    <h2>Installer GeekReel</h2>
    <div class="help"><b>Sur iPhone (Safari) :</b> touche le bouton Partager <b>⬆︎</b>, puis <b>« Sur l'écran d'accueil »</b>.</div>
    <div class="help"><b>Sur Android (Chrome) :</b> menu <b>⋮</b>, puis <b>« Installer l'application »</b>.</div>
    <button class="act" data-close style="margin-top:6px">OK</button></div>`;
  $("#sheet").classList.add("open"); $("#veil").classList.add("open");
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

// ---------- Démarrage ----------
(async function init(){
  try {
    const res = await fetch("data.json", {cache: "no-cache"});
    const data = await res.json();
    FILMS = data.films.map(f => ({...f, id: slug(f.o)}));
  } catch {
    $("#view").innerHTML = empty("📡", "Impossible de charger les films.<br>Vérifie ta connexion puis relance l'appli.");
    return;
  }
  renderChips(); updateBadge();
  const h = location.hash;
  if (["#avenir", "#cine", "#liste"].includes(h)) setTab(h.slice(1)); else render();
  const m = h.match(/^#film\/(.+)$/);
  if (m) { history.replaceState(null, "", "#avenir"); openSheet(m[1]); }
})();
