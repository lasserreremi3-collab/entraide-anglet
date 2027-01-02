// Envois automatiques, lancés par GitHub Actions. Aucun nom ni message n'est écrit dans le journal : il est public.
import * as L from "../public/logique.js";
const PARIS = { timeZone: "Europe/Paris" };
export const jourParis = t => new Intl.DateTimeFormat("fr-CA", { ...PARIS, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
export const heureParis = t => +new Intl.DateTimeFormat("en-GB", { ...PARIS, hour: "2-digit", hourCycle: "h23" }).format(t);
const J = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], MO = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const dit = s => { const d = L.jour(s); return `${J[d.getDay()]} ${d.getDate() === 1 ? "1er" : d.getDate()} ${MO[d.getMonth()]}`; };
const lot = s => s.docs.map(d => ({ id: d.id, ...d.data() }));

const postes = (o, b) => [...new Set(["m", "a"].map(h => Object.entries(o.aff?.[h] || {}).find(([, l]) => l.includes(b))?.[0]).filter(Boolean))].map(k => L.POSTE[k]?.nom || k).join(", puis ");
// Prépare la liste des notifications à envoyer : [{ ben | mail, title, body, hash, tag }]
export async function preparer(db, now, proprietaire = "") {
  const h = heureParis(now), auj = jourParis(now); if (h < 8 || h >= 21) return { envois: [], etat: null, repos: true };
  const refE = db.doc("settings/etat"), avant = (await refE.get()).data(), neuf = !avant, e = { vus: {}, salons: {}, aff: {}, relance: "", ...avant }, envois = [], lim = new Date(+now - 2 * 864e5).toISOString();
  let membres = null; const M = async () => membres ||= lot(await db.collection("members").get()).filter(m => m.actif !== false), a = (m, l) => (m.groups || []).some(g => l.includes(g));
  const vus = {}, nouveau = (k, id) => { vus[k + id] = 1; return !neuf && !e.vus[k + id]; };
  const [salons, reu, son, ouv, cpt] = await Promise.all([db.collection("salons").where("lastAt", ">", lim).get(), db.collection("meetings").where("at", ">", lim).get(), db.collection("sondages").where("at", ">", lim).get(), db.collection("ouv").where("date", ">=", auj).where("date", "<=", L.plus(auj, 45)).get(), db.collection("comptes").where("at", ">", lim).get()].map(p => p.then(lot)));
  const der = {};
  for (const s of salons) { const d = e.salons[s.id] || (neuf ? s.lastAt : lim); der[s.id] = d; if (s.lastAt === d) continue;
    const msg = lot(await db.collection(`salons/${s.id}/messages`).where("at", ">", d).get()).sort((x, y) => x.at < y.at ? -1 : 1); if (!msg.length) continue; der[s.id] = msg[msg.length - 1].at;
    for (const m of (await M()).filter(m => s.kind === "dm" ? s.members.includes(m.id) : a(m, s.groups || []))) { const l = msg.filter(x => x.uid !== m.id); if (!l.length) continue; const x = l[l.length - 1], lu = (await db.doc("chatReads/" + m.id).get()).data()?.reads?.[s.id]; if (lu >= x.at) continue;
      envois.push({ ben: m.id, title: s.kind === "dm" ? x.name : s.name, body: (l.length > 1 ? `${l.length} messages. ` : "") + (s.kind === "dm" ? "" : x.name + " : ") + x.text.slice(0, 140), hash: "salon-" + s.id, tag: "salon-" + s.id }); } }
  for (const m of reu) if (nouveau("r", m.id) && m.date >= auj) for (const x of (await M()).filter(x => a(x, m.groups || []) || (m.people || []).includes(x.id))) envois.push({ ben: x.id, title: "Convocation : " + m.title, body: `${dit(m.date)}${m.start ? " à " + m.start.replace(":", "h") : ""}. Merci de répondre.`, hash: "reunions", tag: "r-" + m.id });
  for (const s of son) if (nouveau("s", s.id)) for (const x of (await M()).filter(x => a(x, s.groups || []))) envois.push({ ben: x.id, title: "Nouveau sondage", body: s.titre, hash: "sondages", tag: "s-" + s.id });
  // Postes publiés : on prévient à la publication, puis seulement les personnes dont le poste change.
  const aff = {}; for (const o of ouv.filter(o => o.publie)) { const la = aff[o.id] = {}; for (const b of new Set(Object.values(o.aff || {}).flatMap(x => Object.values(x).flat()))) la[b] = postes(o, b); if (neuf) continue; const av = e.aff[o.id] || {};
    for (const [b, t] of Object.entries(la)) if (av[b] !== t) envois.push({ ben: b, title: (av[b] ? "Poste modifié, " : "Votre poste du ") + dit(o.date), body: t, hash: "jour-" + o.id, tag: "p-" + o.id });
    for (const b of Object.keys(av)) if (!la[b]) envois.push({ ben: b, title: "Poste modifié, " + dit(o.date), body: "Vous n'avez plus de poste attribué ce jour-là.", hash: "jour-" + o.id, tag: "p-" + o.id }); }
  const dem = cpt.filter(c => c.statut === "attente" && nouveau("c", c.id));
  if (dem.length) { const x = { title: "Demande d'accès", body: dem.length > 1 ? `${dem.length} personnes attendent votre accord.` : `${[dem[0].prenom, dem[0].nom].join(" ").trim() || "Une personne"} attend votre accord.`, hash: "acces", tag: "acces" }; (await M()).filter(m => a(m, ["admin"])).forEach(m => envois.push({ ben: m.id, ...x })); if (proprietaire) envois.push({ mail: proprietaire, ...x }); }
  // Une fois par jour, à partir de 9 h
  let relance = e.relance;
  if (h >= 9 && relance !== auj) { relance = auj; const r = { ...L.REGLAGES, ...(await db.doc("settings/app").get()).data() }, dem1 = L.plus(auj, 1), O = lot(await db.collection("ouv").where("date", ">=", auj).where("date", "<=", L.plus(auj, 125)).get()), rep = Object.fromEntries(lot(await db.collection("rep").where("cloture", ">=", +now - 40 * 864e5).where("cloture", "<=", +now + 125 * 864e5).get()).map(x => [x.id, x])), mem = await M();
    const dernier = e.relance && L.ecart(auj, e.relance) <= 5 ? e.relance : undefined;
    for (const { m, dates } of L.relancesDuJour({ ouv: O, rep, membres: mem, auj, dernier, r, now: +now })) envois.push({ ben: m.id, title: dates.length > 1 ? `${dates.length} dates à remplir` : "Une date à remplir", body: `Venez-vous ${dates.slice(0, 3).map(o => "le " + dit(o.date)).join(", ")}${dates.length > 3 ? "…" : ""} ? Répondez en un geste.`, hash: "accueil", tag: "relance" });
    for (const o of O.filter(o => o.date === dem1)) for (const m of mem.filter(m => L.present(rep[o.id]?.r?.[m.id]))) { const k = o.publie && postes(o, m.id); envois.push({ ben: m.id, title: "À demain", body: `${L.TYPES[o.type]?.nom || "Ouverture"}${k ? ", votre poste : " + k : ""}.`, hash: "jour-" + o.id, tag: "j-" + o.id }); }
    // Publicité : les partenaires dont la date de rappel est arrivée, pour la communication (ou la Présidence si personne n'a ce rôle).
    const rp = L.rappelsPub(lot(await db.collection("pub").get()), auj, O, dernier || L.plus(auj, -1)), cible = mem.filter(x => a(x, ["com"]));
    for (const cle of new Set(rp.map(x => x.cle))) { const l = rp.filter(x => x.cle === cle); for (const x of cible.length ? cible : mem.filter(x => a(x, ["admin"]))) envois.push({ ben: x.id, title: "Publicité à relancer", body: `${l.map(z => z.nom).join(", ")}, pour la vente du ${dit(l[0].date)}.`, hash: "publicite-" + cle, tag: "pub-" + cle }); }
    for (const m of lot(await db.collection("meetings").where("date", "==", dem1).get())) for (const x of mem.filter(x => a(x, m.groups || []) && m.rsvp?.[x.id] !== "non")) envois.push({ ben: x.id, title: "Demain : " + m.title, body: [m.start?.replace(":", "h"), m.place].filter(Boolean).join(", ") || "Voir le détail dans l'appli.", hash: "reunions", tag: "r-" + m.id });
    for (const s of lot(await db.collection("votes").where("cloture", ">", +now).where("cloture", "<", +now + 2 * 864e5).get())) { const d = (await db.doc("sondages/" + s.id).get()).data(); if (d) for (const x of mem.filter(x => a(x, d.groups || []) && !s.r?.[x.id])) envois.push({ ben: x.id, title: "Sondage bientôt clos", body: d.titre, hash: "sondages", tag: "s-" + s.id }); }
    const an = +dem1.slice(0, 4), t = Math.floor((+dem1.slice(5, 7) - 1) / 3) + 1, qui = (await db.doc(`ics/${an}-T${t}`).get()).data()?.r?.[dem1]; if (qui) envois.push({ ben: qui, title: "Commission ICS demain", body: "C'est votre tour, à 9h.", hash: "ics", tag: "ics" }); }
  // Carnet des bénévoles : un rappel par mois, au jour choisi. Rattrapé pendant 4 jours si les envois étaient en panne ce jour-là.
  let carnet = e.carnet || ""; const mois = auj.slice(0, 7), jm = +auj.slice(8);
  if (h >= 9 && carnet !== mois) { const j = (await db.doc("settings/caisse").get()).data()?.carnetJour ?? 25;
    if (j > 0 && jm >= j && jm < j + 5) { carnet = mois; const du = {}; lot(await db.collection("carnet").where("etat", "==", "").get()).forEach(z => (du[z.ben] ||= []).push(z));
      for (const m of await M()) { const l = du[m.id]; if (!l) continue; const p = l.filter(z => !z.essai), n = l.length - p.length, mot = k => `${k} article${k > 1 ? "s" : ""}`;
        envois.push({ ben: m.id, title: "Votre carnet à l'Entraide", body: [p.length ? `${mot(p.length)} à régler, ${L.eur(p.reduce((s, z) => s + z.m, 0))}.` : "", n ? `${mot(n)} à l'essai : à rapporter ou à garder.` : ""].filter(Boolean).join(" "), hash: "carnet-" + m.id, tag: "carnet" }); } } }
  return { envois, etat: { vus, salons: der, aff, relance, carnet, passage: new Date(+now).toISOString() } };
}

export async function passer(db, messagerie, now = new Date(), proprietaire = "", poste = null) {
  const { envois, etat, repos } = await preparer(db, now, proprietaire); if (repos) return { repos };
  await db.doc("settings/etat").set(etat); // noté avant l'envoi : un incident ne provoque jamais de doublons
  if (!envois.length) return { prevus: 0, envoyes: 0 };
  const [cpt, jet] = await Promise.all([db.collection("comptes").where("statut", "==", "ok").get().then(lot), db.collection("pushTokens").get().then(lot)]);
  const uid = {}; cpt.forEach(c => (uid[c.ben] ||= []).push(c.id)); if (proprietaire && envois.some(x => x.mail)) uid["@"] = lot(await db.collection("comptes").where("email", "==", proprietaire).get()).map(c => c.id);
  const msgs = [], deja = new Set(); envois.forEach(({ ben, mail, ...d }) => jet.filter(t => (uid[mail ? "@" : ben] || []).includes(t.uid)).forEach(t => { const k = t.id + d.tag; if (deja.has(k)) return; deja.add(k); msgs.push({ token: t.id, data: d, webpush: { headers: { Urgency: "high", TTL: "86400" } } }); }));
  // Rappel du carnet par e-mail aux personnes sans notification, quand la boîte mail de l'association est branchée.
  let mails = 0; if (poste) { const app = { ...L.REGLAGES, ...(await db.doc("settings/app").get()).data() }, net = s => String(s ?? "").replace(/[\r\n]+/g, " ");
    for (const x of envois.filter(x => x.tag === "carnet" && !jet.some(t => (uid[x.ben] || []).includes(t.uid)))) { const a = (await db.doc("prive/" + x.ben).get()).data()?.email || cpt.find(c => c.ben === x.ben)?.email; if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(a || "")) continue;
      try { await poste.sendMail({ from: { name: net([app.nom, app.ville].filter(Boolean).join(" ")), address: poste.adresse }, to: { name: "", address: a }, subject: x.title, text: `Bonjour,\n\n${x.body}\n\nVous pouvez passer quand vous voulez. Le détail est dans l'appli, page « Mon carnet ».\n\nMerci !` }); mails++; } catch (e) { if (e.command !== "RCPT TO") break; } } }
  let ok = 0; const morts = new Set(), codes = {};
  for (let i = 0; i < msgs.length; i += 400) { const r = await messagerie.sendEach(msgs.slice(i, i + 400)); r.responses.forEach((x, j) => { if (x.success) ok++; else { codes[x.error?.code] = (codes[x.error?.code] || 0) + 1; if (/registration-token-not-registered|invalid-registration-token/.test(x.error?.code)) morts.add(msgs[i + j].token); } }); }
  await Promise.all([...morts].map(t => db.doc("pushTokens/" + t).delete()));
  return { prevus: msgs.length, envoyes: ok, ...(mails ? { mails } : {}), ...(Object.keys(codes).length ? { codes } : {}) };
}
