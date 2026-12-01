/* TD en ligne randomisé — moteur (groupe + enseignant). Dépend de window.TD_ETHIQUE.
   La clé du QCM, les pistes et les grilles sont chiffrées dans T.secret ; l'espace enseignant les déchiffre avec le mot de passe de l'enseignant. */
(function () {
  "use strict";
  const T = window.TD_ETHIQUE;
  const L = "ABCD";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = n => String(n).padStart(2, "0");
  function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const normCode = c => String(c || "").trim().toUpperCase().replace(/\s+/g, "");

  /* Clé de correction : déchiffrée seulement dans l'espace enseignant (mot de passe). */
  let KEY = null;
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function unlock(pw) {
    const S = T.secret; if (!S || !window.crypto || !crypto.subtle) throw new Error("indisponible");
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: unb64(S.salt), iterations: S.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(S.iv) }, key, unb64(S.data));
    KEY = JSON.parse(new TextDecoder().decode(clear));
  }

  /* Variante déterministe : même code de séance + même groupe = même sujet. Groupes voisins = cas différents. */
  function variant(code, g) {
    const base = fnv(normCode(code));
    const r = rng(fnv(normCode(code) + "|G" + g));
    const qs = shuffle(T.qcm, r).slice(0, T.nbQcm).map(q => { const order = shuffle([0, 1, 2, 3], r); return { id: q.id, q: q.q, o: order.map(i => q.o[i]), b: KEY ? order.indexOf(KEY.cle[q.id]) : -1 }; });
    const cas = T.cas[(base + g) % T.cas.length];
    const prod = T.productions[(Math.floor(base / 7) + g) % T.productions.length];
    return { code: normCode(code), g, qs, cas, prod, ref: `${normCode(code)}-G${pad(g)}` };
  }
  function scoreA(v, ans) { let ok = 0; v.qs.forEach((q, i) => { if (ans[i] === q.b) ok++; }); return Math.round((ok * T.bareme.A / v.qs.length) * 100) / 100; }
  const members = txt => String(txt || "").split(/\n+/).map(s => s.trim().replace(/\s+/g, " ")).filter(Boolean);

  /* ---------------- copie ---------------- */
  function buildCopy(st) {
    const v = st.v, now = new Date();
    const verif = `TDETH1|${v.code}|${v.g}|${st.ans.map(a => a < 0 ? "-" : L[a]).join("")}`;
    const lines = [
      "TD EN LIGNE — ÉTHIQUE DE LA RECHERCHE",
      "SOCIOLOGIE DE L'ÉCONOMIE - Blog Dr Fabrice TANOH",
      "",
      `Code de séance : ${v.code}   |   Groupe : ${pad(v.g)}   |   Sujet : ${v.ref}`,
      `Envoyée le : ${now.toLocaleDateString("fr-FR")} à ${now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}   |   Durée de travail : ${Math.max(1, Math.round((now - st.t0) / 60000))} min`,
      `Rapporteur : ${st.rapporteur}`,
      "",
      `MEMBRES PRÉSENTS (${st.membres.length}) — chacun reçoit la note du groupe :`,
      ...st.membres.map((m, i) => `${pad(i + 1)}. ${m}`),
      "",
      `PARTIE A — QCM (${T.bareme.A} pts, correction automatique par l'enseignant)`,
      ...v.qs.map((q, i) => `A${i + 1}. ${q.q}\n    → ${st.ans[i] < 0 ? "sans réponse" : L[st.ans[i]] + ") " + q.o[st.ans[i]]}`),
      "",
      `PARTIE B — ÉTUDE DE CAS (${T.bareme.B} pts) : ${v.cas.titre}`,
      ...v.cas.questions.map((q, i) => `B${i + 1}. ${q}\n${st.rep[i] || "(sans réponse)"}\n`),
      `PARTIE C — PRODUCTION (${T.bareme.C} pts) : ${v.prod.titre}`,
      st.prod || "(sans réponse)",
      "",
      "CODE DE VÉRIFICATION (ne pas modifier) :",
      `${verif}|${fnv(verif + "|" + st.membres.join(";")).toString(36).toUpperCase()}`
    ];
    return lines.join("\n");
  }

  /* ---------------- espace groupe ---------------- */
  const st = { v: null, ans: [], rep: ["", "", ""], prod: "", membres: [], rapporteur: "", t0: 0, timer: null, done: false };
  /* Brouillon conservé sur l'appareil : un rechargement ou un retour sur l'onglet ne fait plus perdre le travail du groupe. */
  const DRAFT = "td-ethique-brouillon";
  function saveDraft() { try { localStorage.setItem(DRAFT, JSON.stringify({ code: st.v.code, g: st.v.g, ans: st.ans, rep: st.rep, prod: st.prod, membres: st.membres, rapporteur: st.rapporteur, t0: st.t0, done: st.done, depot: st.depot || null })); } catch (e) {} }
  function loadDraft() { try { const d = JSON.parse(localStorage.getItem(DRAFT) || "null"); if (!d || !d.code || Date.now() - d.t0 > 6 * 3600e3) return false; Object.assign(st, d, { v: variant(d.code, d.g) }); return true; } catch (e) { return false; } }
  function clearDraft() { try { localStorage.removeItem(DRAFT); } catch (e) {} }

  function renderStart(box) {
    const opts = Array.from({ length: T.groupes }, (_, i) => `<option value="${i + 1}">Groupe ${pad(i + 1)}</option>`).join("");
    box.innerHTML = `
      <div class="td-card">
        <div class="td-k">Étape 1 sur 3 · Identification du groupe</div>
        <p class="td-muted">Un seul ordinateur ou téléphone par groupe. Le code de séance est donné par l'enseignant au début du TD : chaque groupe reçoit un sujet différent, tiré au sort.</p>
        <div class="td-row">
          <label>Code de séance<input id="tdCode" autocomplete="off" placeholder="Ex. : ETH-0312" maxlength="20"></label>
          <label>Groupe de TD<select id="tdG"><option value="">Choisir…</option>${opts}</select></label>
        </div>
        <label>Nom et prénoms du rapporteur<input id="tdRap" maxlength="80" autocomplete="off"></label>
        <label>Membres présents — un nom par ligne (${T.min} à ${T.max})<textarea id="tdMem" rows="8" placeholder="KOUASSI Aya Marie&#10;TRAORÉ Ibrahim&#10;…"></textarea></label>
        <div class="td-count" id="tdCount">0 membre</div>
        <div class="td-note">Seuls les étudiants inscrits dans cette liste recevront la note du groupe. Les absents ne doivent pas y figurer.</div>
        <button class="td-btn" id="tdGo">Tirer notre sujet et commencer</button>
        <div class="td-err" id="tdErr" role="alert"></div>
      </div>
      <p class="td-muted" style="text-align:right"><a href="#" id="tdProf">Espace enseignant du TD (accès protégé)</a></p>`;
    $("#tdProf").onclick = e => { e.preventDefault(); renderLogin(box); };
    const upd = () => { const n = members($("#tdMem").value).length; const c = $("#tdCount"); c.textContent = `${n} membre${n > 1 ? "s" : ""}`; c.className = "td-count " + (n >= T.min && n <= T.max ? "ok" : n ? "ko" : ""); };
    $("#tdMem").addEventListener("input", upd);
    $("#tdGo").onclick = () => {
      const code = normCode($("#tdCode").value), g = +$("#tdG").value, rap = $("#tdRap").value.trim(), mem = members($("#tdMem").value);
      const err = [];
      if (code.length < 4) err.push("Saisissez le code de séance donné par l'enseignant.");
      if (!g) err.push("Choisissez votre groupe.");
      if (rap.length < 4) err.push("Indiquez le nom du rapporteur.");
      if (mem.length < T.min || mem.length > T.max) err.push(`La liste doit compter entre ${T.min} et ${T.max} membres (actuellement ${mem.length}).`);
      if (new Set(mem.map(m => m.toLowerCase())).size !== mem.length) err.push("Un nom figure deux fois dans la liste.");
      if (err.length) { $("#tdErr").innerHTML = err.map(esc).join("<br>"); return; }
      Object.assign(st, { v: variant(code, g), ans: Array(T.nbQcm).fill(-1), rep: ["", "", ""], prod: "", membres: mem, rapporteur: rap, t0: Date.now(), done: false, depot: null });
      saveDraft();
      renderWork(box);
    };
  }

  function renderWork(box) {
    const v = st.v;
    box.innerHTML = `
      <div class="td-bar"><span><b>Groupe ${pad(v.g)}</b> · sujet ${esc(v.ref)} · ${st.membres.length} membres</span><span id="tdTime" class="td-time"></span></div>
      <div class="td-card"><div class="td-k">Étape 2 sur 3 · Partie A — QCM (${T.bareme.A} points)</div><p class="td-muted">Une seule bonne réponse par question. Discutez en groupe avant de cocher.</p>
        ${v.qs.map((q, i) => `<fieldset class="td-q"><legend>A${i + 1}. ${esc(q.q)}</legend>${q.o.map((o, j) => `<label class="td-opt"><input type="radio" name="a${i}" value="${j}"> <b>${L[j]}</b> ${esc(o)}</label>`).join("")}</fieldset>`).join("")}
      </div>
      <div class="td-card"><div class="td-k">Partie B — Étude de cas (${T.bareme.B} points)</div><h3>${esc(v.cas.titre)}</h3><p class="td-case">${esc(v.cas.texte)}</p>
        ${v.cas.questions.map((q, i) => `<label class="td-open">B${i + 1}. ${esc(q)}<textarea data-b="${i}" rows="5"></textarea></label>`).join("")}
      </div>
      <div class="td-card"><div class="td-k">Partie C — Production (${T.bareme.C} points)</div><h3>${esc(v.prod.titre)}</h3><p>${esc(v.prod.consigne)}</p><textarea id="tdProd" rows="8"></textarea></div>
      <div class="td-card"><div class="td-k">Étape 3 sur 3 · Remise de la copie</div><p class="td-muted">Vérifiez vos réponses : après validation, la copie n'est plus modifiable.</p><button class="td-btn" id="tdEnd">Valider la copie du groupe</button><div class="td-err" id="tdErr2" role="alert"></div></div>`;
    box.querySelectorAll('input[type=radio]').forEach(r => { if (st.ans[+r.name.slice(1)] === +r.value) r.checked = true; r.addEventListener("change", e => { st.ans[+e.target.name.slice(1)] = +e.target.value; saveDraft(); }); });
    box.querySelectorAll("textarea[data-b]").forEach(t => { t.value = st.rep[+t.dataset.b] || ""; t.addEventListener("input", e => { st.rep[+e.target.dataset.b] = e.target.value.trim(); saveDraft(); }); });
    $("#tdProd").value = st.prod || "";
    $("#tdProd").addEventListener("input", e => { st.prod = e.target.value.trim(); saveDraft(); });
    clearInterval(st.timer);
    const tick = () => { const m = Math.floor((Date.now() - st.t0) / 60000); const left = T.duree - m; const e = $("#tdTime"); if (!e) return clearInterval(st.timer); e.textContent = left > 0 ? `${left} min restantes (indicatif)` : `Temps indicatif dépassé de ${-left} min`; e.classList.toggle("late", left <= 5); };
    tick(); st.timer = setInterval(tick, 20000);
    $("#tdEnd").onclick = () => {
      const miss = [];
      st.ans.forEach((a, i) => { if (a < 0) miss.push(`A${i + 1}`); });
      st.rep.forEach((r, i) => { if (r.length < 20) miss.push(`B${i + 1}`); });
      if (st.prod.length < 40) miss.push("C");
      if (miss.length && !confirm(`Réponses manquantes ou très courtes : ${miss.join(", ")}.\nValider quand même la copie ?`)) return;
      clearInterval(st.timer);
      st.done = true; saveDraft();
      renderDone(box);
    };
    (box.scrollIntoView ? box.scrollIntoView({ block: "start" }) : window.scrollTo(0, 0));
  }

  function renderDone(box) {
    const txt = buildCopy(st);
    const subject = `TD Éthique — ${st.v.code} — Groupe ${pad(st.v.g)}`;
    const href = `mailto:${T.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(txt)}`;
    box.innerHTML = `
      <div class="td-card td-ok"><div class="td-k">Copie validée</div>
        <div class="td-note" id="tdDepot" role="status">Enregistrement de la copie sur le site…</div>
        <p><b>Envoyez aussi la copie par e-mail à l'enseignant</b> (double sécurité) : le bouton ouvre votre messagerie avec le message déjà rempli ; il ne reste qu'à appuyer sur « Envoyer ».</p>
        <div class="td-actions"><a class="td-btn" id="tdMail" href="${esc(href)}" target="_blank" rel="noopener">Envoyer la copie par e-mail</a><button class="td-btn td-ghost" id="tdCopy">Copier la copie</button><button class="td-btn td-ghost" id="tdDl">Télécharger (.txt)</button><button class="td-btn td-ghost" id="tdNew">Nouvelle copie (autre groupe)</button></div>
        <p class="td-muted">Si votre messagerie ne s'ouvre pas ou coupe le texte : cliquez sur « Copier la copie », puis collez-la dans un e-mail adressé à <b>${esc(T.email)}</b> avec pour objet <b>${esc(subject)}</b>.</p>
        <pre class="td-pre">${esc(txt)}</pre></div>`;
    $("#tdCopy").onclick = async () => { try { await navigator.clipboard.writeText(txt); $("#tdCopy").textContent = "Copiée ✓"; } catch { const r = document.createRange(); r.selectNodeContents($(".td-pre")); getSelection().removeAllRanges(); getSelection().addRange(r); $("#tdCopy").textContent = "Texte sélectionné : Ctrl+C"; } };
    $("#tdNew").onclick = () => { if (!confirm("Effacer cette copie de l'appareil et recommencer pour un autre groupe ? Vérifiez d'abord qu'elle a bien été envoyée.")) return; clearDraft(); Object.assign(st, { v: null, done: false, depot: null }); renderStart(box); };
    $("#tdDl").onclick = () => saveFile(`td-ethique-${st.v.code}-groupe-${pad(st.v.g)}.txt`, txt, "text/plain");
    deposer(txt);
    (box.scrollIntoView ? box.scrollIntoView({ block: "start" }) : window.scrollTo(0, 0));
  }

  /* Dépôt de la copie sur le site public (espace enseignant protégé). Sur claude.ai, l'API n'existe pas : on le signale. */
  async function deposer(txt) {
    const el = $("#tdDepot"); if (!el) return;
    const show = (html, ok) => { el.innerHTML = html; el.style.borderLeftColor = ok ? "var(--green)" : "var(--orange)"; };
    if (st.depot && st.depot.txt === txt) return show(`<b>Copie enregistrée sur le site</b> le ${esc(st.depot.quand)} ✓ L'enseignant la retrouve dans son espace protégé.`, true);
    if (deposer.busy === txt) return; /* évite un double envoi quand la page est redessinée */
    deposer.busy = txt;
    show("Enregistrement de la copie sur le site…");
    try {
      const r = await fetch("/api/td-copies", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ td: "ethique", code: st.v.code, g: st.v.g, rapporteur: st.rapporteur, membres: st.membres, copie: txt, verif: (txt.match(/TDETH1\|[^\n]+/) || [""])[0] }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) throw new Error(d.error || "Erreur " + r.status);
      const t = new Date(d.recu || Date.now());
      st.depot = { txt, quand: t.toLocaleDateString("fr-FR") + " à " + t.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) }; saveDraft();
      show(`<b>Copie enregistrée sur le site</b> le ${esc(st.depot.quand)} ✓ L'enseignant la retrouve dans son espace protégé.`, true);
    } catch (e) {
      show(`<b>La copie n'a pas pu être enregistrée sur le site</b> (${esc(e.message || "connexion")}). Vérifiez la connexion puis <a href="#" id="tdRetry">réessayez</a> ; envoyez-la en tout cas par e-mail ci-dessous.`, false);
      const a = $("#tdRetry"); if (a) a.onclick = ev => { ev.preventDefault(); deposer(txt); };
    } finally { deposer.busy = null; }
  }

  async function saveFile(name, text, type) {
    const blob = new Blob(["﻿" + text], { type: type + ";charset=utf-8" });
    /* Sur claude.ai : capacité « downloads ». Sur le site public, elle n'existe pas (cloud.js lève une erreur) : téléchargement classique. */
    let d = null; try { d = window.claude && window.claude.use ? await window.claude.use("downloads") : null; } catch (e) { d = null; }
    if (d && d.save) { try { await d.save({ filename: name, data: blob }); } catch (e) {} return; }
    if (navigator.msSaveOrOpenBlob) { navigator.msSaveOrOpenBlob(blob, name); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------------- espace enseignant ---------------- */
  function renderLogin(box) {
    if (KEY) return renderTeacher(box);
    box.innerHTML = `
      <div class="td-card"><div class="td-k">Espace enseignant du TD</div>
        <p class="td-muted">Réservé à l'enseignant : les sujets, la clé du QCM et les pistes de correction ne s'affichent qu'avec le mot de passe.</p>
        <label>Mot de passe enseignant<input id="tPw" type="password" autocomplete="current-password"></label>
        <button class="td-btn" id="tLog">Ouvrir l'espace enseignant</button> <button class="td-btn td-ghost" id="tBack">Retour à l'espace des groupes</button>
        <div class="td-err" id="tLogErr" role="alert"></div></div>`;
    const go = async () => { const b = $("#tLog"); b.disabled = true; $("#tLogErr").textContent = ""; try { await unlock($("#tPw").value); renderTeacher(box); } catch (e) { $("#tLogErr").textContent = "Mot de passe incorrect."; b.disabled = false; } };
    $("#tLog").onclick = go; $("#tPw").addEventListener("keydown", e => { if (e.key === "Enter") go(); });
    $("#tBack").onclick = () => renderStart(box);
  }
  const releve = [];
  let ONLINE = [], CUR = null;
  function parseCopy(txt) {
    const m = String(txt).match(/TDETH1\|([A-Z0-9\-_.]+)\|(\d{1,2})\|([A-D\-]+)\|([A-Z0-9]+)/);
    if (!m) return null;
    const mem = [], lines = String(txt).split(/\r?\n/);
    const k = lines.findIndex(l => /^MEMBRES PRÉSENTS/.test(l));
    /* Tolérant aux messageries qui reformatent la liste (« 1. » au lieu de « 01. », espaces ajoutés). */
    if (k >= 0) for (let i = k + 1; i < lines.length; i++) { const l = lines[i].trim(); if (!l) { if (mem.length) break; continue; } const mm = l.match(/^\d{1,2}[.)]\s*(.+)$/); if (!mm) break; mem.push(mm[1].trim().replace(/\s+/g, " ")); }
    const verif = `TDETH1|${m[1]}|${m[2]}|${m[3]}`;
    const intact = fnv(verif + "|" + mem.join(";")).toString(36).toUpperCase() === m[4];
    return { code: m[1], g: +m[2], ans: m[3].split("").map(c => L.indexOf(c)), mem, intact };
  }

  function renderTeacher(box) {
    if (!KEY) return renderLogin(box);
    box.innerHTML = `
      <div class="td-card"><div class="td-k">Copies reçues sur le site</div>
        <p class="td-muted">Les copies validées par les groupes s'enregistrent ici automatiquement (le dernier envoi d'un groupe remplace le précédent). Cliquez sur « Corriger » : la copie s'ouvre dans le correcteur ci-dessous et la note est enregistrée sur le site.</p>
        <div class="td-row"><label>Code de séance (facultatif)<input id="tOnCode" placeholder="Toutes les séances" maxlength="20"></label><button class="td-btn" id="tOnLoad" style="align-self:end">Afficher les copies reçues</button></div>
        <form id="tOnTok"><label>Jeton administrateur du site (ADMIN_TOKEN, le même que pour la console de modération)<input id="tOnTokIn" type="password" autocomplete="off" placeholder="Collez votre jeton puis appuyez sur Entrée"></label><button class="td-btn td-ghost" id="tOnTokOk" type="submit">Valider le jeton et afficher les copies</button></form>
        <p class="td-muted" id="tOnTokState" hidden>Jeton enregistré sur cet appareil. <a href="#" id="tOnTokChange">Changer de jeton</a></p>
        <div id="tOnList"></div></div>
      <div class="td-card"><div class="td-k">Préparer la séance</div>
        <p class="td-muted">Choisissez un code de séance nouveau pour chaque séance (par exemple ETH-0312) et écrivez-le au tableau. Les 14 sujets en découlent automatiquement.</p>
        <div class="td-row"><label>Code de séance<input id="tCode" placeholder="ETH-0312" maxlength="20"></label><button class="td-btn" id="tShow" style="align-self:end">Voir les 14 sujets et corrigés</button></div>
        <div id="tList"></div></div>
      <div class="td-card"><div class="td-k">Corriger une copie reçue</div>
        <p class="td-muted">Copie ouverte depuis la liste ci-dessus, ou collez ici l'e-mail reçu d'un groupe : la partie A est recalculée automatiquement à partir du code de vérification ; notez les parties B et C avec la grille.</p>
        <textarea id="tPaste" rows="6" placeholder="Collez le texte complet de la copie…"></textarea>
        <button class="td-btn" id="tParse">Analyser la copie</button><div id="tRes"></div></div>
      <div class="td-card"><div class="td-k">Relevé de notes de la séance</div><div id="tReleve" class="td-muted">Aucune copie notée pour l'instant.</div></div>`;
    /* Même jeton que la console de modération (cloud.js : sessionStorage ou localStorage « lse_admin_token »). */
    const tokGet = () => { try { return (localStorage.getItem("lse_admin_token") || sessionStorage.getItem("lse_admin_token") || "").trim(); } catch (e) { return ""; } };
    const tokSet = v => { try { if (v) { localStorage.setItem("lse_admin_token", v); sessionStorage.setItem("lse_admin_token", v); } else { localStorage.removeItem("lse_admin_token"); sessionStorage.removeItem("lse_admin_token"); } } catch (e) {} };
    const tokUi = () => { const has = !!tokGet(); $("#tOnTok").hidden = has; $("#tOnTokState").hidden = !has; };
    async function loadOnline() {
      const out = $("#tOnList"), tok = tokGet();
      tokUi();
      if (!tok) { out.innerHTML = `<div class="td-err">Saisissez votre jeton administrateur pour afficher les copies.</div>`; return; }
      out.innerHTML = `<p class="td-muted">Chargement…</p>`;
      try {
        const code = normCode($("#tOnCode").value);
        const r = await fetch(`/api/td-copies?td=ethique${code ? "&code=" + encodeURIComponent(code) : ""}`, { headers: { authorization: "Bearer " + tok } });
        if (r.status === 401) { const d401 = await r.json().catch(() => ({})); tokSet(""); tokUi(); out.innerHTML = `<div class="td-err"><b>Jeton refusé par le site.</b> ${esc(d401.error && d401.error !== "Accès refusé" ? d401.error : "Vérifiez qu'il s'agit exactement du jeton ADMIN_TOKEN défini dans Cloudflare (sans espace avant ou après), puis collez-le à nouveau.")}</div>`; return; }
        const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Erreur " + r.status);
        ONLINE = d.items || [];
        /* Relevé de notes : reconstruit à partir des notes enregistrées sur le site. */
        ONLINE.filter(c => c.notes).forEach(c => {
          for (let i = releve.length - 1; i >= 0; i--) if (releve[i].code === c.code && releve[i].g === c.g) releve.splice(i, 1);
          const pc = parseCopy(c.copie), noms = pc && pc.mem.length ? pc.mem : c.membres, abs = c.notes.absents || [];
          noms.forEach(nom => releve.push({ code: c.code, g: c.g, nom, a: c.notes.a, b: c.notes.b, c: c.notes.c, note: abs.includes(nom) ? "ABS" : c.notes.note }));
        });
        renderReleve();
        if (!ONLINE.length) { out.innerHTML = `<p class="td-muted">Aucune copie reçue${code ? " pour la séance " + esc(code) : ""}.</p>`; return; }
        const f = n => String(n).replace(".", ",");
        out.innerHTML = `<table class="td-t"><thead><tr><th>Séance</th><th>Groupe</th><th>Rapporteur</th><th>Membres</th><th>Reçue</th><th>Note</th><th></th></tr></thead><tbody>${ONLINE.map((c, i) => { const t = new Date(c.updated); return `<tr><td>${esc(c.code)}</td><td><b>${pad(c.g)}</b></td><td>${esc(c.rapporteur)}</td><td>${c.membres.length}</td><td>${t.toLocaleDateString("fr-FR")} ${t.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}${c.nb > 1 ? ` <span class="td-muted">(${c.nb} envois)</span>` : ""}</td><td>${c.notes ? `<span class="td-good">${f(c.notes.note)} / 20</span>` : `<span class="td-bad">à corriger</span>`}</td><td><button class="td-btn td-ghost" data-on="${i}" style="margin:0;padding:6px 10px">Corriger</button> <button class="td-btn td-ghost" data-del="${i}" style="margin:0;padding:6px 10px" title="Supprimer cette copie">Supprimer</button></td></tr>`; }).join("")}</tbody></table>
          <p class="td-muted">${ONLINE.length} copie(s) · ${ONLINE.filter(c => c.notes).length} corrigée(s).</p>`;
        out.querySelectorAll("[data-del]").forEach(bt => bt.onclick = async () => {
          const c = ONLINE[+bt.dataset.del];
          if (!confirm(`Supprimer définitivement la copie du groupe ${pad(c.g)} (séance ${c.code}, rapporteur : ${c.rapporteur || "?"}) ?${c.notes ? "\nSa note enregistrée sera aussi supprimée." : ""}\nCette action est irréversible.`)) return;
          bt.disabled = true;
          try {
            const r = await fetch("/api/td-copies", { method: "DELETE", headers: { "content-type": "application/json", authorization: "Bearer " + tokGet() }, body: JSON.stringify({ id: c.id }) });
            const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Erreur " + r.status);
            if (CUR && CUR.id === c.id) CUR = null;
            loadOnline();
          } catch (e) { bt.disabled = false; alert("Suppression impossible : " + (e.message || "connexion")); }
        });
        out.querySelectorAll("[data-on]").forEach(bt => bt.onclick = () => { const c = ONLINE[+bt.dataset.on]; CUR = c; $("#tPaste").value = c.copie; $("#tParse").click(); const res = $("#tRes"); if (res && res.scrollIntoView) res.scrollIntoView({ block: "start" }); });
      } catch (e) { out.innerHTML = `<div class="td-err">Impossible de charger les copies (${esc(e.message || "connexion")}). Sur claude.ai, cette liste n'est disponible que sur le site public.</div>`; }
    }
    $("#tOnLoad").onclick = loadOnline;
    $("#tOnTok").onsubmit = e => {
      e.preventDefault();
      const v = $("#tOnTokIn").value.trim(), out = $("#tOnList");
      if (!v) { out.innerHTML = `<div class="td-err">Collez d'abord votre jeton administrateur dans le champ.</div>`; return; }
      if (v.length <= 20) { out.innerHTML = `<div class="td-err">Ce jeton ne compte que ${v.length} caractères : le site n'accepte que des jetons de plus de 20 caractères. Vérifiez que vous avez collé le jeton complet (ADMIN_TOKEN défini dans Cloudflare).</div>`; return; }
      tokSet(v); $("#tOnTokIn").value = ""; loadOnline();
    };
    $("#tOnTokChange").onclick = e => { e.preventDefault(); tokSet(""); tokUi(); $("#tOnList").innerHTML = ""; $("#tOnTokIn").focus(); };
    tokUi();
    $("#tPaste").addEventListener("input", () => { CUR = null; });
    if (tokGet()) loadOnline();
    $("#tShow").onclick = () => {
      const code = normCode($("#tCode").value); if (code.length < 4) return;
      $("#tList").innerHTML = `<table class="td-t"><thead><tr><th>Groupe</th><th>Clé QCM</th><th>Cas (partie B)</th><th>Production (partie C)</th></tr></thead><tbody>${Array.from({ length: T.groupes }, (_, i) => { const v = variant(code, i + 1); return `<tr><td><b>${pad(i + 1)}</b></td><td><code>${v.qs.map(q => L[q.b]).join(" ")}</code></td><td>${esc(v.cas.titre)}</td><td>${esc(v.prod.titre)}</td></tr>`; }).join("")}</tbody></table>`;
    };
    $("#tParse").onclick = () => {
      const p = parseCopy($("#tPaste").value), out = $("#tRes");
      if (!p) { out.innerHTML = `<div class="td-err">Code de vérification introuvable : collez la copie complète, jusqu'à la dernière ligne.</div>`; return; }
      const v = variant(p.code, p.g), a = scoreA(v, p.ans);
      const cur = CUR && CUR.code === p.code && CUR.g === p.g ? CUR : null;
      out.innerHTML = `
        <div class="td-res">
          <p><b>Groupe ${pad(p.g)}</b> · séance ${esc(p.code)} · ${p.mem.length} membres · ${p.intact ? '<span class="td-good">copie intacte</span>' : '<span class="td-bad">attention : liste des membres ou réponses modifiées après validation</span>'}</p>
          <p>Partie A : <b>${String(a).replace(".", ",")} / ${T.bareme.A}</b> (${v.qs.filter((q, i) => p.ans[i] === q.b).length} bonnes réponses sur ${v.qs.length} · clé : <code>${v.qs.map(q => L[q.b]).join(" ")}</code>)</p>
          <details open><summary>Pistes de correction — ${esc(v.cas.titre)}</summary><p>${esc(KEY.pistes[v.cas.id])}</p></details>
          <details open><summary>Grille de la production — ${esc(v.prod.titre)}</summary><p>${esc(KEY.grilles[v.prod.id])}</p></details>
          <div class="td-row"><label>Partie B (sur ${T.bareme.B})<input id="tB" inputmode="decimal" placeholder="ex. 5,5" required></label><label>Partie C (sur ${T.bareme.C})<input id="tC" inputmode="decimal" placeholder="ex. 3" required></label></div>
          <div class="td-k" style="margin-top:12px">Membres — décochez un étudiant inscrit à tort (absent)</div>
          ${p.mem.length ? "" : `<div class="td-err">Liste des membres illisible dans ce message : vérifiez que la copie est complète.</div>`}<div class="td-mem">${p.mem.map((m, i) => `<label><input type="checkbox" data-m="${i}" checked> ${esc(m)}</label>`).join("")}</div>
          <button class="td-btn" id="tAdd">Calculer la note et l'ajouter au relevé</button><div id="tNote"></div>
        </div>`;
      $("#tAdd").onclick = () => {
        const rb = String($("#tB").value).replace(",", ".").trim(), rc = String($("#tC").value).replace(",", ".").trim();
        if (rb === "" || rc === "" || isNaN(+rb) || isNaN(+rc)) { $("#tNote").innerHTML = `<div class="td-err">Saisissez d'abord la note de la partie B (sur ${T.bareme.B}) et celle de la partie C (sur ${T.bareme.C}) : sans elles, la note ne compterait que la partie A.</div>`; return; }
        const b = Math.min(T.bareme.B, Math.max(0, +rb)), c = Math.min(T.bareme.C, Math.max(0, +rc));
        const note = Math.round((a + b + c) * 4) / 4;
        for (let i = releve.length - 1; i >= 0; i--) if (releve[i].code === p.code && releve[i].g === p.g) releve.splice(i, 1);
        p.mem.forEach((m, i) => releve.push({ code: p.code, g: p.g, nom: m, a, b, c, note: $(`[data-m="${i}"]`).checked ? note : "ABS" }));
        $("#tNote").innerHTML = `<p class="td-good">Note du groupe ${pad(p.g)} : A ${String(a).replace(".", ",")} + B ${String(b).replace(".", ",")} + C ${String(c).replace(".", ",")} = <b>${String(note).replace(".", ",")} / 20</b>, attribuée à ${p.mem.filter((_, i) => $(`[data-m="${i}"]`).checked).length} étudiants.</p>`;
        renderReleve();
        if (cur) {
          const absents = p.mem.filter((_, i) => !$(`[data-m="${i}"]`).checked);
          fetch("/api/td-copies", { method: "PUT", headers: { "content-type": "application/json", authorization: "Bearer " + tokGet() }, body: JSON.stringify({ id: cur.id, notes: { a, b, c, note, absents } }) })
            .then(r => { if (!r.ok) throw 0; cur.notes = { a, b, c, note, absents }; $("#tNote").insertAdjacentHTML("beforeend", `<p class="td-good">Note enregistrée sur le site.</p>`); loadOnline(); })
            .catch(() => $("#tNote").insertAdjacentHTML("beforeend", `<div class="td-err">La note n'a pas pu être enregistrée sur le site (elle reste dans le relevé ci-dessous).</div>`));
        }
      };
      if (cur && cur.notes) { $("#tB").value = String(cur.notes.b).replace(".", ","); $("#tC").value = String(cur.notes.c).replace(".", ","); (cur.notes.absents || []).forEach(n => { const k = p.mem.indexOf(n); if (k >= 0) $(`[data-m="${k}"]`).checked = false; }); }
    };
  }
  function renderReleve() {
    const box = $("#tReleve"); if (!releve.length) return;
    const rows = releve.slice().sort((x, y) => x.g - y.g || x.code.localeCompare(y.code) || x.nom.localeCompare(y.nom, "fr"));
    const codes = [...new Set(rows.map(r => r.code))];
    box.innerHTML = `<table class="td-t"><thead><tr><th>Séance</th><th>Groupe</th><th>Étudiant</th><th>A</th><th>B</th><th>C</th><th>Note /20</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.code)}</td><td>${pad(r.g)}</td><td>${esc(r.nom)}</td><td>${r.a}</td><td>${r.b}</td><td>${r.c}</td><td><b>${r.note}</b></td></tr>`).join("")}</tbody></table>
      <div class="td-actions"><button class="td-btn" id="tCsv">Exporter le relevé (Excel / CSV)</button></div>`;
    $("#tCsv").onclick = () => { const f = n => String(n).replace(".", ","); saveFile(`releve-td-ethique-${codes.length === 1 ? codes[0] : new Date().toISOString().slice(0, 10)}.csv`, ["Séance;Groupe;Étudiant;Partie A;Partie B;Partie C;Note /20", ...rows.map(r => [r.code, pad(r.g), '"' + r.nom.replace(/"/g, '""') + '"', f(r.a), f(r.b), f(r.c), f(r.note)].join(";"))].join("\r\n"), "text/csv"); };
  }

  window.TDEthique = { mount(box, mode) { if (mode === "enseignant") return renderLogin(box); if (st.v || loadDraft()) return st.done ? renderDone(box) : renderWork(box); renderStart(box); }, variant, parseCopy };
})();
