import { initializeApp, cert } from "firebase-admin/app"; import { getFirestore } from "firebase-admin/firestore"; import { getMessaging } from "firebase-admin/messaging"; import { getSecurityRules } from "firebase-admin/security-rules"; import { readFile } from "node:fs/promises"; import { createTransport } from "nodemailer"; import { passer } from "./envoi.mjs"; import { envoyerTickets, serveur } from "./tickets.mjs";
try {
  const mail = String(process.env.PROPRIETAIRE || "").trim().toLowerCase(); initializeApp({ credential: cert(JSON.parse(process.env.COMPTE_SERVICE)) });
  if (process.argv[2] === "regles") { if (!/^[^\s'"\\@]+@[^\s'"\\@]+$/.test(mail)) throw { code: "secret PROPRIETAIRE absent ou mal écrit" }; await getSecurityRules().releaseFirestoreRulesetFromSource((await readFile(new URL("../firestore.rules", import.meta.url), "utf8")).replace("__PROPRIETAIRE__", mail)); console.log("Règles publiées."); }
  else {
    const db = getFirestore(), adresse = String(process.env.MAIL_ADRESSE || "").trim(), pass = String(process.env.MAIL_CODE || "").replace(/\s/g, ""), poste = adresse && pass ? Object.assign(createTransport({ ...serveur(process.env.MAIL_SERVEUR), auth: { user: adresse, pass } }), { adresse }) : null;
    // Les deux envois sont indépendants : une panne de l'un ne bloque pas l'autre.
    const r = await Promise.allSettled([passer(db, getMessaging(), new Date(), mail, poste), envoyerTickets(db, poste)]); console.log(JSON.stringify(r.map(x => x.value || "échec")));
    const ko = r.find(x => x.reason); if (ko) throw ko.reason; if (r[1].value.panne) throw { code: "mail " + r[1].value.panne };
  }
} catch (e) { console.error("Échec : " + (e?.code || e?.name || "erreur")); process.exit(1); } // code seulement, le journal est public
