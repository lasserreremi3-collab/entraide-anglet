// Carte cadeau à l'écran : la même image dans l'appli et sur la page que reçoit le client.
// Les informations sont dans l'adresse, après « # » : elles ne sont ni envoyées au serveur ni enregistrées. Le vrai solde est toujours vérifié en caisse.
import { dessin } from "./qr.js"; import { codeBon, eur } from "./logique.js";
const jma = d => d.split("-").reverse().join("/");
export const adresseCarte = c => new URL("carte.html", location.href.split("#")[0]).href + "#" + new URLSearchParams({ n: c.num, m: c.m, ...(c.fin ? { f: c.fin } : {}), ...(c.pour ? { p: c.pour } : {}) });
export function lireAdresse(h) { const q = new URLSearchParams(h.replace(/^#/, "")), num = q.get("n") || "", m = +q.get("m"), fin = q.get("f") || ""; return /^\d{4,8}$/.test(num) && Number.isInteger(m) && m > 0 && m <= 500000 ? { num, m, fin: /^\d{4}-\d\d-\d\d$/.test(fin) ? fin : "", pour: (q.get("p") || "").slice(0, 80) } : null; }
export function carteVisuelle(c) {
  const d = document.createElement("div"), t = (b, x, k) => { const e = document.createElement(b); if (k) e.className = k; e.textContent = x; d.append(e); return e; }; d.className = "cadeau";
  const i = new Image(); i.src = "logo.png"; i.alt = "Entraide Paroissiale Anglet"; i.className = "clogo"; d.append(i); t("b", "Carte cadeau"); if (c.pour) t("span", "Pour " + c.pour, "cpour"); t("strong", eur(c.m));
  const q = new Image(); q.className = "cqr"; q.alt = "QR code de la carte n° " + c.num; d.append(q); dessin(codeBon("carte", c.num)).then(s => { q.src = s; }).catch(e => { console.error(e); q.remove(); });
  t("em", "N° " + c.num); if (c.fin) t("small", "Valable jusqu'au " + jma(c.fin)); t("small", "À présenter à la caisse. Utilisable en plusieurs fois."); return d;
}
