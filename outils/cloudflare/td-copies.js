// Copies des TD en ligne : dépôt par les groupes, consultation et notation par l'enseignant.
// À déployer en functions/api/td-copies.js (Cloudflare Pages). Utilise la base D1 (binding DB) et le secret ADMIN_TOKEN.
// POST /api/td-copies {td, code, g, rapporteur, membres:[], copie, verif}      → {ok, id, recu}      (public, anti-abus)
// GET  /api/td-copies?td=ethique|logiciels[&code=ETH-0312]   (Authorization: Bearer <ADMIN_TOKEN>) → {items:[…]}
// PUT  /api/td-copies {id, notes:{a,b,c,note,absents:[…]}}  (Authorization: Bearer <ADMIN_TOKEN>) → {ok}
// DELETE /api/td-copies {id}                                   (Authorization: Bearer <ADMIN_TOKEN>) → {ok}  (copie et note supprimées)
// Si l'envoi d'e-mails est configuré (secrets MAIL_*), une copie est aussi envoyée à l'enseignant.
import { json, db, quota, clean, ipHash, isAdmin } from "../../lib/api.js";
import { sendMany, mailConfigured, esc } from "../../lib/mail.js";

const TDS = {
  ethique: { titre: "TD Éthique de la recherche", email: "fabio85tanoh@gmail.com", prefixe: "TDETH1" },
  logiciels: { titre: "TD Logiciels de traitement des données", email: "fabio85tanoh@gmail.com", prefixe: "TDLOG1" }
};

let ready = false;
async function table(env) {
  const D = await db(env);
  if (!ready) {
    await D.prepare(`CREATE TABLE IF NOT EXISTS td_copies (id TEXT PRIMARY KEY, td TEXT, code TEXT, g INTEGER, rapporteur TEXT, membres TEXT, verif TEXT, copie TEXT, nb INTEGER DEFAULT 1, notes TEXT, ip_hash TEXT, created INTEGER, updated INTEGER)`).run();
    ready = true;
  }
  return D;
}
const norm = c => String(c || "").trim().toUpperCase().replace(/\s+/g, "").slice(0, 20);

export async function onRequestPost({ request, env }) {
  try {
    let b; try { b = await request.json(); } catch { return json({ error: "Requête invalide" }, 400); }
    if (b.website) return json({ ok: true }); // pot de miel anti-robots
    const td = TDS[b.td] ? b.td : null; if (!td) return json({ error: "TD inconnu" }, 400);
    const code = norm(b.code), g = parseInt(b.g, 10);
    if (code.length < 4 || !/^[A-Z0-9\-_.]+$/.test(code) || !(g >= 1 && g <= 40)) return json({ error: "Code de séance ou groupe invalide" }, 400);
    const verif = clean(b.verif, 200);
    if (verif.indexOf(`${TDS[td].prefixe}|${code}|${g}|`) !== 0) return json({ error: "Code de vérification incohérent" }, 400);
    const copie = String(b.copie || "").slice(0, 60000);
    if (copie.length < 100 || copie.indexOf(verif) < 0) return json({ error: "Copie incomplète" }, 400);
    if (!(await quota(env, request, "tdcopie", 40))) return json({ error: "Trop d'envois aujourd'hui depuis cet appareil." }, 429);
    const membres = (Array.isArray(b.membres) ? b.membres : []).slice(0, 40).map(m => clean(m, 120)).filter(Boolean);
    const rapporteur = clean(b.rapporteur, 120);
    const D = await table(env); const now = Date.now(); const id = `${td}|${code}|${g}`;
    await D.prepare(`INSERT INTO td_copies (id, td, code, g, rapporteur, membres, verif, copie, nb, notes, ip_hash, created, updated) VALUES (?,?,?,?,?,?,?,?,1,NULL,?,?,?)
      ON CONFLICT(id) DO UPDATE SET rapporteur=excluded.rapporteur, membres=excluded.membres, verif=excluded.verif, copie=excluded.copie, nb=td_copies.nb+1, ip_hash=excluded.ip_hash, updated=excluded.updated`)
      .bind(id, td, code, g, rapporteur, JSON.stringify(membres), verif, copie, await ipHash(request), now, now).run();
    let mail = false;
    if (mailConfigured(env)) {
      try {
        const subject = `${TDS[td].titre} — ${code} — Groupe ${String(g).padStart(2, "0")} (copie déposée sur le site)`;
        await sendMany(env, [{ to: TDS[td].email, subject, text: copie, html: `<pre style="white-space:pre-wrap;font-family:inherit">${esc(copie)}</pre>` }]);
        mail = true;
      } catch (e) { /* le dépôt reste enregistré même si l'e-mail échoue */ }
    }
    return json({ ok: true, id, recu: new Date(now).toISOString(), mail });
  } catch (e) { return json({ error: "Enregistrement impossible pour le moment" }, 500); }
}

// Raison du refus, sans jamais révéler le jeton attendu : aide à diagnostiquer la configuration Cloudflare.
function refus(request, env) {
  const t = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!env.ADMIN_TOKEN) return json({ error: "Le secret ADMIN_TOKEN n'est pas défini dans ce déploiement du site (Cloudflare → projet → Settings → Variables and Secrets, environnement Production, puis nouveau déploiement).", raison: "non_configure" }, 401);
  if (env.ADMIN_TOKEN.length <= 20) return json({ error: `Le secret ADMIN_TOKEN défini dans Cloudflare ne compte que ${env.ADMIN_TOKEN.length} caractères : il en faut plus de 20. Définissez-en un plus long puis redéployez.`, raison: "trop_court" }, 401);
  if (env.ADMIN_TOKEN.trim() !== env.ADMIN_TOKEN) return json({ error: "Le secret ADMIN_TOKEN enregistré dans Cloudflare contient un espace ou un retour à la ligne au début ou à la fin : enregistrez-le à nouveau sans espace, puis redéployez.", raison: "espaces" }, 401);
  return json({ error: `Jeton incorrect : le jeton collé (${t.length} caractères) ne correspond pas au secret ADMIN_TOKEN du site (${env.ADMIN_TOKEN.length} caractères).`, raison: "different" }, 401);
}

export async function onRequestGet({ request, env }) {
  if (!isAdmin(request, env)) return refus(request, env);
  const u = new URL(request.url); const td = TDS[u.searchParams.get("td")] ? u.searchParams.get("td") : "ethique"; const code = norm(u.searchParams.get("code"));
  const D = await table(env);
  const q = code ? D.prepare(`SELECT * FROM td_copies WHERE td = ? AND code = ? ORDER BY g`).bind(td, code)
                 : D.prepare(`SELECT * FROM td_copies WHERE td = ? ORDER BY updated DESC LIMIT 300`).bind(td);
  const { results } = await q.all();
  return json({ items: results.map(r => ({ id: r.id, code: r.code, g: r.g, rapporteur: r.rapporteur, membres: JSON.parse(r.membres || "[]"), verif: r.verif, copie: r.copie, nb: r.nb, notes: r.notes ? JSON.parse(r.notes) : null, created: r.created, updated: r.updated })) });
}

export async function onRequestPut({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Accès refusé" }, 401);
  const b = await request.json().catch(() => ({}));
  const n = b.notes || {}; const num = (x, max) => Math.min(max, Math.max(0, Number(x) || 0));
  const notes = { a: num(n.a, 20), b: num(n.b, 20), c: num(n.c, 20), note: num(n.note, 20), absents: (Array.isArray(n.absents) ? n.absents : []).slice(0, 40).map(x => clean(x, 120)), at: Date.now() };
  const D = await table(env);
  const r = await D.prepare(`UPDATE td_copies SET notes = ? WHERE id = ?`).bind(JSON.stringify(notes), clean(b.id, 80)).run();
  if (!r.meta || !r.meta.changes) return json({ error: "Copie introuvable" }, 404);
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  if (!isAdmin(request, env)) return refus(request, env);
  const b = await request.json().catch(() => ({}));
  const id = clean(b.id, 80); if (!id) return json({ error: "Copie non précisée" }, 400);
  const D = await table(env);
  const r = await D.prepare(`DELETE FROM td_copies WHERE id = ?`).bind(id).run();
  if (!r.meta || !r.meta.changes) return json({ error: "Copie introuvable" }, 404);
  return json({ ok: true });
}
