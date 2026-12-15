/* TD en ligne randomisé — « Logiciels de traitement des données quantitatives et qualitatives ».
   Moteur individuel (étudiant + enseignant). Dépend de window.TD_LOGICIELS (td/td-logiciels-data.js).
   La clé du QCM et les résultats attendus sont chiffrés dans T.secret ; l'espace enseignant les déchiffre avec le mot de passe de l'enseignant. */
(function () {
  "use strict";
  const T = window.TD_LOGICIELS;
  const L = "ABCD";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = n => String(n).padStart(2, "0");
  const fr = n => String(n).replace(".", ",");
  function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const normCode = c => String(c || "").trim().toUpperCase().replace(/\s+/g, "");
  const num = v => { const x = parseFloat(String(v ?? "").replace(/\s/g, "").replace(",", ".").replace(/[^0-9.\-]/g, "")); return isNaN(x) ? null : x; };
  const b64e = s => btoa(unescape(encodeURIComponent(s)));
  const b64d = s => decodeURIComponent(escape(atob(s)));

  /* Clé de correction : déchiffrée seulement dans l'espace enseignant. */
  let KEY = null;
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function unlock(pw) {
    const S = T.secret; if (!S || !window.crypto || !crypto.subtle) throw new Error("indisponible");
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: unb64(S.salt), iterations: S.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(S.iv) }, key, unb64(S.data));
    KEY = JSON.parse(new TextDecoder().decode(clear));
  }

  /* Attribution déterministe : même code de séance + même numéro sur la liste = même sujet ; chaque code de séance redistribue les 17 sujets. */
  function sujetDe(code, n) { const perm = shuffle(T.sujets.map(s => s.n), rng(fnv("LOG|" + normCode(code)))); return perm[(n - 1) % perm.length]; }
  function variant(code, n) { const k = sujetDe(code, n); const s = T.sujets.find(x => x.n === k); return { code: normCode(code), n, k, s, ref: `${normCode(code)}-E${pad(n)}-S${pad(k)}` }; }

  /* ---------------- copie ---------------- */
  const FIELDS = [["N", "Nombre d'observations après nettoyage"], ["nv", "Effectif valide"], ["moy", "Moyenne"], ["med", "Médiane"], ["eff", "Effectif de la modalité"], ["pct", "Pourcentage (%)"], ["chi2", "χ²"], ["ddl", "ddl"], ["p", "p"]];
  function buildCopy(st) {
    const v = st.v, s = v.s, now = new Date(), B = st.B;
    const verif = `TDLOG1|${v.code}|${v.n}|${v.k}|${st.ans.map(a => a < 0 ? "-" : L[a]).join("")}`;
    const lines = [
      "TD EN LIGNE — LOGICIELS DE TRAITEMENT DES DONNÉES QUANTITATIVES ET QUALITATIVES",
      "SOCIOLOGIE DE L'ÉCONOMIE - Blog Dr Fabrice TANOH",
      "",
      `Code de séance : ${v.code}   |   N° sur la liste : ${pad(v.n)}   |   Sujet : ${pad(v.k)} (${s.theme})`,
      `Envoyée le : ${now.toLocaleDateString("fr-FR")} à ${now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}   |   Durée de travail : ${Math.max(1, Math.round((now - st.t0) / 60000))} min`,
      `Étudiant : ${st.nom}${st.mat ? "   |   N° d'étudiant : " + st.mat : ""}`,
      "",
      `EXERCICE 1 — QCM (${T.bareme.A} pts, correction automatique)`,
      ...s.qcm.map((q, i) => `Q${i + 1}. ${q.q}\n    → ${st.ans[i] < 0 ? "sans réponse" : L[st.ans[i]] + ") " + q.o[st.ans[i]]}`),
      "",
      `EXERCICE 2 — APPLICATION (${T.bareme.B} pts)`,
      "2.1 Anomalies corrigées :",
      ...B.anom.map((a, i) => `   ${i + 1}. identifiant ${a.id || "?"} · variable ${a.var || "?"} · ${a.pb || "?"} → ${a.cor || "?"}`),
      `   N après nettoyage : ${B.N || "?"}`,
      `2.2 ${s.xvar} : n valide = ${B.nv || "?"} ; moyenne = ${B.moy || "?"} ; médiane = ${B.med || "?"} ; « ${s.pctmod} » pour ${s.pctvar} : ${B.eff || "?"} soit ${B.pct || "?"} %`,
      `2.3 Chi² ${s.pair[0]} × ${s.pair[1]} : χ² = ${B.chi2 || "?"} ; ddl = ${B.ddl || "?"} ; p = ${B.p || "?"} ; effectifs théoriques tous ≥ 5 : ${B.cond || "?"}`,
      `    Conclusion : ${B.concl || "(sans réponse)"}`,
      "2.4 Codage des extraits :",
      ...s.extraits.map((x, i) => `   Extrait ${i + 1} : ${(B.codes[i] || []).join(", ") || "(aucun code)"} — ${B.just[i] || "(sans justification)"}`),
      `2.5 Interprétation : ${B.interp || "(sans réponse)"}`,
      "",
      "RÉPONSES CODÉES (ne pas modifier) :",
      `REPB|${b64e(JSON.stringify(B))}`,
      "CODE DE VÉRIFICATION (ne pas modifier) :",
      `${verif}|${fnv(verif + "|" + st.nom).toString(36).toUpperCase()}`
    ];
    return lines.join("\n");
  }

  /* ---------------- espace étudiant ---------------- */
  const emptyB = () => ({ anom: [{}, {}, {}], N: "", nv: "", moy: "", med: "", eff: "", pct: "", chi2: "", ddl: "", p: "", cond: "", concl: "", codes: [[], [], []], just: ["", "", ""], interp: "" });
  const st = { v: null, ans: [], B: emptyB(), nom: "", mat: "", t0: 0, timer: null, done: false };
  const DRAFT = "td-logiciels-brouillon";
  function saveDraft() { try { localStorage.setItem(DRAFT, JSON.stringify({ code: st.v.code, n: st.v.n, ans: st.ans, B: st.B, nom: st.nom, mat: st.mat, t0: st.t0, done: st.done, depot: st.depot || null })); } catch (e) {} }
  function loadDraft() { try { const d = JSON.parse(localStorage.getItem(DRAFT) || "null"); if (!d || !d.code || Date.now() - d.t0 > 6 * 3600e3) return false; Object.assign(st, d, { v: variant(d.code, d.n) }); return true; } catch (e) { return false; } }
  function clearDraft() { try { localStorage.removeItem(DRAFT); } catch (e) {} }

  function renderStart(box) {
    const opts = Array.from({ length: T.etudiants }, (_, i) => `<option value="${i + 1}">N° ${pad(i + 1)}</option>`).join("");
    box.innerHTML = `
      <div class="td-card">
        <div class="td-k">Étape 1 sur 3 · Identification</div>
        <p class="td-muted">TD individuel sur ordinateur, ${T.duree} minutes. Le code de séance est donné par l'enseignant au début du TD. Avec votre numéro sur la liste d'appel, il vous attribue l'un des 17 sujets : chacun a sa propre base de données, son QCM et ses extraits d'entretien. Les données sont fictives.</p>
        <div class="td-row">
          <label>Code de séance<input id="tdCode" autocomplete="off" placeholder="Ex. : LOG-1801" maxlength="20"></label>
          <label>Votre numéro sur la liste d'appel<select id="tdN"><option value="">Choisir…</option>${opts}</select></label>
        </div>
        <div class="td-row">
          <label>Nom et prénoms<input id="tdNom" maxlength="80" autocomplete="off"></label>
          <label>N° d'étudiant (facultatif)<input id="tdMat" maxlength="30" autocomplete="off"></label>
        </div>
        <div class="td-note">Logiciels nécessaires : LibreOffice Calc ou Excel, et JASP ou jamovi (gratuits). Gardez la fiche de cours ouverte si l'enseignant l'autorise.</div>
        <button class="td-btn" id="tdGo">Recevoir mon sujet et commencer</button>
        <div class="td-err" id="tdErr" role="alert"></div>
      </div>
      <p class="td-muted" style="text-align:right"><a href="#" id="tdProf">Espace enseignant du TD (accès protégé)</a></p>`;
    $("#tdProf").onclick = e => { e.preventDefault(); renderLogin(box); };
    $("#tdGo").onclick = () => {
      const code = normCode($("#tdCode").value), n = +$("#tdN").value, nom = $("#tdNom").value.trim().replace(/\s+/g, " "), mat = $("#tdMat").value.trim();
      const err = [];
      if (code.length < 4) err.push("Saisissez le code de séance donné par l'enseignant.");
      if (!n) err.push("Choisissez votre numéro sur la liste d'appel.");
      if (nom.length < 4) err.push("Indiquez votre nom et vos prénoms.");
      if (err.length) { $("#tdErr").innerHTML = err.map(esc).join("<br>"); return; }
      Object.assign(st, { v: variant(code, n), ans: Array(10).fill(-1), B: emptyB(), nom, mat, t0: Date.now(), done: false, depot: null });
      saveDraft(); renderWork(box);
    };
  }

  function inp(id, val, ph = "") { return `<input data-f="${id}" value="${esc(val)}" placeholder="${esc(ph)}" autocomplete="off">`; }
  function renderWork(box) {
    const v = st.v, s = v.s, B = st.B;
    box.innerHTML = `
      <div class="td-bar"><span><b>${esc(st.nom)}</b> · N° ${pad(v.n)} · <b>sujet ${pad(v.k)}</b> — ${esc(s.theme)}</span><span id="tdTime" class="td-time"></span></div>
      <div class="td-card"><div class="td-k">Étape 2 sur 3 · Exercice 1 — QCM (${T.bareme.A} points, environ 15 min)</div><p class="td-muted">Une seule bonne réponse par question : 1 point par bonne réponse, 0 sinon.</p>
        ${s.qcm.map((q, i) => `<fieldset class="td-q"><legend>Q${i + 1}. ${esc(q.q)}</legend>${q.o.map((o, j) => `<label class="td-opt"><input type="radio" name="a${i}" value="${j}"> <b>${L[j]}</b> ${esc(o)}</label>`).join("")}</fieldset>`).join("")}
      </div>
      <div class="td-card"><div class="td-k">Exercice 2 — Application sur ordinateur (${T.bareme.B} points, environ 30 min)</div>
        <p>Une équipe a mené ${esc(s.enquete)}. Votre fichier contient <b>${s.n_brut} lignes brutes</b> (feuille « Donnees ») et le dictionnaire des variables (feuille « Dictionnaire »). <i>Données fictives.</i></p>
        <button class="td-btn" id="tdXlsx">Télécharger ma base de données (Excel)</button>
        <details><summary>Voir les variables</summary><table class="td-t"><tbody>${s.variables.map(([a, b]) => `<tr><td><code>${esc(a)}</code></td><td>${esc(b)}</td></tr>`).join("")}</tbody></table></details>
        <h3>2.1 Nettoyage (2,5 points)</h3>
        <p class="td-muted">La base contient 3 anomalies : doublon, valeur hors plage, non-réponse codée 999, codage incohérent ou nombre saisi comme texte. Corrigez-les dans le tableur, enregistrez la base en .csv, puis décrivez-les.</p>
        ${[0, 1, 2].map(i => `<div class="td-row td-row4"><label>Identifiant<input data-a="${i}" data-k="id" value="${esc(B.anom[i].id || "")}" placeholder="R012"></label><label>Variable<input data-a="${i}" data-k="var" value="${esc(B.anom[i].var || "")}"></label><label>Anomalie constatée<input data-a="${i}" data-k="pb" value="${esc(B.anom[i].pb || "")}"></label><label>Correction appliquée<input data-a="${i}" data-k="cor" value="${esc(B.anom[i].cor || "")}"></label></div>`).join("")}
        <label>Nombre d'observations après nettoyage (N)${inp("N", B.N)}</label>
        <h3>2.2 Statistiques descriptives (2 points)</h3>
        <p class="td-muted">Variable <b>${esc(s.xvar)}</b> (${esc(s.unite)}), sur les valeurs valides. Puis effectif et pourcentage (sur N) de la modalité « <b>${esc(s.pctmod)}</b> » de <b>${esc(s.pctvar)}</b>. Deux décimales, virgule acceptée.</p>
        <div class="td-row td-row3"><label>n valide${inp("nv", B.nv)}</label><label>Moyenne${inp("moy", B.moy)}</label><label>Médiane${inp("med", B.med)}</label></div>
        <div class="td-row"><label>Effectif « ${esc(s.pctmod)} »${inp("eff", B.eff)}</label><label>Pourcentage (%)${inp("pct", B.pct)}</label></div>
        <h3>2.3 Test du Chi² (3 points)</h3>
        <p class="td-muted">Dans JASP ou jamovi, testez la relation entre <b>${esc(s.pair[0])}</b> et <b>${esc(s.pair[1])}</b> (sans correction de continuité).</p>
        <div class="td-row td-row3"><label>χ²${inp("chi2", B.chi2)}</label><label>ddl${inp("ddl", B.ddl)}</label><label>p${inp("p", B.p, "ex. 0,034 ou < 0,001")}</label></div>
        <label>Les effectifs théoriques sont-ils tous au moins égaux à 5 ?<select data-f="cond"><option value="">Choisir…</option><option${B.cond === "Oui" ? " selected" : ""}>Oui</option><option${B.cond === "Non" ? " selected" : ""}>Non</option></select></label>
        <label class="td-open">Conclusion au seuil de 5 % (2 à 3 lignes)<textarea data-f="concl" rows="3">${esc(B.concl)}</textarea></label>
        <h3>2.4 Codage qualitatif (1,5 point)</h3>
        <p class="td-muted">Pour chaque extrait, cochez un ou deux codes de la grille et justifiez en quelques mots.</p>
        <table class="td-t"><tbody>${s.codes.map(([c, d]) => `<tr><td><b>${esc(c)}</b></td><td>${esc(d)}</td></tr>`).join("")}</tbody></table>
        ${s.extraits.map((x, i) => `<div class="td-q"><p class="td-case">« ${esc(x)} »</p><div class="td-mem">${s.codes.map(([c]) => `<label><input type="checkbox" data-c="${i}" value="${esc(c)}"${(B.codes[i] || []).includes(c) ? " checked" : ""}> ${esc(c)}</label>`).join("")}</div><label>Justification<input data-j="${i}" value="${esc(B.just[i])}"></label></div>`).join("")}
        <h3>2.5 Interprétation (1 point)</h3>
        <label class="td-open">En 3 à 4 lignes, rapprochez le résultat du Chi² d'un des extraits : que comprend-on de plus grâce au qualitatif ? Quelle prudence s'impose ?<textarea data-f="interp" rows="4">${esc(B.interp)}</textarea></label>
      </div>
      <div class="td-card"><div class="td-k">Étape 3 sur 3 · Remise de la copie</div><p class="td-muted">Vérifiez vos réponses : après validation, la copie n'est plus modifiable. Gardez votre fichier .csv nettoyé : l'enseignant peut vous le demander.</p><button class="td-btn" id="tdEnd">Valider ma copie</button></div>`;
    box.querySelectorAll('input[type=radio]').forEach(r => { if (st.ans[+r.name.slice(1)] === +r.value) r.checked = true; r.addEventListener("change", e => { st.ans[+e.target.name.slice(1)] = +e.target.value; saveDraft(); }); });
    box.querySelectorAll("[data-f]").forEach(el => el.addEventListener("input", e => { st.B[e.target.dataset.f] = e.target.value.trim(); saveDraft(); }));
    box.querySelectorAll("select[data-f]").forEach(el => el.addEventListener("change", e => { st.B[e.target.dataset.f] = e.target.value; saveDraft(); }));
    box.querySelectorAll("[data-a]").forEach(el => el.addEventListener("input", e => { st.B.anom[+e.target.dataset.a][e.target.dataset.k] = e.target.value.trim(); saveDraft(); }));
    box.querySelectorAll("[data-c]").forEach(el => el.addEventListener("change", e => { const i = +e.target.dataset.c; st.B.codes[i] = [...box.querySelectorAll(`[data-c="${i}"]:checked`)].map(x => x.value); saveDraft(); }));
    box.querySelectorAll("[data-j]").forEach(el => el.addEventListener("input", e => { st.B.just[+e.target.dataset.j] = e.target.value.trim(); saveDraft(); }));
    $("#tdXlsx").onclick = () => { const bin = unb64(s.xlsx); saveFile(`Sujet_${pad(v.k)}_donnees.xlsx`, new Blob([bin], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); };
    clearInterval(st.timer);
    const tick = () => { const m = Math.floor((Date.now() - st.t0) / 60000); const left = T.duree - m; const e = $("#tdTime"); if (!e) return clearInterval(st.timer); e.textContent = left > 0 ? `${left} min restantes (indicatif)` : `Temps indicatif dépassé de ${-left} min`; e.classList.toggle("late", left <= 5); };
    tick(); st.timer = setInterval(tick, 20000);
    $("#tdEnd").onclick = () => {
      const miss = [];
      st.ans.forEach((a, i) => { if (a < 0) miss.push(`Q${i + 1}`); });
      ["N", "nv", "moy", "med", "chi2", "p"].forEach(f => { if (!st.B[f]) miss.push(f === "N" ? "N" : f); });
      if (st.B.interp.length < 30) miss.push("2.5");
      if (miss.length && !confirm(`Réponses manquantes ou très courtes : ${miss.join(", ")}.\nValider quand même la copie ?`)) return;
      clearInterval(st.timer); st.done = true; saveDraft(); renderDone(box);
    };
    (box.scrollIntoView ? box.scrollIntoView({ block: "start" }) : window.scrollTo(0, 0));
  }

  function renderDone(box) {
    const txt = buildCopy(st);
    const subject = `TD Logiciels — ${st.v.code} — N° ${pad(st.v.n)} — ${st.nom}`;
    const href = `mailto:${T.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(txt)}`;
    box.innerHTML = `
      <div class="td-card td-ok"><div class="td-k">Copie validée</div>
        <div class="td-note" id="tdDepot" role="status">Enregistrement de la copie sur le site…</div>
        <p><b>Envoyez aussi la copie par e-mail à l'enseignant</b> (double sécurité) : le bouton ouvre votre messagerie avec le message déjà rempli ; il ne reste qu'à appuyer sur « Envoyer ».</p>
        <div class="td-actions"><a class="td-btn" href="${esc(href)}" target="_blank" rel="noopener">Envoyer la copie par e-mail</a><button class="td-btn td-ghost" id="tdCopy">Copier la copie</button><button class="td-btn td-ghost" id="tdDl">Télécharger (.txt)</button><button class="td-btn td-ghost" id="tdNew">Nouvelle copie (autre étudiant)</button></div>
        <p class="td-muted">Si votre messagerie ne s'ouvre pas ou coupe le texte : cliquez sur « Copier la copie », puis collez-la dans un e-mail adressé à <b>${esc(T.email)}</b> avec pour objet <b>${esc(subject)}</b>.</p>
        <pre class="td-pre">${esc(txt)}</pre></div>`;
    $("#tdCopy").onclick = async () => { try { await navigator.clipboard.writeText(txt); $("#tdCopy").textContent = "Copiée ✓"; } catch { const r = document.createRange(); r.selectNodeContents($(".td-pre")); getSelection().removeAllRanges(); getSelection().addRange(r); $("#tdCopy").textContent = "Texte sélectionné : Ctrl+C"; } };
    $("#tdNew").onclick = () => { if (!confirm("Effacer cette copie de l'appareil et recommencer pour un autre étudiant ? Vérifiez d'abord qu'elle a bien été envoyée.")) return; clearDraft(); Object.assign(st, { v: null, done: false, depot: null }); renderStart(box); };
    $("#tdDl").onclick = () => saveFile(`td-logiciels-${st.v.code}-n${pad(st.v.n)}.txt`, new Blob(["﻿" + txt], { type: "text/plain;charset=utf-8" }));
    deposer(txt);
    (box.scrollIntoView ? box.scrollIntoView({ block: "start" }) : window.scrollTo(0, 0));
  }

  async function deposer(txt) {
    const el = $("#tdDepot"); if (!el) return;
    const show = (html, ok) => { el.innerHTML = html; el.style.borderLeftColor = ok ? "var(--green)" : "var(--orange)"; };
    if (st.depot && st.depot.txt === txt) return show(`<b>Copie enregistrée sur le site</b> le ${esc(st.depot.quand)} ✓ L'enseignant la retrouve dans son espace protégé.`, true);
    if (deposer.busy === txt) return;
    deposer.busy = txt; show("Enregistrement de la copie sur le site…");
    try {
      const r = await fetch("/api/td-copies", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ td: "logiciels", code: st.v.code, g: st.v.n, rapporteur: st.nom, membres: [st.nom], copie: txt, verif: (txt.match(/TDLOG1\|[^\n]+/) || [""])[0] }) });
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

  async function saveFile(name, blob) {
    let d = null; try { d = window.claude && window.claude.use ? await window.claude.use("downloads") : null; } catch (e) { d = null; }
    if (d && d.save) { try { await d.save({ filename: name, data: blob }); } catch (e) {} return; }
    if (navigator.msSaveOrOpenBlob) { navigator.msSaveOrOpenBlob(blob, name); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------------- correction automatique (espace enseignant) ---------------- */
  function parseCopy(txt) {
    const m = String(txt).match(/TDLOG1\|([A-Z0-9\-_.]+)\|(\d{1,2})\|(\d{1,2})\|([A-D\-]{10})\|([A-Z0-9]+)/);
    if (!m) return null;
    const nomL = String(txt).match(/^Étudiant : (.+?)(?:\s{3}\|\s{3}N° d'étudiant : (.+))?$/m);
    const nom = nomL ? nomL[1].trim() : "";
    const verif = `TDLOG1|${m[1]}|${m[2]}|${m[3]}|${m[4]}`;
    let B = null; const rb = String(txt).match(/REPB\|([A-Za-z0-9+/=]+)/); if (rb) try { B = JSON.parse(b64d(rb[1])); } catch (e) { B = null; }
    return { code: m[1], n: +m[2], k: +m[3], ans: m[4].split("").map(c => L.indexOf(c)), nom, mat: nomL && nomL[2] ? nomL[2].trim() : "", B, intact: fnv(verif + "|" + nom).toString(36).toUpperCase() === m[5] };
  }
  const close = (a, b, tol) => a !== null && Math.abs(a - b) <= tol;
  function scoreA(k, ans) { const cle = KEY.cle[pad(k)]; let ok = 0; ans.forEach((a, i) => { if (a >= 0 && L[a] === cle[i]) ok++; }); return ok * T.bareme.A / 10; }
  function autoB(k, B) {
    const C = KEY.corr[pad(k)], det = []; let pts = 0;
    const add = (lab, ok, p, attendu) => { det.push({ lab, ok, p: ok ? p : 0, max: p, attendu }); if (ok) pts += p; };
    const ids = (B.anom || []).map(a => String(a.id || "").trim().toUpperCase());
    C.anomalies.forEach(a => add(`Anomalie ${a.id} (${a.type})`, ids.includes(a.id), 0.5, `${a.id} · ${a.var} · ${a.brut} → ${a.correction}`));
    add("N après nettoyage", num(B.N) === C.N, 0.5, C.N);
    add("n valide", num(B.nv) === C.n, 0.4, C.n);
    add("Moyenne", close(num(B.moy), C.moyenne, 0.011), 0.4, fr(C.moyenne));
    add("Médiane", close(num(B.med), C.mediane, 0.011), 0.4, fr(C.mediane));
    add("Effectif de la modalité", num(B.eff) === C.effectif, 0.4, C.effectif);
    add("Pourcentage", close(num(B.pct), C.pct, 0.15), 0.4, fr(C.pct) + " %");
    const pOk = C.p < 0.001 ? (/</.test(B.p || "") || close(num(B.p), C.p, 0.0011)) : close(num(B.p), C.p, 0.0011);
    add("χ²", close(num(B.chi2), C.chi2, 0.011), 1 / 3, fr(C.chi2));
    add("ddl", num(B.ddl) === C.ddl, 1 / 3, C.ddl);
    add("p", pOk, 1 / 3, C.p < 0.001 ? "< 0,001" : fr(C.p));
    add("Condition des effectifs théoriques", B.cond === "Oui", 0.5, `Oui (minimum ${fr(C.min_attendu)})`);
    C.codage.forEach((exp, i) => add(`Codage extrait ${i + 1}`, (B.codes && B.codes[i] || []).some(c => exp.includes(c)), 0.5, exp.join(", ")));
    return { pts: Math.round(pts * 100) / 100, det, C };
  }

  /* ---------------- espace enseignant ---------------- */
  function renderLogin(box) {
    if (KEY) return renderTeacher(box);
    box.innerHTML = `
      <div class="td-card"><div class="td-k">Espace enseignant du TD</div>
        <p class="td-muted">Réservé à l'enseignant : la clé du QCM et les résultats attendus ne s'affichent qu'avec le mot de passe.</p>
        <label>Mot de passe enseignant<input id="tPw" type="password" autocomplete="current-password"></label>
        <button class="td-btn" id="tLog">Ouvrir l'espace enseignant</button> <button class="td-btn td-ghost" id="tBack">Retour à l'espace étudiant</button>
        <div class="td-err" id="tLogErr" role="alert"></div></div>`;
    const go = async () => { const b = $("#tLog"); b.disabled = true; $("#tLogErr").textContent = ""; try { await unlock($("#tPw").value); renderTeacher(box); } catch (e) { $("#tLogErr").textContent = "Mot de passe incorrect."; b.disabled = false; } };
    $("#tLog").onclick = go; $("#tPw").addEventListener("keydown", e => { if (e.key === "Enter") go(); });
    $("#tBack").onclick = () => renderStart(box);
  }
  const releve = []; let ONLINE = [], CUR = null;
  function renderTeacher(box) {
    if (!KEY) return renderLogin(box);
    box.innerHTML = `
      <div class="td-card"><div class="td-k">Copies reçues sur le site</div>
        <p class="td-muted">Les copies validées s'enregistrent ici (le dernier envoi d'un étudiant remplace le précédent). « Corriger » ouvre la copie dans le correcteur ci-dessous.</p>
        <div class="td-row"><label>Code de séance (facultatif)<input id="tOnCode" placeholder="Toutes les séances" maxlength="20"></label><button class="td-btn" id="tOnLoad" style="align-self:end">Afficher les copies reçues</button></div>
        <form id="tOnTok"><label>Jeton administrateur du site (ADMIN_TOKEN, le même que pour la console de modération)<input id="tOnTokIn" type="password" autocomplete="off" placeholder="Collez votre jeton puis appuyez sur Entrée"></label><button class="td-btn td-ghost" type="submit">Valider le jeton et afficher les copies</button></form>
        <p class="td-muted" id="tOnTokState" hidden>Jeton enregistré sur cet appareil. <a href="#" id="tOnTokChange">Changer de jeton</a></p>
        <div id="tOnList"></div></div>
      <div class="td-card"><div class="td-k">Préparer la séance</div>
        <p class="td-muted">Choisissez un code de séance nouveau (par exemple LOG-1801) et écrivez-le au tableau. Les 17 sujets sont redistribués selon ce code et le numéro de chaque étudiant sur la liste d'appel.</p>
        <div class="td-row"><label>Code de séance<input id="tCode" placeholder="LOG-1801" maxlength="20"></label><button class="td-btn" id="tShow" style="align-self:end">Voir la répartition et les clés</button></div>
        <div id="tList"></div></div>
      <div class="td-card"><div class="td-k">Corriger une copie</div>
        <p class="td-muted">Copie ouverte depuis la liste, ou collez l'e-mail reçu : le QCM et les résultats chiffrés sont vérifiés automatiquement ; vous complétez la note de l'exercice 2 (conclusion, interprétation, fichier .csv).</p>
        <textarea id="tPaste" rows="6" placeholder="Collez le texte complet de la copie…"></textarea>
        <button class="td-btn" id="tParse">Analyser la copie</button><div id="tRes"></div></div>
      <div class="td-card"><div class="td-k">Relevé de notes</div><div id="tReleve" class="td-muted">Aucune copie notée pour l'instant.</div></div>`;
    const tokGet = () => { try { return (localStorage.getItem("lse_admin_token") || sessionStorage.getItem("lse_admin_token") || "").trim(); } catch (e) { return ""; } };
    const tokSet = v => { try { if (v) { localStorage.setItem("lse_admin_token", v); sessionStorage.setItem("lse_admin_token", v); } else { localStorage.removeItem("lse_admin_token"); sessionStorage.removeItem("lse_admin_token"); } } catch (e) {} };
    const tokUi = () => { const has = !!tokGet(); $("#tOnTok").hidden = has; $("#tOnTokState").hidden = !has; };
    async function loadOnline() {
      const out = $("#tOnList"), tok = tokGet(); tokUi();
      if (!tok) { out.innerHTML = `<div class="td-err">Saisissez votre jeton administrateur pour afficher les copies.</div>`; return; }
      out.innerHTML = `<p class="td-muted">Chargement…</p>`;
      try {
        const code = normCode($("#tOnCode").value);
        const r = await fetch(`/api/td-copies?td=logiciels${code ? "&code=" + encodeURIComponent(code) : ""}`, { headers: { authorization: "Bearer " + tok } });
        if (r.status === 401) { const d = await r.json().catch(() => ({})); tokSet(""); tokUi(); out.innerHTML = `<div class="td-err"><b>Jeton refusé par le site.</b> ${esc(d.error || "")}</div>`; return; }
        const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Erreur " + r.status);
        ONLINE = d.items || [];
        ONLINE.filter(c => c.notes).forEach(c => { for (let i = releve.length - 1; i >= 0; i--) if (releve[i].code === c.code && releve[i].n === c.g) releve.splice(i, 1); const p = parseCopy(c.copie); releve.push({ code: c.code, n: c.g, k: p ? p.k : 0, nom: c.rapporteur, a: c.notes.a, b: c.notes.b, note: c.notes.note }); });
        renderReleve();
        if (!ONLINE.length) { out.innerHTML = `<p class="td-muted">Aucune copie reçue${code ? " pour la séance " + esc(code) : ""}.</p>`; return; }
        out.innerHTML = `<table class="td-t"><thead><tr><th>Séance</th><th>N°</th><th>Étudiant</th><th>Reçue</th><th>Note</th><th></th></tr></thead><tbody>${ONLINE.map((c, i) => { const t = new Date(c.updated); return `<tr><td>${esc(c.code)}</td><td><b>${pad(c.g)}</b></td><td>${esc(c.rapporteur)}</td><td>${t.toLocaleDateString("fr-FR")} ${t.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}${c.nb > 1 ? ` <span class="td-muted">(${c.nb} envois)</span>` : ""}</td><td>${c.notes ? `<span class="td-good">${fr(c.notes.note)} / 20</span>` : `<span class="td-bad">à corriger</span>`}</td><td><button class="td-btn td-ghost" data-on="${i}" style="margin:0;padding:6px 10px">Corriger</button> <button class="td-btn td-ghost" data-del="${i}" style="margin:0;padding:6px 10px">Supprimer</button></td></tr>`; }).join("")}</tbody></table><p class="td-muted">${ONLINE.length} copie(s) · ${ONLINE.filter(c => c.notes).length} corrigée(s).</p>`;
        out.querySelectorAll("[data-del]").forEach(bt => bt.onclick = async () => {
          const c = ONLINE[+bt.dataset.del];
          if (!confirm(`Supprimer définitivement la copie n° ${pad(c.g)} (séance ${c.code}, ${c.rapporteur || "?"}) ? Cette action est irréversible.`)) return;
          bt.disabled = true;
          try { const r = await fetch("/api/td-copies", { method: "DELETE", headers: { "content-type": "application/json", authorization: "Bearer " + tokGet() }, body: JSON.stringify({ id: c.id }) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Erreur " + r.status); if (CUR && CUR.id === c.id) CUR = null; loadOnline(); }
          catch (e) { bt.disabled = false; alert("Suppression impossible : " + (e.message || "connexion")); }
        });
        out.querySelectorAll("[data-on]").forEach(bt => bt.onclick = () => { const c = ONLINE[+bt.dataset.on]; CUR = c; $("#tPaste").value = c.copie; $("#tParse").click(); const res = $("#tRes"); if (res && res.scrollIntoView) res.scrollIntoView({ block: "start" }); });
      } catch (e) { out.innerHTML = `<div class="td-err">Impossible de charger les copies (${esc(e.message || "connexion")}). Sur claude.ai, cette liste n'est disponible que sur le site public.</div>`; }
    }
    $("#tOnLoad").onclick = loadOnline;
    $("#tOnTok").onsubmit = e => { e.preventDefault(); const v = $("#tOnTokIn").value.trim(); if (v.length <= 20) { $("#tOnList").innerHTML = `<div class="td-err">Jeton trop court : collez le jeton complet (ADMIN_TOKEN).</div>`; return; } tokSet(v); $("#tOnTokIn").value = ""; loadOnline(); };
    $("#tOnTokChange").onclick = e => { e.preventDefault(); tokSet(""); tokUi(); $("#tOnList").innerHTML = ""; };
    tokUi(); $("#tPaste").addEventListener("input", () => { CUR = null; });
    if (tokGet()) loadOnline();
    $("#tShow").onclick = () => {
      const code = normCode($("#tCode").value); if (code.length < 4) return;
      $("#tList").innerHTML = `<table class="td-t"><thead><tr><th>N° liste</th><th>Sujet</th><th>Thème</th><th>Clé du QCM</th><th>Chi² attendu</th></tr></thead><tbody>${Array.from({ length: T.etudiants }, (_, i) => { const v = variant(code, i + 1), C = KEY.corr[pad(v.k)]; return `<tr><td><b>${pad(i + 1)}</b></td><td>${pad(v.k)}</td><td>${esc(v.s.theme)}</td><td><code>${KEY.cle[pad(v.k)].split("").join(" ")}</code></td><td>χ² = ${fr(C.chi2)} ; ${C.p < 0.001 ? "p < 0,001" : "p = " + fr(C.p)}</td></tr>`; }).join("")}</tbody></table>`;
    };
    $("#tParse").onclick = () => {
      const p = parseCopy($("#tPaste").value), out = $("#tRes");
      if (!p) { out.innerHTML = `<div class="td-err">Code de vérification introuvable : collez la copie complète, jusqu'à la dernière ligne.</div>`; return; }
      if (sujetDe(p.code, p.n) !== p.k) { out.innerHTML = `<div class="td-err">Incohérence : le sujet ${pad(p.k)} ne correspond pas au n° ${pad(p.n)} pour la séance ${esc(p.code)}.</div>`; return; }
      const a = scoreA(p.k, p.ans), cle = KEY.cle[pad(p.k)], ab = p.B ? autoB(p.k, p.B) : null, C = KEY.corr[pad(p.k)];
      const cur = CUR && CUR.code === p.code && CUR.g === p.n ? CUR : null;
      const s = T.sujets.find(x => x.n === p.k);
      out.innerHTML = `
        <div class="td-res">
          <p><b>${esc(p.nom)}</b> · n° ${pad(p.n)} · sujet ${pad(p.k)} · séance ${esc(p.code)} · ${p.intact ? '<span class="td-good">copie intacte</span>' : '<span class="td-bad">attention : copie modifiée après validation</span>'}</p>
          <p>Exercice 1 (QCM) : <b>${fr(a)} / ${T.bareme.A}</b> · clé : <code>${cle.split("").join(" ")}</code></p>
          ${ab ? `<details open><summary>Exercice 2 — vérification automatique : ${fr(ab.pts)} point(s) sur ${fr(Math.round(ab.det.reduce((t, d) => t + d.max, 0) * 100) / 100)} vérifiables</summary><table class="td-t"><thead><tr><th>Élément</th><th>Attendu</th><th>Points</th></tr></thead><tbody>${ab.det.map(d => `<tr><td>${esc(d.lab)}</td><td>${esc(d.attendu)}</td><td class="${d.ok ? "td-good" : "td-bad"}">${fr(Math.round(d.p * 100) / 100)} / ${fr(Math.round(d.max * 100) / 100)}</td></tr>`).join("")}</tbody></table>
            <p class="td-muted">Tableau croisé attendu (${esc(s.pair[0])} × ${esc(s.pair[1])}) : ${C.la.map((l, i) => `${esc(l)} : ${C.tab[i].map((x, j) => `${esc(C.lb[j])} = ${x}`).join(", ")}`).join(" | ")}. Conclusion attendue : ${C.p < 0.05 ? "rejet de H0 au seuil de 5 % (association dans l'échantillon, pas de causalité)." : "non-rejet de H0 au seuil de 5 % (pas d'association démontrée)."}</p>
            <p class="td-muted">À noter par vous : fichier .csv (0,5), conclusion au seuil de 5 % (1,5), interprétation (1).</p></details>` : `<div class="td-err">Réponses de l'exercice 2 illisibles : notez-le à partir du texte de la copie.</div>`}
          <div class="td-row"><label>Exercice 2 — note totale (sur ${T.bareme.B})<input id="tB" inputmode="decimal" value="${ab ? fr(ab.pts) : ""}"></label></div>
          <p class="td-muted">La valeur proposée correspond aux points vérifiés automatiquement : ajoutez les points de la conclusion, de l'interprétation et du fichier .csv.</p>
          <button class="td-btn" id="tAdd">Calculer la note et l'ajouter au relevé</button><div id="tNote"></div>
        </div>`;
      if (cur && cur.notes) $("#tB").value = fr(cur.notes.b);
      $("#tAdd").onclick = () => {
        const rb = String($("#tB").value).replace(",", ".").trim();
        if (rb === "" || isNaN(+rb)) { $("#tNote").innerHTML = `<div class="td-err">Saisissez la note de l'exercice 2 (sur ${T.bareme.B}).</div>`; return; }
        const b = Math.min(T.bareme.B, Math.max(0, +rb)), note = Math.round((a + b) * 4) / 4;
        for (let i = releve.length - 1; i >= 0; i--) if (releve[i].code === p.code && releve[i].n === p.n) releve.splice(i, 1);
        releve.push({ code: p.code, n: p.n, k: p.k, nom: p.nom, a, b, note });
        $("#tNote").innerHTML = `<p class="td-good">${esc(p.nom)} : QCM ${fr(a)} + application ${fr(b)} = <b>${fr(note)} / 20</b></p>`;
        renderReleve();
        if (cur) fetch("/api/td-copies", { method: "PUT", headers: { "content-type": "application/json", authorization: "Bearer " + tokGet() }, body: JSON.stringify({ id: cur.id, notes: { a, b, c: 0, note, absents: [] } }) })
          .then(r => { if (!r.ok) throw 0; cur.notes = { a, b, c: 0, note }; $("#tNote").insertAdjacentHTML("beforeend", `<p class="td-good">Note enregistrée sur le site.</p>`); loadOnline(); })
          .catch(() => $("#tNote").insertAdjacentHTML("beforeend", `<div class="td-err">La note n'a pas pu être enregistrée sur le site (elle reste dans le relevé ci-dessous).</div>`));
      };
    };
  }
  function renderReleve() {
    const box = $("#tReleve"); if (!box || !releve.length) return;
    const rows = releve.slice().sort((x, y) => x.code.localeCompare(y.code) || x.n - y.n);
    box.innerHTML = `<table class="td-t"><thead><tr><th>Séance</th><th>N°</th><th>Sujet</th><th>Étudiant</th><th>QCM</th><th>Application</th><th>Note /20</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.code)}</td><td>${pad(r.n)}</td><td>${r.k ? pad(r.k) : ""}</td><td>${esc(r.nom)}</td><td>${fr(r.a)}</td><td>${fr(r.b)}</td><td><b>${fr(r.note)}</b></td></tr>`).join("")}</tbody></table>
      <div class="td-actions"><button class="td-btn" id="tCsv">Exporter le relevé (Excel / CSV)</button></div>`;
    $("#tCsv").onclick = () => saveFile(`releve-td-logiciels-${new Date().toISOString().slice(0, 10)}.csv`, new Blob(["﻿" + ["Séance;N° liste;Sujet;Étudiant;QCM /10;Application /10;Note /20", ...rows.map(r => [r.code, pad(r.n), r.k ? pad(r.k) : "", '"' + String(r.nom).replace(/"/g, '""') + '"', fr(r.a), fr(r.b), fr(r.note)].join(";"))].join("\r\n")], { type: "text/csv;charset=utf-8" }));
  }

  window.TDLogiciels = { mount(box, mode) { if (mode === "enseignant") return renderLogin(box); if (st.v || loadDraft()) return st.done ? renderDone(box) : renderWork(box); renderStart(box); }, variant, parseCopy, sujetDe };
})();
