// Tickets de caisse par mail. Le contenu vient de la vente enregistrée, jamais de la demande. Aucune adresse dans le journal : il est public.
import * as L from "../public/logique.js";
const h = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const net = s => String(s ?? "").replace(/[\r\n]+/g, " ");
export function ticket(v, asso, rc) {
  const quand = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" }).format(new Date(v.at)), du = v.total - (v.bon || 0);
  const lignes = v.lignes.map(l => [l.n || L.rayon(rc, l.r).nom, L.eur(l.m)]);
  const paie = [...(v.remise ? [["Remise bénévole déjà déduite", L.eur(v.remise)]] : []), ...(v.bons || []).flatMap(b => [["Bon cadeau", L.eur(b.u)], ...(b.reste && b.num ? [[`Solde du bon n° ${b.num}`, L.eur(b.reste)]] : [])]), ...(du ? [[L.MODES[v.mode] || "Réglé", L.eur(du - (v.m2 || 0))]] : []), ...(v.m2 ? [[L.MODES[v.mode2] || "Réglé", L.eur(v.m2)]] : [])];
  const nom = net([asso.nom, asso.ville].filter(Boolean).join(" ")), pied = "Merci pour votre achat, il finance l'aide aux personnes en difficulté. Votre adresse sert seulement à envoyer ce ticket.";
  const rang = ([a, b], s = "") => `<tr><td style="padding:7px 0;border-bottom:1px solid #e7e3f3;${s}">${h(a)}</td><td style="padding:7px 0;border-bottom:1px solid #e7e3f3;text-align:right;white-space:nowrap;${s}">${h(b)}</td></tr>`;
  return { subject: `Votre ticket de caisse ${v.ticket}, ${nom}`, text: [nom, `Ticket ${v.ticket}, ${quand}`, "", ...lignes.map(l => l.join(" : ")), "", "Total : " + L.eur(v.total), ...paie.map(l => l.join(" : ")), "", pied].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.45;color:#241f4a;max-width:440px;margin:0 auto;padding:16px"><h1 style="font-size:21px;margin:0;color:#8f0f56">${h(nom)}</h1><p style="margin:4px 0 16px">Ticket <b>${h(v.ticket)}</b>, ${h(quand)}</p><table style="width:100%;border-collapse:collapse">${lignes.map(l => rang(l)).join("")}${rang(["Total", L.eur(v.total)], "font-weight:bold;font-size:19px;")}${paie.map(l => rang(l)).join("")}</table><p style="margin:18px 0 0;font-size:14px;color:#544e78">${h(pied)}</p></div>` };
}
// Serveur d'envoi : « smtp.exemple.fr » ou « smtp.exemple.fr:587 ». Sans indication, Gmail. Toujours chiffré.
export const serveur = v => { const [host, port = "465"] = String(v || "smtp.gmail.com").trim().split(":"); return { host, port: +port, secure: +port === 465, requireTLS: true }; };
// L'adresse est effacée dès que le mail est parti, si la vente est annulée, ou au bout de 2 jours sans succès.
export async function envoyerTickets(db, poste, now = Date.now()) {
  const ref = db.doc("settings/caisse"), rc = (await ref.get()).data() || {}; if (!!rc.mail !== !!poste) await ref.set({ mail: !!poste }, { merge: true });
  const file = (await db.collection("ticketsMail").limit(100).get()).docs, r = { tickets: 0, rates: 0 }; if (!file.length) return r;
  const app = { ...L.REGLAGES, ...(await db.doc("settings/app").get()).data() };
  for (const d of file) { const t = d.data(), vieux = !(now - Date.parse(t.at) < 2 * 864e5);
    if (vieux) { await d.ref.delete(); r.rates++; continue; } if (!poste) continue;
    const v = (await db.doc(`ouv/${t.ouv}/ventes/${t.vente}`).get()).data(); if (!v) continue; if (v.annule) { await d.ref.delete(); continue; }
    try { await poste.sendMail({ from: { name: net([app.nom, app.ville].filter(Boolean).join(" ")), address: poste.adresse }, to: { name: "", address: t.mail }, ...ticket(v, app, rc) }); r.tickets++; await d.ref.delete(); }
    catch (e) { if (e.responseCode >= 500 && e.command === "RCPT TO") { await d.ref.delete(); r.rates++; } else { r.panne = e.code || "envoi"; break; } } } // adresse refusée : abandon ; panne : nouvel essai au passage suivant
  return r;
}
