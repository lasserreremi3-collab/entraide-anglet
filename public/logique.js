// Règles de l'entraide, sans affichage : partagées par l'appli et par les envois automatiques (envoi/).
export const TYPES = {
  B: { nom: "Journée bénévoles", long: "Journée bénévoles (pas de vente)", c: "#5b52a8", court: "B" },
  X: { nom: "Déballage semaine", long: "Déballage semaine, 9h à 17h", c: "#b85600", court: "X", vente: true },
  S: { nom: "Déballage week-end", long: "Déballage week-end, intérieur et extérieur, 9h à 17h", c: "#467c0d", court: "X", vente: true, grande: true },
  N: { nom: "Vente jouets de Noël", long: "Vente des jouets de Noël", c: "#d0127a", court: "X", vente: true, grande: true, noel: true },
  J: { nom: "Préparation jouets", long: "Préparation des jouets de Noël", c: "#a3208f", court: "J", noel: true },
  P: { nom: "Permanence", long: "Permanence d'une demi-journée", c: "#0d7f86", court: "P" },
};
export const POSTES = [
  ["accueil", "Accueil des donateurs", "🎁"], ["tri", "Tri vêtements et accessoires", "👕"], ["boutique", "Boutique", "👗"], ["deco", "Maison déco", "🏺"],
  ["livres", "Livres", "📚"], ["chauss2", "Chaussures seconde main", "👟"], ["chaussn", "Chaussures neuves", "👠"], ["bijoux", "Bijoux", "💍"],
  ["jouets", "Jouets", "🧸"],
  // Sous-postes du poste « Jouets » : on peut les demander sur n'importe quelle journée.
  ["controle", "Jouets : contrôle", "🔎"], ["piles", "Jouets : piles", "🔋"], ["nettoyage", "Jouets : nettoyage", "🧽"], ["emballage", "Jouets : emballage", "🎀"], ["etiquette", "Jouets : étiquetage des prix", "🏷️"],
  ["caisse", "Caisse", "💶"], ["linge", "Linge de maison et puériculture", "🛏️"], ["sacs", "Gestion des achats et des sacs", "🛍️"],
  ["vetneufs", "Vêtements neufs (extérieur)", "🧥"], ["surv", "Surveillance extérieure", "🦺"], ["bureau", "Secrétariat", "🗂️"], ["benef", "Accueil des bénéficiaires", "🤝"],
].map(([id, nom, ico]) => ({ id, nom, ico }));
export const POSTE = Object.fromEntries(POSTES.map(p => [p.id, p]));
// Nombre de personnes par poste. Déballage week-end (S) : chiffres du document de l'association, 37, plus une personne au secrétariat.
// Semaine (X) : 13 personnes, réponse de l'association du 30/12/2026 (accueil, tri et linge : 3 en tout). Journée bénévoles (B) : 11 personnes, réponse de l'association du 02/01/2027.
export const BESOINS = {
  S: { caisse: 8, bijoux: 2, livres: 1, boutique: 4, jouets: 1, chauss2: 1, chaussn: 2, linge: 2, sacs: 4, deco: 3, vetneufs: 4, surv: 5, bureau: 1 },
  X: { caisse: 2, boutique: 2, deco: 2, accueil: 1, tri: 1, linge: 1, chauss2: 1, bijoux: 1, jouets: 1, bureau: 1 },
  B: { accueil: 1, tri: 2, boutique: 1, linge: 1, jouets: 1, bijoux: 1, livres: 1, deco: 1, chauss2: 1, benef: 1 },
  N: { caisse: 4, jouets: 6, sacs: 2, surv: 2 },
  J: { controle: 3, piles: 1, nettoyage: 3, emballage: 3, etiquette: 2 },
  P: { accueil: 2 },
};
// Première proposition pour les journées bénévoles, avant la réponse de l'association : elle est remplacée si elle avait été enregistrée telle quelle.
const B0 = { accueil: 2, tri: 4, boutique: 2, deco: 2, livres: 1, chauss2: 1, bijoux: 1, jouets: 1, linge: 1, bureau: 1 }, trie = b => JSON.stringify(Object.entries(b || {}).sort());
export const besoinsRegles = b => ({ ...BESOINS, ...b, ...(!b?.B || trie(b.B) === trie(B0) ? { B: BESOINS.B } : {}) });
export const REGLAGES = { nom: "Entraide Paroissiale", ville: "Anglet", rappels: [15, 10, 8], cloture: 7, ouvre: 35, besoins: BESOINS, cotisation: "5" };

/* Dates */
const p2 = n => String(n).padStart(2, "0");
export const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const jour = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d, 12); };
export const plus = (s, n) => { const d = jour(s); d.setDate(d.getDate() + n); return iso(d); };
export const ecart = (a, b) => Math.round((jour(a) - jour(b)) / 864e5);
export const lundi = s => plus(s, -((jour(s).getDay() + 6) % 7));
export const finJour = s => { const d = jour(s); d.setHours(23, 59, 0, 0); return d.getTime(); };
export const clotureMs = (date, r) => finJour(plus(date, -(r?.cloture ?? REGLAGES.cloture)));

/* Calendrier 2027 relevé sur la photo du calendrier annoté */
const CAL = {
  B: "0105 0107 0112 0114 0128 0202 0204 0209 0216 0225 0304 0309 0311 0316 0318 0330 0401 0406 0408 0413 0420 0429 0504 0527 0601 0603 0608 0629 0817 0819 0824 0826 0831 0902 0907 0909 0914 0930 1005 1007 1012 1026 1028 1109 1116 1118 1123 1125 1130 1202",
  X: "0119 0121 0126 0211 0218 0223 0302 0323 0325 0415 0422 0427 0511 0513 0518 0520 0525 0610 0615 0617 0622 0624 0916 0921 0923 0928 1014 1019 1021 1102 1104 1207 1210",
  S: "0206 0313 0410 0605 0911 1009",
  P: "0706 0713 0720 0727 0805 0812",
  N: "1204 1205 1206 1207 1208 1209 1210 1211",
};
export const LIEUX = { relais: "Relais de la Solidarité, 41 rue de Jouanetote", maison: "Maison Paroissiale, allée du Chanoine Casaubieilh" };
// Les 7 et 10 décembre, deux ventes ont lieu en même temps : leur lieu est alors toujours écrit.
export const calendrier2027 = () => Object.entries(CAL).flatMap(([type, l]) => l.split(" ").map(x => { const date = `2027-${x.slice(0, 2)}-${x.slice(2)}`; return { id: date + "-" + type, date, type, lieu: type === "N" ? LIEUX.maison : type === "X" && CAL.N.includes(x) ? LIEUX.relais : "" }; }));

/* Réponses : { m: "" | "m" | "m11" | "m12" | "m13", a: "" | "a" | "a12" | "a13" | "a14", repas: bool, tot: bool } ; m et a vides = absent, tot = part à 16h30 */
export const CRENEAUX = {
  jour: { m: [["m", "Matin"]], a: [["a", "Après-midi"]] },
  vente: { m: [["m", "Matin"], ["m11", "Jusqu'à 11h30"], ["m12", "Jusqu'à 12h"], ["m13", "Jusqu'à 13h"]], a: [["a12", "À partir de 12h"], ["a13", "À partir de 13h"], ["a14", "À partir de 14h"]] },
  perm: { m: [["m", "Présent"]], a: [] },
};
export const creneaux = type => type === "P" ? CRENEAUX.perm : TYPES[type]?.vente ? CRENEAUX.vente : CRENEAUX.jour;
// Heure à signaler au planning, quand elle sort de la demi-journée habituelle.
export const heureDe = (r, h) => !r ? "" : h === "m" ? { m11: "→ 11h30", m12: "→ 12h", m13: "→ 13h" }[r.m] || "" : [{ a12: "dès 12h", a13: "dès 13h", a14: "dès 14h" }[r.a], r.a && r.tot ? "→ 16h30" : ""].filter(Boolean).join(" ");
export const present = (r, h) => !!(r && (h ? r[h] : r.m || r.a));
export const presents = (rep, h) => Object.keys(rep || {}).filter(b => present(rep[b], h));
export const allersRetours = r => !present(r) ? 0 : r.m && r.a && !r.repas ? 2 : 1;

/* Barème kilométrique : [nom, taux 1, taux 2, forfait, taux 3]. Voitures : seuils 5 000 et 20 000 km ; deux-roues : 3 000 et 6 000 km. Électrique : +20 %. */
export const VEH = { 3: ["Voiture, 3 CV et moins", .529, .316, 1065, .370], 4: ["Voiture, 4 CV", .606, .340, 1330, .407], 5: ["Voiture, 5 CV", .636, .357, 1395, .427], 6: ["Voiture, 6 CV", .665, .374, 1457, .447], 7: ["Voiture, 7 CV et plus", .697, .394, 1515, .470],
  m1: ["Moto, 1 ou 2 CV", .395, .099, 891, .248], m3: ["Moto, 3 à 5 CV", .468, .082, 1158, .275], m6: ["Moto, plus de 5 CV", .606, .079, 1583, .343], c: ["Cyclomoteur, 50 cm³ et moins", .315, .079, 711, .198] };
export function calcul(cv, elec, km) { const v = VEH[cv], n = x => String(x).replace(".", ","); if (!v || !(km > 0)) return { total: 0, txt: "" };
  const e = elec ? 1.2 : 1, r = x => Math.round(x * e * 1000) / 1000, [a, b] = cv > 0 ? [5000, 20000] : [3000, 6000], f = Math.round(v[3] * e), t = km <= a ? km * r(v[1]) : km <= b ? km * r(v[2]) + f : km * r(v[4]);
  return { total: Math.round(t * 100 + 1e-6) / 100, txt: km <= a ? `${n(km)} km x ${n(r(v[1]))} €` : km <= b ? `(${n(km)} km x ${n(r(v[2]))} €) + ${f} €` : `${n(km)} km x ${n(r(v[4]))} €` }; }
export const frais = (km, cv, elec) => calcul(cv, elec, km).total;
// Somme en toutes lettres, demandée sur le reçu fiscal.
export function enLettres(v) {
  const U = "zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf".split(" "), D = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];
  const c99 = (n, fin) => { if (n < 20) return U[n]; const d = Math.floor(n / 10), u = d === 7 || d === 9 ? n % 10 + 10 : n % 10; return !u ? D[d] + (d === 8 && fin ? "s" : "") : D[d] + ((u === 1 || u === 11) && d < 8 ? " et " : "-") + U[u]; };
  const c999 = (n, fin) => { const c = Math.floor(n / 100), r = n % 100; return [c > 1 ? U[c] : "", c ? (c > 1 && !r && fin ? "cents" : "cent") : "", r ? c99(r, fin) : ""].filter(Boolean).join(" "); };
  const n = Math.round(v * 100), e = Math.floor(n / 100), k = n % 100, m = Math.floor(e / 1000), r = e % 1000, t = !e ? "zéro" : [m > 1 ? c999(m, false) : "", m ? "mille" : "", r ? c999(r, true) : ""].filter(Boolean).join(" ");
  return `${t} euro${e > 1 ? "s" : ""}${k ? ` et ${c99(k, true)} centime${k > 1 ? "s" : ""}` : ""}`;
}

/* Qui n'a pas répondu ? */
export const ouvertes = (ouv, rep, auj, r = REGLAGES, now = Date.now()) => ouv.filter(o => o.date >= auj && ecart(o.date, auj) <= (r.ouvre ?? 35) && now < (rep[o.id]?.cloture ?? clotureMs(o.date, r)));
export const concerne = (o, m) => m.actif !== false && !m.support && (!TYPES[o.type]?.noel || (m.groups || []).includes("noel") || TYPES[o.type]?.vente);
// Un bénévole occasionnel répond quand il veut : ni relance, ni place dans la liste des réponses manquantes.
export const relancable = (o, m) => concerne(o, m) && !m.occ;
// Réponse d'une personne : la sienne, sinon « absent » les jours où elle a réglé « Je ne viens jamais ». La préparation et la vente des jouets restent toujours demandées.
export const jamais = (o, m) => !!m?.habitudes?.[jour(o.date).getDay()]?.non && !TYPES[o.type]?.noel;
export const reponse = (o, rep, m) => (rep[o.id]?.r || {})[m.id] || (jamais(o, m) ? { m: "", a: "", auto: true } : undefined);
export const sansReponse = (o, rep, membres) => membres.filter(m => relancable(o, m) && !reponse(o, rep, m));
// Relances du jour : une seule par personne, qui regroupe ses dates sans réponse.
// « dernier » : jour du dernier passage, pour rattraper une journée où l'envoi n'a pas tourné.
export function relancesDuJour({ ouv, rep, membres, auj, dernier = plus(auj, -1), r = REGLAGES, now = Date.now() }) {
  const dues = ouvertes(ouv, rep, auj, r, now).filter(o => (r.rappels || []).some(n => { const j = plus(o.date, -n); return j > dernier && j <= auj; }));
  return membres.map(m => ({ m, dates: dues.filter(o => relancable(o, m) && !reponse(o, rep, m)) })).filter(x => x.dates.length);
}

/* Affectation : chaque place est pourvue par une personne présente qui sait tenir le poste, en couvrant le plus de places possible. */
export function besoinsDe(o, r = REGLAGES, h = "m") {
  const b = { ...(o.besoins || r.besoins?.[o.type] || BESOINS[o.type] || {}) };
  return b;
}
export function affecter({ besoins, dispo, membres, garde = {}, prefere = {} }) {
  const M = Object.fromEntries(membres.map(m => [m.id, m])), pers = dispo.filter(b => M[b]);
  const sait = (b, p) => { const l = M[b].postes || []; return !l.length || l.includes(p); };
  const places = [], tenu = {}, prises = new Set();
  Object.entries(besoins).forEach(([p, n]) => { const g = (garde[p] || []).filter(b => pers.includes(b) && !prises.has(b)); g.forEach(b => prises.add(b));
    tenu[p] = g; for (let i = g.length; i < n; i++) places.push(p); });
  Object.entries(garde).forEach(([p, l]) => { if (!(p in besoins)) { const g = l.filter(b => pers.includes(b) && !prises.has(b)); g.forEach(b => prises.add(b)); if (g.length) tenu[p] = g; } });
  const libres = pers.filter(b => !prises.has(b)), prisPar = {}, deLaPlace = {};
  // On sert d'abord les postes que peu de personnes savent tenir, et on garde le même poste matin et après-midi quand c'est possible.
  const rare = p => libres.filter(b => (M[b].postes || []).includes(p)).length;
  const ordre = places.map((p, i) => i).sort((x, y) => rare(places[x]) - rare(places[y]) || x - y);
  const cand = p => libres.filter(b => sait(b, p)).sort((x, y) => (prefere[p]?.includes(y) ? 1 : 0) - (prefere[p]?.includes(x) ? 1 : 0)
    || ((M[x].postes || []).length || 99) - ((M[y].postes || []).length || 99));
  const essai = (i, vus) => { for (const b of cand(places[i])) { if (vus.has(b)) continue; vus.add(b);
      if (prisPar[b] === undefined || essai(prisPar[b], vus)) { prisPar[b] = i; deLaPlace[i] = b; return true; } } return false; };
  ordre.forEach(i => essai(i, new Set()));
  Object.entries(prisPar).forEach(([b, i]) => tenu[places[i]].push(b));
  return tenu;
}
export const manques = (besoins, aff = {}) => Object.entries(besoins).map(([p, n]) => [p, Math.max(0, n - (aff[p] || []).length)]).filter(x => x[1]);

/* Commission ICS : tous les mercredis du trimestre, à tour de rôle entre les administrateurs */
export function mercredis(an, trim) { const out = []; let d = new Date(an, (trim - 1) * 3, 1, 12); while (d.getDay() !== 3) d.setDate(d.getDate() + 1);
  while (d.getMonth() < trim * 3 && d.getFullYear() === an) { out.push(iso(d)); d.setDate(d.getDate() + 7); } return out; }
export function roulement(dates, equipe, deja = {}, dernier = null) { const r = {}; let i = equipe.indexOf(dernier) + 1; dates.forEach(d => { if (deja[d]) { r[d] = deja[d]; i = equipe.indexOf(deja[d]) + 1; } else if (equipe.length) { r[d] = equipe[i % equipe.length]; i++; } }); return r; }

/* Reçu d'une aide : le même texte à l'écran, au moment de signer, et sur le PDF */
const jjmm = d => String(d || "").split("-").reverse().join("/");
export const texteRecu = d => ({
  avant: (d.sans ? `Aide accordée par l'association, sans passage en commission. Il est remis le ${jjmm(d.date)}` : `Suite à la délibération I.C.S du ${jjmm(d.ics)}, il est remis le ${jjmm(d.date)}`) + ({ esp: ", en espèces", chq: ", par chèque n° " + d.num, vir: ", par virement" }[d.mode] || "") + " :",
  plus: [d.exc ? d.exc === d.m ? "À titre d'aide exceptionnelle de l'association" + (d.sans ? "." : ", en complément de l'aide de la commission.") : `Dont ${eur(d.exc)} d'aide exceptionnelle de l'association, en complément de l'aide de la commission.` : "",
    d.bon ? `${d.m ? "Et un" : "Un"} bon cadeau n° ${d.bon.num} de ${eur(d.bon.m)}${d.bon.fin ? `, valable jusqu'au ${jjmm(d.bon.fin)}` : ""}.` : ""].filter(Boolean) });

/* Publicité : partenaires à prévenir, et date de rappel de chacun (« rappel_… » dans la fiche de la vente) */
export const CANAUX = [["mairie", "Mairie, service communication"], ["tvpi", "TVPI"], ["urban", "Urban TV"], ["paroisses", "Paroisses"], ["ecoles", "Écoles"], ["sudouest", "Sud Ouest"], ["facebook", "Facebook"], ["instagram", "Instagram"], ["brocabrac", "Brocabrac 64"], ["agenda", "L'agenda des brocantes"], ["google", "Google Business"]];
// Rappels arrivés à leur date et pas encore cochés, pour les ventes qui n'ont pas eu lieu. « depuis » : seulement ceux tombés après ce jour.
export const rappelsPub = (fiches, auj, ouv, depuis = "") => fiches.flatMap(f => { const o = ouv.filter(x => f.id.startsWith("noel-") ? x.type === "N" && x.date.startsWith(f.id.slice(5)) : x.id === f.id).map(x => x.date).sort(), fin = o[o.length - 1];
  return !fin || fin < auj ? [] : CANAUX.filter(([k]) => !f[k] && f["rappel_" + k] && f["rappel_" + k] <= auj && f["rappel_" + k] > depuis).map(([k, nom]) => ({ cle: f.id, k, nom, date: o[0], le: f["rappel_" + k] })); });

/* Caisse : montants en centimes entiers */
// « rem » : remise des bénévoles sur la catégorie (tarifs bénévoles du 18/06/2024). std : pourcentage habituel ; non : prix décidé par le poste ; moins : 1 € de moins. seuil : pas de remise jusqu'à ce prix ; min : prix le plus bas.
export const RAYONS = [["vet", "Vêtements", "👕", { rem: "non" }], ["boutique", "Vêtements boutique", "👗", {}], ["access", "Accessoires", "👜", {}], ["chauss2", "Chaussures", "👟", { rem: "moins", min: 100 }], ["chaussn", "Chaussures neuves", "👠", {}], ["vetneufs", "Vêtements neufs", "🧥", {}],
  ["linge", "Linge, puériculture", "🛏️", { min: 50 }], ["deco", "Maison déco", "🏺", { rem: "non" }], ["livres", "Livres", "📚", { rem: "non" }], ["jouets", "Jouets", "🧸", { seuil: 200 }], ["bijoux", "Bijoux", "💍", { rem: "non" }], ["carte", "Carte cadeau", "🎁", { rem: "non" }], ["divers", "Divers", "🧺", {}]].map(([id, nom, ico, r]) => ({ id, nom, ico, rem: "std", seuil: 0, min: 0, ...r }));
// Catégories de la caisse : celles de départ, ou celles réglées par la trésorerie (settings/caisse.rayons). Une catégorie retirée garde ses anciennes ventes.
export const rayonsTous = rc => rc?.rayons?.length ? rc.rayons : RAYONS;
export const rayonsActifs = rc => rayonsTous(rc).filter(r => !r.off);
export const rayon = (rc, id) => rayonsTous(rc).find(r => r.id === id) || RAYONS.find(r => r.id === id) || { id, nom: "Article", ico: "🏷️" };
export const MODES = { esp: "Espèces", chq: "Chèque", cb: "Carte", bon: "Bon cadeau" };
export const eur = c => (Math.round(c || 0) / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
export const cts = t => { const s = String(t ?? "").replace(/[\s€\u202f\u00a0]/g, "").replace(",", "."); return /^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(s) ? Math.round(parseFloat(s) * 100) : null; };
export const touche = (s, k) => { s = String(s || ""); if (k === "⌫") return s.slice(0, -1); if (k === ",") return s.includes(",") ? s : (s || "0") + ","; const n = s === "0" ? k : s + k; return /^\d{1,4}(,\d{0,2})?$/.test(n) ? n : s; };
// Lots à prix réduit ajoutés par la trésorerie. Les lots de 5 ou 10 articles sont déjà dans les grilles de tarifs.
export const LOTS = [];

/* Tarifs de l'association au 01/01/2025, hors articles étiquetés. p : prix [adulte, enfant] ; l : lots [quantité, prix] pour l'adulte, le ou les suivants pour l'enfant. B : prix des bénévoles. */
export const GRILLES = { X: "Semaine", S: "Déstockage", G: "Grand déstockage" };
const T3 = (X, S, G) => ({ X, S, G });
// Linge de maison, au 01/01/2025, hors prix étiquetés : même prix toute l'année. « lib » : prix décidé par le poste, tapé en caisse.
const LINGE = [["coussin", "Coussin jusqu'à 40 cm", 100],
  ["coussin2", "Coussin, autre taille", 300],
  ["couette", "Couette, petite ou grande", "5 à 10 €"],
  ["couverture", "Couverture", "à partir de 4 €"],
  ["couvlaine", "Couverture en laine", "8 à 10 €"],
  ["alese", "Alèse", 300],
  ["plat1", "Drap plat, 1 place", "2 à 3 €"],
  ["plat2", "Drap plat, 2 places", 300],
  ["housse1", "Drap housse, 1 place", 300],
  ["housse2", "Drap housse, 2 places", 400],
  ["hc1", "Housse de couette, 1 place", "4 à 5 €"],
  ["hc2", "Housse de couette, 2 places", 500],
  ["oreiller", "Oreiller, traversin", 100],
  ["nappe", "Nappe", "prix à demander"],
  ["chemin", "Chemin de table", "prix à demander"],
  ["tablier", "Tablier", "prix à demander"],
  ["torchon", "Torchon", 100],
  ["btorchon", "Linge basque : torchon", 300],
  ["bnappe", "Linge basque : nappe", 700],
  ["bserviette", "Linge basque : serviette", 100],
  ["coupon", "Coupon de tissu", "à partir de 3 €"],
  ["rideau", "Rideau", "à partir de 4 €"],
  ["mouchoir", "Mouchoir", 10],
  ["serviette", "Serviette de table", 100],
  ["toilette", "Serviette de toilette, petite ou moyenne", 200],
  ["toilette2", "Serviette de toilette, grande", 300],
  ["gant", "Gant de toilette", 50],
  ["tapis", "Tapis de bain", 100],
  ["balese", "Bébé : alèse", 100],
  ["bdrap", "Bébé : drap housse ou drap plat", 100],
  ["bhousse", "Bébé : housse de couette", 100],
  ["bplaid", "Bébé : plaid", 100],
  ["btaie", "Bébé : taie d'oreiller", 100],
  ["btour", "Bébé : tour de lit", 100],
  ["bturb", "Bébé : turbulette", 50]].map(([id, nom, v]) => ({ id: "l-" + id, r: "linge", nom, seul: true, rem: true, ...(typeof v === "string" ? { lib: v, p: T3([0, 0], [0, 0], [0, 0]) } : { p: T3([v, 0], [v, 0], [v, 0]) }) }));
export const auTarif = (t, g) => !!t.lib || t.p[g].some(Boolean);
export const TARIFS = [
  { id: "vet", r: "vet", nom: "Vêtement courant", ex: "chemise, gilet, pull, jupe, pantalon, sweat, robe, short, tee-shirt", p: T3([300, 100], [200, 50], [200, 50]), l: T3([[[5, 1400], [10, 2400]], []], [[[5, 700], [10, 1300]], []], [[[5, 700], [10, 1000]], [[10, 500]]]), b: T3([100, 100], [100, 100], [100, 100]), bl: T3([], [], [[10, 1000]]) },
  { id: "veste", r: "vet", nom: "Veste, veston, imperméable", p: T3([400, 150], [200, 50], [200, 50]), b: T3([200, 200], [100, 100], [100, 100]) },
  { id: "manteau", r: "vet", nom: "Manteau, blouson, anorak", p: T3([500, 200], [300, 100], [300, 100]), b: T3([300, 300], [200, 200], [200, 200]) },
  { id: "costume", r: "vet", nom: "Costume", ex: "veste avec jupe ou pantalon", p: T3([600, 0], [400, 0], [400, 0]) },
  { id: "culotte", r: "vet", nom: "Culotte, layette", ex: "babygros, body, brassière", p: T3([50, 30], [50, 20], [50, 20]) },
  { id: "sport", r: "vet", nom: "Soutien-gorge, affaires de sport", p: T3([100, 30], [100, 20], [100, 20]), b: T3([100, 100], [100, 100], [100, 100]) },
  { id: "nuit", r: "vet", nom: "Lingerie, pyjama, maillot, robe de chambre", p: T3([200, 50], [100, 40], [100, 40]), b: T3([100, 100], [100, 100], [100, 100]) },
  { id: "bas", r: "vet", nom: "Chaussettes, collants", p: T3([50, 30], [30, 20], [30, 20]) },
  { id: "sac", r: "access", nom: "Sac", p: T3([300, 150], [200, 50], [200, 50]), b: T3([250, 100], [150, 50], [150, 50]) },
  { id: "foulard", r: "access", nom: "Foulard, chapeau, ceinture, gants, bonnet", p: T3([100, 50], [50, 30], [50, 30]), b: T3([50, 50], [50, 50], [50, 50]) },
  { id: "chauss", r: "chauss2", nom: "Chaussures", p: T3([400, 200], [200, 100], [200, 100]), b: T3([300, 100], [100, 100], [100, 100]) },
  { id: "chaussado", r: "chauss2", nom: "Chaussures ado", p: T3([400, 0], [150, 0], [150, 0]), b: T3([300, 0], [100, 0], [100, 0]) },
  { id: "pantoufle", r: "chauss2", nom: "Pantoufles, rythmiques", p: T3([200, 100], [100, 30], [100, 30]), b: T3([100, 100], [100, 100], [100, 100]) },
  { id: "livre", r: "livres", nom: "Livre, CD, DVD", ex: "hors livres étiquetés de 2 à 6 €", seul: true, p: T3([100, 0], [100, 0], [100, 0]), l: T3([[[5, 400], [10, 600]], []], [[[5, 200], [10, 400]], []], [[[5, 200], [10, 300]], []]), b: T3([30, 0], [30, 0], [30, 0]), bl: T3([[5, 100], [10, 200]], [[5, 100], [10, 200]], [[5, 100], [10, 200]]) },
  ...LINGE,
];
// Un tarif ajouté plus tard à l'appli complète ceux que la trésorerie a déjà réglés. Les lots des bénévoles ne se règlent pas à l'écran : ils viennent toujours d'ici.
export const tarifsDe = rc => { let l; try { l = rc?.tarifs && JSON.parse(rc.tarifs); } catch (e) {} return l ? [...l.map(t => { const d = TARIFS.find(x => x.id === t.id); return d?.bl ? { ...t, bl: d.bl } : t; }), ...TARIFS.filter(t => !l.some(x => x.id === t.id))] : TARIFS; };
// Les tarifs modifiés sont gardés en texte (settings/caisse.tarifs) : Firestore refuse les listes de listes.
// Le déstockage sert aux déballages du week-end ; le grand déstockage se choisit à la main, vente par vente.
export const grilleDe = (rc, o) => rc?.grilles?.[o?.id] || (o?.type === "S" ? "S" : "X");
// Le prix le plus bas pour la quantité : lots de 10, de 5, puis à l'unité.
export function prixLot(q, unite, lots = []) { const m = [0]; for (let i = 1; i <= q; i++) m[i] = Math.min(m[i - 1] + unite, ...lots.filter(([n]) => n <= i).map(([n, p]) => m[i - n] + p)); return m[q]; }
export function prixTarif(t, g, pub, q, ben) { const plein = prixLot(q, t.p[g][pub], t.l?.[g]?.[pub]), u = t.b?.[g]?.[pub]; return !ben || !u ? plein : Math.min(plein, prixLot(q, Math.min(u, t.p[g][pub]), t.bl?.[g])); }
// Lignes du ticket. Un article du tarif garde sa quantité ; son prix suit la grille, et les lots se calculent seuls.
export const tarifer = (l, rc, g, ben) => l.map(v => { const t = v.tf && tarifsDe(rc).find(x => x.id === v.tf); if (!t) return v; const b = prixTarif(t, g, v.pub, v.q), m = prixTarif(t, g, v.pub, v.q, ben); return { ...v, m, ...(t.rem ? {} : { fixe: true }), ...(m < b ? { b } : {}) }; });

// Remise des bénévoles, en % : réglable, 20 par défaut. Les lots sont déjà à prix réduit : la remise ne s'y ajoute que si la trésorerie le choisit.
export const remiseB = rc => Math.min(100, Math.max(0, rc?.remise ?? 20));
// Chaque ligne garde son prix d'origine dans « b ». Les lignes venues du carnet (« c ») et du tarif (« fixe ») ont déjà leur prix.
export const remiser = (l, rc, { lots, jouets } = {}) => l.map(v => {
  if (v.c || v.fixe || (v.lot && !lots)) return v; const r = { rem: "std", seuil: 0, min: 0, ...rayon(rc, v.r) }, pct = v.r === "jouets" && jouets ? jouets : remiseB(rc);
  if (r.rem === "non" || v.m <= r.seuil || (r.rem === "std" && !pct)) return v;
  const m = Math.min(v.m, Math.max(1, r.min * (v.q || 1), r.rem === "moins" ? v.m - 100 : Math.round(v.m * (100 - pct) / 100))); return m < v.m ? { ...v, b: v.m, m } : v; });
// Jouets : 50 % pour les bénévoles le dernier samedi de la vente de Noël.
export const remiseJouets = (o, ouv) => { if (o?.type !== "N") return 0; const s = ouv.filter(x => x.type === "N" && x.date.slice(0, 4) === o.date.slice(0, 4) && jour(x.date).getDay() === 6).map(x => x.date).sort(); return s.length && o.date === s[s.length - 1] ? 50 : 0; };
// Types de bons cadeaux, modifiables dans l'appli. Un bon sert en plusieurs fois, jusqu'à ce que son solde soit à zéro.
// « dot » : dotation donnée gratuitement au nom d'un organisme. Pas de carte ni de solde : elle règle tout le ticket et garde sa valeur pour la comptabilité.
export const TYPES_BONS = [{ id: "benef", nom: "Bénéficiaires ICS" }, { id: "benev", nom: "Bénévoles" }, { id: "resto", nom: "Restos du cœur" }, { id: "tirage", nom: "Tirage au sort" }, { id: "carte", nom: "Carte cadeau achetée" }, { id: "ccas", nom: "CCAS-SDSEI-SEAPB", dot: true }, { id: "sdf", nom: "SDF", dot: true }, { id: "etud", nom: "Étudiantes et autres associations", dot: true }];
// Date limite d'un bon : 6 mois d'ouverture. Les jours de fermeture aux clients ne comptent pas.
export const FERMETURES = [["07-01", "08-31"], ["11-08", "01-15"]];
export const fermeturesDe = rc => rc?.fermetures?.map(x => Array.isArray(x) ? x : [x.a, x.b]) || FERMETURES;
export const ferme = (d, f = FERMETURES) => { const x = d.slice(5); return f.some(([a, b]) => a <= b ? x >= a && x <= b : x >= a || x <= b); };
export function finBon(date, rc) { const n = rc?.validite ?? 6, f = fermeturesDe(rc); if (!n) return ""; const c = jour(date), j0 = c.getDate(); c.setDate(1); c.setMonth(c.getMonth() + n); c.setDate(Math.min(j0, new Date(c.getFullYear(), c.getMonth() + 1, 0).getDate()));
  let reste = ecart(iso(c), date), d = date, garde = 0; while (reste > 0 && garde++ < 2000) { d = plus(d, 1); if (!ferme(d, f)) reste--; } return d; }
// Un même numéro s'écrit parfois « 0012 », « n° 12 » ou « 12 » : une seule forme, pour qu'il ne passe pas deux fois.
export const numBon = v => String(v || "").toUpperCase().replace(/^\s*N\s*[°º]/, "").replace(/[^A-Z0-9]/g, "").replace(/^0+(?=.)/, "").slice(0, 30);
// Solde d'un bon : ce qui reste après ses usages, notés un par un (« vente » : montant). « utilise » porte la date où il est devenu vide.
export const resteBon = b => b?.reste ?? (b?.utilise ? 0 : b?.montant || 0);
export const debiter = (b, cle, u, date, par) => { const reste = resteBon(b) - u; return reste < 0 || b.usages?.[cle] ? null : { reste, usages: { ...b.usages, [cle]: u }, utilise: reste ? "" : date, vente: cle, par }; };
export const crediter = (b, cle, par) => { const { [cle]: u, ...usages } = b.usages || {}; return u ? { reste: resteBon(b) + u, usages, utilise: "", vente: cle, par } : null; };
export const cleBon = (t, num) => t + "-" + numBon(num);
// Texte du QR code d'un bon : son type et son numéro, jamais le nom ni le solde.
export const codeBon = (t, num) => `ENTRAIDE:${t}:${numBon(num)}`;
export const lireCode = x => { const m = /^ENTRAIDE:([\w-]{1,40}):([A-Z0-9]{1,30})$/.exec(String(x || "").trim()); return m && { t: m[1], num: m[2] }; };
// Numéros à 5 chiffres tirés au hasard : ils ne se devinent pas, et aucun n'est déjà pris, tous types confondus.
export const tirer = (n, pris, alea = () => crypto.getRandomValues(new Uint32Array(1))[0]) => { const s = new Set(pris), l = []; while (l.length < n) { const k = String(10000 + alea() % 90000); if (!s.has(k)) { s.add(k); l.push(k); } } return l; };
// Répartit les bons sur un total : chacun sert dans l'ordre, sans jamais dépasser ce qui reste à payer.
export const repartir = (bons, total) => { let d = total; const l = bons.map(b => { const u = b.dot ? d : Math.min(b.m, d); d -= u; return { ...b, u, reste: b.dot ? 0 : b.m - u }; }); return { bons: l, bon: total - d, du: d }; };
export function totaux(l) { const t = { bonsT: {}, nbBons: 0, remise: 0, nb: 0, nbChq: 0, total: 0, modes: { esp: 0, chq: 0, cb: 0, bon: 0 }, rayons: {} };
  l.filter(v => !v.annule).forEach(v => { t.nb++; t.total += v.total; t.remise += v.remise || 0; const bon = v.bon || 0; t.modes.bon += bon; (v.bons || []).forEach(b => { t.nbBons++; t.bonsT[b.t] = (t.bonsT[b.t] || 0) + b.u; }); if (v.mode !== "bon") { t.modes[v.mode] += v.total - bon - (v.m2 || 0); if (v.m2) t.modes[v.mode2] += v.m2; if (v.mode === "chq" || v.mode2 === "chq") t.nbChq++; } (v.lignes || []).forEach(x => { t.rayons[x.r] = (t.rayons[x.r] || 0) + x.m; }); }); return t; }
export const attendu = (c, t) => (c.fond || 0) + t.modes.esp - (c.prel || []).reduce((s, p) => s + p.m, 0);
