/* Sociologie de l'Économie — module « blog scientifique de Dr Fabrice TANOH »
   Se charge après app.js et redéfinit/ajoute des routes. Données : data/auteur.json, data/recherche.json,
   data/actualites.json, data/rapport.json, data/agents.json (mises à jour chaque jour par les agents IA). */
"use strict";
let AUT = null, RECH = null, ACTU = null, RAPPORT = null, AGENTS_CFG = null, PODCAST = null, PROMO = null;
const PHOTOS = [
  { f: "img/portrait-toge.jpg", c: "Dr Fabrice TANOH" },
  { f: "img/srcd-2019-photobooth.jpg", c: "SRCD 2019 Biennial Meeting (Society for Research in Child Development), Baltimore, 21-23 mars 2019" },
  { f: "img/poster-2019-pauvrete-portrait.jpg", c: "SRCD 2019 : poster « Impact of Poverty on Brain Development, Executive Function, and Literacy in Rural Cocoa Communities in Côte d'Ivoire »" },
  { f: "img/poster-2019-travail-enfants-lecture.jpg", c: "SRCD 2019 : poster « The impact of child labor on children's reading outcomes in rural cocoa-producing communities in Côte d'Ivoire »" },
  { f: "img/poster-2019-memoire-litteratie.jpg", c: "SRCD 2019 : poster « The Impact of Declarative and Procedural Memory Systems on Late Childhood Literacy Development »" },
  { f: "img/equipe-2019.jpg", c: "SRCD 2019 : avec l'équipe de recherche devant le poster sur la pauvreté, le développement cérébral et la littératie" },
  { f: "img/poster-2019-cerveau-pauvrete.jpg", c: "SRCD 2019, Baltimore : session de posters" },
  { f: "img/srcd-2019-sponsors.jpg", c: "SRCD 2019 Biennial Meeting, Baltimore (mars 2019)" },
  { f: "img/seminaire-delaware.jpg", c: "Séminaire à l'University of Delaware : « Why is socioeconomic status a powerful predictor of literacy achievement? »" },
  { f: "img/winneba-ghana.jpg", c: "Rencontre scientifique à l'University of Education, Winneba (Ghana)" },
  { f: "img/atelier-recherche-2022-a.jpg", c: "Animation d'un atelier de recherche qualitative (février 2022)" },
  { f: "img/atelier-recherche-2022-b.jpg", c: "Atelier de recherche : échanges avec les participants (février 2022)" },
  { f: "img/seance-travail.jpg", c: "En séance de travail" },
  { f: "img/distinction.jpg", c: "Remise d'une distinction" },
  { f: "img/detente.jpg", c: "Hors du laboratoire" },
];
const DEB_TYPES = { interview: "Interview thématique", note: "Note de réflexion", pointdevue: "Point de vue", lecture: "Compte rendu de lecture", question: "Question ouverte à la communauté" };
const STATUTS = ["Enseignant·e", "Chercheur·e", "Étudiant·e"];
const POSITIONS = { accord: "Prolongement", nuance: "Nuance", desaccord: "Contre-argument" };
S.debats = [];

/* ---------- chargement des données du blog ---------- */
(async function loadBlog() {
  [AUT, RECH, ACTU, RAPPORT, AGENTS_CFG, PODCAST, PROMO] = await Promise.all(["auteur", "recherche", "actualites", "rapport", "agents", "podcast", "promotion"].map(n => getJSON(`data/${n}.json?v=${Date.now() >> 22}`, null)));
  indexBlog(); renderTicker();
  if (typeof route === "function" && document.readyState !== "loading") route(true);
  setInterval(async () => { const a = await getJSON(`data/actualites.json?t=${Date.now()}`, null); if (a && a.maj !== (ACTU || {}).maj) { ACTU = a; renderTicker(); } }, 30 * 60 * 1000);
  // base partagée : débats publiés
  const wait = setInterval(() => { if (S.db) { clearInterval(wait); S.db.collection("debats").orderBy("date", "desc").limit(300).onSnapshot(s => { S.debats = s.docs.map(d => Object.assign({ _id: d.id }, d.data())); refreshIfAny(); }, () => {}); } }, 800);
  setTimeout(() => clearInterval(wait), 15000);
})();
function indexBlog() {
  const add = (t, u, ty, body) => IDX.push({ t, u, ty, body: String(body || ""), f: fold(t + " " + body) });
  ((PODCAST || {}).episodes || []).forEach(e => add("Podcast — " + e.titre, "#podcast-" + e.id, "Épisode de podcast", [e.resume, ...(e.dialogue || []).map(d => d[1])].join(" ")));
  if (AUT) { add(AUT.nom + " — biographie", "#auteur", "Le chercheur", [AUT.bio_courte, ...(AUT.bio_longue || []), ...(AUT.domaines || [])].join(" "));
    (AUT.publications || []).forEach(p => add(p.titre, "#publications", "Publication de Dr Tanoh", [p.revue, p.annee, (p.auteurs || ""), p.resume].join(" "))); }
  ((RECH || {}).articles || []).forEach(a => add(a.titre, "#recherche", "Article en libre accès", [a.revue, a.annee, (a.auteurs || []).join(", "), a.resume].join(" ")));
  ((ACTU || {}).items || []).forEach(a => add(a.titre, "#accueil", "Actualité", `${a.texte} Source : ${a.source} (${a.date})`));
}

/* ---------- bandeau d'actualités défilant ---------- */
function renderTicker() {
  const el = $("#tkMove"); if (!el) return;
  const it = [...((ACTU || {}).indicateurs || []).map(i => `<span class="tk-i tk-ind"><b>${esc(i.valeur)}</b> ${esc(i.label)} <small>${esc(i.periode || "")} · ${esc(i.source)}</small></span>`),
    ...((ACTU || {}).items || []).map(i => `<a class="tk-i" href="${esc(i.url)}" rel="noopener"><em>${esc(i.theme || "")}</em> ${esc(i.titre)} <small>${esc(i.source)}, ${esc(fmtDate(i.date))}</small></a>`)];
  if (!it.length) { $("#ticker").hidden = true; return; }
  $("#ticker").hidden = false;
  el.innerHTML = `<div class="tk-run">${it.join("")}</div><div class="tk-run" aria-hidden="true" inert>${it.join("").replace(/<a /g, '<a tabindex="-1" ')}</div>`;
  tickerPauseBtn();
  el.style.setProperty("--tk-dur", Math.max(60, it.length * 7) + "s");
  tkFresh();
}
/* Agent Interface 28/11/2026 — fraîcheur du bandeau : « mis à jour aujourd'hui / hier / il y a N jours » */
function tkFresh() {
  const m = $("#tkMaj"); if (!m) return;
  const iso = (ACTU || {}).maj; if (!iso) { m.textContent = ""; return; }
  const d = new Date(iso); if (isNaN(d)) { m.textContent = "Mis à jour le " + fmtDate(String(iso).slice(0, 10)); return; }
  const day = x => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const n = Math.max(0, Math.round((day(new Date()) - day(d)) / 864e5));
  const rel = n === 0 ? "aujourd'hui" : n === 1 ? "hier" : "il y a " + n + " jours";
  const lvl = n <= 1 ? "ok" : n <= 3 ? "warn" : "old";
  const full = "Actualités mises à jour le " + fmtDate(iso.slice(0, 10)) + (iso.length > 15 ? " à " + iso.slice(11, 16) + " UTC" : "");
  m.className = "tk-maj tk-" + lvl; m.title = full;
  m.innerHTML = `<span class="tk-dot" aria-hidden="true"></span><span class="tk-rl">Mis à jour </span><time datetime="${esc(iso)}">${esc(rel)}</time><span class="sr-live">. ${esc(full)}</span>`;
  if (!tkFresh.t) tkFresh.t = setInterval(tkFresh, 36e5);
}
/* bouton pause/lecture du bandeau (WCAG 2.2.2 : contenu en mouvement contrôlable) */
function tickerPauseBtn() {
  const tk = $("#ticker"); if (!tk || $("#tkPause")) return;
  const b = document.createElement("button");
  b.id = "tkPause"; b.className = "tk-p"; b.type = "button";
  const set = p => { tk.classList.toggle("paused", p); b.setAttribute("aria-pressed", p ? "true" : "false");
    b.setAttribute("aria-label", p ? "Reprendre le défilement des actualités" : "Mettre en pause le défilement des actualités");
    b.innerHTML = p ? '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>' : '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor"/></svg>'; };
  let p = false; try { p = localStorage.getItem("tkPaused") === "1"; } catch {}
  set(p);
  b.onclick = () => { p = !p; set(p); try { localStorage.setItem("tkPaused", p ? "1" : "0"); } catch {} };
  const l = tk.querySelector(".tk-l"); l ? l.after(b) : tk.prepend(b);
}
const fmtDate = d => { try { return new Date(d + (d.length === 10 ? "T12:00:00" : "")).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }); } catch { return d; } };

/* ---------- ACCUEIL : version blog ---------- */
const HOME_OLD = ROUTES.accueil;
ROUTES.accueil = () => {
  const a = AUT || {}; const pubs = (a.publications || []).slice().sort((x, y) => (y.annee || 0) - (x.annee || 0));
  const rech = ((RECH || {}).articles || []).slice().sort((x, y) => (y.annee || 0) - (x.annee || 0));
  const old = HOME_OLD().replace(/<section class="hero">[\s\S]*?<\/section>/, "");
  return `<section class="hero hero-blog"><div class="hero-ring" style="width:560px;height:560px;right:-180px;top:-220px;border:1px solid rgba(247,127,0,.35)"></div><div class="wrap">
    <div><div class="kicker">Le blog scientifique de ${esc(a.nom || "Dr Fabrice TANOH")}</div>
      <h1>Comprendre l'économie ivoirienne par le prisme du social</h1>
      <p class="lead">${esc(a.accroche || "Sociologie économique de la Côte d'Ivoire : recherches, cours animés, données et débats pour tous les étudiants et enseignants en sociologie.")}</p>
      <div class="ctas"><a class="btn btn-o" href="#auteur">Découvrir le chercheur</a><a class="btn btn-g" href="#publications">Ses publications</a><a class="btn btn-g" href="#cours">Les cours animés</a></div>
      <div class="hero-stats"><span><b>${pubs.length || "—"}</b> publications</span><span><b>${COURSES.length}</b> cours animés</span><span><b>${rech.length || "—"}</b> articles en libre accès</span><span><b>${(C.glossaire || []).length}</b> concepts</span></div>
    </div>
    <figure class="hero-portrait"><img src="img/thumbs/portrait-carre.jpg" srcset="img/thumbs/portrait-carre.jpg 900w, img/portrait-carre.jpg 1200w" sizes="(max-width: 860px) 80vw, 420px" alt="Portrait de ${esc(a.nom || "Dr Fabrice TANOH")}" width="900" height="900"><figcaption><b>${esc(a.nom || "Dr Fabrice TANOH")}</b><span>${esc(a.titre || "Sociologue de l'économie")}</span></figcaption></figure>
  </div></section>
  ${pubs.length ? `<section class="s"><div class="wrap"><div class="sh"><div><div class="kicker">Travaux de l'auteur</div><h2>Dernières publications de ${esc(a.nom)}</h2></div><a href="#publications">Toutes les publications →</a></div>
    <div class="grid g3">${pubs.slice(0, 3).map(pubCard).join("")}</div></div></section>` : ""}
  ${rech.length ? `<section class="s alt"><div class="wrap"><div class="sh"><div><div class="kicker">Recherche en libre accès</div><h2>À lire : articles récents de la communauté scientifique</h2><p>Articles publiés dans des revues nationales et internationales, recensés et vérifiés chaque jour.</p></div><a href="#recherche">Tout le catalogue →</a></div>
    <div class="grid g3">${rech.slice(0, 6).map(rechCard).join("")}</div></div></section>` : ""}
  ${old}`;
};
const AFTER_HOME_OLD = AFTER.accueil;
AFTER.accueil = a => { AFTER_HOME_OLD(a); wireCite(); };

/* ---------- LE CHERCHEUR ---------- */
ROUTES.auteur = () => {
  const a = AUT; if (!a) return `<div class="wrap" style="padding:80px 20px">Chargement…</div>`;
  return `<section class="author-hero"><div class="wrap"><img class="author-photo" src="img/portrait-toge-480.jpg" srcset="img/portrait-toge-480.jpg 480w, img/thumbs/portrait-toge.jpg 840w, img/portrait-toge.jpg 1680w" sizes="(max-width: 760px) 180px, 240px" width="480" height="514" fetchpriority="high" decoding="async" alt="Portrait de ${esc(a.nom)}"><div>
    <div class="kicker">Le chercheur</div><h1>${esc(a.nom)}</h1><p class="lead">${esc(a.titre || "")}</p><p>${esc(a.accroche || "")}</p>
    <div class="pill-row" style="margin-top:16px">${(a.profils || []).map(p => `<a class="btn btn-g btn-s" href="${esc(p.url)}" rel="noopener">${esc(p.nom)} ↗</a>`).join("")}</div></div></div></section>
  <section class="s"><div class="wrap layout-2"><div class="prose">
    <h2>Biographie</h2>${(a.bio_longue || []).map(p => `<p>${esc(p)}</p>`).join("")}
    ${a.poste ? `<div class="aside-box"><b>Poste actuel —</b> ${esc(a.poste)}</div>` : ""}
    <div class="aside-box"><b>Liens institutionnels —</b> <a href="https://www.univ-pgc.edu.ci/" target="_blank" rel="noopener">Université Peleforo Gon Coulibaly (Korhogo)</a> · <a href="https://www.lecames.org/" target="_blank" rel="noopener">CAMES – Conseil africain et malgache pour l'enseignement supérieur</a></div>
    <h2>Parcours</h2><div class="timeline">${[...(a.experiences || []).map(e => ({ d: e.periode, t: e.role, s: e.structure, x: e.detail })), ...(a.formation || []).map(f => ({ d: f.annee, t: f.diplome, s: f.etablissement, x: f.detail, f: 1 }))].map(e => `<div class="tl-i ${e.f ? "tl-f" : ""}"><span class="tl-d">${esc(e.d || "")}</span><div><b>${esc(e.t || "")}</b><br><span style="color:var(--muted)">${esc(e.s || "")}</span>${e.x ? `<p style="margin:.3em 0 0;font-size:.92rem">${esc(e.x)}</p>` : ""}</div></div>`).join("")}</div>
    ${(a.projets || []).length ? `<h2>Projets de recherche</h2>${a.projets.map(p => `<div class="card" style="margin-bottom:12px"><div class="meta"><span class="chip o">${esc(p.periode || "")}</span><span>${esc(p.role || "")}</span></div><h3 style="font-size:1.05rem">${esc(p.titre)}</h3><p>${esc(p.detail || "")}</p>${p.partenaires ? `<small style="color:var(--muted)">Partenaires : ${esc(Array.isArray(p.partenaires) ? p.partenaires.join(", ") : p.partenaires)}</small>` : ""}</div>`).join("")}` : ""}
    ${(a.communications || []).length ? `<h2>Communications</h2><ul>${a.communications.map(c => `<li><b>${esc(c.annee)}</b> — ${esc(c.titre)}${c.evenement ? `, <i>${esc(c.evenement)}</i>` : ""}${c.lieu ? ` (${esc(c.lieu)})` : ""}${c.url ? ` — <a href="${esc(c.url)}" target="_blank" rel="noopener">écouter</a>` : ""}</li>`).join("")}</ul>` : ""}
  </div><aside>
    <div class="card"><div class="kicker">Domaines d'expertise</div><div class="pill-row" style="margin-top:10px">${(a.domaines || []).map(d => `<span class="chip">${esc(d)}</span>`).join("")}</div></div>
    ${a.metriques && a.metriques.citations != null ? `<div class="card" style="margin-top:20px"><div class="kicker">Indicateurs</div><div class="grid g2" style="margin-top:10px"><div class="stat" style="padding:12px"><b style="font-size:1.6rem">${esc(a.metriques.citations)}</b><span>citations</span></div><div class="stat" style="padding:12px"><b style="font-size:1.6rem">${esc(a.metriques.h_index ?? "—")}</b><span>indice h</span></div></div><small style="color:var(--muted)">Source : ${esc(a.metriques.source)}, ${esc(a.metriques.date || "")}</small></div>` : ""}
    <div class="card" style="margin-top:20px"><div class="kicker">Publications</div><p style="margin:8px 0">${(a.publications || []).length} publications recensées.</p><a class="btn btn-o btn-s" href="#publications">Les consulter</a></div>
  </aside></div></section>
  <section class="s alt"><div class="wrap"><div class="kicker">Galerie</div><h2>En images</h2><div class="gallery">${PHOTOS.map((p, i) => `<figure><button class="gal" data-g="${i}" aria-label="Agrandir : ${esc(p.c)}"><img src="${p.f.replace("img/", "img/thumbs/")}" srcset="${p.f.replace("img/", "img/thumbs/")} 900w, ${p.f} 2400w" sizes="(max-width: 600px) 92vw, (max-width: 1100px) 46vw, 340px" width="900" height="675" alt="${esc(p.c)}" loading="lazy" decoding="async" onload="this.classList.add('ld')"></button><figcaption>${esc(p.c)}</figcaption></figure>`).join("")}</div></div></section>
  <div class="lightbox" id="lb" hidden><button class="ib" id="lbX" aria-label="Fermer">✕</button><img id="lbImg" alt=""><p id="lbCap"></p></div>`;
};
AFTER.auteur = () => { $$(".gal img").forEach(i => { if (i.complete) i.classList.add("ld"); i.addEventListener("error", () => i.classList.add("ld")); });
  $$("[data-g]").forEach(b => b.onclick = () => { const p = PHOTOS[+b.dataset.g]; { const im = $("#lbImg"), th = p.f.replace("img/", "img/thumbs/"); im.classList.add("lb-ld"); im.src = th; const hd = new Image(); hd.onload = () => { if (im.dataset.want === p.f) { im.src = p.f; im.classList.remove("lb-ld"); } }; im.dataset.want = p.f; hd.src = p.f; } $("#lbImg").alt = p.c; $("#lbCap").textContent = p.c; $("#lb").hidden = false; });
  const lb = $("#lb"); if (lb) { lb.onclick = e => { if (e.target.id === "lb" || e.target.id === "lbX") lb.hidden = true; }; }
};

/* ---------- PUBLICATIONS DE L'AUTEUR ---------- */
const PTYPES = { article: "Article", chapitre: "Chapitre d'ouvrage", these: "Thèse", acte: "Acte de colloque", guide: "Guide / outil", rapport: "Rapport", prepublication: "Prépublication" };
function apa(p) { const au = Array.isArray(p.auteurs) ? p.auteurs.join(", ") : (p.auteurs || ""); return `${au} (${p.annee || "s. d."}). ${p.titre}. ${p.revue ? p.revue + (p.volume ? ", " + p.volume : "") + (p.pages ? ", " + p.pages : "") + "." : ""}${p.doi ? " https://doi.org/" + p.doi.replace(/^https?:\/\/doi.org\//, "") : ""}`.replace(/\s+/g, " ").trim(); }
function pubCard(p) {
  const link = p.url_libre || p.url || (p.doi ? "https://doi.org/" + p.doi.replace(/^https?:\/\/doi.org\//, "") : "");
  return `<article class="card pub"><div class="meta"><span class="chip o">${esc(PTYPES[p.type] || p.type || "Publication")}</span><span>${esc(p.annee || "")}</span>${p.langue ? `<span>${esc(p.langue)}</span>` : ""}</div>
    <h3 style="font-size:1.06rem">${esc(p.titre)}</h3><p style="font-size:.85rem;margin:0 0 6px">${esc(Array.isArray(p.auteurs) ? p.auteurs.join(", ") : p.auteurs || "")}</p>
    ${p.revue ? `<p style="font-size:.85rem;font-style:italic;margin:0 0 8px">${esc(p.revue)}${p.volume ? ", " + esc(p.volume) : ""}${p.pages ? ", " + esc(p.pages) : ""}</p>` : ""}
    <p>${esc(p.resume || "")}</p><div style="display:flex;gap:8px;flex-wrap:wrap">${link ? `<a class="btn btn-b btn-s" href="${esc(link)}" rel="noopener">${p.url_libre ? "Lire / télécharger" : "Voir la publication"} ↗</a>` : `<span class="chip">Version disponible sur demande</span>`}<button class="btn btn-g btn-s" data-cite="${esc(apa(p))}">Citer</button></div></article>`;
}
ROUTES.publications = () => {
  const P = ((AUT || {}).publications || []).slice().sort((x, y) => (y.annee || 0) - (x.annee || 0)); const types = [...new Set(P.map(p => p.type))];
  return head("Publications", `Les travaux de ${(AUT || {}).nom || "Dr Fabrice TANOH"}`, "Articles, chapitres, thèse, actes et outils de recherche, avec liens vers les versions en ligne.", `<a href="#auteur">Le chercheur</a>`) +
  `<section class="s"><div class="wrap"><div class="filters"><select id="puT"><option value="">Tous les types</option>${types.map(t => `<option value="${esc(t)}">${esc(PTYPES[t] || t)}</option>`).join("")}</select><input id="puQ" placeholder="Rechercher dans les publications…" aria-label="Rechercher"></div>
  <div class="grid g2" id="puList">${P.map(p => pubCard(p).replace('<article class="card pub"', `<article class="card pub" data-t="${esc(p.type)}" data-q="${esc(fold(p.titre + " " + p.resume + " " + p.revue))}"`)).join("") || `<div class="empty">Publications en cours de chargement.</div>`}</div>
  <div class="notice i" style="margin-top:24px">Profils complets : ${((AUT || {}).profils || []).map(p => `<a href="${esc(p.url)}" rel="noopener">${esc(p.nom)}</a>`).join(" · ")}</div></div></section>`;
};
AFTER.publications = () => { const f = () => { const t = $("#puT").value, q = fold($("#puQ").value); $$("#puList .pub").forEach(c => c.style.display = (!t || c.dataset.t === t) && (!q || c.dataset.q.includes(q)) ? "" : "none"); }; $("#puT").onchange = f; $("#puQ").oninput = f; wireCite(); };
function wireCite() { $$("[data-cite]").forEach(b => b.onclick = () => copy(b.dataset.cite)); }

/* ---------- RECHERCHE : catalogue d'articles réels en libre accès ---------- */
function rechCard(a) {
  const au = (a.auteurs || []); const auS = au.slice(0, 3).join(", ") + (au.length > 3 ? " et al." : "");
  const cite = `${au.join(", ")} (${a.annee}). ${a.titre}. ${a.revue}${a.volume ? ", " + a.volume : ""}${a.numero ? "(" + a.numero + ")" : ""}${a.pages ? ", " + a.pages : ""}.${a.doi ? " https://doi.org/" + a.doi : ""}`;
  return `<article class="card ra" data-th="${esc(a.theme)}" data-rg="${esc(a.region)}" data-lg="${esc(a.langue)}" data-y="${esc(a.annee)}" data-q="${esc(fold([a.titre, a.revue, au.join(" "), a.resume].join(" ")))}">
    <div class="meta"><span class="chip o">${esc(THEMES[a.theme] || a.theme || "")}</span><span>${esc(a.region || "")}</span><span>${esc(a.annee)}</span><span>${esc((a.langue || "").toUpperCase())}</span>${a.licence ? `<span class="chip g">${esc(a.licence)}</span>` : `<span class="chip g">Libre accès</span>`}</div>
    <h3 style="font-size:1.04rem">${esc(a.titre)}</h3><p style="font-size:.85rem;margin:0 0 4px">${esc(auS)}</p><p style="font-size:.85rem;font-style:italic;margin:0 0 8px">${esc(a.revue)}${a.volume ? ", vol. " + esc(a.volume) : ""}${a.numero ? ", n° " + esc(a.numero) : ""}</p>
    <p>${esc(a.resume || "")}</p><div style="display:flex;gap:8px;flex-wrap:wrap">${a.pdf ? `<a class="btn btn-b btn-s" href="${esc(a.pdf)}" rel="noopener">Télécharger le PDF ↓</a>` : ""}<a class="btn btn-g btn-s" href="${esc(a.url || ("https://doi.org/" + a.doi))}" rel="noopener">Page de l'article ↗</a><button class="btn btn-g btn-s" data-cite="${esc(cite)}">Citer</button></div></article>`;
}
ROUTES.recherche = th => {
  const A = ((RECH || {}).articles || []).slice().sort((x, y) => (y.annee || 0) - (x.annee || 0));
  const years = [...new Set(A.map(a => a.annee))].sort((a, b) => b - a), regions = [...new Set(A.map(a => a.region).filter(Boolean))], themes = [...new Set(A.map(a => a.theme).filter(Boolean))];
  return head("Recherche", "Articles scientifiques en libre accès", "Un catalogue d'articles réels publiés dans des revues nationales et internationales, sur les thèmes de la sociologie économique, recensés et vérifiés par l'agent Recherche. Chaque document est téléchargeable gratuitement à la source.") +
  `<section class="s"><div class="wrap"><div class="filters"><input id="rQ" placeholder="Titre, auteur, revue, mot-clé…" aria-label="Rechercher" style="flex:1;min-width:220px"><select id="rT"><option value="">Tous les thèmes</option>${themes.map(k => `<option value="${k}" ${k === th ? "selected" : ""}>${esc(THEMES[k] || k)}</option>`).join("")}</select><select id="rR"><option value="">Toutes régions</option>${regions.map(r => `<option>${esc(r)}</option>`).join("")}</select><select id="rL"><option value="">Toutes langues</option><option value="fr">Français</option><option value="en">Anglais</option></select><select id="rY"><option value="">Toutes années</option>${years.map(y => `<option>${y}</option>`).join("")}</select><label style="display:flex;gap:6px;align-items:center;font-size:.9rem"><input type="checkbox" id="rP"> PDF direct seulement</label></div>
  <p id="rCount" style="color:var(--muted);font-size:.9rem"></p><div class="grid g2" id="rList">${A.map(rechCard).join("") || `<div class="empty">Le catalogue est en cours de constitution.</div>`}</div>
  <div style="text-align:center;margin-top:20px"><button class="btn btn-g" id="rMore" hidden>Afficher plus</button></div>
  <div class="notice i" style="margin-top:30px"><b>Méthode —</b> ${esc((RECH || {}).methode || "")} Mise à jour : ${esc(fmtDate((RECH || {}).maj || ""))}. Les droits restent ceux des auteurs et des revues : téléchargez depuis la source et citez l'article original.</div>
  <div style="margin-top:30px">${adBox("article-lateral", true)}</div></div></section>`;
};
AFTER.recherche = () => {
  let lim = 20; const all = $$("#rList .ra");
  const f = () => { const q = fold($("#rQ").value), t = $("#rT").value, r = $("#rR").value, l = $("#rL").value, y = $("#rY").value, p = $("#rP").checked; let n = 0, shown = 0;
    all.forEach(c => { const ok = (!q || c.dataset.q.includes(q)) && (!t || c.dataset.th === t) && (!r || c.dataset.rg === r) && (!l || c.dataset.lg === l) && (!y || c.dataset.y === y) && (!p || c.querySelector('a[href][rel="noopener"].btn-b')); if (ok) n++; const vis = ok && shown < lim; if (vis) shown++; c.style.display = vis ? "" : "none"; });
    $("#rCount").textContent = `${n} article${n > 1 ? "s" : ""}`; $("#rMore").hidden = n <= lim; };
  $$("#rQ,#rT,#rR,#rL,#rY,#rP").forEach(e => e.oninput = () => { lim = 20; f(); }); $("#rMore").onclick = () => { lim += 20; f(); }; f(); wireCite();
};

/* ---------- DÉBATS SCIENTIFIQUES (espace contribution) ---------- */
ROUTES.contribuer = () => ROUTES.debats();
ROUTES.communaute = () => ROUTES.debats();
AFTER.contribuer = () => AFTER.debats(); AFTER.communaute = () => AFTER.debats();
ROUTES.debats = (arg) => {
  const L = S.debats.filter(d => d.status !== "retire");
  return head("Débats scientifiques", "Un espace d'échange scientifique et contradictoire", "Interviews thématiques, notes de réflexion, points de vue et comptes rendus de lecture d'enseignants, de chercheurs et d'étudiants. Chaque texte peut recevoir des répliques argumentées : prolongements, nuances ou contre-arguments.") +
  `<section class="s"><div class="wrap layout-2"><div>
    <div class="tabs" id="dbTabs"><button class="tab on" data-dt="">Tous</button>${Object.entries(DEB_TYPES).map(([k, v]) => `<button class="tab" data-dt="${k}">${v}</button>`).join("")}</div>
    <div id="dbList">${L.map(d => `<a class="card db-card" data-k="${esc(d.type)}" href="#debat-${esc(d._id)}" style="margin-bottom:14px"><div class="meta"><span class="chip o">${esc(DEB_TYPES[d.type] || d.type)}</span><span class="chip">${esc(THEMES[d.theme] || d.theme || "")}</span><span>${esc(fmtDate(d.date || ""))}</span><span>${(d.repliques || []).length} réplique(s)</span></div><h3>${esc(d.titre)}</h3><p>${esc(d.chapo || "")}</p><small style="color:var(--muted)">${esc(d.auteur)} · ${esc(d.statut)}${d.institution ? " · " + esc(d.institution) : ""}</small></a>`).join("") ||
      `<div class="empty"><b>Aucun débat publié pour le moment.</b><br>Les premières contributions de la communauté apparaîtront ici après vérification par l'agent Débats et l'éditeur.</div>`}</div>
    <h2 style="margin-top:40px" id="proposer">Proposer une contribution</h2>
    ${canPost() ? debatForm() : `<div class="notice">Les contributions sont ouvertes aux enseignants, chercheurs et étudiants connectés. Une version publique avec inscription est prévue lors de la mise en ligne du blog.</div>`}
  </div><aside>
    <div class="card"><div class="kicker">Formats acceptés</div><ul style="margin:10px 0 0;padding-left:1.1em">${Object.values(DEB_TYPES).map(v => `<li>${v}</li>`).join("")}</ul><p style="font-size:.88rem;margin-top:10px">Ce n'est pas une revue : pas de comité de lecture ni de publication académique. L'objectif est la discussion argumentée entre pairs.</p></div>
    <div class="card" style="margin-top:20px"><div class="kicker">Règles du débat</div><ul style="margin:10px 0 0;padding-left:1.1em;font-size:.92rem"><li>Contributions scientifiques et thématiques uniquement.</li><li>Argumenter, sourcer, citer les données.</li><li>Critiquer les idées, jamais les personnes.</li><li>Signer de son nom et indiquer son statut.</li><li>Pas de propagande partisane, de publicité ni d'attaque personnelle.</li></ul><a href="#chartes" style="font-size:.88rem">Charte de modération →</a></div>
    <div class="card" style="margin-top:20px"><div class="kicker">Modération</div><p style="font-size:.9rem">Chaque texte et chaque réplique est examiné par l'agent Débats (pertinence scientifique, respect de la charte), puis publié. L'éditeur peut retirer un contenu à tout moment.</p></div>
  </aside></div></section>`;
};
function debatForm() {
  return `<form class="card" id="dbForm"><div class="grid g2"><div class="field"><label for="dbTy">Format</label><select id="dbTy">${Object.entries(DEB_TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div><div class="field"><label for="dbTh">Thème</label><select id="dbTh">${Object.entries(THEMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div></div>
  <div class="grid g2"><div class="field"><label for="dbAu">Nom et prénom</label><input id="dbAu" required maxlength="80"></div><div class="field"><label for="dbSt">Statut</label><select id="dbSt">${STATUTS.map(s => `<option>${s}</option>`).join("")}</select></div></div>
  <div class="field"><label for="dbIn">Institution ou laboratoire (facultatif)</label><input id="dbIn" maxlength="120"></div>
  <div class="field"><label for="dbTi">Titre</label><input id="dbTi" required maxlength="160"></div>
  <div class="field"><label for="dbCh">Chapeau (2-3 phrases : la question posée et votre thèse)</label><textarea id="dbCh" required maxlength="600" style="min-height:80px"></textarea></div>
  <div class="field"><label for="dbTx">Texte <small id="dbHint" style="color:var(--muted);font-weight:400"></small></label><textarea id="dbTx" required minlength="800" maxlength="18000" style="min-height:260px"></textarea></div>
  <div class="field"><label for="dbRf">Références et sources (une par ligne)</label><textarea id="dbRf" maxlength="3000" style="min-height:80px"></textarea></div>
  <label style="font-size:.88rem;display:flex;gap:8px"><input type="checkbox" required> Je certifie être enseignant·e, chercheur·e ou étudiant·e, être l'auteur·e de ce texte et accepter la charte du débat scientifique.</label>
  <button class="btn btn-o" style="margin-top:14px">Envoyer à la modération</button></form>`;
}
const DB_HINTS = { interview: "Format questions-réponses : 4 à 8 questions sur une thématique, avec l'interviewé·e et l'intervieweur·se identifiés.", note: "800 à 2 500 mots : une idée, des arguments, des données.", pointdevue: "600 à 1 500 mots : une position argumentée sur une question vive.", lecture: "Présentez l'ouvrage ou l'article, résumez, discutez.", question: "Posez une question de recherche ouverte et expliquez pourquoi elle compte." };
AFTER.debats = () => {
  $$("#dbTabs [data-dt]").forEach(b => b.onclick = () => { $$("#dbTabs .tab").forEach(x => x.classList.toggle("on", x === b)); $$("#dbList .db-card").forEach(c => c.style.display = !b.dataset.dt || c.dataset.k === b.dataset.dt ? "" : "none"); });
  const ty = $("#dbTy"); if (ty) { const h = () => $("#dbHint").textContent = DB_HINTS[ty.value] || ""; ty.onchange = h; h(); }
  const f = $("#dbForm"); if (f) f.onsubmit = async e => { e.preventDefault(); if (!S.uid) return toast("Connectez-vous pour contribuer.");
    await pushSubmission({ kind: "contribution", type: $("#dbTy").value, theme: $("#dbTh").value, auteur: $("#dbAu").value.trim(), statut: $("#dbSt").value, institution: $("#dbIn").value.trim(), titre: $("#dbTi").value.trim(), chapo: $("#dbCh").value.trim(), texte: $("#dbTx").value.trim(), references: $("#dbRf").value.split("\n").map(s => s.trim()).filter(Boolean) }) && f.reset(); };
};
async function pushSubmission(item) {
  try { const ref = S.db.doc("submissions/" + S.uid); const g = await ref.get(); const items = (g.exists && g.data().items) || [];
    const res = await ref.set({ items: [...items, Object.assign(item, { status: "soumis", by: S.uid, at: Date.now() })] });
    const st = res && res.status;
    toast(st === "publie" ? "Merci ! Votre texte a passé la modération et il est publié." : st === "refuse" ? "Votre texte ne respecte pas la charte des Débats et n'a pas été publié." : "Merci ! Votre texte est transmis à la modération."); return true; }
  catch (e) { toast((e && e.userMessage) || "Envoi impossible pour ce compte."); return false; }
}
ROUTES.debat = id => {
  const d = S.debats.find(x => x._id === id); if (!d) return S.db ? `<div class="wrap" style="padding:80px 20px">Chargement…</div>` : notFound();
  const reps = (d.repliques || []);
  return head(DEB_TYPES[d.type] || "Débat", d.titre, d.chapo, `<a href="#debats">Débats scientifiques</a>`) + `<section class="s"><div class="wrap layout-2"><article class="article" style="margin:0">
    <div class="meta" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px"><span class="chip">${esc(d.auteur)} · ${esc(d.statut)}</span>${d.institution ? `<span class="chip">${esc(d.institution)}</span>` : ""}<span class="chip o">${esc(THEMES[d.theme] || d.theme || "")}</span><span class="chip g">${esc(fmtDate(d.date || ""))}</span></div>
    ${String(d.texte || "").split(/\n+/).map(p => /^(Q|Question)\s*[:.–-]/i.test(p) ? `<p><b>${esc(p)}</b></p>` : `<p>${esc(p)}</p>`).join("")}
    ${(d.references || []).length ? `<h3>Références</h3><ul>${d.references.map(r => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}
    <h2 style="margin-top:40px">Répliques (${reps.length})</h2>
    ${reps.map(r => `<div class="replique rp-${esc(r.position)}"><div class="meta"><span class="chip ${r.position === "desaccord" ? "o" : r.position === "accord" ? "g" : ""}">${esc(POSITIONS[r.position] || r.position)}</span><b>${esc(r.auteur)}</b><span>${esc(r.statut)}</span><span>${esc(fmtDate(r.date || ""))}</span></div><p>${esc(r.texte)}</p>${(r.references || []).length ? `<small>Sources : ${r.references.map(esc).join(" ; ")}</small>` : ""}</div>`).join("") || `<p style="color:var(--muted)">Aucune réplique pour l'instant. Apportez un prolongement, une nuance ou un contre-argument.</p>`}
    ${canPost() ? `<form class="card" id="rpForm" style="margin-top:20px"><div class="kicker">Répliquer</div><div class="grid g2" style="margin-top:10px"><div class="field"><label for="rpAu">Nom et prénom</label><input id="rpAu" required maxlength="80"></div><div class="field"><label for="rpSt">Statut</label><select id="rpSt">${STATUTS.map(s => `<option>${s}</option>`).join("")}</select></div></div><div class="field"><label for="rpPo">Nature de la réplique</label><select id="rpPo">${Object.entries(POSITIONS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div><div class="field"><label for="rpTx">Argument (150 à 1 200 mots)</label><textarea id="rpTx" required minlength="400" maxlength="9000"></textarea></div><div class="field"><label for="rpRf">Sources (une par ligne)</label><textarea id="rpRf" maxlength="2000" style="min-height:70px"></textarea></div><button class="btn btn-b btn-s">Envoyer à la modération</button></form>` : ""}
  </article><aside>${adBox("article-lateral")}</aside></div></section>`;
};
AFTER.debat = id => { const f = $("#rpForm"); if (f) f.onsubmit = async e => { e.preventDefault(); await pushSubmission({ kind: "replique", target: id, auteur: $("#rpAu").value.trim(), statut: $("#rpSt").value, position: $("#rpPo").value, texte: $("#rpTx").value.trim(), references: $("#rpRf").value.split("\n").map(s => s.trim()).filter(Boolean) }) && f.reset(); }; };

/* ---------- CONSOLE : agents, rapport du superviseur, modération des débats ---------- */
const CONSOLE_OLD = ROUTES.console;
ROUTES.console = () => {
  const base = CONSOLE_OLD();
  const ag = (AGENTS_CFG || {}).agents || []; const R = RAPPORT || {};
  const deb = S.canEdit ? S.subs.filter(s => s.kind && (s.status === "soumis" || s.status === "a_revoir")) : [];
  const block = `<section class="s alt"><div class="wrap">
    <div class="sh"><div><div class="kicker">Pilotage automatique</div><h2>Agents IA programmés</h2><p>Chaque agent travaille chaque jour sur sa partie du site ; le superviseur contrôle l'ensemble et rédige un rapport.</p></div></div>
    <div class="grid g3">${ag.map(a => `<div class="card agent"><div class="ico" style="background:${esc(a.couleur || "#0E2A47")}">${esc((a.nom || "?").split(" ").pop()[0])}</div><div><h3 style="margin:0;font-size:1.05rem">${esc(a.nom)}</h3><small style="color:var(--muted)">${esc(a.horaire || "")}</small><p style="margin:.4em 0 0">${esc(a.mission)}</p>${(R.taches || []).filter(t => t.agent === a.id).map(t => `<p style="margin:.4em 0 0;font-size:.85rem"><span class="status ${t.statut === "ok" ? "published" : t.statut === "alerte" ? "rejected" : "pending"}">${esc(t.statut)}</span> ${esc(t.resume || "")}</p>`).join("")}</div></div>`).join("") || `<div class="empty">Configuration des agents en attente.</div>`}</div>
    <div class="card" style="margin-top:24px"><div class="kicker">Rapport du superviseur</div>${R.date ? `<h3>${esc(fmtDate(R.date))} — ${esc(R.titre || "Rapport quotidien")}</h3><p>${esc(R.resume || "")}</p>
      ${(R.controles || []).length ? `<table class="t"><thead><tr><th>Contrôle</th><th>Résultat</th></tr></thead><tbody>${R.controles.map(c => `<tr><td>${esc(c.nom)}</td><td><span class="status ${c.ok ? "published" : "rejected"}">${c.ok ? "OK" : "À corriger"}</span> ${esc(c.detail || "")}</td></tr>`).join("")}</tbody></table>` : ""}
      ${(R.optimisations || []).length ? `<div class="kicker" style="margin-top:14px">Optimisations proposées</div><ul>${R.optimisations.map(o => `<li>${esc(o)}</li>`).join("")}</ul>` : ""}` : `<p style="color:var(--muted)">Le premier rapport sera produit après le premier cycle des agents.</p>`}</div>
    ${S.canEdit ? `<div class="card" style="margin-top:24px"><div class="kicker">Débats scientifiques en attente</div>${deb.map(s => `<div class="post">${s.status === "a_revoir" ? `<span class="status rejected">à revoir${s.motif ? " : " + esc(s.motif) : ""}</span> ` : ""}<span class="chip o">${s.kind === "replique" ? "Réplique · " + esc(POSITIONS[s.position] || "") : esc(DEB_TYPES[s.type] || "")}</span> <b>${esc(s.titre || (S.debats.find(d => d._id === s.target) || {}).titre || "")}</b><br><small>${esc(s.auteur)} · ${esc(s.statut)}</small><p style="margin:6px 0">${esc((s.chapo || s.texte || "").slice(0, 300))}…</p><button class="btn btn-b btn-s" data-dbok="${esc(s._id)}">Publier</button> <button class="btn btn-g btn-s" data-dbko="${esc(s._id)}">Refuser</button></div>`).join("") || `<p style="color:var(--muted)">Aucune contribution en attente : l'agent Débats traite les envois chaque jour.</p>`}</div>` : ""}
  </div></section>`;
  return base.replace('<section class="s">', block + '<section class="s">');
};
const CONSOLE_AFTER_OLD = AFTER.console;
AFTER.console = () => { CONSOLE_AFTER_OLD();
  $$("[data-dbok],[data-dbko]").forEach(b => b.onclick = async () => { const s = S.subs.find(x => x._id === (b.dataset.dbok || b.dataset.dbko)); const ok = !!b.dataset.dbok;
    try { const ref = S.db.doc("submissions/" + s._doc); const g = await ref.get(); const items = [...(g.data().items || [])]; items[s._i] = { ...items[s._i], status: ok ? "publie" : "refuse" }; await ref.update({ items });
      if (ok) { const { _id, _doc, _i, by, status, at, kind, target, ...pub } = s;
        if (kind === "contribution") await S.db.collection("debats").add({ ...pub, date: today(), status: "publie", repliques: [] });
        else { const dref = S.db.doc("debats/" + target); const dg = await dref.get(); await dref.update({ repliques: [...((dg.data() || {}).repliques || []), { ...pub, date: today() }] }); } }
      audit("Éditeur", `${ok ? "Publication" : "Refus"} : ${s.titre || "réplique"}`); toast("Décision enregistrée"); } catch { toast("Action impossible."); } }); };

/* ---------- graphiques et schémas dans les diapositives des cours ---------- */
window.drawSlideChart = function (d) {
  const cv = $("#slChart"); if (!cv || !window.Chart) return;
  const pal = ["#F77F00", "#0E2A47", "#009E60"];
  new Chart(cv, { type: d.kind === "line" ? "line" : "bar", data: { labels: d.labels, datasets: (d.series || []).map((s, i) => ({ label: s.nom, data: s.valeurs, backgroundColor: d.kind === "line" ? pal[i] + "33" : pal[i], borderColor: pal[i], borderWidth: 2, tension: .3, fill: d.kind === "line" && i === 0 })) },
    options: { maintainAspectRatio: false, animation: { duration: 1200 }, plugins: { legend: { display: (d.series || []).length > 1, labels: { color: "#2B2D31" } } }, scales: { x: { ticks: { color: "#2B2D31" }, grid: { display: false } }, y: { ticks: { color: "#2B2D31" }, title: { display: !!d.unite, text: d.unite, color: "#2B2D31" } } } } });
};


/* ---------- PODCAST SOCIOLOGIQUE « Socio-Éco » (géré avec l'agent Promotion & vulgarisation) ---------- */
const fmtDuree = s => { s = Math.round(s || 0); return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`; };
const EPS = () => ((PODCAST || {}).episodes || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.numero - a.numero);
function epCard(e, big) {
  return `<article class="card ep-card${big ? " ep-big" : ""}"><div class="ep-num" aria-hidden="true">${String(e.numero).padStart(2, "0")}</div><div class="ep-body">
    <div class="meta"><span class="chip o">Épisode ${e.numero}</span><span class="chip">${esc(THEMES[e.theme] || e.theme || "")}</span><span>${fmtDuree(e.duree_s)}</span><span>${esc(fmtDate(e.date || ""))}</span></div>
    <h3><a href="#podcast-${esc(e.id)}">${esc(e.titre)}</a></h3><p>${esc(e.resume)}</p>
    ${e.audio ? `<audio controls preload="none" src="${esc(e.audio)}" aria-label="Écouter : ${esc(e.titre)}"></audio>` : ""}
    <div class="ep-links"><a href="#podcast-${esc(e.id)}">Transcription et sources →</a>${e.audio ? `<a href="${esc(e.audio)}" download>Télécharger le MP3</a>` : ""}</div></div></article>`;
}

function invCard(v) {
  return `<article class="card ep-card ep-inv"><div class="ep-num" aria-hidden="true">🎙</div><div class="ep-body">
    <div class="meta"><span class="chip o">Invité</span><span class="chip">${esc(v.emission)}</span><span>${fmtDuree(v.duree_s)}</span><span>${esc(fmtDate(v.date || ""))}</span></div>
    <h3><a href="${esc(v.page)}" target="_blank" rel="noopener">${esc(v.titre)}</a></h3><p>${esc(v.resume)}</p>
    <audio controls preload="none" src="${esc(v.audio)}" aria-label="Écouter : ${esc(v.titre)}"></audio>
    <div class="ep-links"><a href="${esc(v.page)}" target="_blank" rel="noopener">Écouter sur Buzzsprout ↗</a><span style="color:var(--muted)">${esc(v.producteur)} · ${esc(v.saison_episode || "")}</span></div></div></article>`;
}
ROUTES.podcast = (arg) => {
  const P = PODCAST || {}; const L = EPS();
  if (arg) {
    const e = L.find(x => x.id === arg); if (!e) return PODCAST ? notFound() : `<div class="wrap" style="padding:80px 20px">Chargement…</div>`;
    const i = L.indexOf(e), prev = L[i + 1], next = L[i - 1];
    return head(`${P.titre || "Podcast"} · épisode ${e.numero}`, e.titre, e.resume, `<a href="#podcast">Podcast sociologique</a>`) +
    `<section class="s"><div class="wrap layout-2"><article>
      <div class="card ep-player">${e.audio ? `<audio controls preload="metadata" src="${esc(e.audio)}" style="width:100%"></audio>` : ""}
        <div class="meta" style="margin-top:10px"><span class="chip">${esc(THEMES[e.theme] || "")}</span><span>${fmtDuree(e.duree_s)}</span><span>${esc(fmtDate(e.date || ""))}</span>${e.audio ? `<a href="${esc(e.audio)}" download>Télécharger le MP3</a>` : ""}<button class="btn btn-g btn-s" id="epShare">Partager</button></div></div>
      <h2 style="margin-top:32px">Transcription</h2>
      <div class="transcript">${(e.dialogue || []).map(([w, t]) => `<p><b class="spk spk-${w === "Aïcha" ? "a" : "m"}">${esc(w)}</b> ${esc(t)}</p>`).join("")}</div>
      ${(e.sources || []).length ? `<h2>Sources</h2><ul class="refs">${e.sources.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      <div class="ep-nav">${prev ? `<a class="btn btn-g btn-s" href="#podcast-${esc(prev.id)}">← ${esc(prev.titre)}</a>` : "<span></span>"}${next ? `<a class="btn btn-g btn-s" href="#podcast-${esc(next.id)}">${esc(next.titre)} →</a>` : ""}</div>
    </article><aside>
      ${(e.liens || []).length ? `<div class="card"><div class="kicker">Pour aller plus loin</div><ul style="margin:10px 0 0;padding-left:1.1em">${e.liens.map(l => `<li><a href="${esc(l.url)}">${esc(l.titre)}</a></li>`).join("")}</ul></div>` : ""}
      <div class="card" style="margin-top:20px"><div class="kicker">Réagir</div><p style="font-size:.92rem">Une nuance, un contre-argument, une donnée à ajouter ? Publiez une note ou un point de vue dans l'espace Débats.</p><a class="btn btn-o btn-s" href="#debats">Aller aux Débats</a></div>
      <div class="card" style="margin-top:20px"><p style="font-size:.85rem;color:var(--muted);margin:0">${esc(P.voix || "")}</p></div>
    </aside></div></section>`;
  }
  return head("Podcast sociologique", P.titre || "Socio-Éco, le podcast", P.sous_titre || "") +
  `<section class="s"><div class="wrap layout-2"><div>
    <p class="pod-intro">${esc(P.presentation || "")}</p>
    ${((P.invitations || []).length) ? `<h2 style="margin:6px 0 14px">Dr Fabrice TANOH au micro</h2>${P.invitations.map(invCard).join("")}<h2 style="margin:34px 0 14px">Les épisodes de Socio-Éco</h2>` : ""}
    <div class="tabs" id="epTabs"><button class="tab on" data-et="">Tous</button>${[...new Set(L.map(e => e.theme))].map(t => `<button class="tab" data-et="${esc(t)}">${esc(THEMES[t] || t)}</button>`).join("")}</div>
    <div id="epList">${L.map((e, i) => `<div class="ep-wrap" data-t="${esc(e.theme)}">${epCard(e, i === 0)}</div>`).join("") || `<div class="empty">Les premiers épisodes arrivent bientôt.</div>`}</div>
  </div><aside>
    <div class="card pod-cover"><img src="img/podcast-cover.jpg" alt="Socio-Éco, le podcast de sociologie économique" width="1400" height="1400" loading="lazy" style="width:100%;height:auto;border-radius:16px"><div class="kicker" style="margin-top:14px">Le podcast du blog</div><p style="font-size:.92rem">${L.length} épisode(s) · un nouvel épisode chaque semaine, préparé par l'agent Promotion &amp; vulgarisation et relu avant publication.</p>
      <a class="btn btn-b btn-s" href="podcast.xml" target="_blank" rel="noopener">Flux RSS du podcast</a></div>
    <div class="card" style="margin-top:20px"><div class="kicker">Proposer un épisode</div><p style="font-size:.92rem">Enseignant·e, chercheur·e ou étudiant·e : proposez un thème ou une interview autour de votre recherche. Choisissez le format « Interview thématique » dans le formulaire des Débats.</p><a class="btn btn-o btn-s" href="#debats" data-propose-ep>Proposer une interview</a></div>
    <div class="card" style="margin-top:20px"><p style="font-size:.85rem;color:var(--muted);margin:0">${esc(P.voix || "")}</p></div>
  </aside></div></section>`;
};
AFTER.podcast = (arg) => {
  $$("#epTabs [data-et]").forEach(b => b.onclick = () => { $$("#epTabs .tab").forEach(x => x.classList.toggle("on", x === b)); $$("#epList .ep-wrap").forEach(c => c.style.display = !b.dataset.et || c.dataset.t === b.dataset.et ? "" : "none"); });
  const pr = $("[data-propose-ep]"); if (pr) pr.onclick = () => setTimeout(() => { const t = $("#dbTy"); if (t) { t.value = "interview"; t.dispatchEvent(new Event("change")); } const f = $("#proposer"); if (f) f.scrollIntoView({ behavior: "smooth" }); }, 350);
  // un seul lecteur à la fois
  $$("audio").forEach(a => a.addEventListener("play", () => $$("audio").forEach(o => { if (o !== a) o.pause(); })));
  const sh = $("#epShare"); if (sh) sh.onclick = async () => { const url = location.href; try { if (navigator.share) await navigator.share({ title: document.title, url }); else { await navigator.clipboard.writeText(url); toast("Lien copié"); } } catch {} };
};
// Lien vers le podcast dans l'espace Débats et sur l'accueil
(function () {
  const deb = ROUTES.debats;
  ROUTES.debats = (arg) => { const h = deb(arg); const e = EPS()[0]; if (!e) return h;
    return h.replace("<aside>", `<aside><div class="card pod-teaser"><div class="kicker">Podcast sociologique</div><h3 style="margin:6px 0">${esc(e.titre)}</h3><p style="font-size:.9rem">${esc(e.resume)}</p>${e.audio ? `<audio controls preload="none" src="${esc(e.audio)}" style="width:100%"></audio>` : ""}<a href="#podcast" style="display:inline-block;margin-top:8px">Tous les épisodes →</a></div><div style="height:20px"></div>`); };
  const debA = AFTER.debats; AFTER.debats = (a) => { debA(a); $$("audio").forEach(x => x.addEventListener("play", () => $$("audio").forEach(o => { if (o !== x) o.pause(); }))); };
  const acc = ROUTES.accueil;
  ROUTES.accueil = (arg) => { const h = acc(arg); const INV = ((PODCAST || {}).invitations || []).slice(0, 1); const L = EPS().slice(0, 3 - INV.length); if (!L.length && !INV.length) return h;
    return h + `<section class="s"><div class="wrap"><div class="sh"><div><div class="kicker">Podcast sociologique</div><h2>Écouter la sociologie économique</h2></div><a href="#podcast">Tous les épisodes →</a></div><div class="grid g3">${INV.map(v => `<article class="card ep-inv"><div class="meta"><span class="chip o">Invité</span><span>${fmtDuree(v.duree_s)}</span></div><h3 style="font-size:1.05rem"><a href="#podcast">${esc(v.titre)}</a></h3><p style="font-size:.85rem;color:var(--muted)">${esc(v.emission)}</p><audio controls preload="none" src="${esc(v.audio)}" style="width:100%"></audio></article>`).join("")}${L.map(e => `<article class="card"><div class="meta"><span class="chip o">Épisode ${e.numero}</span><span>${fmtDuree(e.duree_s)}</span></div><h3 style="font-size:1.05rem"><a href="#podcast-${esc(e.id)}">${esc(e.titre)}</a></h3>${e.audio ? `<audio controls preload="none" src="${esc(e.audio)}" style="width:100%"></audio>` : ""}</article>`).join("")}</div></div></section>`; };
})();

/* ---------- Console : kit de promotion préparé par l'agent Promotion & vulgarisation ---------- */
(function () {
  const cons = ROUTES.console;
  ROUTES.console = () => { const h = cons(); const P = PROMO; if (!P) return h;
    const block = `<section class="s"><div class="wrap"><div class="sh"><div><div class="kicker">Agent Promotion &amp; vulgarisation</div><h2>Kit de diffusion à valider</h2></div></div>
      <div class="grid g2"><div class="card"><div class="kicker">Publications prêtes pour les réseaux</div>${(P.publications_reseaux || []).slice(-6).reverse().map(p => `<div class="post"><small class="chip">${esc(p.reseau)}</small> <small>${esc(p.statut || "")}</small><p style="margin:6px 0;white-space:pre-wrap">${esc(p.texte)}</p><button class="btn btn-g btn-s" data-copy="${esc(p.texte)}">Copier</button></div>`).join("")}</div>
      <div class="card"><div class="kicker">Institutions ciblées</div><table class="t"><thead><tr><th>Institution</th><th>Statut</th></tr></thead><tbody>${(P.cibles || []).map(c => `<tr><td>${esc(c.nom)}<br><small>${esc(c.angle || "")}</small></td><td>${esc(c.statut || "")}</td></tr>`).join("")}</tbody></table>
      <p style="font-size:.85rem;color:var(--muted)">Les brouillons d'e-mails sont déposés dans votre boîte Gmail (dossier Brouillons) ; rien n'est envoyé sans vous.</p></div></div></div></section>`;
    return h.replace(/(<\/section>)(?![\s\S]*<\/section>)/, "$1" + block); };
  const ca = AFTER.console; AFTER.console = (a) => { ca(a); $$("[data-copy]").forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copy); toast("Texte copié"); } catch {} }); };
})();

/* ---------- ACCUEIL : « Le pouls de l'économie » — indicateurs animés (agent Interface, 19/11/2026) ---------- */
(function () {
  const parseVal = v => { const m = String(v || "").match(/^(\D*?)(\d[\d\s  ]*(?:,\d+)?)(.*)$/); if (!m) return null;
    const raw = m[2].replace(/[\s  ]/g, ""); const dec = (raw.split(",")[1] || "").length;
    return { pre: m[1], num: parseFloat(raw.replace(",", ".")), dec, suf: m[3], grp: /[\s  ]/.test(m[2].trim()) }; };
  const fmtN = (n, p) => { const s = n.toFixed(p.dec).replace(".", ","); if (!p.grp) return s; const [i, d] = s.split(","); return i.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + (d ? "," + d : ""); };
  const pctOf = p => p && /%/.test(p.suf) && p.num >= 10 && p.num <= 100 ? p.num : null; // barre réservée aux parts (≥ 10 %), pas aux taux de variation
  function pulseBlock() {
    const L = ((ACTU || {}).indicateurs || []).slice(0, 10); if (!L.length) return "";
    return `<section class="s pulse" aria-labelledby="pulseH"><div class="wrap"><div class="sh"><div><div class="kicker">Données de l'actualité</div><h2 id="pulseH">Le pouls de l'économie ivoirienne</h2><p>Les indicateurs clés du bandeau d'actualités, avec leur période et leur source, mis à jour chaque jour.</p></div><a href="#observatoire">L'observatoire →</a></div>
      <div class="pulse-grid">${L.map((i, k) => { const p = parseVal(i.valeur); const pc = pctOf(p);
        return `<a class="pulse-c" href="${esc(i.url)}" rel="noopener" style="--d:${k * 70}ms" ${p ? `data-pv="${esc(i.valeur)}"` : ""}><span class="pulse-v" aria-label="${esc(i.valeur)}">${esc(i.valeur)}</span><span class="pulse-l">${esc(i.label)}</span>${pc !== null ? `<span class="pulse-bar" aria-hidden="true"><i style="--w:${Math.min(100, pc)}%"></i></span>` : ""}<small>${esc(i.periode || "")} · ${esc(i.source || "")}</small></a>`; }).join("")}</div></div></section>`;
  }
  const acc = ROUTES.accueil;
  ROUTES.accueil = (arg) => { const h = acc(arg); const b = pulseBlock(); if (!b) return h; return h.replace(/(<section class="hero[\s\S]*?<\/section>)/, "$1" + b); };
  const accA = AFTER.accueil;
  AFTER.accueil = (a) => { accA(a);
    const cards = $$(".pulse-c"); if (!cards.length) return;
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const run = c => { c.classList.add("in"); const v = c.dataset.pv; const p = v && parseVal(v); const el = c.querySelector(".pulse-v"); if (!p || reduce || !el) return;
      const t0 = performance.now(), D = 1100; const step = t => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); el.textContent = p.pre + fmtN(p.num * e, p) + p.suf; if (k < 1) requestAnimationFrame(step); else el.textContent = v; }; requestAnimationFrame(step); };
    if (reduce || !("IntersectionObserver" in window)) { cards.forEach(c => c.classList.add("in")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } }), { threshold: .3 });
    cards.forEach(c => io.observe(c));
  };
})();

/* ---------- SEO : titres de page et descriptions spécifiques à chaque contenu (Agent Interface, 22/11/2026) ---------- */
(() => {
  const BASE_PT = pageTitle;
  const md = document.querySelector('meta[name="description"]'), ogt = document.querySelector('meta[property="og:title"]'), ogd = document.querySelector('meta[property="og:description"]');
  const D0 = md ? md.content : "", OGT0 = ogt ? ogt.content : "", OGD0 = ogd ? ogd.content : "";
  const BRAND = "SOCIOLOGIE DE L'ÉCONOMIE - Blog Dr Fabrice TANOH";
  const cut = (s, n) => { s = String(s || "").replace(/\s+/g, " ").replace(/\*/g, "").trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s; };
  const byId = (L, id) => (L || []).find(x => x && (x.id === id || slug(x.id || "") === id));
  const STATIC = { medias: "Médias et vulgarisation", a: "À propos du blog", verifier: "Vérifier une attestation", attestation: "Attestation de formation", actualites: "Actualités socio-économiques de la Côte d'Ivoire", console: "Console éditoriale", glossaire: "Glossaire de sociologie économique" };
  const resolve = (b, a) => {
    if (!a) return STATIC[b] ? [STATIC[b], ""] : null;
    try {
      if (b === "cours") { const c = COURSES.find(x => x.id === a); return c && ["Cours : " + c.titre, c.accroche || c.resume]; }
      if (b === "article") { const x = byId(C.articles, a); return x && [x.titre, x.chapo]; }
      if (b === "fiche") { const x = byId(C.fiches, a); return x && ["Fiche : " + x.titre, x.resume]; }
      if (b === "cas") { const x = byId(C.etudes_cas, a); return x && ["Étude de cas : " + x.titre, x.contexte]; }
      if (b === "quiz") { const x = byId(C.quiz, a); return x && ["Quiz : " + x.titre, ""]; }
      if (b === "parcours") { const x = byId(C.parcours, a); return x && ["Parcours : " + x.titre, x.public]; }
      if (b === "podcast") { const e = ((PODCAST || {}).episodes || []).find(x => x.id === a); return e && ["Podcast Socio-Éco : " + e.titre, e.resume]; }
      if (b === "debat") { const d = (S.debats || []).find(x => x._id === a); return d && ["Débat : " + d.titre, d.chapo]; }
      if (b === "publication") { const p = (S.published || []).find(x => x._id === a); return p && [p.titre, p.resume || p.chapo]; }
    } catch (e) {}
    return null;
  };
  pageTitle = function (b, a) {
    const r = resolve(b, a); const t = r && r[0] ? cut(r[0], 70) : BASE_PT(b, a);
    const d = r && r[1] ? cut(typeof r[1] === "string" ? r[1] : "", 158) : "";
    if (md) md.content = d || D0;
    if (ogt) ogt.content = t ? t + " — " + BRAND : OGT0;
    if (ogd) ogd.content = d || OGD0;
    return t;
  };
  /* Harmonise les titres SEO hérités (« | Sociologie de l'Économie », « | Sociologie économique CI ») avec le nom du blog */
  const fixT = () => { const t = document.title, m = t.match(/^(.*?)\s*\|\s*Sociologie (de l[’']Économie|économique CI)\s*$/i);
    if (m) { const nt = !m[1] || m[1].toUpperCase().includes("BLOG DR FABRICE TANOH") ? BRAND + " — Comprendre l'économie ivoirienne par le prisme du social" : m[1] + " — " + BRAND; if (nt !== t) { document.title = nt; if (ogt) ogt.content = nt; } } };
  const te = document.querySelector("title"); if (te && "MutationObserver" in window) new MutationObserver(fixT).observe(te, { childList: true, characterData: true, subtree: true });
  fixT();
})();

/* === Agent Interface 24/11/2026 : apparition douce des cartes au défilement ===
   Les cartes, sections et figures situées sous la ligne de flottaison apparaissent en fondu
   (opacité + léger glissement) quand elles entrent à l'écran. Celles déjà visibles ne bougent pas.
   Désactivé si l'utilisateur préfère réduire les animations ou si IntersectionObserver manque.
   Filet de sécurité : tout est révélé à l'impression et après 4 s pour les éléments déjà dépassés. */
(() => {
  const main = document.getElementById("main"); if (!main) return;
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window) || !("MutationObserver" in window)) return;
  const SEL = ".card, .pub, .gal figure, .grid > article, section.blk, .stat, .kpi";
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const el = e.target; el.classList.add("rv-in"); io.unobserve(el); setTimeout(() => { el.classList.remove("rv", "rv-in"); el.style.removeProperty("--rv-d"); }, 900); } }), { rootMargin: "0px 0px -6% 0px", threshold: .08 });
  const scan = () => {
    const vh = window.innerHeight || 800; let i = 0;
    main.querySelectorAll(SEL).forEach(el => {
      if (el.dataset.rv) return; el.dataset.rv = "1";
      if (el.closest(".rv") ) return;                 /* déjà dans un bloc animé */
      const r = el.getBoundingClientRect();
      if (r.top < vh * .92 || r.height === 0) return; /* déjà visible ou masqué : pas d'animation */
      el.classList.add("rv"); el.style.setProperty("--rv-d", ((i++ % 4) * 60) + "ms"); io.observe(el);
    });
  };
  let t; new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 60); }).observe(main, { childList: true, subtree: true });
  window.addEventListener("beforeprint", () => main.querySelectorAll(".rv").forEach(el => el.classList.add("rv-in")));
  /* un élément dépassé par un saut d'ancre (ou un défilement très rapide) ne doit jamais rester invisible */
  window.addEventListener("scroll", () => { clearTimeout(scan.s); scan.s = setTimeout(() => main.querySelectorAll(".rv:not(.rv-in)").forEach(el => { if (el.getBoundingClientRect().top < (window.innerHeight || 800)) el.classList.add("rv-in"); }), 120); }, { passive: true });
  setTimeout(scan, 60);
})();

/* === Agent Interface 25/11/2026 : navigation au clavier et lecteurs d'écran ===
   1) lien d'évitement « Aller au contenu principal » (WCAG 2.4.1) ;
   2) aria-current="page" sur l'entrée de menu active (WCAG 1.3.1) ;
   3) annonce du titre de la nouvelle page aux lecteurs d'écran à chaque changement de rubrique (WCAG 4.1.3). */
(function () {
  const main = document.getElementById("main"); if (!main) return;
  /* le lien « Aller au contenu » d'index.html existait mais restait invisible au focus et, en changeant l'ancre en #main,
     renvoyait vers l'accueil : on le rend visible au clavier et on se contente de placer le focus sur le contenu */
  let s = document.querySelector('body > a[href="#main"]');
  if (!s) { s = document.createElement("a"); s.href = "#main"; document.body.insertBefore(s, document.body.firstChild); }
  s.classList.add("skip-link"); s.textContent = "Aller au contenu principal";
  s.addEventListener("click", e => { e.preventDefault(); main.focus(); main.scrollIntoView({ block: "start" }); });
  const live = document.createElement("div"); live.className = "sr-live"; live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite"); live.setAttribute("aria-atomic", "true");
  document.body.appendChild(live);
  const syncNav = () => document.querySelectorAll("#nav a").forEach(a => { if (a.classList.contains("on")) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  const nav = document.getElementById("nav");
  if (nav) new MutationObserver(syncNav).observe(nav, { attributes: true, attributeFilter: ["class"], subtree: true });
  syncNav();
  let last = "";
  const announce = () => setTimeout(() => { const t = (document.title || "").split(" — ")[0]; if (!t || t === last) return; last = t; live.textContent = ""; setTimeout(() => { live.textContent = "Page : " + t; }, 50); }, 120);
  window.addEventListener("hashchange", () => { if (location.hash !== "#main") announce(); });
  last = (document.title || "").split(" — ")[0];
})();

/* ---------- ACCUEIL : « Tendances longues » — mini-courbes animées tirées de data/observatoire.json (Agent Interface, 27/11/2026) ---------- */
(function () {
  const IDS = ["pib-croissance", "inflation-ipc", "inclusion-financiere", "chomage-bit"];
  const nf = (v, d) => Number(v).toFixed(d).replace(".", ",");
  const SHORT = { "inflation-ipc": "Inflation (moyenne annuelle)", "inclusion-financiere": "Adultes ayant un compte (banque ou mobile)" };
  function spark(pts, W, H) {
    const xs = pts.map(p => p.annee), ys = pts.map(p => p.valeur);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(0, ...ys), y1 = Math.max(...ys) || 1;
    const X = a => 6 + (W - 12) * (x1 === x0 ? .5 : (a - x0) / (x1 - x0)), Y = v => H - 6 - (H - 14) * ((v - y0) / (y1 - y0 || 1));
    const d = pts.map((p, i) => (i ? "L" : "M") + X(p.annee).toFixed(1) + " " + Y(p.valeur).toFixed(1)).join(" ");
    const last = pts[pts.length - 1];
    return { d, area: d + ` L${X(last.annee).toFixed(1)} ${H - 6} L${X(pts[0].annee).toFixed(1)} ${H - 6} Z`, cx: X(last.annee), cy: Y(last.valeur) };
  }
  function trendBlock() {
    const S = ((OBS || {}).series || []).filter(s => IDS.includes(s.id)).sort((a, b) => IDS.indexOf(a.id) - IDS.indexOf(b.id));
    if (!S.length) return "";
    const W = 260, H = 70;
    const cards = S.map((s, k) => {
      const pts = (s.points || []).filter(p => p.valeur !== null && p.valeur !== undefined && isFinite(p.valeur));
      if (pts.length < 2) return "";
      const dec = pts.some(p => Math.abs(p.valeur) < 10 && p.valeur % 1) ? 1 : 0;
      const f = pts[0], l = pts[pts.length - 1], g = spark(pts, W, H);
      const u = /%/.test(s.unite) ? " %" : "";
      const diff = l.valeur - f.valeur, arrow = diff > 0 ? "▲" : diff < 0 ? "▼" : "■";
      const lab = `${s.titre} : ${nf(f.valeur, dec)}${u} en ${f.annee}, ${nf(l.valeur, dec)}${u} en ${l.annee}`;
      return `<a class="trend-c" href="#observatoire" style="--d:${k * 90}ms" aria-label="${esc(lab)}. Voir l'observatoire">
        <span class="trend-h"><b>${esc(SHORT[s.id] || s.titre)}</b><small>${esc(s.unite)}</small></span>
        <span class="trend-v">${nf(l.valeur, dec)}${u}<small>${l.annee}</small></span>
        <svg class="trend-s" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="ar" d="${g.area}"/><path class="ln" d="${g.d}" pathLength="1"/><circle cx="${g.cx.toFixed(1)}" cy="${g.cy.toFixed(1)}" r="3.6"/></svg>
        <span class="trend-f"><span>${f.annee} : ${nf(f.valeur, dec)}${u}</span><span class="trend-a ${diff > 0 ? "up" : diff < 0 ? "dn" : ""}">${arrow} ${nf(Math.abs(diff), dec)} pt${u ? "" : ""}</span></span>
      </a>`;
    }).join("");
    if (!cards.trim()) return "";
    return `<section class="s trend" aria-labelledby="trendH"><div class="wrap"><div class="sh"><div><div class="kicker">Séries longues de l'observatoire</div><h2 id="trendH">Tendances longues de l'économie ivoirienne</h2><p>Croissance, prix, inclusion financière et chômage sur la durée, d'après les séries sourcées de l'observatoire (FMI, Banque mondiale).</p></div><a href="#observatoire">Toutes les séries →</a></div><div class="trend-grid">${cards}</div><p class="trend-n">Source : séries de l'observatoire du blog${(OBS || {}).maj ? ", mises à jour le " + esc(String(OBS.maj).split("-").reverse().join("/")) : ""}. Écarts en points de pourcentage entre la première et la dernière année.</p></div></section>`;
  }
  const acc = ROUTES.accueil;
  ROUTES.accueil = (arg) => { const h = acc(arg); const b = trendBlock(); if (!b) return h;
    if (/<section class="s pulse/.test(h)) return h.replace(/(<section class="s pulse[\s\S]*?<\/section>)/, "$1" + b);
    return h.replace(/(<section class="hero[\s\S]*?<\/section>)/, "$1" + b); };
  const accA = AFTER.accueil;
  AFTER.accueil = (a) => { accA(a);
    const cards = $$(".trend-c"); if (!cards.length) return;
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) { cards.forEach(c => c.classList.add("in")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .25 });
    cards.forEach(c => io.observe(c));
  };
})();

/* ---------- Agent Interface 29/11/2026 : visionneuse de la galerie accessible au clavier ---------- */
(function () {
  const old = AFTER.auteur;
  AFTER.auteur = (a) => { old(a);
    const lb = $("#lb"), im = $("#lbImg"), cap = $("#lbCap"), x = $("#lbX"); if (!lb || !im || typeof PHOTOS === "undefined" || !PHOTOS.length) return;
    lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", "Visionneuse de photos");
    if (cap) { cap.id = "lbCap"; lb.setAttribute("aria-describedby", "lbCap"); }
    let cur = 0, back = null;
    const nav = document.createElement("div"); nav.className = "lb-nav";
    nav.innerHTML = `<button class="ib lb-p" type="button" aria-label="Photo précédente">‹</button><span class="lb-n" aria-live="polite"></span><button class="ib lb-s" type="button" aria-label="Photo suivante">›</button>`;
    lb.appendChild(nav);
    const show = i => { cur = (i + PHOTOS.length) % PHOTOS.length; const p = PHOTOS[cur], th = p.f.replace("img/", "img/thumbs/");
      im.classList.add("lb-ld"); im.src = th; im.dataset.want = p.f; const hd = new Image(); hd.onload = () => { if (im.dataset.want === p.f) { im.src = p.f; im.classList.remove("lb-ld"); } }; hd.onerror = () => { if (im.dataset.want === p.f) im.classList.remove("lb-ld"); }; hd.src = p.f;
      im.alt = p.c; if (cap) cap.textContent = p.c; nav.querySelector(".lb-n").textContent = `${cur + 1} / ${PHOTOS.length}`; };
    const close = () => { lb.hidden = true; document.body.classList.remove("lb-open"); if (back && back.focus) back.focus(); };
    $$("[data-g]").forEach(b => b.onclick = () => { back = b; show(+b.dataset.g); lb.hidden = false; document.body.classList.add("lb-open"); setTimeout(() => x && x.focus(), 0); });
    nav.querySelector(".lb-p").onclick = e => { e.stopPropagation(); show(cur - 1); };
    nav.querySelector(".lb-s").onclick = e => { e.stopPropagation(); show(cur + 1); };
    lb.onclick = e => { if (e.target === lb || e.target === x) close(); };
    lb.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "ArrowLeft") show(cur - 1);
      else if (e.key === "ArrowRight") show(cur + 1);
      else if (e.key === "Tab") { const f = [x, ...nav.querySelectorAll("button")].filter(Boolean); const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    });
    let sx = null; lb.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); }, { passive: true });
  };
})();

/* ---------- Agent Interface 30/11/2026 : barre de progression de lecture + bouton « Retour en haut » ----------
   Barre fine en haut de l'écran (orange ivoirien) qui indique l'avancement dans la page ; bouton rond en bas à gauche,
   visible après un écran et demi de défilement. Le bouton remet le focus sur le contenu principal (#main).
   Défilement instantané si l'utilisateur préfère réduire les animations. */
(() => {
  if (document.getElementById("rdBar")) return;
  const bar = document.createElement("div");
  bar.id = "rdBar"; bar.className = "rd-bar"; bar.setAttribute("aria-hidden", "true");
  bar.innerHTML = '<span class="rd-fill"></span>';
  const up = document.createElement("button");
  up.type = "button"; up.id = "toTop"; up.className = "to-top"; up.hidden = true;
  up.setAttribute("aria-label", "Retour en haut de la page"); up.title = "Retour en haut";
  up.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  document.body.appendChild(bar); document.body.appendChild(up);
  const fill = bar.firstChild;
  const reduce = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let tick = false;
  const upd = () => {
    tick = false;
    const de = document.documentElement, max = Math.max(1, de.scrollHeight - innerHeight), y = scrollY || de.scrollTop || 0;
    fill.style.transform = `scaleX(${Math.min(1, Math.max(0, y / max)).toFixed(4)})`;
    bar.classList.toggle("on", de.scrollHeight > innerHeight * 1.6);
    const show = y > innerHeight * 1.5; if (up.hidden === show) up.hidden = !show;
  };
  const req = () => { if (!tick) { tick = true; requestAnimationFrame(upd); } };
  addEventListener("scroll", req, { passive: true }); addEventListener("resize", req);
  addEventListener("hashchange", () => setTimeout(req, 60));
  if ("ResizeObserver" in window) { try { new ResizeObserver(req).observe(document.body); } catch (e) {} }
  up.addEventListener("click", () => {
    scrollTo({ top: 0, behavior: reduce() ? "auto" : "smooth" });
    const m = document.getElementById("main"); if (m) m.focus({ preventScroll: true });
  });
  req();
})();

/* ---------- ACCUEIL : « L'actualité en thèmes » — barres animées tirées de data/actualites.json (Agent Interface, 01/12/2026) ----------
   Compte les brèves du bandeau (90 derniers jours) par thème ; chaque barre se déplie (<details>) pour lister les brèves et leurs sources.
   Placée après « Tendances longues » (ou « Le pouls »). Animation des barres à l'apparition, désactivée si l'utilisateur réduit les animations. */
(function () {
  const LAB = { politiques: "Politiques publiques", agriculture: "Agriculture et filières", genre: "Genre", numerique: "Numérique", finance: "Finance et inclusion", emploi: "Emploi", entrepreneuriat: "Entrepreneuriat", "programmes sociaux": "Programmes sociaux", regional: "Intégration régionale", industrie: "Industrie", foncier: "Foncier", informel: "Économie informelle", education: "Éducation et formation", prix: "Prix", sante: "Santé" };
  const lab = t => LAB[t] || (t ? t.charAt(0).toUpperCase() + t.slice(1) : "Divers");
  const fdate = d => String(d || "").split("-").reverse().join("/");
  function themeBlock() {
    const all = ((ACTU || {}).items || []); if (!all.length) return "";
    const lim = Date.now() - 90 * 864e5;
    const items = all.filter(i => { const t = Date.parse(i.date); return !isNaN(t) && t >= lim; });
    if (items.length < 3) return "";
    const G = {}; items.forEach(i => { const k = String(i.theme || "divers").toLowerCase(); (G[k] = G[k] || []).push(i); });
    const rows = Object.entries(G).sort((a, b) => b[1].length - a[1].length || lab(a[0]).localeCompare(lab(b[0]), "fr"));
    const max = rows[0][1].length;
    const html = rows.map(([k, L], n) => {
      L.sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const pct = Math.round(100 * L.length / items.length);
      return `<details class="th-r" style="--d:${n * 60}ms"><summary><span class="th-l">${esc(lab(k))}</span><span class="th-b" aria-hidden="true"><i style="--w:${(100 * L.length / max).toFixed(1)}%"></i></span><span class="th-n">${L.length}<small> brève${L.length > 1 ? "s" : ""} · ${pct} %</small></span></summary>
        <ul>${L.map(i => `<li><time datetime="${esc(i.date)}">${esc(fdate(i.date))}</time> <a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.titre)}</a> <small>(${esc(i.source || "")})</small></li>`).join("")}</ul></details>`;
    }).join("");
    const d0 = items.map(i => i.date).sort()[0], d1 = items.map(i => i.date).sort().slice(-1)[0];
    return `<section class="s themes" aria-labelledby="thH"><div class="wrap"><div class="sh"><div><div class="kicker">Lecture sociologique de l'actualité</div><h2 id="thH">L'actualité en thèmes</h2><p>De quoi parle l'actualité économique ivoirienne ? Répartition des ${items.length} brèves du bandeau par thème, du ${esc(fdate(d0))} au ${esc(fdate(d1))}. Touchez un thème pour lire les brèves et leurs sources.</p></div><a href="#observatoire">L'observatoire →</a></div>
      <div class="th-list">${html}</div><p class="th-note">Source : brèves du bandeau d'actualités, rédigées à partir de sources publiques citées (AIP, KOACI, APA…), mises à jour chaque jour. Un thème très présent indique l'agenda médiatique et institutionnel, pas forcément l'importance sociale d'un enjeu.</p></div></section>`;
  }
  const acc = ROUTES.accueil;
  ROUTES.accueil = (arg) => { const h = acc(arg); let b = ""; try { b = themeBlock(); } catch (e) { b = ""; } if (!b) return h;
    for (const re of [/(<section class="s trend[\s\S]*?<\/section>)/, /(<section class="s pulse[\s\S]*?<\/section>)/, /(<section class="hero[\s\S]*?<\/section>)/]) if (re.test(h)) return h.replace(re, "$1" + b);
    return h + b; };
  const accA = AFTER.accueil;
  AFTER.accueil = (a) => { accA(a);
    const box = $(".th-list"); if (!box) return;
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) { box.classList.add("in"); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { box.classList.add("in"); io.disconnect(); } }), { threshold: .2 });
    io.observe(box);
  };
})();

/* ===== Agent Interface 02/12/2026 — accessibilité des formulaires et repères =====
   1) Chaque liste déroulante ou champ de filtre sans étiquette reçoit un nom accessible
      (« Filtrer par … »), lu par les lecteurs d'écran (WCAG 4.1.2, règle axe select-name).
   2) Le bandeau d'actualités devient une région nommée (repère de page, règle axe region).
   3) Les liens placés dans un paragraphe sont soulignés (CSS) pour ne pas dépendre de la seule couleur. */
(function () {
  const NAMES = { puT: "Filtrer les publications par type", puQ: "Rechercher dans les publications",
    cNiv: "Filtrer les cours par niveau", cPar: "Filtrer les cours par thème",
    rT: "Filtrer les articles par thème", rR: "Filtrer les articles par région", rL: "Filtrer les articles par langue",
    rA: "Filtrer les articles par année", rY: "Filtrer les articles par année", rD: "Filtrer les articles par type de document" };
  const named = el => el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.closest("label") || (el.id && document.querySelector('label[for="' + CSS.escape(el.id) + '"]'));
  function label(root) {
    (root || document).querySelectorAll("select, input:not([type=hidden]):not([type=submit]):not([type=button]), textarea").forEach(el => {
      if (named(el)) return;
      let n = NAMES[el.id];
      if (!n && el.tagName === "SELECT") { const o = el.options[0]; const t = o ? o.textContent.trim().replace(/^(tous|toutes)\s+(les\s+)?/i, "") : ""; n = t ? "Filtrer : " + t : "Filtrer la liste"; }
      if (!n) n = el.getAttribute("placeholder") || el.getAttribute("title") || "";
      if (n) el.setAttribute("aria-label", n);
    });
  }
  function ticker() { const t = document.getElementById("ticker"); if (t && !t.getAttribute("role")) t.setAttribute("role", "region"); }
  function run() { try { ticker(); label(document.getElementById("main")); label(document.querySelector(".cb")); label(document.getElementById("so")); } catch (e) {} }
  run();
  const main = document.getElementById("main");
  if (main && "MutationObserver" in window) { let t; new MutationObserver(() => { clearTimeout(t); t = setTimeout(run, 80); }).observe(main, { childList: true, subtree: true }); }
  window.addEventListener("hashchange", () => setTimeout(run, 150));
})();

/* ===== Agent Interface 03/12/2026 — maillage interne : « Pour aller plus loin » sous chaque cours =====
   Référencement (liens internes) et navigation : sous chaque page de cours (#cours-<id>), un bloc relie
   1) les autres cours du même thème, 2) les articles de fond du blog sur ce thème, 3) les concepts du glossaire
   cités dans le cours, 4) les 3 articles scientifiques les plus récents du thème, avec un lien vers le catalogue filtré
   (#recherche-<thème>). Liens internes visibles par les robots et les lecteurs ; aucun fichier de données modifié. */
(function () {
  const lab = k => (typeof THEMES !== "undefined" && THEMES[k]) || k || "";
  function moreBlock(code) {
    const c = (COURSES || []).find(x => x.id === code); if (!c) return "";
    const th = c.theme_site || "", L = lab(th);
    const others = (COURSES || []).filter(x => x.id !== c.id && x.theme_site === th).slice(0, 3);
    const stem = th === "numerique" ? "digital" : fold(th).slice(0, 6);
    const arts = ((C || {}).articles || []).filter(a => th && (fold(a.theme) === fold(L) || fold(a.theme).includes(stem) || (th === "numerique" && fold(a.theme).includes("numerique")))).slice(0, 3);
    const txt = fold([c.titre, c.resume, c.accroche, ...(c.objectifs || []), ...((c.synthese || {}).points || []), ...(c.slides || []).map(s => [s.titre, s.definition, s.contexte, ...(s.points || [])].join(" "))].join(" "));
    const concepts = ((C || {}).glossaire || []).filter(g => { const t = fold(g.terme).replace(/\s*\(.*\)$/, "").trim(); return t.length > 3 && txt.includes(t); }).slice(0, 8);
    const R = ((RECH || {}).articles || []).filter(a => a.theme === th);
    const recent = R.slice().sort((a, b) => String(b.annee || "").localeCompare(String(a.annee || ""))).slice(0, 3);
    if (!others.length && !arts.length && !concepts.length && !recent.length) return "";
    const col = (t, body) => `<div class="pm-c"><h3>${t}</h3>${body}</div>`;
    let h = "";
    if (others.length) h += col("Autres cours sur ce thème", `<ul>${others.map(x => `<li><a href="#cours-${esc(x.id)}">${esc(x.titre)}</a> <small>${esc(x.niveau || "")}</small></li>`).join("")}</ul>`);
    if (arts.length) h += col("Articles de fond du blog", `<ul>${arts.map(a => `<li><a href="#article-${slug(a.id)}">${esc(a.titre)}</a> <small>${esc(a.temps_lecture || "")}</small></li>`).join("")}</ul>`);
    if (concepts.length) h += col("Concepts clés du cours", `<p class="pm-tags">${concepts.map(g => `<a class="chip" href="#savoirs-glossaire" title="${esc(String(g.definition || "").slice(0, 140))}">${esc(g.terme)}</a>`).join(" ")}</p><a class="pm-all" href="#savoirs-glossaire">Tout le glossaire →</a>`);
    if (recent.length) h += col("Recherche en libre accès", `<ul>${recent.map(a => `<li><a href="${esc(a.url || ("https://doi.org/" + a.doi))}" target="_blank" rel="noopener">${esc(a.titre)}</a> <small>${esc(a.revue || "")}${a.annee ? ", " + esc(a.annee) : ""}</small></li>`).join("")}</ul><a class="pm-all" href="#recherche-${esc(th)}">Les ${R.length} articles « ${esc(L)} » →</a>`);
    return `<section class="s pm" aria-labelledby="pmH"><div class="wrap"><div class="kicker">Pour aller plus loin</div><h2 id="pmH">Prolonger le cours « ${esc(c.titre)} »</h2><div class="pm-g">${h}</div></div></section>`;
  }
  const old = ROUTES.cours;
  ROUTES.cours = (code) => { const h = old(code); if (!code) return h; let b = ""; try { b = moreBlock(code); } catch (e) { b = ""; } return b ? h + b : h; };
})();

/* ===== Agent Interface 04/12/2026 — page « Actualités socio-économiques » (#actualites) =====
   Page complète et lisible du bandeau : indicateurs clés sourcés, filtres par thème (boutons aria-pressed),
   brèves groupées par jour avec leur source. Le libellé « Actualités » du bandeau et la section
   « L'actualité en thèmes » de l'accueil mènent désormais à cette page (maillage interne). */
(function () {
  const LAB = { politiques: "Politiques publiques", agriculture: "Agriculture et filières", genre: "Genre", numerique: "Numérique", finance: "Finance et inclusion", emploi: "Emploi", entrepreneuriat: "Entrepreneuriat", "programmes sociaux": "Programmes sociaux", regional: "Intégration régionale", industrie: "Industrie", foncier: "Foncier", informel: "Économie informelle", education: "Éducation et formation", prix: "Prix", sante: "Santé" };
  const lab = t => LAB[t] || (t ? t.charAt(0).toUpperCase() + t.slice(1) : "Divers");
  const key = t => String(t || "divers").toLowerCase();
  const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const longDate = d => { const x = new Date(d + "T12:00:00Z"); return isNaN(x) ? d : `${JOURS[x.getUTCDay()]} ${x.getUTCDate() === 1 ? "1er" : x.getUTCDate()} ${MOIS[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
  const DESC = "Actualités économiques et sociales de la Côte d'Ivoire et de l'UEMOA, résumées et sourcées chaque jour : prix, emploi, agriculture, finance, politiques publiques, et indicateurs clés.";

  ROUTES.actualites = () => {
    const A = ACTU || {}; const items = (A.items || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const inds = A.indicateurs || [];
    const crumb = `<a href="#accueil">Accueil</a> › Actualités`;
    if (!items.length && !inds.length) return head("Veille quotidienne", "Actualités socio-économiques", "Les actualités sont momentanément indisponibles. Revenez dans quelques instants.", crumb);
    const C2 = {}; items.forEach(i => { const k = key(i.theme); C2[k] = (C2[k] || 0) + 1; });
    const themes = Object.entries(C2).sort((a, b) => b[1] - a[1] || lab(a[0]).localeCompare(lab(b[0]), "fr"));
    const byDay = []; items.forEach(i => { const g = byDay[byDay.length - 1]; if (g && g.d === i.date) g.L.push(i); else byDay.push({ d: i.date, L: [i] }); });
    const maj = A.maj ? `Mise à jour le ${esc(fmtDate(String(A.maj).slice(0, 10)))}${String(A.maj).length > 15 ? " à " + esc(String(A.maj).slice(11, 16)) + " UTC" : ""}` : "";
    const indH = inds.length ? `<section class="s ac-ind" aria-labelledby="acIH"><div class="wrap"><div class="sh"><div><div class="kicker">Repères chiffrés</div><h2 id="acIH">Indicateurs clés</h2><p>La dernière valeur publiée pour chaque indicateur, avec sa période et sa source.</p></div><a href="#observatoire">L'observatoire →</a></div>
      <ul class="ac-ig">${inds.map((i, n) => `<li class="ac-ic" style="--d:${n * 50}ms"><b class="ac-v">${esc(i.valeur)}</b><span class="ac-lb">${esc(i.label)}</span><small>${esc(i.periode || "")}${i.url ? ` · <a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.source || "Source")}</a>` : (i.source ? " · " + esc(i.source) : "")}</small></li>`).join("")}</ul></div></section>` : "";
    const listH = items.length ? `<section class="s ac-news" aria-labelledby="acNH"><div class="wrap"><div class="sh"><div><div class="kicker">Brèves sourcées</div><h2 id="acNH">Les ${items.length} dernières actualités</h2><p>Chaque brève résume une source publique consultée (le lien ouvre l'article d'origine). ${maj}.</p></div></div>
      <div class="ac-f" role="group" aria-label="Filtrer les actualités par thème"><button type="button" class="ac-b" data-t="" aria-pressed="true">Tous <small>${items.length}</small></button>${themes.map(([k, n]) => `<button type="button" class="ac-b" data-t="${esc(k)}" aria-pressed="false">${esc(lab(k))} <small>${n}</small></button>`).join("")}</div>
      <p class="ac-st sr-live" id="acSt" aria-live="polite"></p>
      ${byDay.map(g => `<div class="ac-day"><h3><time datetime="${esc(g.d)}">${esc(longDate(g.d))}</time></h3><ul>${g.L.map(i => `<li class="ac-it" data-t="${esc(key(i.theme))}"><span class="chip">${esc(lab(key(i.theme)))}</span><a class="ac-t" href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.titre)}</a><p>${esc(i.texte)}</p><small>Source : ${esc(i.source || "")}</small></li>`).join("")}</ul></div>`).join("")}
      <p class="th-note">Brèves rédigées à partir de sources publiques (AIP, KOACI, BCEAO, PNUD…), reformulées sans parti pris politique ; les brèves de plus de 90 jours sont retirées. Pour une lecture sociologique de cet agenda, voir <a href="#accueil">« L'actualité en thèmes » sur l'accueil</a> et les <a href="#cours">cours</a>.</p></div></section>` : "";
    return head("Veille quotidienne", "Actualités socio-économiques de la Côte d'Ivoire", "Économie, travail, agriculture, finance et politiques publiques : l'essentiel du jour, résumé et sourcé.", crumb) + indH + listH;
  };

  const prevA = AFTER.actualites;
  AFTER.actualites = (a) => { if (prevA) prevA(a);
    const md = document.querySelector('meta[name="description"]'); if (md) md.content = DESC;
    const btns = $$(".ac-b"), st = $("#acSt");
    btns.forEach(b => b.addEventListener("click", () => {
      const t = b.dataset.t; btns.forEach(x => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
      let n = 0; $$(".ac-it").forEach(li => { const on = !t || li.dataset.t === t; li.hidden = !on; if (on) n++; });
      $$(".ac-day").forEach(d => { d.hidden = !d.querySelector(".ac-it:not([hidden])"); });
      if (st) st.textContent = n + " actualité" + (n > 1 ? "s" : "") + (t ? " sur le thème « " + lab(t) + " »" : "") + " affichée" + (n > 1 ? "s" : "") + ".";
    }));
    const g = $(".ac-ig"); if (!g) return;
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) { g.classList.add("in"); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { g.classList.add("in"); io.disconnect(); } }), { threshold: .15 });
    io.observe(g);
  };

  /* Accueil : la section « L'actualité en thèmes » renvoie vers la page complète */
  const acc = ROUTES.accueil;
  ROUTES.accueil = (arg) => { const h = acc(arg); return h.replace(/(<section class="s themes"[\s\S]*?)<a href="#observatoire">L'observatoire →<\/a>/, '$1<a href="#actualites">Toutes les actualités →</a>'); };

  /* Bandeau : le libellé « Actualités » devient un lien vers la page */
  function linkLabel() { const l = $("#ticker .tk-l"); if (!l || l.querySelector("a")) return;
    l.innerHTML = `<a href="#actualites" class="tk-la" title="Voir toutes les actualités et les indicateurs">Actualités</a>`; }
  linkLabel(); const rt = renderTicker; renderTicker = function () { rt.apply(this, arguments); linkLabel(); };
})();

/* ===== Agent Interface 05/12/2026 — performance des images : vignettes WebP (galerie #auteur, portrait de l'accueil) =====
   Les vignettes JPEG (≈ 1,3 Mo pour la galerie) sont doublées de versions WebP 480 px et 900 px (≈ 40 % plus légères).
   Le navigateur choisit la WebP via <picture> ; les JPEG restent en repli. Les images HD de la visionneuse ne changent pas. */
(function () {
  const W = { "detente": 676, "distinction": 676, "poster-2019-pauvrete-portrait": 675, "srcd-2019-sponsors": 675, "portrait-toge": 840 };
  const RX = /<img src="img\/thumbs\/([a-z0-9-]+)\.jpg"([^>]*?)>/g;
  function webp(html, scope) {
    return html.replace(scope, block => block.replace(RX, (m, n, rest) => {
      const sz = (rest.match(/sizes="([^"]*)"/) || [])[1] || "100vw";
      const w9 = W[n] || 900;
      return `<picture class="pic-w"><source type="image/webp" srcset="img/thumbs/webp/${n}-480.webp 480w, img/thumbs/webp/${n}-900.webp ${w9}w" sizes="${sz}">${m}</picture>`;
    }));
  }
  const au = ROUTES.auteur;
  ROUTES.auteur = (arg) => webp(au(arg), /<div class="gallery">[\s\S]*?<\/div><\/div><\/section>/);
  const ac = ROUTES.accueil;
  ROUTES.accueil = (arg) => webp(ac(arg), /<figure class="hero-portrait">[\s\S]*?<\/figure>/);
})();

/* ---------- ACCUEIL : « Inégalités entre districts » — barres classées animées tirées de data/observatoire.json (Agent Interface, 06/12/2026) ----------
   Compare les 14 districts sur quatre indicateurs de l'EDS-CI 2021 (électricité, alphabétisation des femmes,
   accouchements en établissement de santé, part de la population du quintile le plus aisé), à la vraie échelle 0-100 %,
   avec la moyenne nationale en repère et l'écart entre le premier et le dernier district.
   Boutons à bascule (aria-pressed) ; barres animées à l'apparition et au changement d'indicateur, sans animation si l'utilisateur la réduit. */
(function () {
  const PICK = [["lectricit", "Électricité"], ["Femmes de 15-49 ans alphab", "Femmes alphabétisées"], ["Accouchements", "Accouchements assistés"], ["20 % de m", "Ménages les plus aisés"]];
  const nf = v => String(Math.round(v * 10) / 10).replace(".", ",");
  function inds() {
    const L = (((OBS || {}).districts || {}).autres_indicateurs || []);
    return PICK.map(([k, short]) => { const I = L.find(x => String(x.indicateur || "").includes(k)); return I && I.valeurs && Object.keys(I.valeurs).length >= 10 ? Object.assign({ short }, I) : null; }).filter(Boolean);
  }
  function rows(I) {
    const E = Object.entries(I.valeurs).filter(([, v]) => typeof v === "number").sort((a, b) => b[1] - a[1]);
    const m = /Moyenne nationale\s*:\s*([\d]+(?:[,.]\d+)?)/.exec(I.note || ""); const avg = m ? parseFloat(m[1].replace(",", ".")) : null;
    const hi = E[0], lo = E[E.length - 1];
    const bars = E.map(([n, v], k) => `<li class="ds-r${k === 0 ? " hi" : ""}${k === E.length - 1 ? " lo" : ""}" style="--d:${k * 45}ms"><span class="ds-l">${esc(n)}</span><span class="ds-b" aria-hidden="true"><i style="--w:${Math.max(0, Math.min(100, v)).toFixed(1)}%"></i>${avg != null ? `<em style="left:${avg}%"></em>` : ""}</span><span class="ds-v">${nf(v)} %</span></li>`).join("");
    const head = `<p class="ds-k"><b>${esc(I.indicateur)}</b> (${esc(I.unite || "%")}, ${esc(I.annee || "")}). ${avg != null ? `Moyenne nationale : <b>${nf(avg)} %</b> (trait vertical). ` : ""}Écart de <b>${nf(hi[1] - lo[1])} points</b> entre ${esc(hi[0])} (${nf(hi[1])} %) et ${esc(lo[0])} (${nf(lo[1])} %).</p>`;
    return head + `<ol class="ds-list" aria-label="${esc(I.short)} : districts classés du plus élevé au plus faible">${bars}</ol><p class="ds-src">Source : <a href="${esc(I.url || "#observatoire")}" target="_blank" rel="noopener">${esc(I.source || "")}</a>. ${esc(I.note || "")}</p>`;
  }
  function block() {
    const L = inds(); if (L.length < 2) return "";
    return `<section class="s dist" aria-labelledby="dsH"><div class="wrap"><div class="sh"><div><div class="kicker">Lecture territoriale des inégalités</div><h2 id="dsH">Inégalités entre districts</h2><p>Accès à l'électricité, alphabétisation, santé, niveau de vie : la Côte d'Ivoire ne vit pas au même rythme partout. Les 14 districts classés d'après l'Enquête démographique et de santé 2021.</p></div><a href="#observatoire">La carte interactive →</a></div>
      <div class="ds-tabs" role="group" aria-label="Choisir l'indicateur">${L.map((I, k) => `<button type="button" class="ds-t" data-k="${k}" aria-pressed="${k === 0}">${esc(I.short)}</button>`).join("")}</div>
      <div class="ds-box" id="dsBox" aria-live="polite">${rows(L[0])}</div></div></section>`;
  }
  const acc = ROUTES.accueil;
  ROUTES.accueil = (arg) => { const h = acc(arg); let b = ""; try { b = block(); } catch (e) { b = ""; } if (!b) return h;
    for (const re of [/(<section class="s themes[\s\S]*?<\/section>)/, /(<section class="s trend[\s\S]*?<\/section>)/, /(<section class="s pulse[\s\S]*?<\/section>)/]) if (re.test(h)) return h.replace(re, "$1" + b);
    return h + b; };
  const accA = AFTER.accueil;
  AFTER.accueil = (a) => { accA(a);
    const box = document.getElementById("dsBox"); if (!box) return;
    const L = inds(); const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const play = () => { const ol = box.querySelector(".ds-list"); if (!ol) return; if (reduce) { ol.classList.add("in"); return; } requestAnimationFrame(() => requestAnimationFrame(() => ol.classList.add("in"))); };
    document.querySelectorAll(".ds-t").forEach(bt => bt.addEventListener("click", () => {
      const k = +bt.dataset.k; if (!L[k]) return;
      document.querySelectorAll(".ds-t").forEach(x => x.setAttribute("aria-pressed", String(x === bt)));
      box.innerHTML = rows(L[k]); play();
    }));
    if (reduce || !("IntersectionObserver" in window)) { play(); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { play(); io.disconnect(); } }), { threshold: .15 });
    io.observe(box);
  };
})();

/* ===== Agent Interface 07/12/2026 — liens de téléchargement : source affichée + avis HAL (vérification anti-robot) =====
   Sur #recherche, #publications et #bibliotheque, chaque bouton « Télécharger le PDF » / « Lire / télécharger »
   affiche l'hébergeur (HAL, OpenEdition, AJOL…), reçoit un libellé accessible complet (« site externe »),
   et, si des documents sont hébergés sur HAL, un avis explique qu'une courte vérification automatique
   peut précéder le téléchargement (point d'attention du rapport du Superviseur du 06/12/2026). */
(() => {
  const NAMES = [[/(^|\.)hal\.science$|archives-ouvertes\.fr$/, "HAL"], [/openedition\.org$/, "OpenEdition"], [/ajol\.info$/, "AJOL"], [/persee\.fr$/, "Persée"], [/cairn\.info$/, "Cairn"], [/ncbi\.nlm\.nih\.gov$|europepmc\.org$/, "PMC"], [/zenodo\.org$/, "Zenodo"], [/osf\.io$/, "OSF"], [/springer\.com$/, "Springer"], [/codesria\.org$/, "CODESRIA"], [/doi\.org$/, "DOI"], [/scholar\.google/, "Google Scholar"], [/researchgate\.net$/, "ResearchGate"]];
  const host = u => { try { return new URL(u, location.href).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
  const nameOf = h => { const m = NAMES.find(([r]) => r.test(h)); return m ? m[1] : h.replace(/^(journals|revues?)\./, ""); };
  const isHal = h => /(^|\.)hal\.science$|archives-ouvertes\.fr$/.test(h);
  function deco(root) {
    if (!root) return 0; let hal = 0;
    root.querySelectorAll("a.btn-b[href]").forEach(a => {
      if (a.dataset.src) { if (a.dataset.src === "HAL") hal++; return; }
      const t = a.textContent; if (!/pdf|télécharg|lire/i.test(t)) return;
      const h = host(a.href); if (!h || h === location.hostname) return;
      const nm = nameOf(h); a.dataset.src = nm;
      const label = t.replace(/[↓↗]/g, "").trim();
      a.setAttribute("aria-label", `${label} — ${nm} (site externe)`);
      if (/pdf/i.test(t)) a.setAttribute("type", "application/pdf");
      const s = document.createElement("span"); s.className = "pdf-src"; s.setAttribute("aria-hidden", "true"); s.textContent = nm; a.appendChild(s);
      if (isHal(h)) { hal++; a.title = "HAL peut afficher une courte vérification automatique avant d'ouvrir le document."; }
    });
    return hal;
  }
  function notice(list, n) {
    if (!list || !n || document.getElementById("halNote")) return;
    const p = document.createElement("p"); p.id = "halNote"; p.className = "notice i hal-note"; p.setAttribute("role", "note");
    p.innerHTML = `<b>Bon à savoir —</b> certains PDF sont hébergés sur l'archive ouverte <b>HAL</b>, qui peut afficher une courte vérification automatique (quelques secondes) avant le téléchargement. Patientez : le document s'ouvre ensuite normalement.`;
    list.parentNode.insertBefore(p, list);
  }
  for (const page of ["recherche", "publications", "bibliotheque"]) {
    const prev = AFTER[page]; if (typeof prev !== "function") continue;
    AFTER[page] = (...args) => { const r = prev(...args); try { const main = document.getElementById("main"); const n = deco(main); const list = document.getElementById("rList") || document.getElementById("puList"); notice(list, n);
      const more = document.getElementById("rMore"); if (more && !more.dataset.srcWired) { more.dataset.srcWired = "1"; more.addEventListener("click", () => deco(main)); } } catch (e) {} return r; };
  }
})();

/* ===== Agent Interface 08/12/2026 — mode sombre : bouton accessible (état, libellé, icône soleil/lune), barre d'adresse mobile assortie, suivi du thème système =====
   Ne modifie pas app.js : complète le gestionnaire existant de #btnTheme. */
(function () {
  const btn = document.getElementById("btnTheme"); if (!btn) return;
  const root = document.documentElement;
  const MOON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  const SUN = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = document.createElement("meta"); meta.name = "theme-color"; document.head.appendChild(meta); }
  const isDark = () => root.dataset.theme === "dark";
  function sync() {
    const d = isDark();
    btn.setAttribute("aria-pressed", d ? "true" : "false");
    const l = d ? "Passer en mode clair" : "Passer en mode sombre";
    btn.setAttribute("aria-label", l); btn.title = l;
    btn.innerHTML = d ? SUN : MOON;
    meta.setAttribute("content", d ? "#0B1420" : "#0E2A47");
  }
  const reduce = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return true; } };
  function fade() { if (reduce()) return; root.classList.add("th-anim"); clearTimeout(fade.t); fade.t = setTimeout(() => root.classList.remove("th-anim"), 450); }
  const prev = btn.onclick;
  btn.onclick = function (ev) { fade(); if (typeof prev === "function") prev.call(this, ev); sync(); };
  /* Suivre le réglage du système tant que le visiteur n'a pas choisi lui-même */
  try {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onSys = (e) => { let saved = null; try { saved = localStorage.getItem("lse-theme"); } catch (x) {} if (saved) return;
      fade(); root.dataset.theme = e.matches ? "dark" : ""; sync();
      if (location.hash.startsWith("#observatoire") && typeof route === "function") route(true); };
    if (mq.addEventListener) mq.addEventListener("change", onSys); else if (mq.addListener) mq.addListener(onSys);
  } catch (e) {}
  sync();
})();

/* ===== Agent Interface 09/12/2026 — version imprimable / PDF des cours, articles, fiches, études de cas et actualités =====
   Bouton « Imprimer / PDF » dans l'en-tête de page + mention de la source (adresse et date) imprimée en pied de document. */
(() => {
  const BR = "SOCIOLOGIE DE L'ÉCONOMIE - Blog Dr Fabrice TANOH";
  const KEYS = ["article", "fiche", "cas", "cours", "actualites", "parcours", "publication"];
  const addPrint = (k, arg) => {
    try {
      if (k === "cours" && !arg) return;               // pas sur le catalogue des cours
      const ph = document.querySelector("#main .ph .wrap");
      if (!ph || ph.querySelector(".pr-btn")) return;
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn btn-g btn-s pr-btn";
      /* 24/12/2026 : nom accessible = texte visible « Imprimer / PDF » (critère WCAG 2.5.3) ; le détail reste dans title */
      b.title = "Imprimer ou enregistrer en PDF (version allégée, sans menus ni publicités)";
      b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/></svg><span>Imprimer / PDF</span>';
      b.addEventListener("click", () => window.print());
      ph.appendChild(b);
      const m = document.getElementById("main");
      let s = m.querySelector(".pr-src");
      if (!s) { s = document.createElement("p"); s.className = "pr-src"; m.appendChild(s); }
      const d = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
      const url = (location.protocol === "http:" || location.protocol === "https:") ? location.href : "";
      s.textContent = `Source : ${BR}${url ? " — " + url : ""} — imprimé le ${d}. Contenu sous licence CC BY-NC 4.0 sauf mention contraire.`;
    } catch (e) { /* bouton facultatif : aucune erreur bloquante */ }
  };
  /* formations.js réserve l'impression aux attestations (body * masqué, A4 paysage sans marge) :
     hors attestation affichée, on rétablit une impression normale, en A4 portrait avec marges. */
  const FIX = "pr-fix";
  window.addEventListener("beforeprint", () => {
    try {
      if (document.querySelector(".fm-cw") || document.getElementById(FIX)) return;
      const st = document.createElement("style"); st.id = FIX;
      st.textContent = "@media print{body *{visibility:visible!important}}@page{size:A4 portrait;margin:16mm 14mm}";
      document.head.appendChild(st);
    } catch (e) {}
  });
  window.addEventListener("afterprint", () => { const st = document.getElementById(FIX); if (st) st.remove(); });
  KEYS.forEach(k => {
    const prev = AFTER[k];
    AFTER[k] = arg => { const r = prev ? prev(arg) : undefined; addPrint(k, arg); return r; };
  });
})();

/* ---------- Agent Interface 11/12/2026 : référencement de la page #actualites (données structurées JSON-LD) et pastille « Nouveau » ----------
   À l'ouverture de #actualites, un bloc <script type="application/ld+json" id="ld-actu"> décrit la page (CollectionPage)
   et la liste des brèves (ItemList de CreativeWork : titre, résumé, date, source, lien d'origine). Retiré dès qu'on quitte la page.
   Les brèves du jour le plus récent (≤ 3 jours) reçoivent une pastille « Nouveau » visible et lisible par les lecteurs d'écran. */
(function () {
  const ID = "ld-actu";
  const DESC = "Actualités économiques et sociales de la Côte d'Ivoire et de l'UEMOA, résumées et sourcées chaque jour : prix, emploi, agriculture, finance, politiques publiques, et indicateurs clés.";
  const clear = () => { const s = document.getElementById(ID); if (s) s.remove(); };
  function siteBase() {
    try { const s = document.querySelector('script[type="application/ld+json"]:not(#' + ID + ')'); const g = JSON.parse(s.textContent)["@graph"] || [];
      const w = g.find(x => x["@type"] === "WebSite"); if (w && w.url) return String(w.url).replace(/\/?$/, "/"); } catch (e) {}
    return location.origin + location.pathname.replace(/[^/]*$/, "");
  }
  function build() {
    clear();
    const A = ACTU || {}; const items = (A.items || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (!items.length) return;
    const base = siteBase();
    const data = { "@context": "https://schema.org", "@type": "CollectionPage", "@id": base + "actualites/#page", url: base + "actualites/",
      name: "Actualités socio-économiques de la Côte d'Ivoire — SOCIOLOGIE DE L'ÉCONOMIE - Blog Dr Fabrice TANOH",
      description: DESC, inLanguage: "fr", isPartOf: { "@id": base + "#site" }, dateModified: A.maj || items[0].date,
      author: { "@type": "Person", name: "Dr Fabrice TANOH" },
      about: ["Économie de la Côte d'Ivoire", "Sociologie économique", "UEMOA"],
      mainEntity: { "@type": "ItemList", numberOfItems: items.length, itemListOrder: "https://schema.org/ItemListOrderDescending",
        itemListElement: items.map((i, k) => ({ "@type": "ListItem", position: k + 1, url: i.url,
          item: { "@type": "CreativeWork", headline: i.titre, abstract: i.texte, datePublished: i.date, url: i.url, inLanguage: "fr",
            keywords: i.theme || "", sourceOrganization: { "@type": "Organization", name: i.source || "" } } })) } };
    const s = document.createElement("script"); s.type = "application/ld+json"; s.id = ID;
    s.textContent = JSON.stringify(data).replace(/</g, "\\u003c");
    document.head.appendChild(s);
  }
  function markNew() {
    const days = $$(".ac-day"); if (!days.length) return;
    const t = days[0].querySelector("time"); const d = t && Date.parse(t.getAttribute("datetime") + "T12:00:00Z");
    if (!d || Date.now() - d > 3.5 * 864e5) return;
    days[0].querySelectorAll(".ac-it").forEach(li => { if (li.querySelector(".ac-new")) return;
      const c = li.querySelector(".chip"); const b = document.createElement("span"); b.className = "ac-new"; b.textContent = "Nouveau";
      if (c) c.after(b); else li.prepend(b); });
  }
  const prev = AFTER.actualites;
  AFTER.actualites = (a) => { if (prev) prev(a); try { build(); markNew(); } catch (e) { clear(); } };
  window.addEventListener("hashchange", () => { if (!/^#actualites\b/.test(location.hash)) clear(); });
})();

/* ===== Agent Interface 12/12/2026 — ACCUEIL : « Le cacao ivoirien, de la récolte à l'actualité » =====
   Colonnes animées de la production de fèves (série « cacao-production » de data/observatoire.json, ICCO),
   avec la variation d'une campagne à l'autre et les campagnes non estimées signalées « n.d. » (jamais inventées),
   suivies des 3 dernières brèves « cacao » de data/actualites.json (mises à jour chaque jour par l'agent).
   Liste ordonnée lisible par les lecteurs d'écran (valeurs en texte), animation à l'apparition,
   désactivée si l'utilisateur réduit les animations ; couleurs adaptées au mode sombre et à l'impression. */
(() => {
  const nf = v => Math.round(v).toLocaleString("fr-FR").replace(/ /g, " ");
  const camp = y => `${y}/${String((y + 1) % 100).padStart(2, "0")}`;
  const dfr = d => { const p = String(d || "").split("-"); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : esc(d || ""); };
  function block() {
    const S = (((OBS || {}).series) || []).find(s => s.id === "cacao-production"); if (!S || !Array.isArray(S.points)) return "";
    const P = S.points.filter(p => p && typeof p.annee === "number"); const V = P.filter(p => typeof p.valeur === "number"); if (V.length < 2) return "";
    const max = Math.max(...V.map(p => p.valeur)) * 1.08; let prev = null;
    const cols = P.map((p, k) => {
      if (typeof p.valeur !== "number") { prev = null; return `<li class="cc-c nd" style="--d:${k * 90}ms"><span class="cc-v">n.d.</span><span class="cc-bar" aria-hidden="true"><i style="--h:100%"></i></span><span class="cc-y">${camp(p.annee)}</span><span class="cc-sr">Campagne ${camp(p.annee)} : aucune estimation définitive vérifiée.</span></li>`; }
      const ch = prev != null ? Math.round((p.valeur - prev) / prev * 1000) / 10 : null; prev = p.valeur;
      const chs = ch == null ? "" : `<small class="${ch < 0 ? "dn" : "up"}">${ch > 0 ? "+" : ""}${String(ch).replace(".", ",")} %</small>`;
      return `<li class="cc-c${ch != null && ch <= -10 ? " drop" : ""}" style="--d:${k * 90}ms"><span class="cc-v"><b>${nf(p.valeur)}</b>${chs}</span><span class="cc-bar" aria-hidden="true"><i style="--h:${(p.valeur / max * 100).toFixed(1)}%"></i></span><span class="cc-y">${camp(p.annee)}</span><span class="cc-sr">Campagne ${camp(p.annee)} : ${nf(p.valeur)} milliers de tonnes${ch == null ? "" : `, ${ch > 0 ? "+" : ""}${String(ch).replace(".", ",")} % par rapport à la campagne précédente`}.</span></li>`;
    }).join("");
    const N = (((ACTU || {}).items) || []).filter(i => /cacao/i.test((i.titre || "") + " " + (i.texte || ""))).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 3);
    const news = N.length ? `<div class="cc-news"><h3>La filière dans l'actualité</h3><ul>${N.map(i => `<li><time datetime="${esc(i.date)}">${dfr(i.date)}</time> <a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.titre)}</a><span>${esc(i.texte)} <em>(${esc(i.source)})</em></span></li>`).join("")}</ul><a class="cc-more" href="#actualites">Toutes les actualités →</a></div>` : "";
    return `<section class="s cocoa" aria-labelledby="ccH"><div class="wrap"><div class="sh"><div><div class="kicker">Filière stratégique</div><h2 id="ccH">Le cacao ivoirien, de la récolte à l'actualité</h2><p>Premier producteur mondial, la Côte d'Ivoire vit au rythme de ses campagnes cacaoyères : volumes récoltés, prix au producteur, stocks et climat.</p></div><a href="#observatoire">L'observatoire →</a></div>
      <div class="cc-grid"><figure class="cc-chart"><figcaption><b>${esc(S.titre)}</b> (${esc(S.unite)}), par campagne d'octobre à septembre</figcaption><ol class="cc-cols" aria-label="Production de cacao par campagne">${cols}</ol><p class="cc-src">Source : <a href="${esc(S.url)}" target="_blank" rel="noopener">${esc(S.source)}</a>. ${esc(S.methodologie || "")} « n.d. » : aucune estimation définitive vérifiée.</p></figure>${news}</div></div></section>`;
  }
  const acc = ROUTES.accueil;
  ROUTES.accueil = (arg) => { const h = acc(arg); let b = ""; try { b = block(); } catch (e) { b = ""; } if (!b) return h;
    for (const re of [/(<section class="s dist[\s\S]*?<\/section>)/, /(<section class="s themes[\s\S]*?<\/section>)/, /(<section class="s trend[\s\S]*?<\/section>)/]) if (re.test(h)) return h.replace(re, "$1" + b);
    return h + b; };
  const accA = AFTER.accueil;
  AFTER.accueil = (a) => { accA(a);
    const ol = document.querySelector(".cc-cols"); if (!ol) return;
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const play = () => { if (reduce) { ol.classList.add("in"); return; } requestAnimationFrame(() => requestAnimationFrame(() => ol.classList.add("in"))); };
    if (reduce || !("IntersectionObserver" in window)) { play(); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { play(); io.disconnect(); } }), { threshold: .2 });
    io.observe(ol);
  };
})();

/* ===== Agent Interface 13/12/2026 — maillage interne : « Pour aller plus loin » sous chaque article de fond =====
   Sous chaque article de fond (#article-<id>), un bloc relie : 1) les articles de fond les plus proches (mots-clés,
   région, thème), 2) les cours du même thème, 3) les concepts du glossaire cités dans l'article, 4) les actualités
   récentes du même champ (data/actualites.json), 5) les articles scientifiques en libre accès du thème, avec un lien
   vers le catalogue filtré ; plus une navigation « article précédent / suivant ». Liens internes visibles par les robots
   et les lecteurs ; aucun fichier de données modifié. */
(function () {
  const KEY = { "economie informelle": "informel", "entrepreneuriat": "entrepreneuriat", "marches urbains": "marches", "travail et jeunesse": "travail", "agriculture et chaines de valeur": "agriculture", "transport et mobilite": "transport", "digitalisation et finance": "numerique", "inegalites": "inegalites", "genre et economie": "genre", "dette et vie quotidienne": "dette" };
  const RKEY = { transport: ["developpement", "politiques"], dette: ["finance"], numerique: ["numerique", "finance"] };
  const AKEY = { informel: ["informel", "emploi"], entrepreneuriat: ["entrepreneuriat"], marches: ["entrepreneuriat", "prix"], travail: ["emploi", "education"], agriculture: ["agriculture"], transport: ["politiques"], numerique: ["numerique", "finance"], inegalites: ["programmes sociaux", "foncier"], genre: ["genre", "programmes sociaux"], dette: ["finance"] };
  const lab = k => (typeof THEMES !== "undefined" && THEMES[k]) || k || "";
  const keyOf = a => KEY[fold(a.theme || "").trim()] || fold(a.theme || "").slice(0, 8);
  const words = a => new Set((a.mots_cles || []).map(m => fold(m)));
  function block(id) {
    const L = ((C || {}).articles || []), i = L.findIndex(x => slug(x.id) === id); if (i < 0) return "";
    const a = L[i], k = keyOf(a), W = words(a);
    const near = L.filter(x => x !== a).map(x => { let s = 0; words(x).forEach(w => { if (W.has(w)) s += 2; }); if (x.region && x.region === a.region) s += 1; if (keyOf(x) === k) s += 3; return [s, x]; })
      .sort((p, q) => q[0] - p[0]).slice(0, 3).map(p => p[1]);
    const cours = (typeof COURSES !== "undefined" && COURSES || []).filter(c => c.theme_site === k).slice(0, 3);
    const txt = fold([a.titre, a.chapo, ...(a.corps || [])].join(" "));
    const concepts = ((C || {}).glossaire || []).filter(g => { const t = fold(g.terme || "").replace(/\s*\(.*\)$/, "").trim(); return t.length > 3 && txt.includes(t); }).slice(0, 8);
    const ak = AKEY[k] || [], news = (((ACTU || {}).items) || []).filter(n => ak.includes(String(n.theme || "").toLowerCase())).slice(0, 3);
    const rk = RKEY[k] || [k], R = (((RECH || {}).articles) || []).filter(r => rk.includes(r.theme));
    const recent = R.slice().sort((p, q) => String(q.annee || "").localeCompare(String(p.annee || ""))).slice(0, 3);
    const col = (t, body) => `<div class="pm-c"><h3>${t}</h3>${body}</div>`;
    let h = "";
    if (near.length) h += col("Articles de fond proches", `<ul>${near.map(x => `<li><a href="#article-${esc(slug(x.id))}">${esc(x.titre)}</a> <small>${esc(x.theme || "")}${x.temps_lecture ? " · " + esc(x.temps_lecture) : ""}</small></li>`).join("")}</ul>`);
    if (cours.length) h += col("Cours sur ce thème", `<ul>${cours.map(c => `<li><a href="#cours-${esc(c.id)}">${esc(c.titre)}</a> <small>${esc(c.niveau || "")}</small></li>`).join("")}</ul><a class="pm-all" href="#cours">Tous les cours gratuits →</a>`);
    if (concepts.length) h += col("Concepts clés de l'article", `<p class="pm-tags">${concepts.map(g => `<a class="chip" href="#savoirs-glossaire" title="${esc(String(g.definition || "").slice(0, 140))}">${esc(g.terme)}</a>`).join(" ")}</p><a class="pm-all" href="#savoirs-glossaire">Tout le glossaire →</a>`);
    if (news.length) h += col("Dans l'actualité", `<ul>${news.map(n => `<li><a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.titre)}</a> <small>${esc(n.source || "")}, ${esc(typeof fmtDate === "function" ? fmtDate(n.date) : n.date)}</small></li>`).join("")}</ul><a class="pm-all" href="#actualites">Toutes les actualités →</a>`);
    if (recent.length) h += col("Recherche en libre accès", `<ul>${recent.map(r => `<li><a href="${esc(r.url || ("https://doi.org/" + r.doi))}" target="_blank" rel="noopener">${esc(r.titre)}</a> <small>${esc(r.revue || "")}${r.annee ? ", " + esc(r.annee) : ""}</small></li>`).join("")}</ul><a class="pm-all" href="#recherche-${esc(rk[0])}">Les ${R.length} articles « ${esc(lab(rk[0]))} » →</a>`);
    const prev = L[(i - 1 + L.length) % L.length], next = L[(i + 1) % L.length];
    const nav = L.length > 1 ? `<nav class="pm-nav" aria-label="Autres articles de fond"><a class="pm-pn" href="#article-${esc(slug(prev.id))}" rel="prev"><small>← Article précédent</small><span>${esc(prev.titre)}</span></a><a class="pm-pn pm-nx" href="#article-${esc(slug(next.id))}" rel="next"><small>Article suivant →</small><span>${esc(next.titre)}</span></a></nav>` : "";
    if (!h && !nav) return "";
    return `<section class="s pm" aria-labelledby="pmA"><div class="wrap"><div class="kicker">Pour aller plus loin</div><h2 id="pmA">Prolonger la lecture</h2>${h ? `<div class="pm-g">${h}</div>` : ""}${nav}</div></section>`;
  }
  const old = ROUTES.article;
  if (typeof old === "function") ROUTES.article = (id) => { const h = old(id); if (!id) return h; let b = ""; try { b = block(id); } catch (e) { b = ""; } return b ? h + b : h; };
})();

/* ===== Agent Interface 14/12/2026 — animation sobre : transition douce entre les pages =====
   À chaque changement de page (navigation par le menu, les cartes ou les liens internes), le contenu de #main
   apparaît en fondu (0,32 s) et l'en-tête de page glisse légèrement vers le haut (0,42 s). Uniquement sur
   « hashchange » (pas lors des rafraîchissements de données), opacité seule sur #main pour ne pas perturber les
   éléments en position fixe (visionneuse, boîtes de dialogue) ; désactivé si l'utilisateur réduit les animations. */
(function () {
  let t = 0;
  window.addEventListener("hashchange", () => {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    requestAnimationFrame(() => { const el = document.getElementById("main"); if (!el) return;
      el.classList.remove("pg-in"); void el.offsetWidth; el.classList.add("pg-in");
      clearTimeout(t); t = setTimeout(() => el.classList.remove("pg-in"), 600); });
  });
})();

/* ===== Agent Interface 15/12/2026 — rendu HD et performance de la visionneuse de la galerie (#auteur) =====
   Les 15 photos agrandies étaient chargées en JPEG d'origine (≈ 5,3 Mo au total, jusqu'à 563 Ko par photo).
   Elles sont désormais servies en WebP haute définition (img/hd/<photo>-1280.webp et -2400.webp, ≈ 62 % plus légères
   à définition égale) : le navigateur prend 1280 px sur téléphone et écran standard, 2400 px sur grand écran Retina.
   La vignette floutée s'affiche d'abord, la HD la remplace dès qu'elle est décodée, et les photos voisines sont
   préchargées pour une navigation sans attente. Repli automatique sur le JPEG si le WebP n'est pas pris en charge.
   Toutes les fonctions de la visionneuse sont conservées (clavier, flèches, balayage, piège du focus, retour du focus). */
(function () {
  let WEBP = null;
  const webpOK = () => { if (WEBP === null) { try { WEBP = document.createElement("canvas").toDataURL("image/webp").indexOf("data:image/webp") === 0; } catch (e) { WEBP = false; } } return WEBP; };
  const hdSrc = f => { const n = (String(f).match(/^img\/([a-z0-9-]+)\.jpg$/) || [])[1]; if (!n || !webpOK()) return f;
    const need = (window.innerWidth || 1280) * Math.min(window.devicePixelRatio || 1, 2) * 0.96; return `img/hd/${n}-${need > 1280 ? 2400 : 1280}.webp`; };
  const old = AFTER.auteur;
  AFTER.auteur = (a) => { old(a);
    const lb0 = $("#lb"); if (!lb0 || typeof PHOTOS === "undefined" || !PHOTOS.length) return;
    const lb = lb0.cloneNode(true); lb0.replaceWith(lb); /* retire les anciens gestionnaires (qui chargeaient les JPEG d'origine) */
    const im = lb.querySelector("#lbImg"), cap = lb.querySelector("#lbCap"), x = lb.querySelector("#lbX"); if (!im) return;
    lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", "Visionneuse de photos");
    let nav = lb.querySelector(".lb-nav");
    if (!nav) { nav = document.createElement("div"); nav.className = "lb-nav"; lb.appendChild(nav); }
    nav.innerHTML = `<button class="ib lb-p" type="button" aria-label="Photo précédente">‹</button><span class="lb-n" aria-live="polite"></span><button class="ib lb-s" type="button" aria-label="Photo suivante">›</button>`;
    im.decoding = "async";
    const N = PHOTOS.length, cache = {}; let cur = 0, back = null, pre = 0;
    const load = p => { const s = hdSrc(p.f); if (cache[s]) return cache[s];
      return (cache[s] = new Promise(res => { const i = new Image(); i.decoding = "async";
        i.onload = () => (i.decode ? i.decode().catch(() => 0) : Promise.resolve()).then(() => res(s));
        i.onerror = () => { if (s === p.f) return res(null); const j = new Image(); j.onload = () => res(p.f); j.onerror = () => res(null); j.src = p.f; };
        i.src = s; })); };
    const show = i => { cur = (i + N) % N; const p = PHOTOS[cur];
      im.classList.add("lb-ld"); im.src = p.f.replace("img/", "img/thumbs/"); im.dataset.want = p.f; im.alt = p.c; if (cap) cap.textContent = p.c;
      const nEl = nav.querySelector(".lb-n"); nEl.textContent = `${cur + 1} / ${N}`;
      load(p).then(s => { if (im.dataset.want !== p.f) return; if (s) im.src = s; im.classList.remove("lb-ld");
        if (s && /\.webp$/.test(s)) nEl.innerHTML = `${cur + 1} / ${N} <span class="lb-hd" title="Image haute définition (WebP ${s.indexOf("-2400") > 0 ? "2400" : "1280"} px)">HD</span>`; });
      clearTimeout(pre); pre = setTimeout(() => { load(PHOTOS[(cur + 1) % N]); load(PHOTOS[(cur - 1 + N) % N]); }, 350); };
    const close = () => { lb.hidden = true; document.body.classList.remove("lb-open"); if (back && back.focus) back.focus(); };
    $$("[data-g]").forEach(b => b.onclick = () => { back = b; show(+b.dataset.g); lb.hidden = false; document.body.classList.add("lb-open"); setTimeout(() => x && x.focus(), 0); });
    nav.querySelector(".lb-p").onclick = e => { e.stopPropagation(); show(cur - 1); };
    nav.querySelector(".lb-s").onclick = e => { e.stopPropagation(); show(cur + 1); };
    lb.onclick = e => { if (e.target === lb || e.target === x) close(); };
    lb.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "ArrowLeft") show(cur - 1);
      else if (e.key === "ArrowRight") show(cur + 1);
      else if (e.key === "Tab") { const f = [x, ...nav.querySelectorAll("button")].filter(Boolean); const k = f.indexOf(document.activeElement);
        if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && k === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    });
    let sx = null; lb.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); }, { passive: true });
  };
})();

/* ===== Agent Interface 19/12/2026 — accessibilité et référencement des graphiques de l'Observatoire (#observatoire) =====
   Le graphique des séries temporelles (canvas) n'avait qu'un libellé générique « Graphique de la série » : un lecteur
   d'écran ou un moteur de recherche n'en tirait aucun chiffre. Désormais, à chaque choix de série :
   1) le canvas porte role="img" et un libellé qui résume la série (période, première et dernière valeurs, minimum, maximum) ;
   2) une « Lecture rapide » visible donne ce résumé en une phrase, sous le graphique ;
   3) un bloc repliable « Voir les données en tableau » affiche toutes les valeurs (année, valeur, écart avec l'année précédente),
      avec légende de tableau et en-têtes de colonnes ;
   4) la carte des districts annonce elle aussi son indicateur et ses valeurs extrêmes (role="img" + libellé) ;
   5) en mode sombre, les histogrammes passent du bleu nuit (invisible sur fond sombre) à un bleu clair lisible. */
(() => {
  if (typeof AFTER === "undefined") return;
  const prev = AFTER.observatoire;
  const nf = v => typeof v === "number" ? v.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) : String(v);
  const summary = s => {
    const p = (s.points || []).filter(x => x && typeof x.valeur === "number"); if (!p.length) return null;
    const u = s.unite ? " " + s.unite : ""; const first = p[0], last = p[p.length - 1];
    const mx = p.reduce((a, b) => b.valeur > a.valeur ? b : a), mn = p.reduce((a, b) => b.valeur < a.valeur ? b : a);
    const txt = `${s.titre} : ${nf(first.valeur)}${u} en ${first.annee}, ${nf(last.valeur)}${u} en ${last.annee}` +
      (p.length > 2 ? ` ; maximum ${nf(mx.valeur)}${u} (${mx.annee}), minimum ${nf(mn.valeur)}${u} (${mn.annee})` : "") + ".";
    return { p, txt, u };
  };
  AFTER.observatoire = arg => {
    if (prev) prev(arg);
    if (typeof OBS === "undefined" || !OBS) return;
    const sel = document.getElementById("sSel"), box = document.querySelector("#main .chart-box"); if (!sel || !box) return;
    const card = box.parentElement;
    let lr = document.getElementById("obsLR"), dt = document.getElementById("obsDT");
    if (!lr) { lr = document.createElement("p"); lr.id = "obsLR"; lr.className = "obs-lr"; box.insertAdjacentElement("afterend", lr); }
    if (!dt) { dt = document.createElement("details"); dt.id = "obsDT"; dt.className = "obs-dt"; const meta = document.getElementById("sMeta"); (meta || lr).insertAdjacentElement("afterend", dt); }
    const upd = () => {
      const s = (OBS.series || [])[+sel.value]; if (!s) return; const r = summary(s);
      const cv = document.getElementById("chart");
      if (!r) { lr.textContent = ""; dt.innerHTML = ""; return; }
      /* mode sombre : les barres bleu nuit (#0E2A47) se confondaient avec le fond des cartes ; on les éclaircit */
      try { if (document.documentElement.dataset.theme === "dark" && typeof chart !== "undefined" && chart && chart.config && chart.config.type === "bar") { chart.data.datasets[0].backgroundColor = "#5B9BD5"; chart.update(); } } catch (e) {}
      if (cv) { cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "Graphique — " + r.txt + " Données détaillées dans le tableau ci-dessous."); }
      lr.innerHTML = `<b>Lecture rapide —</b> ${esc(r.txt)}`;
      const rows = r.p.map((x, i) => { const d = i ? x.valeur - r.p[i - 1].valeur : null;
        return `<tr><th scope="row">${esc(String(x.annee))}</th><td>${esc(nf(x.valeur))}</td><td>${d == null ? "—" : (d > 0 ? "+" : d < 0 ? "−" : "") + esc(nf(Math.abs(Math.round(d * 100) / 100)))}</td></tr>`; }).join("");
      const open = dt.open;
      dt.innerHTML = `<summary>Voir les données en tableau (${r.p.length} valeurs)</summary><div class="obs-dt-w"><table class="t obs-t"><caption>${esc(s.titre)}${s.unite ? " (" + esc(s.unite) + ")" : ""} — source : ${esc(s.source || "")}</caption><thead><tr><th scope="col">Année</th><th scope="col">Valeur${s.unite ? " (" + esc(s.unite) + ")" : ""}</th><th scope="col">Écart sur un an</th></tr></thead><tbody>${rows}</tbody></table></div>`;
      dt.open = open;
    };
    sel.addEventListener("change", () => setTimeout(upd, 0)); upd();
    /* carte des districts */
    const mSel = document.getElementById("mSel"), mBox = document.getElementById("mapBox");
    const updMap = () => {
      const D = OBS.districts || {}; const k = mSel ? +mSel.value : -1; const I = k < 0 ? D : (D.autres_indicateurs || [])[k]; if (!I || !mBox) return;
      const e = Object.entries(I.valeurs || {}).filter(([, v]) => typeof v === "number"); if (!e.length) return;
      e.sort((a, b) => b[1] - a[1]); const u = I.unite ? " " + I.unite : "";
      mBox.setAttribute("role", "img");
      mBox.setAttribute("aria-label", `Carte des districts — ${I.indicateur || ""} : valeur la plus élevée ${e[0][0]} (${nf(e[0][1])}${u}), la plus faible ${e[e.length - 1][0]} (${nf(e[e.length - 1][1])}${u}).`);
    };
    if (mSel) mSel.addEventListener("change", () => setTimeout(updMap, 0)); updMap();
  };
})();

/* ===== Agent Interface 20/12/2026 — liens directs par thème vers la page Actualités (#actualites-<thème>) =====
   1) Chaque thème a désormais une adresse propre : #actualites-agriculture, #actualites-finance, #actualites-programmes-sociaux…
      La page s'ouvre déjà filtrée ; cliquer un filtre met l'adresse et le titre de l'onglet à jour (history.replaceState, sans recharger).
   2) Sur chaque brève, l'étiquette de thème devient un lien qui filtre la page sur ce thème.
   3) Accueil, « L'actualité en thèmes » : chaque thème déplié se termine par « Voir les N brèves du thème » (maillage interne).
   Titre de page : « Actualités : <thème> — SOCIOLOGIE DE L'ÉCONOMIE - Blog Dr Fabrice TANOH ». */
(function () {
  const BRAND = "SOCIOLOGIE DE L'ÉCONOMIE - Blog Dr Fabrice TANOH";
  const LAB = { politiques: "Politiques publiques", agriculture: "Agriculture et filières", genre: "Genre", numerique: "Numérique", finance: "Finance et inclusion", emploi: "Emploi", entrepreneuriat: "Entrepreneuriat", "programmes sociaux": "Programmes sociaux", regional: "Intégration régionale", industrie: "Industrie", foncier: "Foncier", informel: "Économie informelle", education: "Éducation et formation", prix: "Prix", sante: "Santé" };
  const lab = t => LAB[t] || (t ? t.charAt(0).toUpperCase() + t.slice(1) : "Divers");
  const tslug = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const themes = () => { const S2 = new Set(); ((ACTU || {}).items || []).forEach(i => S2.add(String(i.theme || "divers").toLowerCase())); return [...S2]; };
  const fromSlug = s => s ? themes().find(t => tslug(t) === s) || "" : "";
  const setTitle = t => { document.title = (t ? "Actualités : " + lab(t) : "Actualités socio-économiques de la Côte d'Ivoire") + " — " + BRAND; };

  const BPT = pageTitle;
  pageTitle = function (b, a) { if (b === "actualites" && a) { const t = fromSlug(a); if (t) { BPT(b, ""); return "Actualités : " + lab(t); } } return BPT(b, a); };

  const prev = AFTER.actualites;
  AFTER.actualites = (a) => { if (prev) prev(a);
    try {
      const btns = $$(".ac-b"); if (!btns.length) return;
      /* l'étiquette de thème de chaque brève devient un lien de filtre */
      $$(".ac-it").forEach(li => { const c = li.querySelector(".chip"); if (!c || c.tagName === "A") return; const t = li.dataset.t;
        const l = document.createElement("a"); l.className = "chip ac-chip"; l.href = "#actualites-" + tslug(t); l.textContent = c.textContent;
        l.setAttribute("aria-label", "Voir toutes les actualités du thème « " + c.textContent + " »"); c.replaceWith(l);
        l.addEventListener("click", e => { const b = btns.find(x => x.dataset.t === t); if (!b) return; e.preventDefault(); b.click(); const f = $(".ac-f"); if (f) f.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); b.focus({ preventScroll: true }); }); });
      /* adresse et titre suivent le filtre choisi */
      btns.forEach(b => b.addEventListener("click", () => { const t = b.dataset.t;
        try { history.replaceState(null, "", "#actualites" + (t ? "-" + tslug(t) : "")); } catch (e) {}
        setTitle(t); }));
      /* ouverture directe sur un thème */
      const t0 = fromSlug(a); if (t0) { const b = btns.find(x => x.dataset.t === t0); if (b) b.click(); }
    } catch (e) {}
  };

  /* Accueil : lien « Voir les N brèves du thème » sous chaque thème déplié */
  const accA = AFTER.accueil;
  AFTER.accueil = (a) => { accA(a);
    try { $$(".th-list .th-r").forEach(d => { if (d.querySelector(".th-more")) return;
      const L = d.querySelector(".th-l"), ul = d.querySelector("ul"); if (!L || !ul) return;
      const name = L.textContent.trim(); const t = themes().find(x => lab(x) === name); if (!t) return;
      const n = ul.children.length; const p = document.createElement("p"); p.className = "th-more";
      p.innerHTML = `<a href="#actualites-${tslug(t)}">Voir ${n > 1 ? "les " + n + " brèves" : "la brève"} du thème « ${esc(name)} » sur la page Actualités →</a>`;
      ul.after(p); }); } catch (e) {}
  };
})();

/* ===== Agent Interface 21/12/2026 — ACCUEIL : « Une société qui change d'échelle » =====
   Nouvelle visualisation animée tirée de data/observatoire.json (séries « population-rgph » et « pauvrete-nationale ») :
   1) colonnes animées des cinq recensements (RGPH 1975-2021) avec le taux de croissance annuel moyen
      calculé entre deux recensements ; 2) pictogramme de 10 silhouettes : sur 10 habitants, combien vivent sous
      le seuil national de pauvreté (dernière enquête), comparé à la première année de la série.
   Valeurs en texte pour les lecteurs d'écran (liste ordonnée, phrase de synthèse), animation à l'apparition
   désactivée si l'utilisateur réduit les animations, couleurs adaptées au mode sombre et à l'impression.
   Aucune valeur inventée : un point à null est ignoré, le bloc ne s'affiche pas sans données. */
(() => {
  const nf = v => Math.round(v).toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ");
  const n1 = v => (Math.round(v * 10) / 10).toFixed(1).replace(".", ",");
  const mil = v => n1(v / 1e6).replace(/,0$/, "") + " M";
  function block() {
    const SS = ((OBS || {}).series) || [];
    const P = SS.find(s => s.id === "population-rgph"), Q = SS.find(s => s.id === "pauvrete-nationale");
    const pts = ((P && P.points) || []).filter(p => p && typeof p.annee === "number" && typeof p.valeur === "number" && p.valeur > 0).sort((a, b) => a.annee - b.annee);
    if (pts.length < 2) return "";
    const max = Math.max(...pts.map(p => p.valeur)) * 1.1; let prev = null;
    const cols = pts.map((p, k) => {
      const g = prev ? (Math.pow(p.valeur / prev.valeur, 1 / (p.annee - prev.annee)) - 1) * 100 : null;
      const gs = g == null ? "" : `<small title="Croissance annuelle moyenne depuis ${prev.annee}">+${n1(g)} %/an</small>`;
      const sr = `RGPH ${p.annee} : ${nf(p.valeur)} habitants${g == null ? "" : `, soit une croissance annuelle moyenne de ${n1(g)} % depuis ${prev.annee}`}.`;
      prev = p;
      return `<li class="pop-c" style="--d:${k * 110}ms"><span class="pop-v" aria-hidden="true"><b>${mil(p.valeur)}</b>${gs}</span><span class="pop-bar" aria-hidden="true"><i style="--h:${(p.valeur / max * 100).toFixed(1)}%"></i></span><span class="pop-y" aria-hidden="true">${p.annee}</span><span class="cc-sr">${sr}</span></li>`;
    }).join("");
    const f = pts[0], l = pts[pts.length - 1], mult = l.valeur / f.valeur;
    const qp = ((Q && Q.points) || []).filter(p => p && typeof p.annee === "number" && typeof p.valeur === "number").sort((a, b) => a.annee - b.annee);
    let pov = "";
    if (qp.length) {
      const q0 = qp[0], q1 = qp[qp.length - 1], on = Math.round(q1.valeur / 10);
      const men = Array.from({ length: 10 }, (_, i) => `<i class="pv-m${i < on ? " on" : ""}" style="--d:${i * 80}ms"></i>`).join("");
      pov = `<figure class="pv-card"><figcaption><b>${esc(Q.titre)}</b> (${esc(Q.unite)})</figcaption>
        <p class="pv-big"><b>${n1(q1.valeur)} %</b> en ${q1.annee}</p>
        <div class="pv-row" role="img" aria-label="Sur 10 habitants, environ ${on} vivent sous le seuil national de pauvreté en ${q1.annee} (${n1(q1.valeur)} %).">${men}</div>
        <p class="pv-txt">Sur 10 habitants, environ <b>${on}</b> vivent sous le seuil national de pauvreté${q0 !== q1 ? `, contre ${n1(q0.valeur)} % en ${q0.annee} (comparaison indicative : méthodes d'enquête différentes)` : ""}.</p>
        <p class="cc-src">Source : <a href="${esc(Q.url)}" target="_blank" rel="noopener">${esc(Q.source)}</a>.</p></figure>`;
    }
    return `<section class="s popu" aria-labelledby="popH"><div class="wrap"><div class="sh"><div><div class="kicker">Démographie et conditions de vie</div><h2 id="popH">Une société qui change d'échelle</h2><p>De ${f.annee} à ${l.annee}, la population recensée a été multipliée par ${n1(mult)}. Une croissance rapide qui pèse sur l'emploi, l'école, le logement et la lutte contre la pauvreté.</p></div><a href="#observatoire">L'observatoire →</a></div>
      <div class="pop-grid"><figure class="cc-chart pop-chart"><figcaption><b>${esc(P.titre)}</b>, en millions d'habitants, et croissance annuelle moyenne entre deux recensements</figcaption><ol class="pop-cols" aria-label="Population recensée par recensement">${cols}</ol><p class="cc-src">Source : <a href="${esc(P.url)}" target="_blank" rel="noopener">${esc(P.source)}</a>. Croissance annuelle moyenne calculée entre deux recensements.</p></figure>${pov}</div></div></section>`;
  }
  const acc = ROUTES.accueil;
  ROUTES.accueil = (arg) => { const h = acc(arg); let b = ""; try { b = block(); } catch (e) { b = ""; } if (!b) return h;
    for (const re of [/(<section class="s cocoa[\s\S]*?<\/section>)/, /(<section class="s dist[\s\S]*?<\/section>)/, /(<section class="s trend[\s\S]*?<\/section>)/]) if (re.test(h)) return h.replace(re, "$1" + b);
    return h + b; };
  const accA = AFTER.accueil;
  AFTER.accueil = (a) => { accA(a);
    const sec = document.querySelector("section.popu"); if (!sec) return;
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const play = () => { if (reduce) { sec.classList.add("in"); return; } requestAnimationFrame(() => requestAnimationFrame(() => sec.classList.add("in"))); };
    if (reduce || !("IntersectionObserver" in window)) { play(); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { play(); io.disconnect(); } }), { threshold: .2 });
    io.observe(sec);
  };
})();

/* ===== Agent Interface 23/12/2026 — page Actualités : recherche dans les brèves + repère « Non lu » =====
   1) Un champ « Rechercher dans les brèves » filtre la liste par mot-clé (titre, résumé, source), sans tenir
      compte des accents ni des majuscules, en se combinant avec le filtre de thème ; le nombre de résultats
      est annoncé aux lecteurs d'écran ; touche Échap pour effacer.
   2) Repère « Non lu » : les brèves apparues depuis la dernière visite de ce navigateur portent une étiquette
      et un lien d'en-tête permet de les afficher seules. Mémoire locale facultative (localStorage, try/catch) :
      sans elle, ou à la première visite, aucune étiquette n'est affichée. */
(function () {
  const KEY = "se-actu-vues";
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ");
  const idOf = li => { const t = li.querySelector(".ac-t"); const d = li.closest(".ac-day"); const tm = d && d.querySelector("time"); return ((tm && tm.getAttribute("datetime")) || "") + "|" + (t ? t.textContent.trim() : ""); };
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); return Array.isArray(v) ? v : null; } catch (e) { return null; } };
  const save = L => { try { localStorage.setItem(KEY, JSON.stringify(L.slice(0, 200))); } catch (e) {} };

  const prev = AFTER.actualites;
  AFTER.actualites = (a) => { if (prev) prev(a);
    try {
      const f = $(".ac-f"), st = $("#acSt"), lis = $$(".ac-it"); if (!f || !lis.length) return;
      lis.forEach(li => { li.dataset.q = norm(li.textContent); });
      /* repère « Nouveau » */
      const seen = load(), ids = lis.map(idOf); let nNew = 0;
      if (seen) { const S = new Set(seen); lis.forEach((li, i) => { if (!S.has(ids[i])) { li.classList.add("ac-unseen"); nNew++;
        const c = li.querySelector(".ac-new") || li.querySelector(".chip"); const b = document.createElement("span"); b.className = "ac-nb"; b.textContent = "Non lu"; b.title = "Brève parue depuis votre dernière visite";
        if (c) c.after(b); else li.prepend(b); } }); }
      save(ids);
      /* champ de recherche */
      const box = document.createElement("div"); box.className = "ac-q";
      box.innerHTML = `<label for="acQ">Rechercher dans les brèves</label><div class="ac-qr"><input id="acQ" type="search" autocomplete="off" placeholder="ex. cacao, BCEAO, emploi des jeunes…" aria-describedby="acQh"><button type="button" class="ac-qx" hidden aria-label="Effacer la recherche">×</button></div><small id="acQh">Le mot-clé s'ajoute au thème choisi.${nNew ? ` <a href="#" class="ac-nl">${nNew} brève${nNew > 1 ? "s" : ""} non lue${nNew > 1 ? "s" : ""} depuis votre dernière visite</a>` : ""}</small>`;
      f.before(box);
      const q = $("#acQ"), x = box.querySelector(".ac-qx"); let onlyNew = false;
      const apply = (announce) => {
        const pb = $(".ac-b[aria-pressed='true']"), t = pb ? pb.dataset.t : "";
        const words = norm(q.value).split(/\s+/).filter(Boolean); let n = 0;
        lis.forEach(li => { const on = (!t || li.dataset.t === t) && words.every(w => li.dataset.q.includes(w)) && (!onlyNew || li.classList.contains("ac-unseen")); li.hidden = !on; if (on) n++; });
        $$(".ac-day").forEach(d => { d.hidden = !d.querySelector(".ac-it:not([hidden])"); });
        x.hidden = !q.value;
        let em = $(".ac-empty"); if (!n) { if (!em) { em = document.createElement("p"); em.className = "ac-empty"; f.after(em); } em.textContent = "Aucune brève ne correspond à cette recherche. Essayez un autre mot ou le thème « Tous »."; } else if (em) em.remove();
        if (announce && st && (words.length || onlyNew)) st.textContent = n + " actualité" + (n > 1 ? "s" : "") + " correspond" + (n > 1 ? "ent" : "") + (words.length ? " à « " + q.value.trim() + " »" : "") + (onlyNew ? " (non lues uniquement)" : "") + (t ? " dans le thème choisi" : "") + ".";
      };
      let tm; q.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(() => apply(true), 180); });
      q.addEventListener("keydown", e => { if (e.key === "Escape" && q.value) { e.preventDefault(); q.value = ""; apply(true); } });
      x.addEventListener("click", () => { q.value = ""; apply(true); q.focus(); });
      const nl = box.querySelector(".ac-nl");
      const nlTxt = () => nNew + " brève" + (nNew > 1 ? "s" : "") + " non lue" + (nNew > 1 ? "s" : "") + " depuis votre dernière visite";
      $$(".ac-b").forEach(b => b.addEventListener("click", () => { const was = onlyNew; onlyNew = false; if (nl && was) { nl.textContent = nlTxt(); nl.setAttribute("aria-pressed", "false"); } if (q.value || was) apply(true); })); if (nl) nl.addEventListener("click", e => { e.preventDefault(); onlyNew = !onlyNew; nl.setAttribute("aria-pressed", String(onlyNew)); nl.textContent = onlyNew ? "Afficher toutes les brèves" : nlTxt(); apply(true); });
      if (nl) nl.setAttribute("role", "button"), nl.setAttribute("aria-pressed", "false");
    } catch (e) {}
  };
})();

/* ===== Agent Interface 24/12/2026 — accessibilité : noms accessibles et hiérarchie des titres =====
   Audit axe-core (règles WCAG 2.1 A/AA) des pages #accueil, #auteur, #publications, #cours, #recherche,
   #debats, #observatoire et #actualites en 1280 et 390 px. Corrections, sans changement visuel :
   1) bouton « Poser une question » : nom accessible explicite (sur mobile, son libellé est masqué) ;
   2) cartes de tendances de l'accueil : le nom lu commence par le texte visible (WCAG 2.5.3), le détail
      « valeur de départ → valeur récente » est conservé dans un texte réservé aux lecteurs d'écran ;
   3) titres : un niveau sauté (ex. h1 → h3 dans les listes de cartes, h4 du pied de page) est corrigé par
      aria-level, sans toucher à la taille visible ; 4) fil d'Ariane : liens soulignés (styles.css). */
(function () {
  const fixCb = () => { const b = document.getElementById("cbBtn"); if (b && !b.getAttribute("aria-label")) b.setAttribute("aria-label", "Poser une question à l'assistant du blog"); };
  const fixTrend = () => {
    document.querySelectorAll("#main a.trend-c[aria-label]").forEach(a => {
      const lab = a.getAttribute("aria-label"); a.removeAttribute("aria-label");
      if (!a.querySelector(".ia-sr")) { const s = document.createElement("span"); s.className = "ia-sr"; s.textContent = " — " + lab; a.appendChild(s); }
      const f = a.querySelector(".trend-f"); if (f) f.setAttribute("aria-hidden", "true");
    });
  };
  const lvl = h => { const o = h.getAttribute("data-ia-orig"); if (o) return +o; const r = h.getAttribute("aria-level"); if (r) return +r; const m = /^H([1-6])$/.exec(h.tagName); return m ? +m[1] : 0; };
  const fixHeadings = () => {
    const hs = Array.from(document.querySelectorAll("#main h1,#main h2,#main h3,#main h4,#main h5,#main h6,#main [role=heading],footer h1,footer h2,footer h3,footer h4,footer h5,footer h6"))
      .filter(h => !h.closest("[hidden],[aria-hidden='true'],.cb"));
    let prev = 0;
    hs.forEach(h => {
      const orig = lvl(h); let L = orig;
      if (prev && orig > prev + 1) L = prev + 1;
      if (!prev && orig > 2) L = orig;                       // premier titre : on ne force rien
      if (L !== orig) { if (!h.hasAttribute("data-ia-orig")) h.setAttribute("data-ia-orig", String(orig)); h.setAttribute("aria-level", String(L)); }
      else if (h.hasAttribute("data-ia-orig")) { h.removeAttribute("aria-level"); h.removeAttribute("data-ia-orig"); }
      prev = L;
    });
  };
  const run = () => { try { fixCb(); fixTrend(); fixHeadings(); } catch (e) {} };
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(run, 120); };
  const start = () => { run(); const m = document.getElementById("main"); if (m && window.MutationObserver) new MutationObserver(later).observe(m, { childList: true, subtree: true }); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();

/* ===== Agent Interface 26/12/2026 — ACCUEIL : « Travailler sans filet » (emploi informel et chômage) =====
   Nouvelle visualisation animée tirée de data/observatoire.json (séries « emploi-informel » et « chomage-bit ») :
   1) grille de 100 cases : sur 100 personnes en emploi, combien travaillent dans l'informel (dernière enquête),
      les cases se remplissent à l'apparition ; écart femmes / hommes repris de la note de la série quand elle le donne ;
   2) jauges comparées : taux d'emploi informel et taux de chômage BIT (dernière année) — le paradoxe d'un chômage
      faible et d'une informalité massive ; 3) repère récent tiré de data/actualites.json (indicateur « informalité »),
      présenté à part avec sa propre source, car la définition diffère.
   Valeurs en texte pour les lecteurs d'écran, animation désactivée si l'utilisateur réduit les animations,
   couleurs adaptées au mode sombre et à l'impression. Aucune valeur inventée : sans données, le bloc ne s'affiche pas. */
(() => {
  const n1 = v => (Math.round(v * 10) / 10).toFixed(1).replace(".", ",").replace(/,0$/, "");
  const lastPt = s => ((s && s.points) || []).filter(p => p && typeof p.annee === "number" && typeof p.valeur === "number").sort((a, b) => a.annee - b.annee);
  function block() {
    const SS = ((OBS || {}).series) || [];
    const I = SS.find(s => s.id === "emploi-informel"), U = SS.find(s => s.id === "chomage-bit");
    const ip = lastPt(I); if (!ip.length) return "";
    const i0 = ip[0], i1 = ip[ip.length - 1], on = Math.round(i1.valeur);
    const cells = Array.from({ length: 100 }, (_, k) => `<i class="tsf-q${k < on ? " on" : ""}" style="--d:${Math.floor(k / 10) * 60 + (k % 10) * 12}ms"></i>`).join("");
    /* écart femmes / hommes : seulement s'il figure dans la note de la série (« hommes 85,5 %, femmes 94,5 % ») */
    let gap = "";
    const note = String((I && I.note) || ""), mh = note.match(/hommes\s+(\d+(?:,\d+)?)\s*%/i), mf = note.match(/femmes\s+(\d+(?:,\d+)?)\s*%/i), my = note.match(/En\s+(\d{4})/);
    if (mh && mf) {
      const h = parseFloat(mh[1].replace(",", ".")), f = parseFloat(mf[1].replace(",", ".")), y = my ? my[1] : i1.annee;
      gap = `<div class="tsf-gap" aria-label="Taux d'emploi informel en ${y} : femmes ${n1(f)} %, hommes ${n1(h)} %.">
        <p class="tsf-gt">Femmes et hommes en ${esc(y)}</p>
        <div class="tsf-gr"><span>Femmes</span><span class="tsf-gb" aria-hidden="true"><i style="--w:${f}%;--d:200ms"></i></span><b>${n1(f)} %</b></div>
        <div class="tsf-gr"><span>Hommes</span><span class="tsf-gb" aria-hidden="true"><i class="h" style="--w:${h}%;--d:320ms"></i></span><b>${n1(h)} %</b></div></div>`;
    }
    const up = lastPt(U); const u1 = up.length ? up[up.length - 1] : null;
    const gauge = (lab, v, y, cls, d, src) => `<div class="tsf-j"><div class="tsf-jh"><span>${esc(lab)}</span><b class="${cls}">${n1(v)} %</b></div><span class="tsf-jb" aria-hidden="true"><i class="${cls}" style="--w:${Math.max(v, .8)}%;--d:${d}ms"></i></span><small>${esc(y)} · ${src}</small></div>`;
    const ind = (((ACTU || {}).indicateurs) || []).find(x => /informalit/i.test(String(x.label || "")));
    const recent = ind ? `<p class="tsf-rec"><b>Repère récent :</b> ${esc(ind.label)} : <b>${esc(ind.valeur)}</b> (${esc(ind.periode || "")}) — <a href="${esc(ind.url)}" target="_blank" rel="noopener">${esc(ind.source)}</a>. Indicateur distinct (définition et champ différents), à ne pas comparer directement à la série ci-contre.</p>` : "";
    const para = u1 ? `En ${u1.annee}, le chômage au sens du BIT ne touche que ${n1(u1.valeur)} % des actifs ; mais en ${i1.annee}, ${n1(i1.valeur)} % des personnes en emploi travaillaient dans l'informel. Sans assurance chômage, peu de gens peuvent rester sans activité : la précarité prend la forme du travail informel plutôt que du chômage.` : `En ${i1.annee}, ${n1(i1.valeur)} % des personnes en emploi travaillaient dans l'informel.`;
    return `<section class="s tsf" aria-labelledby="tsfH"><div class="wrap"><div class="sh"><div><div class="kicker">Travail et protection sociale</div><h2 id="tsfH">Travailler sans filet</h2><p>${para}</p></div>${(((ACTU || {}).items) || []).some(x => String(x.theme || "").toLowerCase() === "emploi") ? `<a href="#actualites-emploi">Actualités de l'emploi →</a>` : `<a href="#actualites">Toutes les actualités →</a>`}</div>
      <div class="tsf-grid">
        <figure class="cc-chart tsf-card"><figcaption><b>${esc(I.titre)}</b> : sur 100 personnes en emploi en ${i1.annee}</figcaption>
          <div class="tsf-w" role="img" aria-label="Sur 100 personnes en emploi en ${i1.annee}, environ ${on} travaillent dans l'informel (${n1(i1.valeur)} %)${ip.length > 1 ? `, contre ${n1(i0.valeur)} % en ${i0.annee}` : ""}.">${cells}</div>
          <p class="tsf-leg"><span><i class="tsf-q on" aria-hidden="true"></i> emploi informel (${on})</span><span><i class="tsf-q" aria-hidden="true"></i> emploi formel (${100 - on})</span></p>
          ${ip.length > 1 ? `<p class="tsf-evo">${ip.map(p => `<span><b>${n1(p.valeur)} %</b> ${p.annee}</span>`).join('<span aria-hidden="true">→</span>')}</p>` : ""}
          <p class="cc-src">Source : <a href="${esc(I.url)}" target="_blank" rel="noopener">${esc(I.source)}</a>. Enquêtes aux plans de sondage différents : évolution indicative.</p></figure>
        <figure class="cc-chart tsf-card"><figcaption><b>Le paradoxe ivoirien</b> : peu de chômeurs, beaucoup de travailleurs sans protection</figcaption>
          <div class="tsf-js">${gauge("Emploi informel", i1.valeur, i1.annee, "inf", 100, "enquête ENE")}${u1 ? gauge("Chômage (BIT)", u1.valeur, u1.annee, "cho", 260, "estimation OIT") : ""}</div>
          ${gap}${recent}
          <p class="cc-src">${u1 ? `Chômage : <a href="${esc(U.url)}" target="_blank" rel="noopener">${esc(U.source)}</a>. ` : ""}<a href="#observatoire">Méthodologie et séries complètes dans l'observatoire →</a></p></figure>
      </div></div></section>`;
  }
  const acc = ROUTES.accueil;
  ROUTES.accueil = (arg) => { const h = acc(arg); let b = ""; try { b = block(); } catch (e) { b = ""; } if (!b) return h;
    for (const re of [/(<section class="s popu[\s\S]*?<\/section>)/, /(<section class="s cocoa[\s\S]*?<\/section>)/, /(<section class="s dist[\s\S]*?<\/section>)/]) if (re.test(h)) return h.replace(re, "$1" + b);
    return h + b; };
  const accA = AFTER.accueil;
  AFTER.accueil = (a) => { accA(a);
    const sec = document.querySelector("section.tsf"); if (!sec) return;
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const play = () => { if (reduce) { sec.classList.add("in"); return; } requestAnimationFrame(() => requestAnimationFrame(() => sec.classList.add("in"))); };
    if (reduce || !("IntersectionObserver" in window)) { play(); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { play(); io.disconnect(); } }), { threshold: .2 });
    io.observe(sec);
  };
})();

/* ===== Agent Interface 27/12/2026 — référencement : description propre à chaque rubrique =====
   Jusqu'ici, les rubriques sans contenu précis (#auteur, #cours, #recherche, #observatoire…) gardaient la description
   générique du site dans <meta name="description"> et og:description : les moteurs et les aperçus de partage voyaient
   le même texte partout. Chaque rubrique reçoit désormais un résumé de 120 à 160 caractères ; les pages de contenu
   (cours, article, fiche, épisode…) et #actualites gardent leur propre description. */
(() => {
  const md = document.querySelector('meta[name="description"]'), ogd = document.querySelector('meta[property="og:description"]');
  if (!md) return;
  const D0 = md.content;
  const DESC = {
    accueil: "Sociologie économique de la Côte d'Ivoire par Dr Fabrice TANOH : cours gratuits, articles en libre accès, données, actualités sourcées et débats.",
    auteur: "Dr Fabrice TANOH, maître-assistant en sociologie économique à l'Université Peleforo Gon Coulibaly (Korhogo) : parcours, projets, distinctions et galerie.",
    publications: "Publications scientifiques de Dr Fabrice TANOH : articles, chapitres et communications sur la lecture, l'éducation, l'épargne et l'économie ivoirienne.",
    cours: "Cours gratuits de sociologie économique en libre accès : supports, vidéos et exercices adaptés aux réalités de la Côte d'Ivoire, de la licence au master.",
    savoirs: "Fiches de cours, parcours d'apprentissage, études de cas et quiz de sociologie économique appliqués à la Côte d'Ivoire, du niveau débutant à avancé.",
    recherche: "Recherche en libre accès sur l'économie ivoirienne : articles, notes et rapports sur l'informel, le cacao, l'épargne, le travail et l'inclusion financière.",
    observatoire: "Observatoire de l'économie ivoirienne : séries datées et sourcées sur l'emploi, l'informel, la pauvreté, le cacao et l'inclusion financière, avec cartes.",
    debats: "Débats scientifiques de sociologie économique sur la Côte d'Ivoire : questions ouvertes, positions argumentées et contributions des lecteurs, modérées.",
    podcast: "Socio-Éco, le podcast de sociologie économique : épisodes courts sur l'informel, l'épargne, les tontines, le cacao, le travail et la finance numérique.",
    glossaire: "Glossaire de sociologie économique : capital social, informalité, encastrement, rente, précarité, inclusion financière… définis avec des exemples ivoiriens.",
    bibliotheque: "Bibliothèque ouverte de sociologie économique : ouvrages, articles et rapports en accès libre, classés par thème, pour étudiants et chercheurs.",
    formations: "Formations certifiantes gratuites en sociologie économique et méthodes d'enquête, avec attestation vérifiable, proposées par Dr Fabrice TANOH.",
    medias: "Podcasts, vidéos et formats « 5 minutes pour comprendre » pour saisir l'économie ivoirienne : informel, cacao, mobile money, travail et genre.",
    a: "À propos du blog SOCIOLOGIE DE L'ÉCONOMIE : mission, charte éditoriale, neutralité, transparence et contact de Dr Fabrice TANOH."
  };
  DESC.communaute = DESC.contribuer = DESC.debats;
  const prev = pageTitle;
  pageTitle = function (b, a) {
    const t = prev(b, a);
    try {
      if (b !== "actualites" && (!a || b === "a" || b === "bibliotheque") && md.content === D0 && DESC[b]) {
        md.content = DESC[b]; if (ogd) ogd.content = DESC[b];
      }
    } catch (e) {}
    return t;
  };
})();

/* ===== Agent Interface 28/12/2026 — ACCUEIL : « La finance qui s'élargit » (inclusion financière) =====
   Nouvelle visualisation animée tirée de data/observatoire.json (série « inclusion-financiere », Global Findex)
   et des indicateurs de data/actualites.json (taux de bancarisation strict et taux d'utilisation des services
   financiers de la BCEAO) : 1) colonnes qui montent à l'apparition, une par vague Findex (2014 → 2024), avec le
   gain en points ; 2) « Trois mesures, trois définitions » : barres comparées, chacune avec sa source, sa période et
   un avertissement (champs différents : enquête auprès des adultes vs comptes recensés par la BCEAO) — aucune
   lecture en entonnoir. Valeurs en texte pour les lecteurs d'écran, animation désactivée si l'utilisateur réduit
   les animations, couleurs du mode sombre et de l'impression. Sans données, le bloc ne s'affiche pas. */
(() => {
  const n1 = v => (Math.round(v * 10) / 10).toFixed(1).replace(".", ",").replace(/,0$/, "");
  const pts = s => ((s && s.points) || []).filter(p => p && typeof p.annee === "number" && typeof p.valeur === "number").sort((a, b) => a.annee - b.annee);
  const num = v => { const m = String(v || "").replace(/\s/g, "").match(/(\d+(?:[.,]\d+)?)%/); return m ? parseFloat(m[1].replace(",", ".")) : NaN; };
  function block() {
    const S = (((OBS || {}).series) || []).find(s => s.id === "inclusion-financiere");
    const P = pts(S); if (P.length < 2) return "";
    const a = P[0], z = P[P.length - 1], gain = z.valeur - a.valeur;
    const cols = P.map((p, i) => `<li class="fin-c" style="--h:${p.valeur}%;--d:${120 + i * 160}ms"><span class="fin-v">${n1(p.valeur)} %</span><span class="fin-b" aria-hidden="true"></span><span class="fin-y">${p.annee}</span></li>`).join("");
    const IND = (((ACTU || {}).indicateurs) || []);
    const pick = re => IND.find(x => re.test(String(x.label || "")) && !isNaN(num(x.valeur)));
    const bq = pick(/bancarisation/i), us = pick(/usage|utilisation/i);
    const rows = [];
    if (bq) rows.push({ lab: "Comptes bancaires (taux strict)", v: num(bq.valeur), per: bq.periode, src: bq.source, url: bq.url, cls: "b", def: "comptes ouverts dans les banques, CCP et caisses d'épargne, rapportés à la population adulte" });
    rows.push({ lab: "Adultes déclarant un compte", v: z.valeur, per: String(z.annee), src: "Global Findex (Banque mondiale)", url: S.url, cls: "o", def: "enquête auprès d'environ 1 000 adultes : banque, institution financière ou monnaie mobile" });
    if (us) rows.push({ lab: "Usage des services financiers (élargi)", v: num(us.valeur), per: us.periode, src: us.source, url: us.url, cls: "g", def: "ajoute la microfinance et la monnaie électronique (comptes recensés par la BCEAO)" });
    const bars = rows.map((r, i) => `<li class="fin-r"><div class="fin-rh"><span>${esc(r.lab)}</span><b class="${r.cls}">${n1(r.v)} %</b></div><span class="fin-rb" aria-hidden="true"><i class="${r.cls}" style="--w:${Math.min(r.v, 100)}%;--d:${150 + i * 140}ms"></i></span><small>${esc(r.per || "")} · <a href="${esc(r.url || "#observatoire")}" target="_blank" rel="noopener">${esc(r.src || "")}</a> — ${esc(r.def)}</small></li>`).join("");
    const hasFin = (((ACTU || {}).items) || []).some(x => String(x.theme || "").toLowerCase() === "finance");
    const para = `En ${z.annee}, ${n1(z.valeur)} % des adultes ivoiriens déclarent un compte, contre ${n1(a.valeur)} % en ${a.annee} : +${n1(gain)} points en ${z.annee - a.annee} ans, portés surtout par la monnaie mobile. Mais selon ce que l'on compte, la « bancarisation » ne dit pas la même chose.`;
    return `<section class="s finc" aria-labelledby="fincH"><div class="wrap"><div class="sh"><div><div class="kicker">Finance et inclusion</div><h2 id="fincH">La finance qui s'élargit</h2><p>${para}</p></div>${hasFin ? `<a href="#actualites-finance">Actualités de la finance →</a>` : `<a href="#actualites">Toutes les actualités →</a>`}</div>
      <div class="fin-grid">
        <figure class="cc-chart fin-card"><figcaption><b>${esc(S.titre)}</b> (${esc(S.unite || "%")})</figcaption>
          <ol class="fin-cols" aria-label="Part des adultes possédant un compte : ${P.map(p => `${n1(p.valeur)} % en ${p.annee}`).join(", ")}.">${cols}</ol>
          <p class="fin-gain"><b>+${n1(gain)} points</b> entre ${a.annee} et ${z.annee}, soit environ ${n1(gain / (z.annee - a.annee))} point${gain / (z.annee - a.annee) >= 2 ? "s" : ""} par an en moyenne.</p>
          <p class="cc-src">Source : <a href="${esc(S.url)}" target="_blank" rel="noopener">${esc(S.source)}</a>. Vagues d'enquête espacées de 3 à 4 ans.</p></figure>
        <figure class="cc-chart fin-card"><figcaption><b>Trois mesures, trois définitions</b> : qui compte-t-on comme « bancarisé » ?</figcaption>
          <ul class="fin-rows">${bars}</ul>
          <p class="fin-warn">Ces taux ne s'emboîtent pas : ils reposent sur des sources, des périodes et des champs différents. Leur écart rappelle surtout qu'avoir un compte ne dit rien de son usage réel (épargne, crédit, tontine, transferts).</p>
          <p class="cc-src"><a href="#observatoire">Méthodologie et séries complètes dans l'observatoire →</a></p></figure>
      </div></div></section>`;
  }
  const acc = ROUTES.accueil;
  ROUTES.accueil = (arg) => { const h = acc(arg); let b = ""; try { b = block(); } catch (e) { b = ""; } if (!b) return h;
    for (const re of [/(<section class="s tsf[\s\S]*?<\/section>)/, /(<section class="s popu[\s\S]*?<\/section>)/, /(<section class="s cocoa[\s\S]*?<\/section>)/]) if (re.test(h)) return h.replace(re, "$1" + b);
    return h + b; };
  const accA = AFTER.accueil;
  AFTER.accueil = (x) => { accA(x);
    const sec = document.querySelector("section.finc"); if (!sec) return;
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const play = () => { if (reduce) { sec.classList.add("in"); return; } requestAnimationFrame(() => requestAnimationFrame(() => sec.classList.add("in"))); };
    if (reduce || !("IntersectionObserver" in window)) { play(); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { play(); io.disconnect(); } }), { threshold: .2 });
    io.observe(sec);
  };
})();

/* ===== Agent Interface 29/12/2026 — ACCUEIL : sommaire « Sur cette page » (lisibilité mobile et navigation interne) =====
   L'accueil compte une vingtaine de rubriques (≈ 35 000 px de haut sur téléphone). Sous le bandeau d'ouverture, une barre
   de pastilles « Sur cette page » mène directement à chaque rubrique. Ce sont des boutons (pas des liens #ancre, qui
   déclencheraient le routeur) : défilement doux, instantané si l'utilisateur réduit les animations, compensé de la hauteur
   de l'en-tête collant ; le focus va sur le titre de la rubrique pour les lecteurs d'écran et la navigation au clavier.
   La pastille de la rubrique visible est mise en évidence (aria-current). Chaque rubrique reçoit un id stable (s-…). */
(function () {
  const SHORT = [[/^Le pouls/i, "Le pouls"], [/^Tendances longues/i, "Tendances"], [/^L'actualité en thèmes/i, "Actualité"],
    [/^Inégalités/i, "Inégalités"], [/^Le cacao/i, "Cacao"], [/^Une société/i, "Démographie"], [/^Travailler/i, "Emploi"],
    [/^La finance/i, "Inclusion financière"], [/^Dernières publications/i, "Publications"], [/^À lire/i, "À lire"],
    [/^Articles de fond/i, "Articles de fond"], [/en repères/i, "Repères"], [/\?$/, "Question de la semaine"],
    [/^Les cours/i, "Cours animés"], [/^Fil de la recherche/i, "Fil de la recherche"], [/^Explorer par thème/i, "Thèmes"],
    [/^La lettre/i, "Lettre"], [/^Écouter/i, "Podcast"]];
  const slug = s => "s-" + String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  const reduce = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let io = null;
  function build() {
    const main = document.getElementById("main"); if (!main || document.getElementById("ctoc")) return;
    const hero = main.querySelector("section.hero"); if (!hero) return;
    const secs = [...main.querySelectorAll("section.s")].filter(s => s.querySelector("h2") && !s.closest(".ctoc"));
    if (secs.length < 5) return;
    const used = new Set(), items = [];
    secs.forEach(s => {
      const h = s.querySelector("h2"), t = h.textContent.trim();
      let id = s.id || slug(t); while (used.has(id) || (document.getElementById(id) && document.getElementById(id) !== s)) id += "-2";
      used.add(id); s.id = id; if (!h.id) h.id = id + "-h"; if (!h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1");
      const m = SHORT.find(([rx]) => rx.test(t)); items.push({ id, label: m ? m[1] : (t.length > 26 ? t.slice(0, 24) + "…" : t), full: t });
    });
    const nav = document.createElement("nav");
    nav.id = "ctoc"; nav.className = "ctoc"; nav.setAttribute("aria-label", "Sur cette page");
    nav.innerHTML = `<div class="wrap"><p class="ctoc-t" aria-hidden="true">Sur cette page</p><ul class="ctoc-l">${items.map(i =>
      `<li><button type="button" class="ctoc-b" data-go="${i.id}" title="Aller à : ${i.full.replace(/"/g, "&quot;")}">${i.label}</button></li>`).join("")}</ul></div>`;
    hero.insertAdjacentElement("afterend", nav);
    nav.addEventListener("click", e => {
      const b = e.target.closest("[data-go]"); if (!b) return;
      const s = document.getElementById(b.dataset.go); if (!s) return;
      const top = document.querySelector(".top"), off = top && getComputedStyle(top).position !== "static" ? top.getBoundingClientRect().height : 0;
      const h = s.querySelector("h2"), k = s.querySelector(".kicker"), tg = (k && h && k.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING) ? k : (h || s);
      window.scrollTo({ top: Math.max(0, tg.getBoundingClientRect().top + scrollY - off - 18), behavior: reduce() ? "auto" : "smooth" }); if (h) setTimeout(() => { try { h.focus({ preventScroll: true }); } catch { h.focus(); } }, reduce() ? 0 : 450);
    });
    if (io) io.disconnect();
    if ("IntersectionObserver" in window) {
      const btn = id => nav.querySelector(`[data-go="${id}"]`);
      io = new IntersectionObserver(es => es.forEach(en => {
        if (!en.isIntersecting) return;
        nav.querySelectorAll(".ctoc-b[aria-current]").forEach(x => x.removeAttribute("aria-current"));
        const b = btn(en.target.id); if (b) b.setAttribute("aria-current", "true");
      }), { rootMargin: "-35% 0px -60% 0px" });
      secs.forEach(s => io.observe(s));
    }
  }
  const prev = AFTER.accueil;
  AFTER.accueil = (a) => { const r = prev ? prev(a) : undefined; try { build(); } catch (e) { console.warn("sommaire accueil", e); } return r; };
})();

/* ===== Agent Interface 30/12/2026 — performance : portrait de la page du chercheur (#auteur) en WebP =====
   Le portrait en tête de #auteur est l'image la plus grande affichée à l'ouverture de la page (élément LCP).
   Il restait en JPEG seul (34 Ko en écran standard ou Retina 2x, 91 Ko sur téléphone 3x). On l'enveloppe dans
   <picture> avec les WebP déjà présentes (19 Ko et 50 Ko, mêmes cadrages) ; le JPEG reste en repli.
   Les attributs width/height, fetchpriority="high" et le texte alternatif sont conservés. */
(function () {
  const RX = /<img class="author-photo" src="img\/portrait-toge-480\.jpg"([^>]*?)>/;
  const au = ROUTES.auteur;
  ROUTES.auteur = (arg) => {
    const html = au(arg);
    if (typeof html !== "string" || html.indexOf('class="pic-au"') > -1) return html;
    return html.replace(RX, (m, rest) => {
      const sz = (rest.match(/sizes="([^"]*)"/) || [])[1] || "(max-width: 760px) 180px, 240px";
      return `<picture class="pic-au"><source type="image/webp" srcset="img/thumbs/webp/portrait-toge-480.webp 480w, img/thumbs/webp/portrait-toge-900.webp 840w" sizes="${sz}">${m}</picture>`;
    });
  };
})();

/* ===== Agent Interface 31/12/2026 — page Actualités : « Le rythme de l'actualité » (frise animée des brèves par jour) =====
   Au-dessus de la recherche, une frise compte les brèves publiées chaque jour, du plus ancien au plus récent
   (jours sans brève compris). Chaque colonne non vide est un bouton qui fait défiler jusqu'au jour concerné.
   Les colonnes poussent à l'apparition (désactivé si l'utilisateur réduit les animations) ; chaque bouton porte
   un libellé complet (date et nombre de brèves) pour les lecteurs d'écran ; tirée de data/actualites.json. */
(function () {
  const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const MOISL = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  const D = s => new Date(s + "T12:00:00Z");
  const iso = d => d.toISOString().slice(0, 10);
  const longD = d => `${JOURS[d.getUTCDay()]} ${d.getUTCDate() === 1 ? "1er" : d.getUTCDate()} ${MOISL[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  const prev = AFTER.actualites;
  AFTER.actualites = (a) => { if (prev) prev(a);
    try {
      const L = ((ACTU || {}).items || []).map(i => String(i.date || "").slice(0, 10)).filter(s => /^\d{4}-\d{2}-\d{2}$/.test(s));
      const anchor = $(".ac-q") || $(".ac-f"); if (!L.length || !anchor || $(".ac-rt")) return;
      const N = {}; L.forEach(s => { N[s] = (N[s] || 0) + 1; });
      const ks = Object.keys(N).sort(); let d = D(ks[0]); const end = D(ks[ks.length - 1]); const days = [];
      while (d <= end && days.length < 120) { days.push(iso(d)); d = new Date(d.getTime() + 864e5); }
      const max = Math.max(...Object.values(N));
      $$(".ac-day").forEach(g => { const t = g.querySelector("time"); if (t) g.id = "acd-" + t.getAttribute("datetime"); });
      const busiest = ks.slice().sort((x, y) => N[y] - N[x] || y.localeCompare(x))[0];
      const box = document.createElement("figure"); box.className = "ac-rt"; box.setAttribute("aria-labelledby", "acRtH");
      box.innerHTML = `<figcaption><b id="acRtH">Le rythme de l'actualité</b> <span>${L.length} brèves sur ${days.length} jours · journée la plus dense : ${esc(longD(D(busiest)))} (${N[busiest]})</span></figcaption>
        <ol class="ac-rt-c" style="--n:${days.length}">${days.map((s, i) => { const n = N[s] || 0, x = D(s); const lbl = `${longD(x)} : ${n ? n + " brève" + (n > 1 ? "s" : "") : "aucune brève"}`;
          const tick = (i === 0 || i === days.length - 1 || x.getUTCDate() === 1 || (days.length > 10 && i % 7 === 0)) ? `<i class="ac-rt-t" aria-hidden="true">${x.getUTCDate()} ${MOIS[x.getUTCMonth()]}</i>` : "";
          return `<li style="--h:${n ? Math.max(12, Math.round(n * 100 / max)) : 3}%;--d:${i * 25}ms">${n ? `<button type="button" data-d="${s}" aria-label="${esc(lbl)}" title="${esc(lbl)}"><span class="ac-rt-b"></span><span class="ac-rt-n" aria-hidden="true">${n}</span></button>` : `<span class="ac-rt-b ac-rt-0" role="img" aria-label="${esc(lbl)}"></span>`}${tick}</li>`; }).join("")}</ol>
        <small>Touchez une colonne pour aller aux brèves du jour. Un trait gris signale un jour sans brève retenue.</small>`;
      anchor.before(box);
      box.querySelectorAll("button[data-d]").forEach(b => b.addEventListener("click", () => {
        const g = document.getElementById("acd-" + b.dataset.d); if (!g) return;
        if (g.hidden) { const all = $(".ac-b[data-t='']"); if (all) all.click(); const q = $("#acQ"); if (q && q.value) { q.value = ""; q.dispatchEvent(new Event("input")); } }
        const h = g.querySelector("h3"); if (h) { h.tabIndex = -1; h.scrollIntoView({ behavior: "smooth", block: "start" }); setTimeout(() => h.focus({ preventScroll: true }), 350); }
      }));
      const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce || !("IntersectionObserver" in window)) { box.classList.add("in"); return; }
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { box.classList.add("in"); io.disconnect(); } }), { threshold: .2 });
      io.observe(box);
    } catch (e) {}
  };
})();

/* ===== Agent Interface 02/01/2027 — page Actualités : compteurs animés des « Indicateurs clés » (#actualites) =====
   Animation sobre : à l'apparition de la grille, le premier nombre de chaque indicateur (6,2 %, 82 500 FCFA, 37,09 %…)
   défile de 0 à sa valeur publiée en ~0,9 s (chiffres à chasse fixe, sans saut de mise en page). La valeur exacte reste
   dans la page, lue telle quelle par les lecteurs d'écran (copie masquée), et s'affiche d'emblée si l'utilisateur
   réduit les animations ou si IntersectionObserver manque. Aucun fichier de données modifié. */
(function () {
  const RE = /\d{1,3}(?:[\s\u00a0\u202f]\d{3})+(?:,\d+)?|\d+(?:,\d+)?/;
  function prep(el) {
    if (el.dataset.cu) return null; el.dataset.cu = "1";
    const txt = el.textContent, m = txt.match(RE); if (!m) return null;
    const raw = m[0], dec = (raw.split(",")[1] || "").length, grp = /[\s\u00a0\u202f]/.test(raw);
    const val = parseFloat(raw.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".")); if (!isFinite(val) || val === 0) return null;
    const pre = txt.slice(0, m.index), post = txt.slice(m.index + raw.length);
    el.textContent = "";
    const sr = document.createElement("span"); sr.className = "sr-live"; sr.textContent = txt;
    const vis = document.createElement("span"); vis.className = "ac-cu"; vis.setAttribute("aria-hidden", "true");
    const num = document.createElement("span"); num.className = "ac-cu-n";
    vis.append(document.createTextNode(pre), num, document.createTextNode(post));
    el.append(sr, vis);
    const fmt = v => { let s = v.toFixed(dec).replace(".", ","); if (grp) { const [i, d] = s.split(","); s = i.replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f") + (d ? "," + d : ""); } return s; };
    num.textContent = raw;
    return { num, val, raw, fmt };
  }
  function play(list) {
    const t0 = performance.now(), D = 900;
    list.forEach(o => { o.num.textContent = o.fmt(0); });
    const step = now => { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
      list.forEach(o => { o.num.textContent = k < 1 ? o.fmt(o.val * e) : o.raw; });
      if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  const prev = AFTER.actualites;
  AFTER.actualites = (a) => { if (prev) prev(a);
    try {
      const g = document.querySelector(".ac-ig"); if (!g) return;
      const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce || !("IntersectionObserver" in window) || !window.requestAnimationFrame) return;
      const list = [...g.querySelectorAll(".ac-v")].map(prep).filter(Boolean); if (!list.length) return;
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.disconnect(); play(list); } }), { threshold: .25 });
      io.observe(g);
    } catch (e) {}
  };
})();
