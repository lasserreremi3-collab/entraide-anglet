// Connexion, données et notifications (Firebase, offre gratuite). Même forme d'API que l'appli Folk'Ondres.
import { config, cleVapid } from "./config.js";
import { initializeApp } from "./lib/firebase-app.js";
import * as A from "./lib/firebase-auth.js";
import * as F from "./lib/firebase-firestore.js";
import { getMessaging, getToken, deleteToken, isSupported } from "./lib/firebase-messaging.js";
const $ = (t, a = {}, ...k) => { const n = document.createElement(t); for (const [x, v] of Object.entries(a)) x.startsWith("on") ? n.addEventListener(x.slice(2), v) : v === true ? n.setAttribute(x, "") : v !== false && v != null && n.setAttribute(x, v); n.append(...k.flat().filter(x => x != null && x !== false)); return n; };
let livrer; window.APPLI = new Promise(ok => { livrer = ok; });
const porte = $("div", { class: "porte" }); document.body.append(porte);
const montrer = (...k) => { porte.hidden = false; porte.replaceChildren($("div", { class: "porte-carte" }, $("img", { src: "logo.png", alt: "Entraide Paroissiale Anglet" }), ...k)); };
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
let invite = null; window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); invite = e; window.dispatchEvent(new Event("installable")); });
window.addEventListener("appinstalled", () => { invite = null; window.dispatchEvent(new Event("installable")); });
export const installation = { get possible() { return !!invite; }, get faite() { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }, lancer: async () => { const i = invite; invite = null; if (i) { i.prompt(); return (await i.userChoice).outcome === "accepted"; } } };

if (!config) montrer($("h1", {}, "Bientôt prête"), $("p", {}, "L'appli n'est pas encore reliée à sa base de données."));
else demarrer();

function demarrer() {
  const app = initializeApp(config), auth = A.getAuth(app); auth.languageCode = "fr";
  // Sans réseau : seulement sur un appareil où une caisse a été ouverte, données et appli sont gardées dessus (effacées à la déconnexion).
  const HR = "caisse-ici", garde0 = localStorage.getItem(HR); const fs = garde0 ? F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }) : F.getFirestore(app);
  const horsReseau = { preparer() { if (localStorage.getItem(HR) || navigator.onLine === false) return; localStorage.setItem(HR, "1"); navigator.serviceWorker?.controller?.postMessage({ garder: true }); setTimeout(() => location.reload(), 600); } };
  if (config.emulateur) { A.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true }); F.connectFirestoreEmulator(fs, "127.0.0.1", 8080); }
  const err = e => { throw { code: e?.code || "unavailable", message: e?.message || "" }; };
  const d1 = s => ({ id: s.id, exists: s.exists(), data: () => s.data(), attente: s.metadata.hasPendingWrites }), q1 = s => ({ docs: s.docs.map(d1), size: s.size, empty: s.empty });
  const doc = p => { const r = F.doc(fs, p); return { id: r.id, path: r.path, get: () => F.getDoc(r).then(d1, err), set: d => F.setDoc(r, d).catch(err), update: d => F.updateDoc(r, d).catch(err), delete: () => F.deleteDoc(r).catch(err), onSnapshot: (f, e) => F.onSnapshot(r, s => f(d1(s)), x => e?.(x)) }; };
  const collection = (p, c = []) => { const b = F.collection(fs, p), q = () => c.length ? F.query(b, ...c) : b; return { path: p, doc: i => doc(p + "/" + i), add: async d => { const r = doc(p + "/" + F.doc(b).id); await r.set(d); return r; }, where: (...x) => collection(p, [...c, F.where(...x)]), orderBy: (f, s) => collection(p, [...c, F.orderBy(f, s || "asc")]), limit: n => collection(p, [...c, F.limit(n)]), get: () => F.getDocs(q()).then(q1, err), onSnapshot: (f, e, meta) => F.onSnapshot(q(), { includeMetadataChanges: !!meta }, s => f(q1(s)), x => e?.(x)) }; };
  const db = { doc, collection };
  const downloads = { save: async ({ filename, data }) => { const a = $("a", { download: filename }); a.href = URL.createObjectURL(new Blob([data])); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } };

  const MSG = { "auth/invalid-credential": "Adresse ou mot de passe incorrect.", "auth/wrong-password": "Adresse ou mot de passe incorrect.", "auth/user-not-found": "Adresse ou mot de passe incorrect.", "auth/email-already-in-use": "Cette adresse est déjà inscrite. Choisissez « J'ai déjà un compte ».", "auth/weak-password": "Choisissez un mot de passe d'au moins 8 caractères.", "auth/password-does-not-meet-requirements": "Choisissez un mot de passe d'au moins 8 caractères.", "auth/invalid-email": "L'adresse e-mail n'est pas valable.", "auth/too-many-requests": "Trop d'essais. Réessayez dans quelques minutes.", "auth/network-request-failed": "Pas de connexion Internet.", "auth/popup-blocked": "Le téléphone a bloqué la fenêtre de connexion. Autorisez-la, puis réessayez.", "auth/unauthorized-domain": "L'adresse de l'appli doit être ajoutée aux domaines autorisés dans Firebase.", "auth/account-exists-with-different-credential": "Cette adresse est déjà inscrite autrement. Utilisez votre mot de passe." };
  const dire = e => MSG[e?.code] || "La connexion a échoué. Réessayez.";
  const google = async () => { const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); try { await A.signInWithPopup(auth, p); } catch (e) { if (!["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(e?.code)) entree("", dire(e)); } };
  // Prénom, nom et téléphone : obligatoires pour tout le monde, y compris avec Google.
  const CLE = "inscription", garder = i => { try { localStorage.setItem(CLE, JSON.stringify(i)); } catch (e) {} }, garde = () => { try { return JSON.parse(localStorage.getItem(CLE)) || null; } catch (e) { return null; } };
  const identite = (i = {}) => [["Prénom", "prenom", "given-name", "text"], ["Nom", "nom", "family-name", "text"], ["Numéro de téléphone", "tel", "tel", "tel"]].map(([l, name, autocomplete, type]) => $("label", {}, l, $("input", { name, autocomplete, type, required: true, maxlength: 60, value: i[name] || "" })));
  const lireId = v => { const i = { prenom: v.prenom.trim(), nom: v.nom.trim(), tel: v.tel.trim() }; if (!i.prenom || !i.nom) throw { t: "Indiquez votre prénom et votre nom." }; if (!/^[+\d][\d\s.()-]{8,19}$/.test(i.tel) || i.tel.replace(/\D/g, "").length < 9) throw { t: "Indiquez votre numéro de téléphone, par exemple 06 12 34 56 78." }; return i; };
  function completer(u, creer) { const m = (u.displayName || "").trim().split(/\s+/), er = $("p", { class: "err", role: "alert" }), go = $("button", { type: "submit", class: "primary" }, "Envoyer ma demande");
    const f = $("form", { novalidate: true, onsubmit: async ev => { ev.preventDefault(); er.textContent = ""; go.disabled = true; try { await creer(lireId(Object.fromEntries(new FormData(f)))); } catch (e) { er.textContent = e.t || "L'envoi a échoué. Réessayez."; } go.disabled = false; } }, identite({ prenom: m[0], nom: m.slice(1).join(" ") }), er, go);
    montrer($("h1", {}, "Vos coordonnées"), f, quitter()); f.querySelector("input").focus(); }
  // Page d'entrée : Google, ou n'importe quelle adresse e-mail avec un mot de passe.
  function entree(mode = "", message = "", mail = "") {
    const champ = (l, a) => $("label", {}, l, $("input", a)), er = $("p", { class: "err", role: "alert" }, message);
    if (!mode) return montrer($("h1", {}, "L'appli des bénévoles"), $("button", { type: "button", class: "google", onclick: google }, "Continuer avec Google"), $("button", { type: "button", class: "primary", onclick: () => entree("inscrire") }, "M'inscrire avec mon e-mail"), $("button", { type: "button", class: "lien", onclick: () => entree("ouvrir") }, "J'ai déjà un compte"), er);
    const neuf = mode === "inscrire", go = $("button", { type: "submit", class: "primary" }, neuf ? "M'inscrire" : "Me connecter");
    const f = $("form", { novalidate: true, onsubmit: async ev => { ev.preventDefault(); er.textContent = ""; const v = Object.fromEntries(new FormData(f)), m = v.mail.trim(); go.disabled = true;
      try { if (neuf) { const i = lireId(v); if (v.passe.length < 8) throw { code: "auth/weak-password" }; const c = await A.createUserWithEmailAndPassword(auth, m, v.passe); garder(i); await A.sendEmailVerification(c.user, { url: location.href.split("#")[0] }).catch(() => {}); suite(c.user); }
        else await A.signInWithEmailAndPassword(auth, m, v.passe); } catch (e) { er.textContent = e.t || dire(e); } go.disabled = false; } },
      neuf ? identite() : null, champ("Adresse e-mail", { name: "mail", type: "email", autocomplete: "email", value: mail }), champ(neuf ? "Choisissez un mot de passe (8 caractères ou plus)" : "Mot de passe", { name: "passe", type: "password", autocomplete: neuf ? "new-password" : "current-password" }), er, go,
      neuf ? null : $("button", { type: "button", class: "lien", onclick: async () => { const m = f.elements.mail.value.trim(); if (!m) { er.textContent = "Écrivez d'abord votre adresse e-mail."; return; } try { await A.sendPasswordResetEmail(auth, m); } catch (e) { if (e.code !== "auth/user-not-found") { er.textContent = dire(e); return; } } er.textContent = "Si cette adresse est inscrite, un e-mail vient de partir. Regardez aussi dans les indésirables."; } }, "Mot de passe oublié"), $("button", { type: "button", class: "lien", onclick: () => entree() }, "Retour"));
    montrer($("h1", {}, neuf ? "Inscription" : "Connexion"), f); f.querySelector("input").focus();
  }
  const sortir = async () => { if (navigator.onLine === false && localStorage.getItem(HR)) { alert("Attendez le retour du réseau avant de vous déconnecter : des ventes peuvent être encore à envoyer."); return; } if (localStorage.getItem(HR)) await Promise.race([F.waitForPendingWrites(fs), new Promise(r => setTimeout(r, 8000))]); stop?.(); try { const t = localStorage.getItem("jeton"); if (t) { await doc("pushTokens/" + t).delete().catch(() => {}); if (await isSupported()) await deleteToken(getMessaging(app)).catch(() => {}); localStorage.removeItem("jeton"); } } catch (e) {} await A.signOut(auth); if (localStorage.getItem(HR)) { localStorage.removeItem(HR); Object.keys(localStorage).filter(k => k.startsWith("panier-")).forEach(k => localStorage.removeItem(k)); await caches.delete("entraide-caisse").catch(() => {}); await F.terminate(fs).then(() => F.clearIndexedDbPersistence(fs)).catch(() => {}); } location.hash = ""; location.reload(); };
  const quitter = () => $("button", { type: "button", class: "lien", onclick: sortir }, "Changer d'adresse");
  let stop = null, ouvert = null; // fiche avec laquelle l'appli a été ouverte
  async function suite(u) {
    stop?.(); stop = null; if (!u) return entree();
    if (!u.emailVerified) return montrer($("h1", {}, "Vérifiez votre e-mail"), $("p", {}, "Un lien a été envoyé à ", $("b", {}, u.email), ". Touchez-le, puis revenez ici. Regardez aussi dans les indésirables."), $("button", { type: "button", class: "primary", onclick: async () => { await u.reload(); await u.getIdToken(true); suite(auth.currentUser); } }, "C'est fait"), $("button", { type: "button", class: "lien", onclick: async e => { e.target.disabled = true; try { await A.sendEmailVerification(u); e.target.textContent = "E-mail renvoyé"; } catch (x) { e.target.textContent = dire(x); } } }, "Renvoyer l'e-mail"), quitter());
    // Les règles de la base ne laissent lire cette adresse qu'au compte principal.
    const proprio = await doc("proprietaire/test").get().then(() => true, () => false), ref = doc("comptes/" + u.uid);
    const creer = async i => { await ref.set({ email: u.email, ...i, statut: "attente", ben: "", at: new Date().toISOString() }); try { localStorage.removeItem(CLE); } catch (e) {} suivre(); };
    try { const deja = (await ref.get()).exists;
      if (proprio) { if (!(await doc("members/support").get()).exists) await doc("members/support").set({ nom: "Support Informatique", prenom: "", name: "Support Informatique", support: true, actif: true, agree: false, postes: [], groups: ["admin"] }); if (!deja) await ref.set({ email: u.email, prenom: "", nom: "Support Informatique", tel: "", statut: "ok", ben: "support", at: new Date().toISOString() }); }
      else if (!deja) { const i = garde(); return i ? await creer(i) : completer(u, creer); }
    } catch (e) { return montrer($("h1", {}, "Connexion impossible"), $("p", {}, "Vérifiez la connexion Internet, puis réessayez."), $("button", { type: "button", class: "primary", onclick: () => location.reload() }, "Réessayer"), quitter()); }
    suivre();
    function suivre() { stop?.();
    stop = ref.onSnapshot(s => { const c = s.data() || {}, ok = c.statut === "ok" && c.ben;
      const b = ok ? c.ben : "", entre = ok;
      if (ouvert !== null) { if (!entre || ouvert !== b) location.reload(); return; } // accès modifié : on repart proprement
      if (entre) { ouvert = b; porte.hidden = true; return livrer({ db, downloads, demo: false, moi: b, proprietaire: proprio, compte: { signOut: sortir }, push, installation, horsReseau }); }
      if (c.statut === "refuse") return montrer($("h1", {}, "Accès non ouvert"), $("p", {}, "Contactez la présidence de l'association."), quitter());
      montrer($("h1", {}, "Demande envoyée"), $("p", {}, "Merci ", c.prenom, " ! La présidence va valider votre accès. Cette page s'ouvrira toute seule."), quitter());
    }, () => {}); }
  }
  const push = { enable: async () => { if (!await isSupported() || Notification.permission !== "granted") return false; const reg = await navigator.serviceWorker.ready, t = await getToken(getMessaging(app), { vapidKey: cleVapid, serviceWorkerRegistration: reg }); if (!t) return false; await doc("pushTokens/" + t).set({ uid: auth.currentUser.uid, at: new Date().toISOString().slice(0, 10) }); localStorage.setItem("jeton", t); return true; } };
  A.onAuthStateChanged(auth, suite);
  navigator.serviceWorker?.addEventListener("message", e => { if (e.data?.hash) location.hash = e.data.hash; });
}
