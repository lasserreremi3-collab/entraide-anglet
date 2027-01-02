/* Appli de l'Entraide, reprise de l'appli Folk'Ondres : même fonctionnement (accueil en pavés, discussions, réunions avec réponses, menu),
   recentrée sur les plannings des bénévoles. L'affichage passe toujours par el(), qui n'interprète jamais le texte comme du HTML. */
import * as L from "./logique.js";
import * as QR from "./qr.js";
import convocations from "./convocations.js"; import { caisse } from "./caisse.js"; import { frais } from "./frais.js"; import { carnet } from "./carnet.js"; import { aides } from "./aides.js";
const { TYPES, POSTES, POSTE, iso, jour, plus, ecart, lundi, present, presents, creneaux } = L;

/* ---------- Utilitaires (repris de Folk'Ondres) ---------- */
const $ = id => document.getElementById(id);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "style") n.style.cssText = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false && c !== "") n.append(c);
  return n;
};
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MC = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const auj = () => iso(new Date());
const maj1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const n1 = d => d === 1 ? "1er" : d;
const fLong = s => { if (!s) return "date inconnue"; const d = jour(s); return `${JOURS[d.getDay()]} ${n1(d.getDate())} ${MOIS[d.getMonth()]}`; };
const fAn = s => fLong(s) + " " + s.slice(0, 4);
const fCourt = s => { if (!s) return "date inconnue"; const d = jour(s); return `${JOURS[d.getDay()].slice(0, 3)}. ${d.getDate()} ${MC[d.getMonth()]}`; };
const fHeure = h => String(h || "").replace(":", "h");
const s_ = (n, mot, pl) => `${n} ${n > 1 ? pl || mot + "s" : mot}`;
const pli = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const euro = n => Number(n || 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const btn = (cls, txt, onclick, plus) => el("button", { type: "button", class: cls, onclick, ...plus }, txt);
const vide = (...t) => el("div", { class: "empty" }, ...t);

const state = { membres: [], ouv: [], rep: {}, meetings: [], salons: [], sondages: [], ics: {}, prive: {}, bons: [], votes: {}, rc: {}, bilans: {}, bonsC: {}, pub: {}, comptes: [], etat: {}, chatReads: {}, r: { ...L.REGLAGES }, touche: new Set(), pret: false, status: "" };
const M = id => state.membres.find(m => m.id === id);
const nomDe = id => M(id)?.name || (id === "support" ? "Support Informatique" : "Ancien bénévole");
const moi = () => M(state.me);
const groupes = () => moi()?.groups || [];
const ROLES = { benevoles: "Répond aux dates, discute, vote aux sondages", bureau: "Crée les réunions et les sondages, écrit dans Annonces", ca: "Reçoit les convocations du conseil", ics: "Voit et échange les tours du mercredi", dossiers: "Reçoit les bénéficiaires, remplit leurs dossiers ICS en entier et remet les aides", noel: "Salon et dates de préparation des jouets", planning: "Répartit les postes, modifie les dates, relance", tresor: "Aides ICS sans la situation des foyers, cotisations, votants, frais, bons cadeaux, carnets", com: "Publicité des déballages, avec ses rappels", caisse: "Ouvre les caisses, encaisse, tient les carnets", admin: "Accès à tout. Valide les inscriptions et attribue les rôles" };
const dans = g => groupes().includes(g);
const actifs = () => state.membres.filter(m => m.actif !== false && !m.support); // les bénévoles, sans le compte Support Informatique
const joignables = () => state.membres.filter(m => m.actif !== false);
const ouvDe = id => state.ouv.find(o => o.id === id);
const repDe = (oid, b = state.me) => { const r = (state.rep[oid]?.r || {})[b], m = !r && M(b), o = m && m.habitudes && ouvDe(oid); return r || (o ? L.reponse(o, state.rep, m) : undefined); };
// Date limite ; pour une date ajoutée tard, la veille ou le jour même.
const cloturePour = (d, r = state.r) => [L.clotureMs(d, r), L.finJour(plus(d, -1))].find(x => x > Date.now()) ?? L.finJour(d);
const clos = o => Date.now() >= (state.rep[o.id]?.cloture ?? L.clotureMs(o.date, state.r));
const GROUPES = [["benevoles", "Bénévoles"], ["bureau", "Secrétariat"], ["ca", "Conseil d'administration"], ["ics", "Commission ICS"], ["dossiers", "Accueil des bénéficiaires"], ["noel", "Opération Noël"], ["planning", "Gestion du planning"], ["tresor", "Trésorerie"], ["com", "Communication"], ["caisse", "Caisse"], ["admin", "Présidence"]];
const G = Object.fromEntries(GROUPES), ENSEMBLES = GROUPES.filter(([k]) => ["benevoles", "bureau", "ca", "ics", "dossiers", "noel", "tresor"].includes(k)); // ceux à qui on adresse un salon, un sondage ou une réunion

function toast(msg, fete) { document.querySelectorAll(".toast").forEach(x => x.remove()); const t = el("div", { class: "toast" + (fete ? " fete" : ""), role: "status" }, msg); document.body.append(t); setTimeout(() => t.remove(), 2800); }
const dAnglet = v => (/^[aeiouyhéèêâîô]/i.test(v) ? "d'" : "de ") + v;
const telOk = t => /^(\+|00)?[\d\s.()-]{9,20}$/.test(t) && t.replace(/\D/g, "").length >= 9;
const erreur = x => x && (x.code === "permission-denied" || x.code === "invalid_argument") ? "Enregistrement refusé : la date limite est passée, ou vous n'avez pas ce droit." : "L'enregistrement a échoué. Vérifiez la connexion et réessayez.";
async function ecrire(f, ok, fete) { try { await f(); if (ok) toast(ok, fete); return true; } catch (e) { console.error(e); toast(erreur(e)); return false; } }
async function copier(t, ok = "Texte copié") { try { await navigator.clipboard.writeText(t); toast(ok); } catch (e) { fenetre("Texte à copier", el("textarea", { rows: 12, readonly: true, onfocus: ev => ev.target.select() }, t)); } }
function confirmer(b, texte, action) { let arme = false; const avant = b.textContent; b.addEventListener("click", () => { if (!arme) { arme = true; b.classList.add("arme"); b.textContent = texte; setTimeout(() => { arme = false; b.classList.remove("arme"); b.textContent = avant; }, 5000); return; } action(); }); return b; }
let fermer = () => {};
// Menu ou fenêtre ouverts sur téléphone : la page derrière est tenue immobile. Sinon l'iPhone fait parfois défiler la page à la place du menu.
let figeY = null;
function fige() {
  const b = document.body, on = matchMedia("(max-width:860px)").matches && (b.classList.contains("menu") || !!$("modal-root").firstChild);
  if (on === (figeY !== null)) return;
  if (on) { figeY = window.scrollY; b.style.top = -figeY + "px"; document.documentElement.classList.add("fige"); }
  else { const y = figeY; figeY = null; document.documentElement.classList.remove("fige"); b.style.top = ""; window.scrollTo(0, y); }
}
function fenetre(titre, corps, large) {
  const root = $("modal-root"), avant = document.activeElement;
  const close = () => { root.replaceChildren(); fige(); document.removeEventListener("keydown", k); if (state.attente) { state.attente = false; render(); } avant?.focus?.({ preventScroll: true }); };
  const k = ev => { if (ev.key === "Escape") close(); };
  document.addEventListener("keydown", k);
  const sheet = el("div", { class: "sheet" + (large ? " large" : ""), role: "dialog", "aria-modal": "true", "aria-label": titre },
    el("header", {}, el("h2", {}, titre), btn("close", "✕", close, { "aria-label": "Fermer" })), corps);
  const ov = el("div", { class: "overlay", onmousedown: ev => { if (ev.target === ov && !sheet.querySelector("form")) close(); } }, sheet);
  // Sur téléphone, le clavier couvre le bas de l'écran : une fenêtre où l'on écrit se place en haut, et le champ touché remonte au-dessus du clavier.
  const ecrit = "input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea"; if (sheet.querySelector(ecrit)) ov.classList.add("saisie");
  sheet.addEventListener("focusin", ev => { if (!ev.target.matches(ecrit) || !matchMedia("(max-width:860px) and (pointer:coarse)").matches) return; if (sheet.getBoundingClientRect().bottom > innerHeight * .55) ov.classList.add("clavier"); const d = ev.target.getBoundingClientRect().bottom - innerHeight * .4; if (d > 0) sheet.scrollTop += d; });
  root.replaceChildren(ov); fige(); if (!sheet.querySelector(".pad")) sheet.querySelector("input:not([type=checkbox]),textarea,select,button.primary")?.focus({ preventScroll: true }); fermer = close; return close;
}
function formulaire(kids, bouton, fn, autres) {
  const err = el("div", { class: "err", role: "alert" }), b = el("button", { class: "primary", type: "submit" }, bouton);
  return el("form", { novalidate: true, onsubmit: async ev => { ev.preventDefault(); err.textContent = ""; b.disabled = true;
    try { const m = await fn(new FormData(ev.target), t => { err.textContent = t; }); if (m) { delete ev.target.dataset.sale; fermer(); toast(m); render(); } } catch (x) { console.error(x); err.textContent = erreur(x); } b.disabled = false; } },
    kids, err, el("div", { class: "actions" }, b, autres));
}
let nId = 0;
const champ = (lab, name, value = "", o = {}) => { const id = "c-" + name + "-" + (++nId); return el("div", { class: "champ" }, el("label", { for: id }, lab), o.type === "textarea" ? el("textarea", { id, name, rows: o.rows || 4, placeholder: o.placeholder }, value) : o.options ? el("select", { id, name }, o.options.map(([v, t]) => el("option", { value: v, selected: String(v) === String(value) }, t))) : el("input", { id, name, value, type: "text", ...o }), o.aide ? el("small", {}, o.aide) : null); };
const coches = (titre, name, liste, sel) => el("fieldset", {}, el("legend", {}, titre), el("div", { class: "coches" }, liste.map(([v, t]) => el("label", {}, el("input", { type: "checkbox", name, value: v, checked: sel.includes(v) }), el("span", {}, t)))));
const val = (fd, k) => String(fd.get(k) || "").trim();
async function csv(nom, lignes) { // point-virgule et marque UTF-8 : s'ouvre directement dans Excel et LibreOffice
  const c = v => { let t = String(v ?? ""); if (/^[=+\-@\t]/.test(t) && !/^-?\d+([.,]\d+)?$/.test(t)) t = "'" + t; return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  if (!state.downloads) return toast("Le téléchargement fonctionne dans la vraie appli.");
  try { await state.downloads.save({ filename: nom, data: "\ufeff" + lignes.map(l => l.map(c).join(";")).join("\r\n") }); } catch (e) { toast("Téléchargement annulé."); }
}
const estIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function imprimer(titre, noeud, nu) {
  const f = el("div", { class: "papier" }, nu ? null : el("div", { class: "entete" }, el("img", { src: "logo.png", alt: "" }), el("div", {}, el("b", {}, state.r.nom + " " + state.r.ville), el("h1", {}, titre))), noeud);
  if (state.demo) return fenetre("Aperçu avant impression", el("div", {}, el("p", { class: "note" }, "Dans la vraie appli, ce bouton lance l'impression."), el("div", { class: "scroll" }, f)), true);
  if (estIOS()) return imprimerPdf(titre, f);
  $("feuille").replaceChildren(f); window.print();
}
async function imprimerPdf(titre, f, o) { // iPhone et iPad : l'impression passe par un PDF
  fenetre("Préparation du document", el("p", { role: "status" }, "Un instant…"));
  try { const nom = titre.replace(/[\\/:*?"<>|]+/g, " ").slice(0, 80).trim() || "Document", d = new File([await (await import("./papier.js")).enPdf(f, titre, o)], nom + ".pdf", { type: "application/pdf" }), u = URL.createObjectURL(d), part = navigator.canShare?.({ files: [d] });
    fenetre("Document prêt", el("div", {}, el("p", {}, part ? "Touchez le bouton, puis choisissez « Imprimer » dans la liste. Vous pouvez aussi l'envoyer ou l'enregistrer." : "Ouvrez le document, puis imprimez-le depuis le menu de partage."), el("div", { class: "actions" }, part ? btn("primary", "🖨️ Imprimer ou envoyer", () => navigator.share({ files: [d] }).catch(() => {})) : null, el("a", { class: part ? "ghost" : "primary", href: u, target: "_blank", rel: "noopener" }, "Ouvrir le PDF"))));
  } catch (e) { console.error(e); fermer(); toast("Le document n'a pas pu être préparé. Vérifiez la connexion."); }
}

/* ---------- Tirer vers le bas pour actualiser ----------
   Sur iPhone, une appli posée sur l'écran d'accueil n'a pas ce geste. Ailleurs, le navigateur le propose déjà.
   Jamais pendant une vente, dans une fenêtre ouverte ou avec un message en cours d'écriture : on perdrait la saisie. */
if (navigator.standalone) { let y0 = null, x0 = 0, d = 0; const SEUIL = 90, rond = el("div", { id: "tirer", role: "status" }, el("span", { "aria-hidden": "true" }, "↻"), el("b", {})); document.body.append(rond);
  const pose = v => { d = v; rond.style.transform = `translate(-50%, ${Math.min(v, 120) * .75 - 70}px)`; rond.style.opacity = Math.min(1, v / 60); rond.firstChild.style.transform = `rotate(${v * 3}deg)`; rond.lastChild.textContent = v >= SEUIL ? "Relâchez pour actualiser" : "Tirez pour actualiser"; }, fin = () => { y0 = null; rond.classList.add("retour"); pose(0); };
  const libre = t => { if (window.scrollY > 0 || route().v === "encaisser" || $("modal-root").firstChild || document.body.classList.contains("menu") || [...document.querySelectorAll(".view textarea,.view .pad")].some(x => x.value !== "")) return false; for (let n = t; n && n !== document.body; n = n.parentElement) if (n.scrollTop > 0) return false; return !t.closest("input,select,canvas"); };
  document.addEventListener("touchstart", e => { y0 = e.touches.length === 1 && libre(e.target) ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; rond.classList.remove("retour"); }, { passive: true });
  document.addEventListener("touchmove", e => { if (y0 === null) return; const v = e.touches[0].clientY - y0, h = Math.abs(e.touches[0].clientX - x0); if (e.touches.length > 1 || window.scrollY > 0 || (d === 0 && h > Math.abs(v))) return fin(); pose(Math.max(0, v - 12)); }, { passive: true });
  document.addEventListener("touchend", () => { if (y0 === null) return; if (d < SEUIL) return fin(); if (!navigator.onLine) { fin(); return toast("Pas de connexion pour l'instant."); } y0 = null; rond.classList.add("tourne"); rond.lastChild.textContent = "Actualisation…"; location.reload(); }); document.addEventListener("touchcancel", () => { if (y0 !== null) fin(); }); }

/* ---------- Écran toujours allumé en caisse ----------
   Le système rend l'écran à la veille quand l'appli passe en arrière-plan : on redemande au retour, et à chaque toucher si le premier essai a été refusé. */
let eveil = null, eveilDem = false;
async function veille() {
  const veut = ["caisse", "encaisser"].includes(route().v) && document.visibilityState === "visible" && !!navigator.wakeLock;
  if (!veut) { const e = eveil; eveil = null; return e?.release().catch(() => {}); }
  if (eveil || eveilDem) return; eveilDem = true;
  try { const e = await navigator.wakeLock.request("screen"); e.addEventListener("release", () => { if (eveil === e) eveil = null; }); eveil = e; } catch (x) {} eveilDem = false;
  if (eveil && !["caisse", "encaisser"].includes(route().v)) veille();
}
for (const x of ["hashchange", "pointerdown", "load"]) window.addEventListener(x, veille); document.addEventListener("visibilitychange", veille);

/* ---------- Navigation ---------- */
const route = () => { const h = location.hash.slice(1), i = h.indexOf("-"); return i < 0 ? { v: h || "accueil" } : { v: h.slice(0, i), id: h.slice(i + 1) }; };
const go = h => { if (location.hash !== "#" + h) location.hash = h; else render(); menu(false); };
window.addEventListener("hashchange", () => { menu(false); fermer(); render(); window.scrollTo(0, 0); });
const menu = on => { document.body.classList.toggle("menu", on ?? !document.body.classList.contains("menu")); $("scrim")?.remove(); if (document.body.classList.contains("menu")) $("app").append(el("div", { id: "scrim", onclick: () => menu(false) })); fige(); };
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.body.classList.contains("menu")) menu(false); });
const PAGES = () => [
  ["accueil", "🏠", "Accueil"], ["planning", "📋", "Planning"], ["calendrier", "📅", "Calendrier"], ["discussions", "💬", "Discussions", nonLus() || ""],
  ["reunions", "🪑", "Réunions"], ["sondages", "📊", "Sondages", sondagesAFaire().length || ""], CX.ouverte() && ["caisse", "💶", "Caisse"], state.tres || state.cais ? ["carnet", "📒", "Carnet des bénévoles"] : moi() && ["carnet", "📒", "Mon carnet", KX.du(state.me).length || ""],
  (state.admin || dans("ics")) && ["ics", "⚖️", "Commission ICS"], state.icsCompta && ["aides", "🤲", "Aides ICS"], ["frais", "🚗", state.tres ? "Frais de déplacement" : "Mes déplacements"],
  (state.plan || state.tres || state.com) && "Gérer", state.plan && ["relances", "🔔", "Relances"], state.admin && ["acces", "🔑", "Accès et rôles", state.comptes.filter(c => c.statut === "attente").length || ""], state.admin && ["benevoles", "👥", "Bénévoles"], state.tres && ["cotisations", "🗳️", "Cotisations et votants"],
  state.tres && ["bons", "🎁", "Bons cadeaux"], state.com && ["publicite", "📣", "Publicité des ventes"], state.admin && ["reglages", "⚙️", "Réglages"]].filter(Boolean);
function renderNav(r) {
  const cur = r.v === "jour" ? "planning" : r.v === "salon" ? "discussions" : r.v === "encaisser" ? "caisse" : r.v;
  const lien = ([h, i, t, n]) => el("button", { class: "navlink", type: "button", "aria-current": cur === h ? "page" : false, onclick: () => go(h) }, el("i", {}, i), el("span", {}, t), n ? el("b", { class: "pastille" }, String(n)) : null);
  $("nav").replaceChildren(el("button", { class: "brand", type: "button", onclick: () => go("accueil") }, el("img", { src: "logo.png", alt: state.r.nom + " " + state.r.ville })),
    ...PAGES().map(p => typeof p === "string" ? el("h2", {}, p) : lien(p)), el("hr"), el("button", { class: "navlink", type: "button", onclick: () => { menu(false); monCompte(); } }, el("i", {}, "👤"), el("span", {}, moi()?.name || "Mon compte")));
  $("bas").replaceChildren(...[["accueil", "🏠", "Accueil"], ["planning", "📋", "Planning"], ["discussions", "💬", "Discuter", nonLus()]].map(([h, i, t, n]) => el("button", { type: "button", "aria-current": cur === h ? "page" : false, onclick: () => go(h) }, el("i", {}, i), t, n ? el("b", { class: "pastille" }, String(n)) : null)),
    el("button", { type: "button", "aria-label": "Ouvrir le menu", onclick: () => menu() }, el("i", {}, "☰"), "Menu"));
}
const VUES = { accueil: () => vAccueil(), planning: r => vPlanning(r.id), calendrier: () => vCalendrier(), jour: r => vJour(r.id), discussions: () => vDiscussions(), salon: r => vSalon(r.id), reunions: () => vReunions(), sondages: () => vSondages(), ics: () => vIcs(), frais: r => FX.vFrais(r.id), aides: r => AX.vAides(r.id), carnet: r => KX.vCarnet(r.id),
  relances: () => vRelances(), caisse: r => CX.vCaisse(r.id), encaisser: r => CX.vEncaisser(r.id), benevoles: () => vBenevoles(), acces: () => vAcces(), cotisations: () => vCotisations(), bons: () => vBons(), publicite: r => vPub(r.id), reglages: () => vReglages() };
const RESERVE = { ics: "ics_", aides: "icsCompta", relances: "plan", benevoles: "admin", acces: "admin", cotisations: "tres", bons: "tres", publicite: "com", reglages: "admin" };
const droits = () => { state.admin = !!(state.owner || dans("admin")); const d = g => state.admin || dans(g); state.plan = d("planning"); state.tres = d("tresor"); state.com = d("com"); state.bur = d("bureau"); state.ics_ = d("ics"); state.cais = d("caisse"); state.icsPlein = !!moi() && !moi().support && moi().actif !== false && (dans("admin") || dans("dossiers")); state.icsCompta = state.icsPlein || (!!moi() && !moi().support && dans("tresor")); };
let prevu = 0;
const render = () => { if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; dessiner(); }); };
document.addEventListener("input", e => { const f = e.target.closest?.("#view form"); if (f) f.dataset.sale = "1"; });
function dessiner() {
  if (!state.pret) return;
  if (state.vueH === location.hash && $("view").querySelector("form[data-sale]")) return; // saisie en cours : on ne l'efface pas
  state.vueH = location.hash;
  droits(); const r = route(); renderNav(r);
  document.title = (nonLus() ? "(" + nonLus() + ") " : "") + state.r.nom + " " + state.r.ville;
  document.documentElement.classList.toggle("inchat", r.v === "salon"); document.documentElement.classList.toggle("encaisse", r.v === "encaisser");
  if (r.v === "salon" && state.chat?.sid === r.id && $("view").contains(state.chat.root)) return remplirChat();
  if (r.v !== "salon" && state.msgStop) { state.msgStop(); state.msgStop = null; state.msgSid = null; state.chat = null; }
  const sc = document.querySelector(".grille")?.parentElement, pos = sc && [sc.scrollLeft, sc.scrollTop], act = document.activeElement?.id, sel = document.activeElement?.selectionStart;
  const corps = RESERVE[r.v] && !state[RESERVE[r.v]] ? vide("Votre rôle ne donne pas accès à cette page.") : (VUES[r.v] || VUES.accueil)(r);
  $("view").replaceChildren(...[state.status ? el("p", { class: "status", role: "status" }, state.status) : null, corps].flat(Infinity).filter(Boolean));
  const s2 = document.querySelector(".grille")?.parentElement; if (s2 && pos) [s2.scrollLeft, s2.scrollTop] = pos;
  if (act && $(act) && document.activeElement?.id !== act) { $(act).focus({ preventScroll: true }); try { if (sel != null) $(act).setSelectionRange(sel, sel); } catch (e) {} }
}
const tete = (t, p, ...a) => el("header", { class: "head" }, el("div", {}, el("h1", {}, t), p ? el("p", {}, p) : null), a.flat().filter(Boolean).length ? el("div", { class: "actions" }, a) : null);
const dateTuile = (s, c) => { s ||= auj(); const d = jour(s); return el("span", { class: "date-tile", style: `--c:${c || "var(--indigo)"}` }, el("small", {}, JOURS[d.getDay()].slice(0, 3)), el("b", {}, String(d.getDate())), el("small", {}, MC[d.getMonth()])); };
const etiq = o => el("span", { class: "etiq", style: `--c:${TYPES[o.type].c}` }, TYPES[o.type].nom);
const onglets = (cle, liste, cb) => el("div", { class: "onglets", role: "tablist" }, liste.map(([k, t]) => el("button", { type: "button", role: "tab", "aria-selected": String(state[cle] === k), onclick: () => { if ($("view").querySelector("form[data-sale]")) return toast("Enregistrez d'abord vos changements."); state[cle] = k; cb?.(k); render(); } }, t)));

/* ---------- Réponses de présence ---------- */
const aRepondre = () => L.ouvertes(state.ouv, state.rep, auj(), state.r).filter(o => moi() && L.concerne(o, moi())).sort((a, b) => a.date.localeCompare(b.date));
const sansMoi = () => aRepondre().filter(o => !repDe(o.id));
async function repondre(o, v, b = state.me) {
  if (b === state.me) state.touche.add(o.id);
  return ecrire(() => state.db.doc("rep/" + o.id).update({ ["r." + b]: v && { m: v.m || "", a: v.a || "", repas: !!(v.m && v.a && v.repas), tot: !!(v.a && v.tot), at: new Date().toISOString() } }), null);
}
// Retoucher un choix l'annule ; sans aucun choix, la réponse redevient vide (et non « absent »).
const bascule = (v, h, k) => { const n = { ...v, [h]: v[h] === k ? "" : k }; return present(n) ? n : null; };
function choix(o, b = state.me) {
  const r = repDe(o.id, b), cr = creneaux(o.type), v = r || { m: "", a: "" }, ferme = clos(o) && !state.plan;
  const bt = (txt, on, f, cls = "") => el("button", { type: "button", class: "ch " + cls, "aria-pressed": String(on), disabled: ferme, onclick: f }, txt);
  const grp = h => cr[h].map(([k, t]) => bt(t, v[h] === k, () => repondre(o, bascule(v, h, k), b)));
  return el("div", { class: "choix" }, grp("m"), grp("a"), bt("Absent", !!r && !present(r), () => repondre(o, { m: "", a: "" }, b), "non"),
    r?.auto ? el("small", { class: "note" }, "Absent d'après « Je ne viens jamais » dans les habitudes. Touchez une réponse pour changer ce jour-là.") : null,
    v.m && v.a ? el("label", { class: "repas" }, el("input", { type: "checkbox", checked: !!v.repas, disabled: ferme, onchange: e => repondre(o, { ...v, repas: e.target.checked }, b) }), " Je déjeune sur place") : null,
    v.a && TYPES[o.type].vente ? el("label", { class: "repas" }, el("input", { type: "checkbox", checked: !!v.tot, disabled: ferme, onchange: e => repondre(o, { ...v, tot: e.target.checked }, b) }), " Je pars à 16h30") : null);
}
const limite = o => { const c = state.rep[o.id]?.cloture ?? L.clotureMs(o.date, state.r), d = iso(new Date(c)), n = ecart(d, auj()); return clos(o) ? "Réponses closes" : n === 0 ? "Dernier jour pour répondre" : n === 1 ? "À remplir d'ici demain soir" : `À remplir jusqu'au ${fLong(d)}`; };
const carteRep = o => el("article", { class: "carte rep" + (repDe(o.id) ? " fait" : ""), style: `--c:${TYPES[o.type].c}` },
  el("div", { class: "ligne" }, dateTuile(o.date, TYPES[o.type].c), el("div", { class: "txt" }, el("b", {}, o.titre || TYPES[o.type].nom), el("small", {}, [TYPES[o.type].vente ? "9h à 17h, mise en place dès 8h" : "", o.lieu].filter(Boolean).join(" · ")), el("small", { class: "lim" }, repDe(o.id) ? "✓ Réponse enregistrée, modifiable" : limite(o)))), choix(o));
const HAB = [[2, "Mardi"], [4, "Jeudi"], [6, "Samedi de déballage"]];
async function commeDhabitude() {
  const h = moi()?.habitudes || {}, l = sansMoi().filter(o => { const x = h[jour(o.date).getDay()]; return x && (x.m || x.a) && !TYPES[o.type].noel; });
  if (!Object.values(h).some(x => x.m || x.a)) return habitudes();
  if (!l.length) return toast("Aucune date à remplir selon vos habitudes.");
  let ok = 0; for (const o of l) { const x = h[jour(o.date).getDay()], vente = TYPES[o.type].vente; ok += !!await repondre(o, { m: x.m || (o.type === "P" && x.a) ? "m" : "", a: x.a && o.type !== "P" ? (vente ? "a14" : "a") : "", repas: x.m && x.a && x.repas }); }
  if (ok) toast("Merci ! " + s_(ok, "date remplie", "dates remplies"), true);
}
const HK = ["m", "a", "repas", "non"];
// « Je ne viens jamais » décoche les autres choix du jour, et inversement.
const seul = f => { f.addEventListener("change", e => { if (e.target.checked) f.querySelectorAll("input").forEach(x => { if ((x.value === "non") !== (e.target.value === "non")) x.checked = false; }); }); return f; };
function habitudes() {
  const h = moi()?.habitudes || {};
  fenetre("Mes habitudes", formulaire([el("p", {}, "Cochez quand vous venez d'habitude. Ensuite, un seul bouton remplit toutes vos dates."),
    HAB.map(([j, t]) => seul(coches(t, "h" + j, [["m", "Matin"], ["a", "Après-midi"], ["repas", "Je déjeune sur place"], ["non", "Je ne viens jamais"]], HK.filter(k => h[j]?.[k])))),
    el("p", { class: "note" }, "« Je ne viens jamais » : ces jours sont notés « Absent » tout seuls, sans question ni relance. Pour venir quand même une fois, touchez la date dans le calendrier. Les jouets de Noël vous seront toujours demandés.")], "Enregistrer mes habitudes", async fd => {
    const v = Object.fromEntries(HAB.map(([j]) => [j, Object.fromEntries(HK.map(k => [k, fd.getAll("h" + j).includes(k)]))]));
    await state.db.doc("members/" + state.me).update({ habitudes: v }); return "Habitudes enregistrées"; }));
}

const FX = frais({ el, btn, state, render, go, tete, vide, champ, coches, val, formulaire, fenetre, confirmer, ecrire, toast, csv, moi, M, nomDe, auj, fLong, fCourt, dateTuile, fermer: () => fermer(), repDe, present, icsTout: () => icsTout(), actifs, champsKm: p => champsKm(p), lireKm: f => lireKm(f) });
const CX = caisse({ el, btn, state, render, go, tete, vide, champ, coches, val, formulaire, fenetre, confirmer, ecrire, toast, csv, imprimer, onglets, moi, nomDe, auj, fLong, fCourt, fAn, maj1, dateTuile, fermer: () => fermer(), carnet: () => KX });
const AX = aides({ el, btn, state, render, go, tete, vide, champ, coches, val, formulaire, fenetre, confirmer, ecrire, toast, csv, imprimer, imprimerBons: bs => papierBons(bs), onglets, nomDe, auj, fLong, fCourt, fAn, dateTuile, fermer: () => fermer(), pli, signature: FX.signature });
const KX = carnet({ el, btn, state, render, go, tete, vide, champ, coches, val, formulaire, fenetre, confirmer, ecrire, toast, csv, imprimer, onglets, moi, M, nomDe, actifs: () => actifs().filter(m => !m.support), auj, fLong, fCourt, dateTuile, fermer: () => fermer(), pli, liensMsg: (...x) => liensMsg(...x), modes: () => CX.modes() });

/* ---------- Accueil ---------- */
const mesPostes = (o, b = state.me) => { const f = h => Object.entries(o.aff?.[h] || {}).find(([, l]) => l.includes(b))?.[0]; return { m: f("m"), a: f("a") }; };
const textePoste = (o, b) => { const p = mesPostes(o, b), n = x => x && POSTE[x] ? POSTE[x].ico + " " + POSTE[x].nom : ""; return !o.publie || (!p.m && !p.a) ? "" : p.m === p.a || !p.a || !p.m ? n(p.m || p.a) : `Matin : ${n(p.m)} · Après-midi : ${n(p.a)}`; };
const quand = (o, r) => [creneaux(o.type).m.find(x => x[0] === r.m)?.[1], creneaux(o.type).a.find(x => x[0] === r.a)?.[1]].filter(Boolean).join(" + ");
const trous = o => ["m", "a"].filter(h => creneaux(o.type)[h].length).reduce((t, h) => t + L.manques(L.besoinsDe(o, state.r, h), Object.fromEntries(Object.entries(o.aff?.[h] || {}).map(([p, l]) => [p, l.filter(b => present(repDe(o.id, b), h))]))).reduce((x, y) => x + y[1], 0), 0);
function vAccueil() {
  const t = auj(), todo = aRepondre().filter(o => !repDe(o.id) || state.touche.has(o.id)), reste = sansMoi().length, venir = state.ouv.filter(o => o.date >= t && present(repDe(o.id))).sort((a, b) => a.date.localeCompare(b.date));
  const vente = state.ouv.filter(o => o.date >= t && TYPES[o.type].vente).sort((a, b) => a.date.localeCompare(b.date))[0];
  const reu = parHeure(state.meetings).filter(m => m.date >= t), ics = Object.entries(icsTout()).filter(([d, b]) => b === state.me && d >= t).sort()[0];
  const j = vente && ecart(vente.date, t);
  const hero = el("header", { class: "dhero" }, el("div", { class: "logo-card" }, el("img", { src: "logo.png", alt: "" })),
    el("div", { class: "bonjour" }, el("p", {}, maj1(fLong(t))), el("h1", {}, moi()?.support ? "Support Informatique" : "Bonjour" + (moi() ? " " + moi().prenom : "")),
      el("p", {}, !moi() || moi().support ? "Compte administrateur de l'appli." : reste ? `Il vous reste ${s_(reste, "date")} à remplir.` : "Vos présences sont à jour, merci.")),
    vente ? el("button", { type: "button", class: "dh-count", onclick: () => go("jour-" + vente.id) }, el("small", {}, "Prochaine vente"), el("b", {}, j === 0 ? "Aujourd'hui" : j === 1 ? "Demain" : "Dans " + j + " jours"), el("span", {}, maj1(fLong(vente.date)))) : null);
  const tuile = (h, ico, n, lab, c) => el("button", { type: "button", class: "dtile" + (n ? "" : " zero"), style: `--c:${c}`, onclick: () => go(h) }, el("span", { class: "ico" }, ico), el("span", { class: "n" }, String(n)), el("span", { class: "l" }, lab));
  const manq = state.plan ? L.ouvertes(state.ouv, state.rep, t, state.r).reduce((x, o) => x + L.sansReponse(o, state.rep, actifs()).length, 0) : 0;
  const out = [hero];
  const tel = carteTel(); if (tel) out.push(tel);
  if (todo.length) out.push(el("section", { class: "bloc" }, el("div", { class: "h2" }, el("h2", {}, "Quand venez-vous ?"), reste ? btn("ghost", Object.values(moi()?.habitudes || {}).some(x => x.m || x.a) ? "Répondre comme d'habitude" : "Régler mes habitudes", commeDhabitude) : el("b", { class: "ok" }, "✓ Tout est rempli")),
    el("div", { class: "cartes" }, (state.toutVoir ? todo : todo.slice(0, 4)).map(carteRep)), todo.length > 4 && !state.toutVoir ? btn("ghost large", `Voir les ${todo.length - 4} autres dates`, () => { state.toutVoir = true; render(); }) : null));
  if (vente && vente.date === t && CX.ouverte()) out.push(btn("primary large", "💶 Ouvrir la caisse du jour", () => go("caisse-" + vente.id)));
  if (moi()) out.push(el("div", { class: "deux" }, moi().support ? null : el("section", { class: "bloc" }, el("h2", {}, "Mes prochaines présences"), venir.length ? el("div", { class: "liste" }, venir.slice(0, 5).map(o => el("button", { type: "button", class: "row", onclick: () => go("jour-" + o.id) }, dateTuile(o.date, TYPES[o.type].c), el("span", { class: "txt" }, el("b", {}, textePoste(o) || TYPES[o.type].nom), el("small", {}, quand(o, repDe(o.id)) + (textePoste(o) ? "" : " · poste à venir")))))) : vide("Rien de prévu pour l'instant.")),
    el("section", { class: "bloc" }, el("h2", {}, "Rendez-vous et messages"), el("div", { class: "liste" },
      KX.du(state.me).length ? el("button", { type: "button", class: "row", onclick: () => go("carnet-" + state.me) }, el("span", { class: "sic" }, "📒"), el("span", { class: "txt" }, el("b", {}, "Votre carnet"), el("small", {}, KX.bilanDe(KX.du(state.me)))), el("b", {}, L.eur(KX.som(KX.du(state.me))))) : null,
      ics ? el("button", { type: "button", class: "row", onclick: () => go("ics") }, dateTuile(ics[0], "var(--vert)"), el("span", { class: "txt" }, el("b", {}, "Commission ICS, votre tour"), el("small", {}, "Mercredi à 9h"))) : null,
      reu.slice(0, 3).map(m => el("button", { type: "button", class: "row", onclick: () => ouvrirReunion(m.id) }, dateTuile(m.date), el("span", { class: "txt" }, el("b", {}, m.title), el("small", {}, [fHeure(m.start), m.place].filter(Boolean).join(" · ") || "Horaire à venir")), convoque(m) && !(m.rsvp || {})[state.me] ? el("span", { class: "etiq", style: "--c:#c2410c" }, "À répondre") : null)),
      mesSalons().filter(nonLu).slice(0, 3).map(s => el("button", { type: "button", class: "row", onclick: () => go("salon-" + s.id) }, el("span", { class: "sic" }, salonIcone(s)), el("span", { class: "txt" }, el("b", {}, salonNom(s)), el("small", {}, s.lastText || "Nouveau message")), el("span", { class: "pastille" }, "Non lu"))),
      sondagesAFaire().slice(0, 2).map(s => el("button", { type: "button", class: "row", onclick: () => go("sondages") }, el("span", { class: "sic" }, "📊"), el("span", { class: "txt" }, el("b", {}, s.titre), el("small", {}, "Réponse attendue")))),
      !ics && !KX.du(state.me).length && !reu.length && !mesSalons().some(nonLu) && !sondagesAFaire().length ? vide("Rien de nouveau.") : null))));
  const att = state.admin ? state.comptes.filter(c => c.statut === "attente").length : 0;
  const rapp = state.com ? L.rappelsPub(Object.entries(state.pub).map(([id, f]) => ({ id, ...f })), t, state.ouv) : [];
  const tu = [att ? tuile("acces", "🔑", att, att > 1 ? "Demandes d'accès" : "Demande d'accès", "#443a9a") : null, state.plan ? tuile("relances", "🔔", manq, "Réponses manquantes", "#c2410c") : null, state.plan && vente ? tuile("jour-" + vente.id, "🧩", trous(vente), "Places à pourvoir, vente du " + fCourt(vente.date), "#b80f66") : null,
    state.tres ? tuile("cotisations", "🗳️", actifs().filter(m => m.agree && !cotis(m.id)).length, "Cotisations " + anCotis() + " à recevoir", "#4d7c0f") : null, state.com && rapp.length ? tuile("publicite-" + rapp[0].cle, "📣", rapp.length, rapp.length > 1 ? "Partenaires à relancer" : "Partenaire à relancer", "#0b7285") : null, state.admin ? tuile("benevoles", "🧭", actifs().filter(m => !(m.postes || []).length).length, "Bénévoles sans poste renseigné", "#443a9a") : null].filter(Boolean);
  if (tu.length) out.push(el("section", { class: "bloc" }, el("h2", {}, "À gérer"), el("div", { class: "tuiles" }, tu)));
  if (!state.ouv.length && state.admin) out.push(vide("L'appli est vide. ", btn("primary", "Installer les données de départ", installer)));
  return out;
}

const parHeure = l => [...l].sort((a, b) => (a.date + (a.start || "")).localeCompare(b.date + (b.start || "")));

/* ---------- Calendrier ---------- */
function vCalendrier() {
  const an = state.an ||= Math.max(2027, new Date().getFullYear()), par = {}; state.ouv.forEach(o => (par[o.date] ||= []).push(o)); const reu = {}; parHeure(state.meetings).forEach(m => (reu[m.date] ||= []).push(m));
  const mois = MOIS.map((nom, i) => { const nb = new Date(an, i + 1, 0).getDate(), dec = (new Date(an, i, 1).getDay() + 6) % 7, ventes = new Set(state.ouv.filter(o => o.date.startsWith(`${an}-${String(i + 1).padStart(2, "0")}`) && TYPES[o.type].vente).map(o => o.date)).size;
    return el("section", { class: "mois" }, el("h2", {}, maj1(nom), ventes ? el("small", {}, s_(ventes, "jour de vente", "jours de vente")) : null), el("div", { class: "cal" }, ["L", "M", "M", "J", "V", "S", "D"].map(x => el("span", { class: "jh", "aria-hidden": "true" }, x)), Array.from({ length: dec }, () => el("span")),
      Array.from({ length: nb }, (_, k) => { const d = iso(new Date(an, i, k + 1, 12)), l = (par[d] || []).sort((a, b) => a.type.localeCompare(b.type)), rs = reu[d] || [], m = rs[0];
        if (!l.length && !m) return el("span", { class: "jr" + (d === auj() ? " auj" : "") }, String(k + 1));
        const c = l.map(o => TYPES[o.type].c); return el("button", { type: "button", class: "jr plein" + (d === auj() ? " auj" : "") + (l.length && l.every(o => ["B", "P"].includes(o.type)) ? " doux" : "") + (l.length ? "" : " reu"), style: c.length > 1 ? `--c:${c[0]};background:linear-gradient(135deg,${c[0]} 50%,${c[1]} 50%)` : `--c:${c[0] || "#443a9a"}`,
          "aria-label": fLong(d) + " : " + [...l.map(o => TYPES[o.type].nom), ...rs.map(x => x.title)].filter(Boolean).join(", "), onclick: () => l.length === 1 && !m ? go("jour-" + l[0].id) : l.length || rs.length > 1 ? fenetre(maj1(fLong(d)), el("div", { class: "liste" }, l.map(o => btn("row", [etiq(o), " ", o.lieu], () => { fermer(); go("jour-" + o.id); })), rs.map(x => btn("row", "🪑 " + (x.start ? fHeure(x.start) + " " : "") + x.title, () => ouvrirReunion(x.id))))) : ouvrirReunion(m.id) },
          String(k + 1), l.some(o => present(repDe(o.id))) ? el("i", { title: "Vous venez" }, "✓") : null); }))); });
  return [tete("Calendrier " + an, "Touchez un jour coloré pour voir le détail. ✓ : vous venez.", btn("ghost", "‹ " + (an - 1), () => { state.an--; render(); }), btn("ghost", an + 1 + " ›", () => { state.an++; render(); }), state.plan ? btn("primary", "Ajouter une date", () => formOuv()) : null),
    el("div", { class: "legende" }, Object.entries(TYPES).filter(([k]) => state.ouv.some(o => o.type === k)).map(([k, t]) => el("span", { class: ["B", "P"].includes(k) ? "doux" : "", style: `--c:${t.c}` }, t.nom)), el("span", { class: "reu" }, "Réunion")), el("div", { class: "annee" }, mois)];
}
function formOuv(o, date) {
  const b = o ? L.besoinsDe(o, state.r) : null;
  fenetre(o ? "Modifier la date" : "Ajouter une date", formulaire([champ("Jour", "date", o?.date || date || auj(), { type: "date", disabled: !!o }), champ("Type", "type", o?.type || "B", { options: Object.entries(TYPES).map(([k, t]) => [k, t.long]) }),
    champ("Titre (facultatif)", "titre", o?.titre || "", { placeholder: "Ex. Grande braderie de printemps" }), champ("Lieu (si différent du site habituel)", "lieu", o?.lieu || ""),
    o ? el("details", {}, el("summary", {}, "Nombre de personnes par poste, pour ce jour seulement"), el("div", { class: "nbs" }, POSTES.map(p => champ(p.ico + " " + p.nom, "n-" + p.id, b[p.id] || 0, { type: "number", min: 0, max: 30 })))) : el("p", { class: "note" }, "Vous pouvez ajouter deux ventes le même jour sur deux sites : créez une date pour chacune.")],
    o ? "Enregistrer" : "Ajouter", async (fd, err) => {
      const type = val(fd, "type"), date = o?.date || val(fd, "date"); if (!/^\d{4}-\d\d-\d\d$/.test(date)) return err("Choisissez un jour.");
      const change = o && type !== o.type, d = { date, type, titre: val(fd, "titre"), lieu: val(fd, "lieu") };
      if (o) { const n = Object.fromEntries(POSTES.map(p => [p.id, Math.max(0, parseInt(val(fd, "n-" + p.id)) || 0)]).filter(x => x[1])), base = Object.fromEntries(Object.entries(b).filter(x => x[1])); if (!change && JSON.stringify(Object.entries(n).sort()) !== JSON.stringify(Object.entries(base).sort())) d.besoins = n;
        if (change) { const v = !!TYPES[type].vente, R = structuredClone(state.rep[o.id]?.r || {}); for (const x of Object.values(R)) if (x) { x.m = x.m && (v ? x.m : "m"); x.a = type === "P" ? "" : x.a && (v ? (x.a === "a" ? "a14" : x.a) : "a"); } Object.assign(d, { besoins: null, aff: {}, publie: false }); await state.db.doc("rep/" + o.id).update({ r: R }); }
        await state.db.doc("ouv/" + o.id).update(d); return "Date modifiée"; }
      let id = date + "-" + type; if (ouvDe(id)) id += "-" + Math.random().toString(36).slice(2, 6);
      await state.db.doc("rep/" + id).set({ r: {}, cloture: cloturePour(date) }); await state.db.doc("ouv/" + id).set({ ...d, aff: {}, publie: false }); return "Date ajoutée"; },
    o ? confirmer(btn("danger", "Supprimer"), "Confirmer la suppression", async () => { if ((await state.db.collection("ouv/" + o.id + "/caisses").get().catch(() => ({ size: 0 }))).size) return toast("Des caisses ont été ouvertes pour cette vente : elle ne peut plus être supprimée."); if (await ecrire(async () => { await state.db.doc("ouv/" + o.id).delete(); await state.db.doc("rep/" + o.id).delete(); }, "Date supprimée")) { fermer(); go("calendrier"); } }) : null));
}

/* ---------- Planning de la semaine : la feuille habituelle ---------- */
function prochaineSemaine() { const o = state.ouv.filter(x => x.date >= auj()).sort((a, b) => a.date.localeCompare(b.date)); return lundi((o.find(x => !clos(x)) || o[0])?.date || auj()); }
function vPlanning(id) {
  const lu = /^\d{4}-\d\d-\d\d$/.test(id || "") ? lundi(id) : prochaineSemaine(), fin = plus(lu, 6), l = state.ouv.filter(o => o.date >= lu && o.date <= fin).sort((a, b) => (a.date + a.type).localeCompare(b.date + b.type));
  state.besoin(lu, fin);
  const cols = l.flatMap(o => { const c = creneaux(o.type); return [...c.m.map(([k, t]) => ({ o, h: "m", k, t })), ...c.a.map(([k, t]) => ({ o, h: "a", k, t }))]; });
  const court = { m: "Matin", m13: "→ 13h", a: "A-midi", a13: "13h →", a14: "14h →" };
  const lignes = [...actifs()].sort((a, b) => (b.id === state.me) - (a.id === state.me) || a.name.localeCompare(b.name, "fr")).filter(m => !state.planManq || l.some(o => L.concerne(o, m) && !repDe(o.id, m.id)));
  const case_ = (m, c) => { const r = repDe(c.o.id, m.id), on = r && r[c.h] === c.k, peut = state.plan || (m.id === state.me && !clos(c.o)), abs = r && !on;
    return el("td", { class: "k " + c.h + (on ? " on" : abs ? " abs" : !r ? " att" : ""), style: `--c:${TYPES[c.o.type].c}` }, peut ? el("button", { type: "button", "aria-pressed": String(!!on), "aria-label": `${m.name}, ${fLong(c.o.date)}, ${c.t}`, onclick: () => repondre(c.o, bascule(r || { m: "", a: "" }, c.h, c.k), m.id) }, on ? "✓" : abs ? "–" : "") : on ? "✓" : abs ? "–" : ""); };
  const table = () => el("table", { class: "grille" }, el("thead", {}, el("tr", {}, el("th", { rowspan: 2, class: "nom" }, "Bénévole"), l.map(o => el("th", { colspan: cols.filter(c => c.o === o).length, class: "jourh", style: `--c:${TYPES[o.type].c}` }, el("button", { type: "button", onclick: () => go("jour-" + o.id) }, maj1(fCourt(o.date)), el("small", {}, TYPES[o.type].nom))))),
    el("tr", {}, cols.map(c => el("th", { class: "sous " + c.h }, court[c.k], el("b", {}, String(actifs().filter(m => repDe(c.o.id, m.id)?.[c.h] === c.k).length)))))),
    el("tbody", {}, lignes.map(m => el("tr", { class: m.id === state.me ? "moi" : "" }, el("th", { class: "nom", scope: "row" }, m.name), cols.map(c => case_(m, c))))));
  const dl = jour(lu), df = jour(fin), titre = `Semaine du ${n1(dl.getDate())}${dl.getMonth() === df.getMonth() ? "" : " " + MOIS[dl.getMonth()]} au ${n1(df.getDate())} ${MOIS[df.getMonth()]} ${fin.slice(0, 4)}`;
  const suiv = s => { const x = state.ouv.map(o => lundi(o.date)).filter(d => s > 0 ? d > lu : d < lu).sort(); return s > 0 ? x[0] : x[x.length - 1]; };
  return [tete("Planning", null, l.length ? [btn("ghost", "Imprimer", () => imprimer("Planning des présences, " + titre.toLowerCase(), table())), state.plan && btn("ghost", "Télécharger pour Excel", () => csv(`planning-${lu}.csv`, [["Bénévole", ...cols.map(c => fCourt(c.o.date) + " " + c.t)], ...actifs().sort((a, b) => a.name.localeCompare(b.name, "fr")).map(m => [m.name, ...cols.map(c => { const r = repDe(c.o.id, m.id); return !r ? "?" : r[c.h] === c.k ? "X" : ""; })])]))] : null),
    el("div", { class: "semnav" }, btn("ghost", "‹", () => go("planning-" + suiv(-1)), { disabled: !suiv(-1), "aria-label": "Semaine précédente" }), el("b", {}, titre), btn("ghost", "›", () => go("planning-" + suiv(1)), { disabled: !suiv(1), "aria-label": "Semaine suivante" })),
    !l.length ? vide("Pas d'ouverture cette semaine.") : [el("div", { class: "barre" }, el("span", { class: "note" }, "✓ présent, – non, case vide : pas encore de réponse." + (moi()?.support ? "" : " Votre ligne est en haut.")), state.plan ? el("label", { class: "bascule" }, el("input", { type: "checkbox", id: "plan-manq", checked: !!state.planManq, onchange: e => { state.planManq = e.target.checked; render(); } }), " Seulement les réponses manquantes") : null),
      el("div", { class: "scroll cadre" }, table())]];
}

/* ---------- Une journée : postes et présences ---------- */
function prisAilleurs(o, h) { return new Set(state.ouv.filter(x => x.id !== o.id && x.date === o.date).flatMap(x => Object.values(x.aff?.[h] || {}).flat())); }
async function remplir(o, refaire) {
  const aff = {}; let t = 0;
  for (const h of ["m", "a"]) { if (!creneaux(o.type)[h].length) continue; const ail = prisAilleurs(o, h);
    aff[h] = L.affecter({ besoins: L.besoinsDe(o, state.r, h), dispo: presents(state.rep[o.id]?.r, h).filter(b => !ail.has(b) && M(b)?.actif !== false), membres: state.membres, garde: refaire ? {} : o.aff?.[h] || {}, prefere: aff.m || {} }); t += Object.values(aff[h]).flat().length; }
  await ecrire(() => state.db.doc("ouv/" + o.id).update({ aff }), s_(t, "place pourvue", "places pourvues"));
}
async function placer(o, h, p, b, on) { const x = structuredClone(o.aff?.[h] || {}); for (const k in x) x[k] = x[k].filter(y => y !== b); if (on) (x[p] ||= []).push(b); await ecrire(() => state.db.doc("ouv/" + o.id).update({ ["aff." + h]: x })); }
function vJour(id) {
  const o = ouvDe(id); if (!o) return vide("Cette date n'existe plus. ", btn("ghost", "Calendrier", () => go("calendrier")));
  state.besoin(o.date);
  const cr = creneaux(o.type), hs = ["m", "a"].filter(h => cr[h].length), h = state.demi = hs.includes(state.demi) ? state.demi : "m", R = state.rep[o.id]?.r || {}, tab = state.jTab ||= "postes";
  const besoins = L.besoinsDe(o, state.r, h), aff = o.aff?.[h] || {}, dispo = presents(R, h).filter(M), places = Object.values(besoins).reduce((x, y) => x + y, 0), mis = new Set(Object.values(aff).flat()), ailleurs = prisAilleurs(o, h), libres = dispo.filter(b => !mis.has(b) && !ailleurs.has(b)), voit = state.plan || o.publie;
  const parNom = (a, b) => nomDe(a).localeCompare(nomDe(b), "fr"), sait = (b, p) => (M(b)?.postes || []).includes(p), pct = places ? Math.min(100, Math.round(100 * dispo.length / places)) : 0;
  const carte = p => { const l = aff[p] || [], la = l.filter(b => dispo.includes(b)).length, n = besoins[p] || 0, P = POSTE[p]; return el("article", { class: "poste" + (la >= n ? " ok" : "") }, el("header", {}, el("i", {}, P.ico), el("b", {}, P.nom), el("span", { class: "cpt" }, `${la}/${n}`)),
    el("div", { class: "puces" }, l.map(b => el("span", { class: "puce" + (b === state.me ? " moi" : "") + (dispo.includes(b) ? "" : " alerte"), title: dispo.includes(b) ? "" : "N'est plus présent(e)" }, nomDe(b), dispo.includes(b) ? el("small", { class: "hr" }, L.heureDe(R[b], h)) : " (absent)", state.plan ? btn("x", "✕", () => placer(o, h, p, b, false), { "aria-label": "Retirer " + nomDe(b) }) : null))),
    state.plan && libres.length ? el("select", { "aria-label": "Ajouter une personne : " + P.nom, onchange: e => e.target.value && placer(o, h, p, e.target.value, true) }, el("option", { value: "" }, "Ajouter une personne…"), [...libres].sort((a, b) => sait(b, p) - sait(a, p) || parNom(a, b)).map(b => el("option", { value: b }, (sait(b, p) ? "★ " : "") + nomDe(b) + (L.heureDe(R[b], h) ? " (" + L.heureDe(R[b], h) + ")" : "")))) : null); };
  const cles = [...new Set([...POSTES.map(p => p.id).filter(p => besoins[p] || aff[p]?.length)])], tr = trous(o);
  const feuille = () => el("div", {}, hs.map(x => { const B = L.besoinsDe(o, state.r, x), A = o.aff?.[x] || {}; return el("div", {}, el("h2", {}, hs.length > 1 ? (x === "m" ? "Matin" : "Après-midi") : "Présents"), el("table", {}, el("tbody", {}, POSTES.filter(p => B[p.id] || A[p.id]?.length).map(p => el("tr", {}, el("th", {}, p.nom), el("td", {}, (A[p.id] || []).map(b => nomDe(b) + (L.heureDe(R[b], x) ? ` (${L.heureDe(R[b], x)})` : "")).join(", ") || "à pourvoir")))))); }));
  const liste = (t, l, c, h) => el("section", { class: "bloc" }, el("h2", {}, t + " (" + l.length + ")"), l.length ? el("div", { class: "puces" }, l.sort(parNom).map(b => el(state.plan ? "button" : "span", { class: "puce " + (c || ""), type: state.plan ? "button" : false, onclick: () => state.plan && fenetre(nomDe(b), choixFenetre(o, b)) }, nomDe(b), repDe(o.id, b)?.repas ? " 🍽️" : "", h ? el("small", { class: "hr" }, L.heureDe(R[b], h)) : null))) : vide("Personne."));
  return [el("header", { class: "head jourhd", style: `--c:${TYPES[o.type].c}` }, dateTuile(o.date, TYPES[o.type].c), el("div", {}, el("h1", {}, o.titre || TYPES[o.type].nom), el("p", {}, [maj1(fAn(o.date)), o.lieu, limite(o)].filter(Boolean).join(" · "))),
      el("div", { class: "actions" }, btn("ghost", "Voir la semaine", () => go("planning-" + lundi(o.date))), state.plan && TYPES[o.type].grande ? btn("ghost", "Publicité", () => go("publicite-" + o.id)) : null, state.plan ? btn("ghost", "Modifier", () => formOuv(o)) : null)),
    moi() && L.concerne(o, moi()) && o.date >= auj() ? el("section", { class: "bloc maresp" }, el("h2", {}, textePoste(o) ? "Votre poste : " + textePoste(o) : "Votre réponse"), choix(o), clos(o) && !state.plan ? el("p", { class: "note" }, "La date limite est passée. Pour changer, ", btn("lien", "écrivez à un responsable", ecrireResp), ".") : null) : null,
    el("div", { class: "barre" }, onglets("jTab", [["postes", "Postes"], ["presences", "Présences"]]), hs.length > 1 && tab === "postes" ? onglets("demi", [["m", "Matin"], ["a", "Après-midi"]]) : null),
    tab === "presences" ? [liste("Matin", presents(R, "m").filter(M), "", "m"), cr.a.length ? liste("Après-midi", presents(R, "a").filter(M), "", "a") : null, liste("Absents", Object.keys(R).filter(b => M(b) && !present(R[b])), "gris"), liste("Sans réponse", L.sansReponse(o, state.rep, actifs()).map(m => m.id), "att")]
    : !voit ? vide("Les postes seront affichés ici dès leur publication.") : [
      state.plan ? el("section", { class: "bloc jauge" + (dispo.length >= places ? " ok" : "") }, el("div", { class: "chiffre" }, el("b", {}, String(dispo.length)), el("span", {}, ` présents pour ${places} places ${hs.length < 2 ? "" : h === "m" ? "le matin" : "l'après-midi"}`)), el("div", { class: "dbar" }, el("i", { style: `width:${pct}%` })),
        el("div", { class: "actions" }, btn("primary", "Remplir les postes", () => remplir(o)), mis.size ? confirmer(btn("ghost", "Tout refaire"), "Confirmer : effacer vos choix", () => remplir(o, true)) : null,
          btn(o.publie ? "ghost" : "vert", o.publie ? "Masquer aux bénévoles" : "Publier aux bénévoles", () => ecrire(() => state.db.doc("ouv/" + o.id).update({ publie: !o.publie }), o.publie ? "Postes masqués" : "Postes publiés", !o.publie)), btn("ghost", "Imprimer", () => imprimer(maj1(fAn(o.date)) + ", " + TYPES[o.type].nom, feuille()))),
        el("p", { class: "note" }, "★ : sait tenir ce poste d'après sa fiche. Les personnes que vous placez vous-même restent en place." + (tr ? ` Il manque ${s_(tr, "place")} sur la journée.` : " Tous les postes sont pourvus."))) : null,
      el("div", { class: "postes" }, cles.map(carte)),
      state.plan && libres.length ? el("section", { class: "bloc" }, el("h2", {}, "Présents sans poste (" + libres.length + ")"), el("div", { class: "puces" }, libres.sort(parNom).map(b => el("span", { class: "puce gris" }, nomDe(b))))) : null]];
}
const choixFenetre = (o, b) => { const box = el("div", {}); const f = () => box.replaceChildren(el("p", {}, maj1(fLong(o.date))), choix(o, b)); f(); box.addEventListener("click", () => setTimeout(() => box.isConnected && f(), 120)); return box; };

/* ---------- Relances ---------- */
const telIntl = t => { let n = String(t || "").replace(/[^\d+]/g, ""); if (n.startsWith("+")) n = n.slice(1); else if (n.startsWith("00")) n = n.slice(2); else if (n.startsWith("0")) n = "33" + n.slice(1); return n.length >= 10 ? n : ""; };
const adresse = () => state.demo ? "" : " " + location.href.split("#")[0];
// Message tout prêt : WhatsApp, SMS et e-mail si les coordonnées sont connues, sinon copie.
const liensMsg = (m, texte, sujet) => { const p = state.prive[m.id] || {}, t = telIntl(p.tel), T = encodeURIComponent(texte); return el("span", { class: "liens" }, t ? el("a", { class: "ghost", href: `https://wa.me/${t}?text=${T}`, target: "_blank", rel: "noopener" }, "WhatsApp") : null, t ? el("a", { class: "ghost", href: `sms:+${t}?&body=${T}` }, "SMS") : null, p.email ? el("a", { class: "ghost", href: `mailto:${encodeURIComponent(p.email)}?subject=${encodeURIComponent(sujet)}&body=${T}` }, "E-mail") : null, btn("ghost", "Copier", () => copier(texte, "Message copié"))); };
function vRelances() {
  const l = L.ouvertes(state.ouv, state.rep, auj(), state.r).sort((a, b) => a.date.localeCompare(b.date)), act = actifs();
  const pers = act.map(m => ({ m, d: l.filter(o => L.relancable(o, m) && !repDe(o.id, m.id)) })).filter(x => x.d.length).sort((a, b) => b.d.length - a.d.length || a.m.name.localeCompare(b.m.name, "fr"));
  const texte = x => `Bonjour ${x.m.prenom}, merci d'indiquer vos présences à l'Entraide pour : ${x.d.slice(0, 6).map(o => fLong(o.date)).join(", ")}${x.d.length > 6 ? "…" : ""}. Cela prend une minute dans l'appli.${adresse()}`;
  const liens = x => liensMsg(x.m, texte(x), "Vos présences à l'Entraide");
  const r = state.r, pro = l.flatMap(o => r.rappels.map(n => [plus(o.date, -n), o])).filter(x => x[0] > auj()).sort((a, b) => a[0].localeCompare(b[0]))[0];
  return [tete("Relances", `L'appli relance ${r.rappels.join(", ").replace(/, (\d+)$/, " et $1")} jours avant chaque date, et bloque les réponses ${r.cloture} jours avant.`, state.admin && btn("ghost", "Changer ces délais", () => go("reglages"))),
    el("section", { class: "bloc" }, el("h2", {}, "Dates en cours de réponse"), l.length ? el("div", { class: "liste" }, l.map(o => { const c = act.filter(m => L.relancable(o, m)), n = c.filter(m => repDe(o.id, m.id)).length; return el("button", { type: "button", class: "row", onclick: () => { state.jTab = "presences"; go("jour-" + o.id); } }, dateTuile(o.date, TYPES[o.type].c), el("span", { class: "txt" }, el("b", {}, TYPES[o.type].nom), el("small", {}, limite(o)), el("span", { class: "dbar" }, el("i", { style: `width:${c.length ? 100 * n / c.length : 0}%` }))), el("span", { class: "cpt" }, `${n}/${c.length}`)); })) : vide("Aucune date à remplir en ce moment."),
      pro ? el("p", { class: "note" }, `Prochaine relance automatique : ${fLong(pro[0])}, pour le ${fLong(pro[1].date)}.` + (state.demo ? " Dans cette démonstration, rien n'est envoyé." : "")) : null,
      !state.demo && Date.now() - Date.parse(state.etat.passage || 0) > 864e5 ? el("p", { class: "alerte-t" }, "Les envois automatiques ne tournent pas depuis plus d'un jour. Vérifiez l'onglet Actions du dépôt GitHub.") : null),
    el("section", { class: "bloc" }, el("div", { class: "h2" }, el("h2", {}, `${s_(pers.length, "personne")} à relancer`), pers.length ? btn("ghost", "Copier la liste", () => copier("Il manque les réponses de :\n" + pers.map(x => `- ${x.m.name} (${s_(x.d.length, "date")})`).join("\n"), "Liste copiée")) : null),
      pers.length ? el("div", { class: "liste" }, pers.map(x => el("div", { class: "row fixe" }, el("span", { class: "txt" }, el("b", {}, x.m.name), el("small", {}, s_(x.d.length, "date") + " sans réponse")), liens(x)))) : vide("Tout le monde a répondu."))];
}

/* ---------- Commission ICS ---------- */
const icsTout = () => Object.assign({}, ...Object.values(state.ics).map(x => x.r || {}));
function vIcs() {
  const d = new Date(); state.icsT ||= d.getFullYear() < 2027 ? [2027, 1] : [d.getFullYear(), Math.floor(d.getMonth() / 3) + 1];
  const [an, t] = state.icsT, id = `${an}-T${t}`, dates = L.mercredis(an, t), r = state.ics[id]?.r || {}, eq = actifs().filter(m => (m.groups || []).includes("ics")), bouge = n => { let x = an * 4 + t - 1 + n; state.icsT = [Math.floor(x / 4), x % 4 + 1]; render(); };
  const maj = x => state.db.doc("ics/" + id).set({ r: x });
  const generer = garder => { const av = Object.entries(icsTout()).filter(([k]) => k < dates[0]).sort().pop(); ecrire(() => maj(L.roulement(dates, eq.map(m => m.id), garder ? r : Object.fromEntries(Object.entries(r).filter(([k]) => k < auj())), av?.[1])), "Roulement établi"); };
  return [tete("Commission ICS", "Tous les mercredis à 9h, à tour de rôle.", Object.keys(r).length ? btn("ghost", "Imprimer", () => imprimer(`Commission ICS, trimestre ${t} de ${an}`, el("table", {}, el("tbody", {}, dates.map(x => el("tr", {}, el("th", {}, maj1(fLong(x)) + " à 9h"), el("td", {}, r[x] ? nomDe(r[x]) : "")))))) ) : null),
    el("div", { class: "semnav" }, btn("ghost", "‹", () => bouge(-1), { "aria-label": "Trimestre précédent" }), el("b", {}, `Trimestre ${t} · ${MOIS[t * 3 - 3]} à ${MOIS[t * 3 - 1]} ${an}`), btn("ghost", "›", () => bouge(1), { "aria-label": "Trimestre suivant" })),
    el("section", { class: "bloc" }, el("div", { class: "h2" }, el("h2", {}, eq.length ? "L'équipe : " + eq.map(m => m.prenom).join(", ") : "Aucun administrateur désigné"), state.admin ? el("div", { class: "actions" }, btn("ghost", "Choisir l'équipe", equipeIcs), eq.length ? (Object.keys(r).length ? confirmer(btn("ghost", "Refaire le roulement"), "Confirmer : dates à venir refaites", () => generer(false)) : btn("primary", "Établir le roulement", () => generer(true))) : null) : null),
      eq.length ? el("div", { class: "icsg" }, dates.map(x => el("div", { class: "icsc" + (r[x] === state.me ? " moi" : "") + (x < auj() ? " passe" : "") }, el("b", {}, maj1(fLong(x))), state.admin || dans("ics") ? el("select", { "aria-label": "Présent le " + fLong(x), onchange: e => ecrire(() => maj({ ...r, [x]: e.target.value }), "Tour modifié") }, el("option", { value: "" }, "À désigner"), eq.map(m => el("option", { value: m.id, selected: r[x] === m.id }, m.name)), r[x] && !eq.some(m => m.id === r[x]) ? el("option", { value: r[x], selected: true }, nomDe(r[x])) : null) : el("span", {}, r[x] ? nomDe(r[x]) : "À désigner")))) : vide("Choisissez les 4 administrateurs qui assistent à la commission. L'appli répartit ensuite les mercredis."),
      eq.length ? el("p", { class: "note" }, "Pour un échange, changez simplement le nom sur la date.") : null)];
}
function equipeIcs() { fenetre("Équipe de la commission ICS", formulaire([coches("Administrateurs qui assistent à la commission", "b", actifs().map(m => [m.id, m.name]).sort((a, b) => a[1].localeCompare(b[1], "fr")), actifs().filter(m => (m.groups || []).includes("ics")).map(m => m.id))], "Enregistrer", async fd => {
  const s = new Set(fd.getAll("b")); for (const m of actifs()) { const a = (m.groups || []).includes("ics"), v = s.has(m.id); if (a !== v) await state.db.doc("members/" + m.id).update({ groups: v ? [...m.groups, "ics"] : m.groups.filter(g => g !== "ics") }); } return "Équipe enregistrée"; })); }

/* ---------- Discussions (reprises de Folk'Ondres, à la place des groupes WhatsApp) ---------- */
const SALONS = [{ id: "annonces", name: "Annonces", icon: "📢", groups: ["benevoles"], lecture: true, order: 1 }, { id: "echanges", name: "Entraide échanges", icon: "💬", groups: ["benevoles"], order: 2 }, { id: "bureau", name: "Bureau", icon: "🗂️", groups: ["bureau", "tresor"], order: 3 }, { id: "ics", name: "Commission ICS", icon: "⚖️", groups: ["ics"], order: 4 }, { id: "noel", name: "Opération Noël", icon: "🧸", groups: ["noel"], order: 5 }];
const prive = s => s?.kind === "dm";
const duSalon = (s, b) => prive(s) ? (s.members || []).includes(b) : (M(b)?.groups || []).some(g => (s.groups || []).includes(g));
const salonNom = s => !s ? "Discussion" : prive(s) ? (s.members || []).filter(b => b !== state.me).map(nomDe).join(", ") : s.name;
const salonIcone = s => prive(s) ? "👤" : s.icon || "💬";
const mesSalons = () => state.salons.filter(s => duSalon(s, state.me)).sort((a, b) => String(b.lastAt || "").localeCompare(String(a.lastAt || "")) || (a.order || 99) - (b.order || 99));
const nonLu = s => !!s.lastAt && s.lastBy !== state.me && s.lastAt > ((state.chatReads.reads || {})[s.id] || "");
const nonLus = () => mesSalons().filter(nonLu).length;
const heure = t => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const jourMsg = t => { const d = iso(new Date(t)), e = ecart(auj(), d); return e === 0 ? "Aujourd'hui" : e === 1 ? "Hier" : maj1(fLong(d)); };
const lu = sid => { if (!state.luPret || document.visibilityState !== "visible") return; const s = state.salons.find(x => x.id === sid); if (!s || !nonLu(s)) return; state.chatReads = { reads: { ...(state.chatReads.reads || {}), [sid]: new Date().toISOString() } }; state.db.doc("chatReads/" + state.me).set(state.chatReads).catch(() => {}); };
document.addEventListener("visibilitychange", () => { if (route().v === "salon") lu(route().id); });
function vDiscussions() {
  const l = mesSalons(), it = s => el("button", { class: "row salon" + (nonLu(s) ? " unread" : ""), type: "button", onclick: () => go("salon-" + s.id) }, el("span", { class: "sic" }, salonIcone(s)), el("span", { class: "txt" }, el("b", {}, salonNom(s)), el("small", {}, s.lastText ? (s.lastBy === state.me ? "Vous : " : prive(s) ? "" : (M(s.lastBy)?.prenom || s.lastName || "") + " : ") + s.lastText : "Pas encore de message")), el("small", { class: "qd" }, s.lastAt ? (iso(new Date(s.lastAt)) === auj() ? heure(s.lastAt) : fCourt(iso(new Date(s.lastAt)))) : ""), nonLu(s) ? el("span", { class: "pastille" }, "Non lu") : null);
  const autres = state.admin ? state.salons.filter(s => !prive(s) && !duSalon(s, state.me)) : [];
  return [tete("Discussions", "Tous les échanges de l'association au même endroit.", moi() ? btn("ghost", "Message privé", nouveauPrive) : null, state.admin ? btn("primary", "Nouveau salon", () => formSalon()) : null),
    el("section", { class: "bloc" }, el("h2", {}, "Salons"), el("div", { class: "liste" }, l.filter(s => !prive(s)).map(it), autres.map(it))), l.some(prive) ? el("section", { class: "bloc" }, el("h2", {}, "Messages privés"), el("div", { class: "liste" }, l.filter(prive).map(it))) : null];
}
function ouvrirPrive(b) { const s = state.salons.find(x => prive(x) && x.members.includes(b) && x.members.includes(state.me)); if (s) return go("salon-" + s.id);
  const id = "dm_" + [state.me, b].sort().join("_"), d = { kind: "dm", members: [state.me, b].sort(), createdAt: new Date().toISOString() }; ecrire(() => state.db.doc("salons/" + id).set(d)).then(ok => { if (ok) { if (!state.salons.some(x => x.id === id)) state.salons.push({ id, ...d }); go("salon-" + id); } }); }
function choisir(titre, f, filtre = () => true) { const q = el("input", { type: "search", id: "ch-q", placeholder: "Chercher un nom", "aria-label": "Chercher un nom" }), box = el("div", { class: "liste choisir" }); const r = () => box.replaceChildren(...joignables().filter(m => m.id !== state.me && filtre(m) && pli(m.name).includes(pli(q.value))).sort((a, b) => a.name.localeCompare(b.name, "fr")).map(m => btn("row", m.name, () => { fermer(); f(m.id); }))); q.addEventListener("input", r); r(); fenetre(titre, el("div", {}, q, box)); }
const nouveauPrive = () => choisir("Écrire à", ouvrirPrive);
const ecrireResp = () => { const a = joignables().filter(m => (m.groups || []).some(g => ["admin", "planning"].includes(g)) && m.id !== state.me); a.length === 1 ? ouvrirPrive(a[0].id) : a.length ? choisir("Écrire à un responsable", ouvrirPrive, m => (m.groups || []).some(g => ["admin", "planning"].includes(g))) : toast("Aucun responsable n'est encore désigné dans l'appli."); };
function formSalon(s) { fenetre(s ? "Modifier le salon" : "Nouveau salon", formulaire([champ("Nom", "name", s?.name || ""), champ("Symbole", "icon", s?.icon || "💬", { maxlength: 4 }), coches("Qui y participe ?", "groups", ENSEMBLES, s?.groups || []), coches("Écriture", "lecture", [["1", "Seuls le secrétariat et la présidence peuvent écrire"]], s?.lecture ? ["1"] : [])], "Enregistrer", async (fd, err) => {
  const d = { name: val(fd, "name"), icon: val(fd, "icon") || "💬", groups: fd.getAll("groups"), lecture: !!fd.get("lecture"), kind: "role" }; if (!d.name || !d.groups.length) return err("Donnez un nom et cochez au moins un groupe."); if (s) await state.db.doc("salons/" + s.id).update(d); else await state.db.collection("salons").add({ ...d, order: 50 }); return "Salon enregistré"; },
  s ? confirmer(btn("danger", "Supprimer"), "Confirmer la suppression", async () => { if (await ecrire(() => state.db.doc("salons/" + s.id).delete(), "Salon supprimé")) { fermer(); go("discussions"); } }) : null)); }
const riche = t => String(t).split(/(https:\/\/[^\s]+)/g).map((p, i) => i % 2 ? el("a", { href: p, target: "_blank", rel: "noopener" }, p) : p);
function vSalon(sid) {
  const s = state.salons.find(x => x.id === sid); if (!s || (!duSalon(s, state.me) && !(state.admin && !prive(s)))) return vide("Ce salon n'existe pas, ou vous n'en faites pas partie. ", btn("ghost", "Discussions", () => go("discussions")));
  if (state.msgSid !== sid) { state.msgStop?.(); state.msgSid = sid; state.msgs = null; state.msgStop = state.db.collection("salons/" + sid + "/messages").orderBy("at", "desc").limit(150).onSnapshot(q => { state.msgs = q.docs.map(d => ({ id: d.id, ...d.data() })).reverse(); lu(sid); remplirChat(); }, () => { state.msgs = []; remplirChat(); }); }
  const list = el("div", { class: "chatlist", role: "log", "aria-live": "polite" }), ta = el("textarea", { id: "chat-text", rows: 1, placeholder: "Votre message", "aria-label": "Votre message" }); ta.value = (state.brouillon ||= {})[sid] || "";
  const grow = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight + 2, 140) + "px"; }; ta.addEventListener("input", () => { state.brouillon[sid] = ta.value; grow(); });
  const envoyer = async () => { const text = ta.value.trim(); if (!text) return; const at = new Date().toISOString(); ta.value = ""; state.brouillon[sid] = ""; grow(); ta.focus();
    if (!await ecrire(async () => { await state.db.collection("salons/" + sid + "/messages").add({ uid: state.me, name: nomDe(state.me), at, text, reactions: {} }); await state.db.doc("salons/" + sid).update({ lastAt: at, lastText: text.slice(0, 120), lastName: nomDe(state.me), lastBy: state.me }); })) { ta.value = text; state.brouillon[sid] = text; } };
  ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !matchMedia("(pointer: coarse)").matches) { e.preventDefault(); envoyer(); } });
  const gens = actifs().filter(m => duSalon(s, m.id)), ecrit = !s.lecture || state.bur;
  const root = el("section", { class: "chatview" }, el("div", { class: "chathead" }, btn("ghost rond", "‹", () => go("discussions"), { "aria-label": "Retour aux discussions" }), el("span", { class: "sic" }, salonIcone(s)), el("button", { type: "button", class: "chtitle", onclick: () => fenetre(salonNom(s), el("div", { class: "puces" }, gens.map(m => el("span", { class: "puce" }, m.name)))) }, el("b", {}, salonNom(s)), el("small", {}, prive(s) ? "Conversation privée" : s_(gens.length, "membre"))), state.admin && !prive(s) ? btn("ghost", "Modifier", () => formSalon(s)) : null),
    list, ecrit ? el("div", { class: "composer" }, ta, btn("primary", "Envoyer", envoyer)) : el("p", { class: "note composer" }, "Seuls le secrétariat et la présidence écrivent ici."));
  state.chat = { sid, root, list }; setTimeout(() => { grow(); remplirChat(); }, 0); lu(sid); return root;
}
const REACTS = ["👍", "❤️", "🙏", "🎉"];
function remplirChat() {
  const c = state.chat; if (!c) return; if (!state.msgs) return c.list.replaceChildren(vide("Chargement…")); if (!state.msgs.length) return c.list.replaceChildren(vide("Pas encore de message."));
  const bas = !c.vu || c.list.scrollHeight - c.list.scrollTop - c.list.clientHeight < 120; let j = "", u = ""; const k = [], base = "salons/" + c.sid + "/messages/";
  state.msgs.forEach(m => { const d = jourMsg(m.at); if (d !== j) { k.push(el("div", { class: "cday" }, d)); j = d; u = ""; } const mien = m.uid === state.me, prem = m.uid !== u; u = m.uid; const rx = {}; Object.values(m.reactions || {}).forEach(e => { rx[e] = (rx[e] || 0) + 1; });
    k.push(el("div", { class: "cmsg" + (mien ? " mine" : "") + (prem ? " first" : "") }, el("button", { type: "button", class: "bub", onclick: ev => { if (ev.target.closest("a")) return; fenetre("Message de " + m.name, el("div", {}, el("p", { class: "msgt" }, m.text), el("div", { class: "actions" }, REACTS.map(e => btn("ghost rond", e, () => { fermer(); ecrire(() => state.db.doc(base + m.id).update({ ["reactions." + state.me]: (m.reactions || {})[state.me] === e ? "" : e })); }, { "aria-label": "Réagir " + e })), btn("ghost", "Copier", () => { fermer(); copier(m.text); }), mien || state.admin ? confirmer(btn("danger", "Supprimer"), "Confirmer", () => { fermer(); ecrire(async () => { await state.db.doc(base + m.id).delete(); if (state.msgs[state.msgs.length - 1]?.id === m.id || state.salons.find(x => x.id === c.sid)?.lastAt === m.at) await state.db.doc("salons/" + c.sid).update({ lastAt: m.at, lastText: "Message supprimé", lastName: nomDe(state.me), lastBy: state.me }); }, "Message supprimé"); }) : null))); } },
      prem && !mien ? el("span", { class: "cname" }, m.name) : null, el("span", { class: "ctext" }, riche(m.text)), el("small", {}, heure(m.at))), Object.keys(rx).some(Boolean) ? el("div", { class: "creacts" }, Object.entries(rx).filter(([e]) => e).map(([e, n]) => el("span", {}, e + (n > 1 ? " " + n : "")))) : null)); });
  c.list.replaceChildren(...k); if (bas) c.list.scrollTop = c.list.scrollHeight; c.vu = true;
}

/* ---------- Réunions et convocations (reprises de Folk'Ondres) ---------- */
const convoque = m => (m.people || []).includes(state.me) || (m.groups || []).some(dans);
const audience = m => actifs().filter(x => (m.people || []).includes(x.id) || (m.groups || []).some(g => (x.groups || []).includes(g)));
const RSVP = { oui: ["Je viens", "#4d7c0f"], non: ["Je ne viens pas", "#b3261e"] };
function vReunions() {
  const l = parHeure(state.meetings), t = auj(), li = m => { const mine = (m.rsvp || {})[state.me]; return el("button", { type: "button", class: "row", onclick: () => ouvrirReunion(m.id) }, dateTuile(m.date), el("span", { class: "txt" }, el("b", {}, m.title), el("small", {}, [fHeure(m.start) || "Horaire à venir", m.place, (m.groups || []).map(g => G[g]).join(", ")].filter(Boolean).join(" · "))), m.date >= t && convoque(m) ? el("span", { class: "etiq", style: `--c:${mine ? RSVP[mine][1] : "#c2410c"}` }, mine ? RSVP[mine][0] : "À répondre") : null); };
  return [tete("Réunions", "Assemblée générale, conseil d'administration, bureau et réunions de bénévoles.", state.bur ? btn("primary", "Nouvelle réunion", () => formReunion()) : null),
    el("section", { class: "bloc" }, el("h2", {}, "À venir"), l.some(m => m.date >= t) ? el("div", { class: "liste" }, l.filter(m => m.date >= t).map(li)) : vide("Aucune réunion prévue.")), l.some(m => m.date < t) ? el("details", { class: "bloc" }, el("summary", {}, "Réunions passées"), el("div", { class: "liste" }, l.filter(m => m.date < t).reverse().map(li))) : null];
}
function ouvrirReunion(id) {
  const m = state.meetings.find(x => x.id === id); if (!m) return; const a = audience(m), par = k => a.filter(x => ((m.rsvp || {})[x.id] || "") === k).map(x => x.name).sort((x, y) => x.localeCompare(y, "fr")), mine = (m.rsvp || {})[state.me];
  fenetre(m.title, el("div", { class: "fiche" }, el("p", {}, el("b", {}, maj1(fAn(m.date))), m.start ? " à " + fHeure(m.start) : " · horaire à venir", m.place ? " · " + m.place : ""), m.agenda ? el("p", { class: "msgt" }, m.agenda) : null,
    convoque(m) && m.date >= auj() ? el("div", { class: "choix" }, Object.entries(RSVP).map(([k, [t]]) => el("button", { type: "button", class: "ch" + (k === "non" ? " non" : ""), "aria-pressed": String(mine === k), onclick: async () => { if (await ecrire(() => state.db.doc("meetings/" + id).update({ ["rsvp." + state.me]: k }), "Réponse enregistrée", k === "oui")) { m.rsvp = { ...(m.rsvp || {}), [state.me]: k }; ouvrirReunion(id); } } }, t))) : null,
    m.pouvoir && mine === "non" && m.date >= auj() ? el("p", { class: "note" }, "Vous pouvez vous faire représenter : imprimez la convocation, puis remplissez et signez le pouvoir en bas de la lettre.") : null,
    el("div", { class: "actions" }, m.type ? btn(state.bur ? "primary" : "ghost", "📨 Voir la convocation", () => CV.voir(m)) : state.bur ? btn("primary", "📨 Préparer la convocation", () => formReunion(m)) : null, state.bur && m.type ? btn("ghost", "Modifier", () => formReunion(m)) : null),
    [["oui", "Viennent"], ["non", "Ne viennent pas"], ["", "Pas encore répondu"]].map(([k, t]) => { const l = par(k); return l.length ? el("p", { class: "note" }, el("b", {}, `${t} (${l.length}) : `), l.join(", ")) : null; })));
}
const CV = convocations({ el, btn, state, champ, coches, val, formulaire, fenetre, fermer: () => fermer(), confirmer, ecrire, toast, copier, imprimerPdf, GROUPES: [...ENSEMBLES, ["admin", G.admin]], auj, fAn, fHeure, maj1, mesSalons, salonNom, salonIcone, estPrive: prive, nomDe }), formReunion = m => CV.formReunion(m);

/* ---------- Sondages, dont le repas de fin d'année ---------- */
const repS = s => state.votes[s.id] || {};
const closS = s => Date.now() >= (repS(s).cloture ?? Infinity);
const pourMoi = s => (s.groups || []).some(dans);
const sondagesAFaire = () => state.sondages.filter(s => pourMoi(s) && state.votes[s.id] && !closS(s) && !s.questions.every((_, i) => ((repS(s).r || {})[state.me]?.v || [])[i] != null));
function vSondages() {
  const l = state.sondages.filter(s => state.bur || pourMoi(s)).sort((a, b) => closS(a) - closS(b) || String(b.at).localeCompare(String(a.at)));
  const carte = s => { const R = repS(s).r || {}, mine = R[state.me]?.v || [], fin = closS(s), cib = actifs().filter(m => (s.groups || []).some(g => (m.groups || []).includes(g))), nb = Object.keys(R).filter(M).length;
    const vote = (i, j) => { const v = s.questions.map((_, k) => mine[k] ?? null); v[i] = v[i] === j ? null : j; ecrire(() => state.db.doc("votes/" + s.id).update({ ["r." + state.me]: { v, at: new Date().toISOString() } })); };
    const compte = (i, j) => Object.entries(R).filter(([b, x]) => M(b) && (x.v || [])[i] === j);
    return el("article", { class: "bloc sondage" }, el("div", { class: "h2" }, el("h2", {}, s.titre), el("span", { class: "etiq", style: `--c:${fin ? "#625d78" : "#c2410c"}` }, fin ? "Clos" : repS(s).cloture ? "Jusqu'au " + fLong(iso(new Date(repS(s).cloture))) : "Chargement")), s.texte ? el("p", { class: "msgt" }, s.texte) : null,
      s.questions.map((q, i) => el("div", { class: "q" }, el("b", {}, q.q), q.opts.map((o, j) => { const n = compte(i, j).length; return el("button", { type: "button", class: "popt", disabled: fin || !pourMoi(s), "aria-pressed": String(mine[i] === j), onclick: () => vote(i, j) }, el("i", { style: `width:${nb ? 100 * n / nb : 0}%` }), el("span", {}, (mine[i] === j ? "✓ " : "") + o), el("b", {}, String(n))); }))),
      el("p", { class: "note" }, `${nb} réponses sur ${cib.length}.`), state.bur ? el("div", { class: "actions" }, btn("ghost", "Qui n'a pas répondu ?", () => { const m = cib.filter(x => !R[x.id]).map(x => x.name).sort(); fenetre(`Sans réponse (${m.length})`, el("div", {}, el("div", { class: "puces" }, m.map(x => el("span", { class: "puce att" }, x))), el("div", { class: "actions" }, btn("ghost", "Copier la liste", () => copier(m.join("\n")))))); }),
        btn("ghost", "Télécharger pour Excel", () => csv("sondage.csv", [["Bénévole", ...s.questions.map(q => q.q)], ...cib.map(m => [m.name, ...s.questions.map((q, i) => q.opts[(R[m.id]?.v || [])[i]] ?? "")])])), fin ? null : btn("ghost", "Clore maintenant", () => ecrire(() => state.db.doc("votes/" + s.id).update({ cloture: Date.now() }), "Sondage clos")),
        confirmer(btn("danger", "Supprimer"), "Confirmer", () => ecrire(async () => { await state.db.doc("sondages/" + s.id).delete(); await state.db.doc("votes/" + s.id).delete(); }, "Sondage supprimé"))) : null); };
  return [tete("Sondages", "Les réponses se bloquent toutes seules à la date limite.", state.bur ? [btn("ghost", "Repas de fin d'année", () => formSondage(true)), btn("primary", "Nouveau sondage", () => formSondage())] : null), l.length ? el("div", { class: "cartes" }, l.map(carte)) : vide("Aucun sondage en ce moment.")];
}
function formSondage(repas) {
  const box = el("div", { class: "qs" }), add = (q = "", o = "") => box.append(el("div", { class: "qf" }, champ("Question", "q", q), champ("Réponses, une par ligne", "o", o, { type: "textarea", rows: 3 })));
  if (repas) { add("Je participe au repas", "Oui\nNon"); add("Entrée", "Entrée 1\nEntrée 2"); add("Plat", "Viande\nPoisson\nVégétarien"); add("Dessert", "Dessert 1\nDessert 2"); } else add("", "Oui\nNon");
  fenetre(repas ? "Repas de fin d'année" : "Nouveau sondage", formulaire([champ("Titre", "titre", repas ? "Repas de fin d'année" : ""), champ("Message", "texte", repas ? "Vous êtes invité(e) au repas de fin d'année. Merci de choisir votre menu." : "", { type: "textarea", rows: 2 }), champ("Dernier jour pour répondre", "fin", plus(auj(), 14), { type: "date" }), coches("Pour qui ?", "groups", ENSEMBLES, ["benevoles"]), box, btn("ghost", "Ajouter une question", () => add())], "Envoyer", async (fd, err) => {
    const q = fd.getAll("q").map(x => x.trim()), o = fd.getAll("o"), questions = q.map((x, i) => ({ q: x, opts: String(o[i]).split("\n").map(y => y.trim()).filter(Boolean) })).filter(x => x.q || x.opts.length), g = fd.getAll("groups"); if (questions.some(x => !x.q || x.opts.length < 2)) return err("Chaque question doit avoir un texte et au moins deux réponses.");
    if (!val(fd, "titre") || !questions.length) return err("Il faut un titre et une question avec deux réponses au moins."); if (!g.length) return err("Cochez au moins un groupe."); if (!val(fd, "fin")) return err("Choisissez le dernier jour.");
    const id = Date.now().toString(36); await state.db.doc("votes/" + id).set({ r: {}, cloture: L.finJour(val(fd, "fin")) }); await state.db.doc("sondages/" + id).set({ titre: val(fd, "titre"), texte: val(fd, "texte"), questions, groups: g, at: new Date().toISOString() }); return "Sondage envoyé"; }));
}

/* ---------- Bénévoles ---------- */
function vBenevoles() {
  state.occF ??= "";
  const q = pli(state.qb), l = state.membres.filter(m => !m.support && (state.anciens || m.actif !== false)).filter(m => !q || pli(m.name + " " + (m.postes || []).map(p => POSTE[p]?.nom).join(" ")).includes(q)).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  return [tete("Bénévoles", s_(actifs().length, "bénévole actif", "bénévoles actifs") + ". Cherchez un nom ou un poste.", btn("ghost", "Télécharger pour Excel", () => csv("benevoles.csv", [["Nom", "Prénom", "Téléphone", "E-mail", "Postes", "Groupes", "Présence", "Agréé"], ...l.map(m => [m.nom, m.prenom, state.prive[m.id]?.tel, state.prive[m.id]?.email, (m.postes || []).map(p => POSTE[p]?.nom).join(", "), (m.groups || []).map(g => G[g]).join(", "), m.occ ? "occasionnel" : "régulier", m.agree ? "oui" : "non"])])), btn("primary", "Ajouter un bénévole", () => formBen())),
    el("div", { class: "barre" }, el("input", { type: "search", id: "ben-q", placeholder: "Chercher", "aria-label": "Chercher un bénévole ou un poste", value: state.qb || "", oninput: e => { state.qb = e.target.value; render(); } }), el("label", { class: "bascule" }, el("input", { type: "checkbox", id: "ben-anc", checked: !!state.anciens, onchange: e => { state.anciens = e.target.checked; render(); } }), " Montrer les anciens")), onglets("occF", [["", "Tous"], ["reg", "Réguliers"], ["occ", "Occasionnels"]]),
    el("section", { class: "bloc" }, l.length ? el("div", { class: "liste" }, l.filter(m => !state.occF || (state.occF === "occ") === !!m.occ).map(m => el("button", { type: "button", class: "row", onclick: () => formBen(m) }, el("span", { class: "txt" }, el("b", {}, m.name), el("small", {}, (m.postes || []).map(p => POSTE[p]?.nom).filter(Boolean).join(", ") || "Postes à renseigner")), el("span", { class: "tags" }, m.occ ? el("span", { class: "etiq", style: "--c:#0f6b6b" }, "Occasionnel") : null, m.agree ? el("span", { class: "etiq", style: "--c:#467c0d" }, "Agréé") : null, (m.groups || []).filter(g => g !== "benevoles").map(g => el("span", { class: "etiq", style: "--c:#443a9a" }, G[g] || g)), m.actif === false ? el("span", { class: "etiq", style: "--c:#625d78" }, "Ancien") : null)))) : vide("Personne ne correspond."))];
}
const slug = t => pli(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const champsKm = p => [el("div", { class: "cols" }, champ("Kilomètres aller-retour", "km", p.km || "", { type: "number", min: 0, step: "0.1", inputmode: "decimal" }), champ("Puissance fiscale", "cv", p.cv || 5, { options: Object.entries(L.VEH).map(([k, v]) => [k, v[0]]), aide: "Case P.6 de la carte grise" })), coches("Énergie", "elec", [["1", "100 % électrique"]], p.elec ? ["1"] : [])];
const lireKm = fd => ({ km: Math.max(0, parseFloat(val(fd, "km").replace(",", ".")) || 0), cv: +val(fd, "cv") || val(fd, "cv") || 5, elec: !!fd.get("elec") && +val(fd, "cv") > 0 });
function formBen(m) {
  const p = state.prive[m?.id] || {};
  fenetre(m ? m.name : "Nouveau bénévole", formulaire([el("div", { class: "cols" }, champ("Nom", "nom", m?.nom || ""), champ("Prénom", "prenom", m?.prenom || "")), el("div", { class: "cols" }, champ("Téléphone", "tel", p.tel || "", { type: "tel" }), champ("E-mail", "email", p.email || "", { type: "email" })),
    coches("Postes qu'il ou elle sait tenir", "postes", POSTES.map(x => [x.id, x.ico + " " + x.nom]), m?.postes || []), coches("Groupes", "groups", GROUPES.slice(1), m?.groups || []), champ("Présence", "occ", m?.occ ? "1" : "", { options: [["", "Bénévole régulier"], ["1", "Bénévole occasionnel"]] }), coches("Statut", "st", [["agree", "Agréé par le bureau (peut voter à jour de cotisation)"], ["actif", "Bénévole actif"]], [m?.agree ? "agree" : "", m?.actif === false ? "" : "actif"]), el("details", {}, el("summary", {}, "Frais de déplacement"), champsKm(p))], "Enregistrer", async (fd, err) => {
    const nom = val(fd, "nom").toLocaleUpperCase("fr"), prenom = val(fd, "prenom"); if (!nom || !prenom) return err("Le nom et le prénom sont nécessaires.");
    if (m?.id === state.me && !state.owner && !fd.getAll("groups").includes("admin")) return err("Vous ne pouvez pas retirer votre propre accès responsable.");
    if (m?.id === state.me && !fd.getAll("st").includes("actif")) return err("Vous ne pouvez pas retirer votre propre accès.");
    const d = { nom, prenom, name: nom + " " + prenom, postes: fd.getAll("postes"), groups: ["benevoles", ...fd.getAll("groups")], occ: val(fd, "occ") === "1", agree: fd.getAll("st").includes("agree"), actif: fd.getAll("st").includes("actif") }; let id = m?.id; if (!id) { id = slug(nom + " " + prenom); if (M(id)) return err("Ce bénévole existe déjà."); }
    if (m) await state.db.doc("members/" + id).update(d); else await state.db.doc("members/" + id).set(d); await state.db.doc("prive/" + id).set({ ...p, tel: val(fd, "tel"), email: val(fd, "email"), ...lireKm(fd) }); return "Fiche enregistrée"; }, m && !state.comptes.some(c => c.ben === m.id && c.statut === "ok") ? btn("ghost", "Inviter", () => inviter(m)) : null), true);
}
const inviter = m => { const t = `Bonjour ${m.prenom}, voici l'appli de l'Entraide :${adresse() || " (adresse de l'appli)"}\nInscrivez-vous avec votre adresse e-mail, Google ou autre. Je valide ensuite votre accès.`, tel = telIntl(state.prive[m.id]?.tel);
  fenetre("Inviter " + m.prenom, el("div", {}, el("p", { class: "msgt cite" }, t), el("div", { class: "actions" }, btn("primary", "Copier le message", () => copier(t, "Message copié")), tel ? el("a", { class: "ghost", href: `https://wa.me/${tel}?text=${encodeURIComponent(t)}`, target: "_blank", rel: "noopener" }, "Envoyer par WhatsApp") : null))); };

/* ---------- Accès et rôles ---------- */
function vAcces() {
  const l = state.comptes, de = b => l.find(c => c.ben === b && c.statut === "ok"), att = l.filter(c => c.statut === "attente"), ok = l.filter(c => c.statut === "ok" && c.ben !== "support").sort((a, b) => nomDe(a.ben).localeCompare(nomDe(b.ben), "fr")), non = l.filter(c => c.statut === "refuse"), sans = actifs().filter(m => !de(m.id)).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const li = c => el("button", { type: "button", class: "row", onclick: () => formAcces(c) }, el("span", { class: "sic" }, c.statut === "attente" ? "🔑" : "👤"), el("span", { class: "txt" }, el("b", {}, c.ben ? nomDe(c.ben) : nomC(c)), el("small", {}, [c.email, c.tel].filter(Boolean).join(" · ")), el("small", { class: "roles-l" }, (M(c.ben)?.groups || []).filter(g => g !== "benevoles").map(g => G[g]).join(", "))));
  return [tete("Accès et rôles", "Chacun s'inscrit avec son e-mail. La présidence valide et attribue les rôles, qui ouvrent les pages correspondantes.", btn("ghost", "Copier l'invitation", () => copier(`Voici l'appli de l'Entraide :${adresse() || " (adresse de l'appli)"}\nInscrivez-vous avec votre adresse e-mail, Google ou autre. Votre accès sera ensuite validé.`, "Invitation copiée"))),
    el("section", { class: "bloc" }, el("h2", {}, `Demandes à valider (${att.length})`), att.length ? el("div", { class: "liste" }, att.map(li)) : vide("Aucune demande en attente.")),
    el("section", { class: "bloc" }, el("h2", {}, `Personnes inscrites (${ok.length})`), ok.length ? el("div", { class: "liste" }, ok.map(li)) : vide("Personne n'est encore inscrit.")),
    non.length ? el("details", { class: "bloc" }, el("summary", {}, `Accès refusés ou retirés (${non.length})`), el("div", { class: "liste" }, non.map(li))) : null,
    el("details", { class: "bloc" }, el("summary", {}, "Ce que chaque rôle permet"), el("dl", { class: "roles" }, GROUPES.map(([k, t]) => [el("dt", {}, t), el("dd", {}, ROLES[k])]))),
    el("details", { class: "bloc" }, el("summary", {}, `Bénévoles pas encore inscrits (${sans.length})`), el("div", { class: "liste" }, sans.map(m => el("div", { class: "row fixe" }, el("span", { class: "txt" }, el("b", {}, m.name)), btn("ghost", "Inviter", () => inviter(m))))))];
}
const nomC = c => [c.prenom, c.nom].filter(Boolean).join(" ") || c.email;
const proche = c => { const t = pli(c.prenom + " " + c.nom + " " + c.email.split("@")[0]), pris = new Set(state.comptes.filter(x => x.statut === "ok" && x.id !== c.id).map(x => x.ben)); return state.membres.filter(m => !m.support && !pris.has(m.id)).map(m => [m, (t.includes(pli(m.nom)) ? 2 : 0) + (t.includes(pli(m.prenom)) ? 1 : 0)]).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1])[0]?.[0]; };
function formAcces(c) {
  const lui = M(c.ben) || proche(c), box = el("div", {}), nouv = el("div", { class: "cols" }, champ("Nom", "nom", c.nom), champ("Prénom", "prenom", c.prenom));
  const roles = m => box.replaceChildren(el("fieldset", {}, el("legend", {}, "Ses rôles"), el("div", { class: "coches une" }, GROUPES.slice(1).map(([v, t]) => el("label", {}, el("input", { type: "checkbox", name: "groups", value: v, checked: (m?.groups || []).includes(v) }), el("span", {}, t, el("small", {}, ROLES[v])))))));
  const ch = champ("Cette personne est", "ben", lui?.id || "", { options: [["", "Nouveau bénévole, pas dans la liste"], ...state.membres.filter(m => !m.support).sort((a, b) => a.name.localeCompare(b.name, "fr")).map(m => [m.id, m.name + (m.actif === false ? " (ancien)" : "")])] }), sel = ch.querySelector("select"), maj = () => { nouv.hidden = !!sel.value; roles(M(sel.value)); }; sel.addEventListener("change", maj); maj();
  fenetre(nomC(c), formulaire([el("p", { class: "note" }, [c.email, c.tel].filter(Boolean).join(" · ")), ch, nouv, box], c.statut === "ok" ? "Enregistrer" : "Valider l'accès", async (fd, err) => {
    let b = val(fd, "ben"); const groups = ["benevoles", ...fd.getAll("groups")];
    if (state.comptes.some(x => x.id !== c.id && x.statut === "ok" && x.ben === b && b)) return err("Cette fiche est déjà reliée à une autre adresse. Retirez d'abord l'ancien accès.");
    if (b === state.me && !state.owner && !groups.includes("admin")) return err("Vous ne pouvez pas retirer votre propre accès responsable.");
    if (b) await state.db.doc("members/" + b).update({ groups, actif: true }); else { const nom = val(fd, "nom").toLocaleUpperCase("fr"), prenom = val(fd, "prenom"); if (!nom || !prenom) return err("Le nom et le prénom sont nécessaires."); b = slug(nom + " " + prenom); if (M(b)) return err("Ce bénévole existe déjà : choisissez-le dans la liste."); await state.db.doc("members/" + b).set({ nom, prenom, name: nom + " " + prenom, postes: [], groups, agree: false, actif: true }); }
    if (c.statut === "attente") await state.db.doc("prive/" + b).set({ ...(state.prive[b] || {}), email: c.email, ...(c.tel ? { tel: c.tel } : {}) });
    await state.db.doc("comptes/" + c.id).update({ ben: b, statut: "ok" }); return "Accès enregistré"; },
    c.statut !== "refuse" && c.ben !== state.me ? confirmer(btn("danger", c.statut === "ok" ? "Retirer l'accès" : "Refuser"), "Confirmer", async () => { if (await ecrire(() => state.db.doc("comptes/" + c.id).update({ ben: "", statut: "refuse" }), "Accès retiré")) fermer(); }) : null));
}

/* ---------- Cotisations et liste des votants ---------- */
const anCotis = () => state.anC || Math.max(2027, new Date().getFullYear());
const cotis = (b, an = anCotis()) => (state.prive[b]?.cotis || {})[an];
function vCotisations() {
  const an = anCotis(), l = [...actifs()].sort((a, b) => a.name.localeCompare(b.name, "fr")), el_ = l.filter(m => m.agree && cotis(m.id)), tab = state.cTab ||= "suivi";
  const paie = m => fenetre("Cotisation de " + m.prenom, formulaire([el("div", { class: "cols" }, champ("Montant (€)", "montant", state.r.cotisation || "", { type: "number", min: 0, step: "0.01" }), champ("Reçue le", "date", auj(), { type: "date" })), champ("Moyen", "mode", "Chèque", { options: ["Chèque", "Espèces", "Virement", "Carte"].map(x => [x, x]) })], "Enregistrer", async (fd, err) => { if (!(+val(fd, "montant") > 0) || !val(fd, "date")) return err("Indiquez le montant et la date."); const p = state.prive[m.id] || {}; await state.db.doc("prive/" + m.id).set({ ...p, cotis: { ...(p.cotis || {}), [an]: { montant: +val(fd, "montant") || 0, date: val(fd, "date"), mode: val(fd, "mode") } } }); return "Cotisation enregistrée"; }));
  const annule = m => ecrire(() => { const p = structuredClone(state.prive[m.id]); delete p.cotis[an]; return state.db.doc("prive/" + m.id).set(p); }, "Cotisation retirée");
  return [tete("Cotisations " + an, "Seuls les bénévoles agréés par le bureau, réguliers ou occasionnels, paient la cotisation, votent et peuvent se présenter.", btn("ghost", "‹ " + (an - 1), () => { state.anC = an - 1; render(); }), btn("ghost", an + 1 + " ›", () => { state.anC = an + 1; render(); })),
    el("div", { class: "resume" }, el("p", {}, el("b", {}, String(el_.length)), " à jour sur " + l.filter(m => m.agree).length), el("p", {}, el("b", {}, String(l.filter(m => m.agree).length)), " agréés"), el("p", {}, el("b", {}, String(el_.length)), " votants")), onglets("cTab", [["suivi", "Suivi"], ["votants", "Liste des votants"]]),
    tab === "votants" ? el("section", { class: "bloc" }, el("div", { class: "h2" }, el("h2", {}, s_(el_.length, "votant")), el_.length ? el("div", { class: "actions" }, btn("ghost", "Imprimer la feuille", () => imprimer("Liste des votants " + an, el("table", {}, el("thead", {}, el("tr", {}, el("th", {}, "Nom"), el("th", {}, "Signature"))), el("tbody", {}, el_.map(m => el("tr", {}, el("td", {}, m.name), el("td", { class: "sign" }))))))), btn("ghost", "Télécharger pour Excel", () => csv(`votants-${an}.csv`, [["Nom", "Prénom"], ...el_.map(m => [m.nom, m.prenom])]))) : null), el_.length ? el("ol", {}, el_.map(m => el("li", {}, m.name))) : vide("Personne pour l'instant : cochez les agréments et les cotisations reçues dans le suivi."))
    : el("section", { class: "bloc" }, el("div", { class: "liste" }, l.map(m => { const c = cotis(m.id); return el("div", { class: "row fixe" }, el("span", { class: "txt" }, el("b", {}, m.name), el("small", {}, c ? `${euro(c.montant)} le ${fCourt(c.date)}, ${c.mode.toLowerCase()}`   : m.agree ? "Cotisation à recevoir" : "Pas encore agréé : pas de cotisation")), el("label", { class: "bascule" }, el("input", { type: "checkbox", checked: !!m.agree, onchange: e => ecrire(() => state.db.doc("members/" + m.id).update({ agree: e.target.checked })) }), " Agréé"), c ? confirmer(btn("ghost", "✓ À jour"), "Annuler ?", () => annule(m)) : m.agree ? btn("primary petit", "Noter reçue", () => paie(m)) : null); })))];
}

/* ---------- Bons cadeaux ---------- */
const papierBons = async bs => { let q = []; try { q = await Promise.all(bs.map(b => QR.dessin(L.codeBon(b.t, b.num)))); } catch (e) { console.error(e); toast("Bons préparés sans QR code : vérifiez la connexion, puis recommencez."); } if (!state.demo) await Promise.all(q.map(s => { const i = new Image(); i.src = s; return i.decode().catch(() => {}); }));
    imprimer("Bons cadeaux", el("div", { class: "bons" }, bs.map((b, i) => el("div", { class: "bon" }, el("img", { src: "logo.png", alt: "" }), el("div", {}, el("b", {}, "Bon cadeau"), el("small", {}, CX.typeB(b.t).nom), el("strong", {}, euro(b.montant)), el("em", {}, "N° " + b.num)), q[i] ? el("img", { class: "qr", src: q[i], alt: "QR code du bon n° " + b.num }) : null, el("p", {}, ...(b.ref ? ["Remis à : ", el("b", { class: "nomb" }, b.ref.replace(/ \([^)]*\)$/, ""))] : ["Remis à : ........................................"]), el("br"), b.fin ? [el("b", {}, "Valable jusqu'au " + b.fin.split("-").reverse().join("/")), el("br")] : null, "Utilisable en plusieurs fois, jusqu'à la fin de son solde. Non remboursable. À présenter à la caisse.")))), true); };
function vBons() {
  const connus = new Set(state.bons.map(b => L.cleBon(b.t, b.num))), tab = state.bTab ||= "registre", l = [...state.bons, ...Object.entries(state.bonsC).filter(([k]) => !connus.has(k)).map(([k, c]) => ({ id: "", num: k.slice(k.indexOf("-") + 1), t: c.t, montant: c.montant / 100, date: c.date || "", fin: c.fin || "", ref: "", utilise: c.utilise }))].map(b => { const c = state.bonsC[L.cleBon(b.t, b.num)]; return { ...b, utilise: c ? c.utilise : b.utilise, reste: c ? L.resteBon(c) : b.utilise ? 0 : Math.round(b.montant * 100), servi: !!Object.keys(c?.usages || {}).length }; }).sort((a, b) => String(b.num).localeCompare(a.num, "fr", { numeric: true })), T = CX.types().filter(z => !z.dot), perime = b => !b.utilise && b.fin && b.fin < auj();
  const form = b => fenetre(b ? "Bon n° " + b.num : "Inscrire un bon déjà donné", formulaire([el("div", { class: "cols" }, champ("Numéro", "num", b?.num || "", { maxlength: 30 }), champ("Montant (€)", "montant", b?.montant || "", { type: "number", min: 0, step: "0.01" })), champ("Type de bon", "t", b?.t || T[0].id, { options: (b && !T.some(z => z.id === b.t) ? [CX.typeB(b.t), ...T] : T).map(z => [z.id, z.nom]) }), champ("Nom ou numéro de dossier", "ref", b?.ref || "", { aide: "Imprimé sur le bon. Dans l'appli, seule la trésorerie le voit" }), el("div", { class: "cols" }, champ("Remis le", "date", b?.date || auj(), { type: "date" }), champ("Valable jusqu'au", "fin", b ? b.fin || "" : L.finBon(auj(), state.rc), { type: "date" }), champ("Vide depuis le", "utilise", b?.utilise || "", { type: "date", aide: "Rempli tout seul par la caisse" }))], "Enregistrer", async (fd, err) => {
    const d = { num: L.numBon(val(fd, "num")), montant: +val(fd, "montant"), date: val(fd, "date"), fin: val(fd, "fin"), utilise: val(fd, "utilise"), ref: val(fd, "ref"), t: val(fd, "t") }; if (!d.num || !(d.montant > 0) || !d.date) return err("Indiquez le numéro, le montant et la date de remise.");
    const k = L.cleBon(d.t, d.num), k0 = b && L.cleBon(b.t, b.num), av = state.bonsC[k]; if (k !== k0 && (av || state.bons.some(x => L.cleBon(x.t, x.num) === k))) return err(av?.utilise ? "Ce numéro a déjà été utilisé en caisse." : "Ce numéro existe déjà pour ce type de bon."); if (b && k !== k0 && b.servi) return err("Ce bon a déjà été utilisé : son numéro et son type ne changent plus.");
    const usages = av?.usages || {}, deja = Object.values(usages).reduce((s, u) => s + u, 0), montant = Math.round(d.montant * 100); if (montant < deja) return err(`${L.eur(deja)} ont déjà été dépensés avec ce bon : son montant ne peut pas être plus petit.`);
    if (b && k !== k0) await state.db.doc("bonsCaisse/" + k0).delete(); if (b?.id) await state.db.doc("bons/" + b.id).set(d); else await state.db.collection("bons").add(d); await state.db.doc("bonsCaisse/" + k).set({ montant, t: d.t, usages, fin: d.fin, reste: d.utilise ? 0 : montant - deja, utilise: d.utilise || (montant === deja ? auj() : ""), vente: av?.vente || "", par: state.me }); return "Bon enregistré"; }, b ? [b.utilise ? null : btn("ghost", "Imprimer", () => { fermer(); papierBons([b]); }), b.servi ? null : confirmer(btn("danger", "Supprimer"), "Confirmer", async () => { if (await ecrire(async () => { if (b.id) await state.db.doc("bons/" + b.id).delete(); if (!b.utilise) await state.db.doc("bonsCaisse/" + L.cleBon(b.t, b.num)).delete(); }, "Bon supprimé")) fermer(); })] : null));
  // Émission : la fiche nominative pour la trésorerie, le solde seul pour la caisse. Les numéros s'affichent en grand, à recopier sur les cartes.
  const emettre = async liste => { const nums = L.tirer(liste.length, [...state.bons.map(b => String(b.num)), ...Object.keys(state.bonsC).map(k => k.slice(k.indexOf("-") + 1))]), bs = liste.map((b, i) => ({ num: nums[i], montant: b.m / 100, date: b.date, fin: b.fin, utilise: "", ref: b.ref, t: b.t }));
    await Promise.all(bs.map(async (b, i) => { await state.db.doc("bonsCaisse/" + L.cleBon(b.t, b.num)).set({ montant: liste[i].m, reste: liste[i].m, usages: {}, t: b.t, fin: b.fin, utilise: "", vente: "", par: state.me }); await state.db.collection("bons").add(b); }));
    setTimeout(() => fenetre(bs.length > 1 ? bs.length + " bons créés" : "Bon créé", el("div", {}, el("p", {}, "Recopiez le numéro et la date limite sur chaque carte, ou imprimez les bons."), el("div", { class: "liste" }, bs.map((b, i) => el("div", { class: "row fixe" }, el("b", { class: "numb" }, "N° " + b.num), el("span", { class: "txt" }, el("b", {}, [b.ref, euro(b.montant)].filter(Boolean).join(", ")), el("small", {}, CX.typeB(b.t).nom + (b.fin ? ", jusqu'au " + fAn(b.fin) : ""))), liste[i].tel ? el("a", { class: "ghost", href: `sms:${liste[i].tel.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(`Bravo ! Vous avez gagné un bon de ${euro(b.montant)} au tirage au sort de l'${state.r.nom} ${dAnglet(state.r.ville)}. Bon n° ${b.num}${b.fin ? ", valable jusqu'au " + fAn(b.fin) : ""}.`)}` }, "Envoyer un SMS") : null))), el("div", { class: "actions" }, btn("primary", "Imprimer", () => papierBons(bs)), btn("ghost", "Fermer", () => fermer())))), 250); return bs; };
  const creer = () => { const f = formulaire([el("div", { class: "cols" }, champ("Type de bon", "t", T[0].id, { options: T.map(z => [z.id, z.nom]) }), champ("Ou un nouveau type", "neuf", "", { maxlength: 40, placeholder: "Ex. Tombola" })), champ("Nom et prénom de la personne", "ref", "", { maxlength: 80, autocomplete: "off", aide: "Imprimé sur le bon. Dans l'appli, seule la trésorerie le voit." }), el("div", { class: "cols" }, champ("Montant de chaque bon (€)", "montant", "", { inputmode: "decimal" }), champ("Combien de bons", "n", 1, { type: "number", min: 1, max: 80 })), el("div", { class: "cols" }, champ("Date d'émission", "date", auj(), { type: "date" }), champ("Valable jusqu'au", "fin", L.finBon(auj(), state.rc), { type: "date", aide: "Calculé tout seul, sans compter les fermetures" }))], "Créer", async (fd, err) => {
      const m = L.cts(val(fd, "montant")), n = +val(fd, "n"), neuf = val(fd, "neuf"), date = val(fd, "date"), fin = val(fd, "fin"); if (!(m > 0)) return err("Indiquez le montant."); if (m > 500000) return err("Ce montant est trop élevé."); if (!(n >= 1 && n <= 80) || n % 1) return err("Créez entre 1 et 80 bons à la fois."); if (!date) return err("Indiquez la date d'émission."); if (fin && fin < date) return err("La date limite est avant la date d'émission.");
      const t = neuf ? await CX.creerType(neuf) : val(fd, "t"); await emettre(Array.from({ length: n }, () => ({ t, m, date, fin, ref: val(fd, "ref") }))); return n > 1 ? n + " bons créés" : "Bon créé"; });
    f.elements.date.addEventListener("change", e => { if (e.target.value) f.elements.fin.value = L.finBon(e.target.value, state.rc); }); fenetre("Créer des bons", f); };
  // Tirage au sort d'un déballage week-end : les clients gagnants s'écrivent, les bénévoles se tirent parmi les présents.
  const tirage = () => {
    const vs = state.ouv.filter(x => TYPES[x.type].grande && ecart(x.date, auj()) > -15).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 14); if (!vs.length) return toast("Aucun déballage week-end à venir."); const o = () => vs.find(x => x.id === f.elements.o.value) || vs[0];
    const box = el("div"), lots = x => x.type === "N" ? [1000, 800, 600] : [600, 600, 600], pres = () => presents(state.rep[o().id]?.r).filter(b => M(b)?.actif !== false && !M(b)?.support), etat = el("p", { class: "note", role: "status" });
    const bloc = (q, titre) => el("fieldset", {}, el("legend", {}, titre), lots(o()).map((m, i) => el("div", { class: "gagnant" }, el("b", {}, `${i ? i + 1 + "e" : "1er"} gagnant`), champ("Nom", q + i, "", { maxlength: 80, autocomplete: "off" }), champ("Montant (€)", q + "m" + i, String(m / 100), { inputmode: "decimal" }), q === "c" ? champ("Téléphone (SMS)", "tel" + i, "", { type: "tel", autocomplete: "off" }) : null)), q === "b" ? btn("ghost", "🎲 Tirer au sort parmi les présents", () => { const l = [...pres()]; for (let i = l.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } if (!l.length) { etat.textContent = "Aucun bénévole présent n'est noté pour cette vente."; return; } lots(o()).forEach((_, i) => { f.elements["b" + i].value = l[i] ? nomDe(l[i]) : ""; }); etat.textContent = `Tirage fait parmi ${s_(l.length, "bénévole présent", "bénévoles présents")}.`; }) : null);
    const f = formulaire([champ("Vente", "o", (vs.find(x => x.date >= auj()) || vs[0]).id, { options: vs.map(x => [x.id, `${fLong(x.date)}, ${TYPES[x.type].nom}`]) }), box, etat, el("p", { class: "note" }, "Laissez un nom vide pour ne pas créer ce bon. Le téléphone n'est pas enregistré.")], "Créer les bons gagnants", async (fd, err) => {
      const l = []; for (const q of ["c", "b"]) for (let i = 0; i < 3; i++) { const ref = val(fd, q + i), m = L.cts(val(fd, q + "m" + i)); if (!ref) continue; if (!(m > 0)) return err("Vérifiez les montants."); l.push({ t: "tirage", m, ref: ref + (q === "b" ? " (bénévole)" : ""), date: auj(), fin: L.finBon(auj(), state.rc), tel: q === "c" ? val(fd, "tel" + i) : "" }); }
      if (!l.length) return err("Écrivez au moins un nom."); await emettre(l); return "Bons du tirage créés"; });
    const maj = () => { state.besoin(o().date); box.replaceChildren(bloc("c", "Clients gagnants"), bloc("b", "Bénévoles gagnants")); }; maj(); f.elements.o.addEventListener("change", maj); fenetre("Tirage au sort", f);
  };
  // Pour la comptabilité : par compte et par mois, ce qui a été promis et ce qui a été dépensé.
  const comptes = () => {
    const an = String(state.anB ||= new Date(auj()).getFullYear() < 2027 ? 2027 : +auj().slice(0, 4)), mois = state.moisB || "", dans = d => d && d.startsWith(mois ? an + "-" + mois : an), usage = (state.registre || []).filter(b => !b.annule && dans(b.date)), eu = v => (v / 100).toFixed(2).replace(".", ",");
    const rang = [...new Set([...CX.types().map(z => z.id), ...usage.map(b => b.t), ...l.map(b => b.t)])].map(t => { const e = l.filter(b => b.t === t && dans(b.date || "")), u = usage.filter(b => b.t === t), v = l.filter(b => b.t === t && !b.utilise); return [CX.typeB(t).nom, e.length, Math.round(e.reduce((s, b) => s + b.montant * 100, 0)), u.length, u.reduce((s, b) => s + b.m, 0), v.filter(b => !perime(b)).reduce((s, b) => s + b.reste, 0), v.filter(perime).reduce((s, b) => s + b.reste, 0)]; });
    const T0 = ["Compte", "Bons émis", "Montant émis", "Utilisations", "Montant utilisé", "Reste à utiliser", "Périmé"], tot = ["Total", ...[1, 2, 3, 4, 5, 6].map(k => rang.reduce((s, x) => s + x[k], 0))], cel = (x, k) => k === 0 || k === 1 || k === 3 ? String(x[k]) : L.eur(x[k]);
    const table = () => el("table", { class: "compta" }, el("thead", {}, el("tr", {}, T0.map(h => el("th", {}, h)))), el("tbody", {}, [...rang, tot].map(x => el("tr", {}, x.map((_, k) => el(k ? "td" : "th", {}, cel(x, k)))))));
    return el("section", { class: "bloc" }, el("div", { class: "h2" }, el("h2", {}, "Suivi pour la comptabilité"), el("div", { class: "actions" }, btn("ghost", "Imprimer", () => imprimer("Suivi des bons " + (mois ? MOIS[+mois - 1] + " " : "") + an, table())), btn("ghost", "Télécharger pour Excel", () => csv(`suivi-bons-${an}${mois ? "-" + mois : ""}.csv`, [T0, ...[...rang, tot].map(x => x.map((v, k) => k === 2 || k > 3 ? eu(v) : v))])))),
      el("div", { class: "cols" }, (() => { const c = champ("Année", "an", an, { options: [2027, 2028, 2029, 2030].map(x => [x, x]) }); c.querySelector("select").addEventListener("change", e => { state.anB = +e.target.value; render(); }); return c; })(), (() => { const c = champ("Mois", "mois", mois, { options: [["", "Toute l'année"], ...MOIS.map((m, i) => [String(i + 1).padStart(2, "0"), maj1(m)])] }); c.querySelector("select").addEventListener("change", e => { state.moisB = e.target.value; render(); }); return c; })()),
      el("div", { class: "scroll" }, table()), el("p", { class: "note" }, "« Reste à utiliser » et « Périmé » sont calculés aujourd'hui, toutes années confondues. Les dotations n'ont pas de bon : seule leur valeur utilisée apparaît.")); };
  const enc = l.filter(b => !b.utilise && !perime(b));
  return [tete("Bons cadeaux", "La caisse accepte les bons et tient le registre : date, nom, type et montant.", tab === "remis" ? [l.length ? btn("ghost", "Télécharger pour Excel", () => csv("bons-remis.csv", [["Numéro", "Type", "Montant", "Remis le", "Valable jusqu'au", "Reste", "Vide depuis le", "Nom ou dossier"], ...l.map(b => [b.num, CX.typeB(b.t).nom, String(b.montant).replace(".", ","), b.date, b.fin || "", (b.reste / 100).toFixed(2).replace(".", ","), b.utilise, b.ref])])) : null, btn("ghost", "Inscrire un ancien bon", () => form()), enc.length ? btn("ghost", "Imprimer les bons en circulation", () => papierBons(enc)) : null, btn("ghost", "🎲 Tirage au sort", tirage), btn("primary", "Créer des bons", creer)] : null),
    onglets("bTab", [["registre", "Registre"], ["remis", "Bons créés"], ["comptes", "Comptabilité"], ["types", "Types"]]), tab === "registre" ? CX.vRegistre() : tab === "types" ? CX.vTypes() : tab === "comptes" ? comptes() : [
      el("p", { class: "note" }, "L'appli imprime sur chaque bon un QR code et un numéro unique. En caisse, scannez le QR code ou tapez le numéro. Le bon sert en plusieurs fois, jusqu'à ce qu'il soit vide."), el("div", { class: "resume" }, el("p", {}, el("b", {}, String(l.length)), " bons créés"), el("p", {}, el("b", {}, String(enc.length)), " en circulation"), el("p", {}, el("b", {}, L.eur(enc.reduce((x, b) => x + b.reste, 0))), " restent à utiliser")),
      el("section", { class: "bloc" }, l.length ? el("div", { class: "liste" }, l.map(b => el("button", { type: "button", class: "row", onclick: () => form(b) }, el("span", { class: "txt" }, el("b", {}, `N° ${b.num} · ${euro(b.montant)}`), el("small", {}, [CX.typeB(b.t).nom, b.ref, b.date ? "remis le " + fCourt(b.date) : "vendu ou accepté en caisse", b.fin ? "jusqu'au " + fCourt(b.fin) + " " + b.fin.slice(0, 4) : ""].filter(Boolean).join(" · "))), el("span", { class: "etiq", style: `--c:${b.utilise ? "#467c0d" : perime(b) ? "#b3122f" : "#c2410c"}` }, b.utilise ? "Vide" : perime(b) ? "Périmé" : b.servi ? "Reste " + L.eur(b.reste) : "En circulation")))) : vide("Aucun bon enregistré."))]];
}

/* ---------- Publicité des déballages week-end ---------- */
const CANAUX = L.CANAUX;
function vPub(id) {
  id = String(id || "").replace("noel-", "");
  const vues = new Set(), l = state.ouv.filter(o => TYPES[o.type].grande && o.date >= auj()).sort((a, b) => a.date.localeCompare(b.date)).filter(o => { if (o.type !== "N") return true; const k = o.date.slice(0, 7); if (vues.has(k)) return false; vues.add(k); return true; }), o = l.find(x => x.id === id) || l.find(x => x.type === "N" && x.date.slice(0, 7) === String(id).slice(0, 7)) || l[0];
  if (!o) return [tete("Publicité des déballages"), vide("Aucun déballage week-end à venir.")];
  const noel = o.type === "N", cle = noel ? "noel-" + o.date.slice(0, 7) : o.id, f = state.pub[cle] || {}, jn = noel ? state.ouv.filter(x => x.type === "N" && x.date.slice(0, 7) === o.date.slice(0, 7)).map(x => x.date).sort() : [], debut = jn[0] || o.date, fin = noel ? state.ouv.filter(x => x.type === "N" && x.date.slice(0, 7) === o.date.slice(0, 7)).map(x => x.date).sort().pop() : o.date, quandT = noel && fin !== debut ? `du ${fLong(debut)} au ${fAn(fin)}` : `le ${fAn(o.date)}`;
  const texte = noel ? `Vente de jouets de Noël de l'${state.r.nom} ${dAnglet(state.r.ville)}, ${quandT}, de 9h à 17h${o.lieu ? ", " + o.lieu : ""}. Des jouets contrôlés, nettoyés et emballés par nos bénévoles, au profit des personnes en difficulté.` : `Grand déballage de l'${state.r.nom} ${dAnglet(state.r.ville)}, ${quandT}, de 9h à 17h en continu${o.lieu ? ", " + o.lieu : ""}. Vêtements, chaussures, maison et déco, livres, bijoux, jouets, linge et puériculture à petits prix. Les ventes financent l'aide aux personnes en difficulté.`;
  const fait = CANAUX.filter(([k]) => f[k]).length;
  return [tete("Publicité des déballages", "Cochez au fur et à mesure des envois. Une date de rappel vous prévient le jour venu."), el("div", { class: "onglets defile" }, l.map(x => el("button", { type: "button", "aria-selected": String(x === o), onclick: () => go("publicite-" + x.id) }, x.type === "N" ? "Jouets de Noël" : fCourt(x.date)))),
    el("div", { class: "deux" }, el("section", { class: "bloc" }, el("h2", {}, `${fait} envois faits sur ${CANAUX.length}`), el("div", { class: "dbar" }, el("i", { style: `width:${100 * fait / CANAUX.length}%` })), el("div", { class: "canaux" }, CANAUX.map(([k, t]) => { const q = f["rappel_" + k] || "", tard = q && !f[k] && q <= auj(); return el("div", { class: "canal" + (tard ? " tard" : "") }, el("label", { class: "bascule" }, el("input", { type: "checkbox", checked: !!f[k], onchange: e => ecrire(() => state.db.doc("pub/" + cle).set({ ...f, [k]: e.target.checked ? auj() : "" })) }), el("span", {}, t, f[k] ? el("small", {}, " fait le " + fCourt(f[k])) : tard ? el("small", {}, " à relancer") : null)),
        f[k] ? null : el("label", { class: "rap" }, el("small", {}, "🔔 Rappel"), el("input", { type: "date", value: q, max: fin, "aria-label": "Date de rappel, " + t, onchange: e => ecrire(() => state.db.doc("pub/" + cle).set({ ...f, ["rappel_" + k]: e.target.value }), e.target.value ? "Rappel réglé" : "Rappel retiré") }))); }))),
      el("section", { class: "bloc" }, el("h2", {}, "Message prêt à envoyer"), el("p", { class: "msgt cite" }, texte), el("div", { class: "actions" }, btn("primary", "Copier le message", () => copier(texte, "Message copié"))), el("p", { class: "note" }, `Conseil : envoyez tout avant le ${fLong(plus(debut, -21))}, trois semaines avant.`)))];
}

/* ---------- Réglages ---------- */
function vReglages() {
  const r = state.r, t = state.regT ||= "S", b = r.besoins?.[t] || {}, tot = el("b", {}, String(Object.values(b).reduce((x, y) => x + y, 0)));
  const nb = el("form", { class: "nbs", oninput: e => { tot.textContent = String([...e.currentTarget.querySelectorAll("input")].reduce((x, i) => x + (+i.value || 0), 0)); }, onsubmit: e => { e.preventDefault(); const fd = new FormData(e.target); delete e.target.dataset.sale; ecrire(() => state.db.doc("settings/app").set({ ...state.r, besoins: { ...state.r.besoins, [t]: Object.fromEntries(POSTES.map(p => [p.id, Math.max(0, +val(fd, "n-" + p.id) || 0)]).filter(x => x[1])) } }), "Nombres enregistrés"); } }, POSTES.map(p => champ(p.ico + " " + p.nom, "n-" + p.id, b[p.id] || 0, { type: "number", min: 0, max: 30 })), el("div", { class: "actions" }, el("button", { type: "submit", class: "primary" }, "Enregistrer"), el("span", {}, "Total : ", tot)));
  const gen = formulaire([el("div", { class: "cols" }, champ("Nom de l'association", "nom", r.nom), champ("Ville", "ville", r.ville)), el("div", { class: "cols" }, champ("Relances, en jours avant la date", "rappels", r.rappels.join(", "), { aide: "Séparez par des virgules" }), champ("Blocage des réponses, en jours avant", "cloture", r.cloture, { type: "number", min: 0, max: 30 })), el("div", { class: "cols" }, champ("Ouverture des réponses, en jours avant", "ouvre", r.ouvre, { type: "number", min: 7, max: 120 }), champ("Montant de la cotisation (€)", "cotisation", r.cotisation, { type: "number", min: 0, step: "0.01" }))], "Enregistrer", async (fd, err) => {
    const n = { ...state.r, nom: val(fd, "nom") || r.nom, ville: val(fd, "ville"), rappels: [...new Set(val(fd, "rappels").split(/[^\d]+/).map(Number).filter(x => x > 0 && x < 121))].sort((x, y) => y - x), cloture: Math.max(0, +val(fd, "cloture") || 0), ouvre: +val(fd, "ouvre") || 35, cotisation: val(fd, "cotisation") };
    if (n.rappels.some(x => x <= n.cloture)) return err("Une relance doit partir avant le blocage des réponses."); if (n.rappels.some(x => x > n.ouvre)) return err("Une relance ne peut pas partir avant l'ouverture des réponses."); if (n.ouvre <= n.cloture) return err("Les réponses doivent s'ouvrir avant leur blocage.");
    await state.db.doc("settings/app").set(n); if (n.cloture !== r.cloture) for (const o of state.ouv.filter(o => o.date >= auj())) await state.db.doc("rep/" + o.id).update({ cloture: cloturePour(o.date, n) }); return "Réglages enregistrés"; });
  return [tete("Réglages"), el("section", { class: "bloc" }, el("h2", {}, "Association et délais"), gen), el("section", { class: "bloc" }, el("h2", {}, "Nombre de personnes par poste"), onglets("regT", Object.entries(TYPES).map(([k, x]) => [k, x.nom])), nb), el("section", { class: "bloc" }, el("h2", {}, "Sauvegarde"), el("p", {}, "Télécharge toutes les données sauf les discussions. À faire une fois par mois, et à garder en lieu sûr : le fichier contient des coordonnées" + (state.icsPlein ? " et les dossiers ICS." : ".")), btn("ghost", "Télécharger une sauvegarde", sauver))];
}

async function sauver() { if (!state.downloads) return toast("Le téléchargement fonctionne dans la vraie appli."); try { const out = {}; for (const c of ["members", "ouv", "rep", "meetings", "sondages", "votes", "ics", "settings/app", ...(state.admin ? ["comptes"] : []), ...(state.tres ? ["prive", "bons", "bonsCaisse", "registreBons", "carnet", "bilans", "notes", "fiches", "recus", "settings/asso"] : []), ...(state.com ? ["pub"] : []), ...(state.icsCompta ? ["icsAides", "icsVersements", "icsCaisse"] : []), ...(state.icsPlein ? ["icsDossiers", "icsFoyers"] : [])]) out[c] = c.includes("/") ? (await state.db.doc(c).get()).data() : (await state.db.collection(c).get()).docs.map(d => ({ id: d.id, ...d.data() })); await state.downloads.save({ filename: `sauvegarde-entraide-${auj()}.json`, data: JSON.stringify(out) }); } catch (e) { console.error(e); toast("La sauvegarde a échoué."); } }

/* ---------- Mon compte ---------- */
const notifOk = () => "Notification" in window && Notification.permission === "granted";
const iphone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
async function activerNotifs() {
  if (state.demo) return toast("Les notifications fonctionnent dans la vraie appli.");
  if (!("Notification" in window)) return iphone() ? aideInstall() : toast("Ce navigateur ne gère pas les notifications.");
  const r = await Notification.requestPermission(); if (r !== "granted") return toast("Notifications refusées. Autorisez-les dans les réglages du téléphone.");
  toast(await state.push.enable().catch(e => { console.error(e); return false; }) ? "Notifications activées" : "L'activation a échoué. Réessayez dans un instant."); render();
}
const aideInstall = () => fenetre("Mettre l'appli sur l'écran d'accueil", el("ol", { class: "etapes" }, (iphone() ? ["Ouvrez cette page dans Safari.", "Touchez le bouton Partager, le carré avec une flèche.", "Choisissez « Sur l'écran d'accueil ».", "Ouvrez l'appli depuis son icône, puis activez les notifications."] : ["Ouvrez cette page dans Chrome.", "Touchez les trois points en haut à droite.", "Choisissez « Installer l'application ».", "Ouvrez l'appli depuis son icône, puis activez les notifications."]).map(x => el("li", {}, x))));
const installerAppli = async () => { if (state.installation?.possible) { await state.installation.lancer(); render(); } else aideInstall(); };
window.addEventListener("installable", () => render());
// iPhone : certains modèles agrandissent encore la page au double appui, malgré la feuille de style.
document.addEventListener("dblclick", e => e.preventDefault(), { passive: false });
// Carte d'accueil : installer d'abord (les notifications portent alors le nom et le logo de l'Entraide), puis autoriser les notifications.
function carteTel() {
  if (state.demo || !moi() || localStorage.getItem("tel-plus-tard")) return null; const inst = state.installation?.faite, mobile = matchMedia("(pointer: coarse)").matches;
  if (inst || !mobile ? notifOk() : false) return null;
  const tard = btn("lien", "Plus tard", () => { localStorage.setItem("tel-plus-tard", "1"); render(); });
  return !inst && mobile ? el("section", { class: "bloc astuce" }, el("img", { src: "icon-192.png", alt: "" }), el("div", {}, el("b", {}, "Mettez l'appli sur votre téléphone"), el("p", {}, "Elle aura son icône et pourra vous prévenir.")), btn("primary", "Installer", installerAppli), tard)
    : el("section", { class: "bloc astuce" }, el("img", { src: "icon-192.png", alt: "" }), el("div", {}, el("b", {}, "Recevez les rappels et les messages"), el("p", {}, "Une notification quand une date est à remplir.")), btn("primary", "Activer", activerNotifs), tard);
}
function monCompte() {
  const p = state.prive[state.me] || {}, m = moi();
  fenetre("Mon compte", el("div", {}, m ? formulaire([el("p", {}, el("b", {}, m.name)), el("p", { class: "note" }, m.support ? "Compte administrateur : accès à tout. La présidence attribue les rôles ; vous pouvez aussi le faire en cas de besoin." : "Vos rôles : " + groupes().map(g => G[g]).join(", ")), el("div", { class: "cols" }, champ("Téléphone", "tel", p.tel || "", { type: "tel" }), champ("E-mail", "email", p.email || "", { type: "email" }))], "Enregistrer", async (fd, err) => { if (!m.support && !telOk(val(fd, "tel"))) return err("Le numéro de téléphone est obligatoire."); await state.db.doc("prive/" + state.me).set({ ...p, tel: val(fd, "tel"), email: val(fd, "email") }); return "Coordonnées enregistrées"; }) : el("p", {}, "Compte principal. Pour répondre aussi comme bénévole, reliez-vous à votre fiche dans Accès et rôles."),
    el("div", { class: "actions sep" }, m && !m.support ? btn("ghost", "Mes habitudes", habitudes) : null, M("support") && !m?.support ? btn("ghost", "Écrire au support informatique", () => { fermer(); ouvrirPrive("support"); }) : null, btn("ghost", notifOk() ? "✓ Notifications activées" : "Activer les notifications", activerNotifs), state.installation?.faite ? null : btn("ghost", "Installer l'appli", installerAppli), state.compte ? btn("ghost", "Se déconnecter", () => state.compte.signOut()) : null)));
}

/* ---------- Première installation (compte principal) ---------- */
function installer() {
  const f = el("input", { type: "file", accept: ".json,application/json", id: "inst-f" }), etat = el("p", { class: "note", role: "status" }, "Choisissez le fichier depart.json fourni avec l'appli : il contient la liste des bénévoles.");
  fenetre("Données de départ", el("div", {}, el("p", {}, "Installe la liste des bénévoles, le calendrier 2027, les salons et les réunions."), f, etat, el("div", { class: "actions" }, btn("primary", "Installer", async e => { const file = f.files[0]; if (!file) return; e.target.disabled = true; etat.textContent = "Installation en cours…";
    try { const d = JSON.parse(await file.text()); await semer(d); fermer(); toast("Tout est installé", true); } catch (x) { console.error(x); etat.textContent = "L'installation a échoué. Vérifiez le fichier et réessayez : ce qui est déjà installé ne sera pas doublé."; e.target.disabled = false; } }))));
}
export function depart(d, r = L.REGLAGES) { // toutes les écritures de départ, dans l'ordre
  const out = [["settings/app", r]]; d.benevoles.forEach(([nom, prenom]) => { const id = slug(nom + " " + prenom); out.push(["members/" + id, { nom, prenom, name: nom + " " + prenom, groups: ["benevoles"], postes: [], agree: false, actif: true }]); });
  SALONS.forEach(({ id, ...s }) => out.push(["salons/" + id, { kind: "role", ...s }])); L.calendrier2027().forEach(({ id, ...o }) => out.push(["rep/" + id, { r: {}, cloture: L.clotureMs(o.date, r) }], ["ouv/" + id, { ...o, titre: "", aff: {}, publie: false }]));
  (d.ics || []).forEach(([nom, prenom]) => { const m = out.find(x => x[0] === "members/" + slug(nom + " " + prenom)); if (m) m[1].groups.push("ics"); }); if (d.asso) out.push(["settings/asso", d.asso]);
  out.push(["meetings/ca-2027-03-01", { title: "Conseil d'administration", date: "2027-03-01", start: "", place: "", agenda: "", groups: ["ca"], people: [], rsvp: {} }], ["meetings/ag-2027-03-19", { title: "Assemblée générale", date: "2027-03-19", start: "", place: "", agenda: "", groups: ["benevoles"], people: [], rsvp: {} }]); return out;
}
async function semer(d) { for (const [p, v] of depart(d)) if (!(await state.db.doc(p).get()).exists) await state.db.doc(p).set(v); }

/* ---------- Données ---------- */
(async () => {
  const api = await window.APPLI; Object.assign(state, { db: api.db, downloads: api.downloads, demo: api.demo, push: api.push, installation: api.installation, horsReseau: api.horsReseau, compte: api.compte, me: api.moi, owner: api.proprietaire });
  const attend = new Set(["members", "ouv", "rep"]), fini = k => { attend.delete(k); if (!attend.size) state.pret = true; render(); };
  const ko = k => e => { console.error(k, e); state.status = "Une partie des données n'a pas pu être chargée. Vérifiez la connexion, puis rouvrez l'appli."; fini(k); };
  const col = (k, f, q = state.db.collection(k)) => q.onSnapshot(s => { f(s.docs.map(d => ({ id: d.id, ...d.data() }))); fini(k); }, ko(k)), carte = l => Object.fromEntries(l.map(({ id, ...d }) => [id, d]));
  let cleD = null; const abonner = () => { droits(); const g = groupes(), cle = [!!moi(), state.admin, state.plan, state.tres, state.cais, state.com, state.bur, g].join(); if (cle === cleD) return; cleD = cle; (state.stops || []).forEach(f => f()); const C = state.db.collection.bind(state.db), rien = [];
    const parGroupes = (k, tout, f, base = () => C(k)) => { if (tout) return state.stops.push(col(k, f, base())); const m = {}; (g.length ? g : rien).forEach(x => state.stops.push(col(k, l => { m[x] = l; f([...new Map(Object.values(m).flat().map(o => [o.id, o])).values()]); }, base().where("groups", "array-contains", x)))); };
    state.stops = [];
    state.stops.push(state.plan || state.tres ? col("prive", l => { state.prive = carte(l); }) : !moi() ? () => {} : state.db.doc("prive/" + state.me).onSnapshot(d => { state.prive = { [state.me]: d.exists ? d.data() : {} }; render(); }, ko("prive")));
    if (state.tres) state.stops.push(col("bons", l => { state.bons = l; }), col("bonsCaisse", l => { state.bonsC = carte(l); }), col("registreBons", l => { state.registre = l; }), col("bilans", l => { state.bilans = carte(l); })); if (state.com) state.stops.push(col("pub", l => { state.pub = carte(l); }));
    if (moi()) state.stops.push(state.db.doc("chatReads/" + state.me).onSnapshot(d => { state.chatReads = d.exists ? d.data() : {}; state.luPret = true; if (route().v === "salon") lu(route().id); render(); }, () => {}));
    // Carnet : les lignes encore ouvertes, toutes pour la caisse et la trésorerie, les siennes pour chacun.
    if (state.tres || state.cais) state.stops.push(col("carnet", l => { state.carnet = l; }, C("carnet").where("etat", "==", ""))); else if (moi()) state.stops.push(col("carnet", l => { state.carnet = l.filter(z => !z.etat); }, C("carnet").where("ben", "==", state.me)));
    if (state.admin) state.stops.push(col("comptes", l => { state.comptes = l; })); if (state.plan) state.stops.push(state.db.doc("settings/etat").onSnapshot(d => { state.etat = d.exists ? d.data() : {}; render(); }, () => {}));
    const rs = { r: [], d: [] }, mix = () => { state.salons = [...rs.r, ...rs.d]; }; parGroupes("salons", state.admin, l => { rs.r = l; mix(); }, () => C("salons").where("kind", "==", "role")); if (moi()) state.stops.push(col("salons", l => { rs.d = l; mix(); }, C("salons").where("kind", "==", "dm").where("members", "array-contains", state.me)));
    parGroupes("meetings", state.bur, l => { state.meetings = l; }); parGroupes("sondages", state.bur, l => { state.sondages = l; }); if (state.admin || g.includes("ics")) state.stops.push(col("ics", l => { state.ics = carte(l); })); };
  // Réponses : seulement les semaines autour d'aujourd'hui, le reste à la demande, pour rester dans l'offre gratuite.
  const J = 864e5, lire = () => { state.repStop?.(); state.repStop = col("rep", l => { state.rep = carte(l); }, state.db.collection("rep").where("cloture", ">=", state.bornes[0]).where("cloture", "<=", state.bornes[1])); };
  state.bornes = [Date.now() - 30 * J, Date.now() + 62 * J];
  state.besoin = (d1, d2 = d1) => { const a = jour(d1).getTime() - 32 * J, b = jour(d2).getTime() + J, [x, y] = state.bornes; if (a >= x && b <= y) return; state.bornes = [Math.min(a, x), Math.max(b, y)]; lire(); };
  col("members", l => { state.membres = l; abonner(); }); col("ouv", l => { state.ouv = l.filter(o => TYPES[o.type]); }, state.db.collection("ouv").where("date", ">=", new Date().getFullYear() - 1 + "-01-01")); lire(); col("votes", l => { state.votes = carte(l); });
  state.db.doc("settings/caisse").onSnapshot(d => { state.rc = d.exists ? d.data() : {}; render(); }, () => {}); state.db.doc("settings/app").onSnapshot(d => { state.r = { ...L.REGLAGES, ...(d.exists ? d.data() : {}) }; state.r.besoins = L.besoinsRegles(state.r.besoins); state.besoin(auj(), plus(auj(), (state.r.ouvre || 35) + 5)); render(); }, ko("settings")); 
  setTimeout(() => { if (!state.pret) { state.pret = true; state.status = "Les données mettent du temps à arriver."; render(); } }, 10000);
  setInterval(render, 600000); if (notifOk() && !state.demo) state.push?.enable().catch(() => {});
  window.__changerRole = b => { CX.oublier(); KX.oublier(); AX.oublier(); state.carnet = []; state.me = b; state.owner = false; state.touche.clear(); state.toutVoir = false; state.msgStop?.(); state.msgStop = null; state.msgSid = null; state.chat = null; cleD = null; state.chatReads = {}; state.luPret = false; abonner(); go("accueil"); render(); };
})();
