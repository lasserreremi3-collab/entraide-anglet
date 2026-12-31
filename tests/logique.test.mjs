import test from "node:test"; import assert from "node:assert/strict";
import * as L from "../public/logique.js";
const C = L.calendrier2027();
test("calendrier : totaux écrits au bas du calendrier photo", () => {
  const n = {}; C.filter(o => ["X", "S", "N"].includes(o.type)).forEach(o => { const m = +o.date.slice(5, 7); (n[m] ||= new Set()).add(o.date); });
  assert.deepEqual(Object.fromEntries(Object.entries(n).map(([m, s]) => [m, s.size])), { 1: 3, 2: 4, 3: 4, 4: 4, 5: 5, 6: 6, 9: 5, 10: 4, 11: 2, 12: 8 });
  assert.equal(new Set(C.map(o => o.id)).size, C.length);
});
test("calendrier : jours de la semaine", () => { for (const o of C) { const j = L.jour(o.date).getDay();
  if (o.type === "S") assert.equal(j, 6, o.id); if (o.type === "B" || o.type === "P") assert.ok([2, 4].includes(j), o.id); if (o.type === "X") assert.ok([2, 4].includes(j) || o.date === "2027-12-10", o.id); } });
test("grande vente : 37 personnes et le bureau", () => assert.equal(Object.values(L.BESOINS.S).reduce((a, b) => a + b), 38));
test("affectation optimale, sans doublon, selon les capacités", () => {
  const membres = [{ id: "a", postes: ["caisse", "livres"] }, { id: "b", postes: ["caisse"] }, { id: "c", postes: [] }, { id: "d", postes: ["bijoux"] }];
  const t = L.affecter({ besoins: { caisse: 1, livres: 1, bijoux: 1, deco: 1 }, dispo: ["a", "b", "c", "d"], membres });
  assert.deepEqual(t, { caisse: ["b"], livres: ["a"], bijoux: ["d"], deco: ["c"] });
  const g = L.affecter({ besoins: { caisse: 1, livres: 1 }, dispo: ["a", "b"], membres, garde: { caisse: ["a"] } });
  assert.deepEqual(g.caisse, ["a"]);
});
test("relances et clôture", () => {
  const o = { id: "x", date: "2027-01-19", type: "X" }, rep = { x: { r: { a: { m: "m" } }, cloture: L.clotureMs("2027-01-19") } }, membres = [{ id: "a" }, { id: "b" }, { id: "z", actif: false }];
  const f = auj => L.relancesDuJour({ ouv: [o], rep, membres, auj, now: L.jour(auj).getTime() }).map(x => x.m.id);
  assert.deepEqual(f("2027-01-04"), ["b"]); assert.deepEqual(f("2027-01-05"), []); assert.deepEqual(f("2027-01-11"), ["b"]); assert.deepEqual(f("2027-01-13"), []);
});
test("frais et trajets", () => { assert.equal(L.allersRetours({ m: "m", a: "a" }), 2); assert.equal(L.allersRetours({ m: "m", a: "a", repas: true }), 1); assert.equal(L.allersRetours({ m: "", a: "" }), 0); assert.equal(L.frais(1500, 5), 954); });
test("commission ICS", () => { const d = L.mercredis(2027, 1); assert.equal(d[0], "2027-01-06"); assert.equal(d.length, 13); const r = L.roulement(d, ["a", "b", "c", "d"], { "2027-01-20": "a" }); assert.equal(r["2027-01-20"], "a"); assert.equal(r["2027-01-27"], "b"); });
test("caisse", () => {
  assert.equal(L.cts("12,5"), 1250); assert.equal(L.cts("0,29"), 29); assert.equal(L.cts("1 200 €"), 120000); assert.equal(L.cts("abc"), null); assert.equal(L.cts("-3"), null); assert.equal(L.cts("1,234"), null);
  assert.equal(["1", "2", ",", "5", "0", "9"].reduce(L.touche, ""), "12,50"); assert.equal(L.touche("", ","), "0,"); assert.equal(L.touche("12", "⌫"), "1");
  const t = L.totaux([{ total: 1000, mode: "esp", lignes: [{ r: "livres", m: 400 }, { r: "deco", m: 600 }] }, { total: 2500, bon: 2000, mode: "chq", lignes: [{ r: "deco", m: 2500 }] }, { total: 500, bon: 500, mode: "bon", lignes: [{ r: "livres", m: 500 }] }, { total: 9900, mode: "esp", annule: "x", lignes: [] }]);
  assert.deepEqual([t.nb, t.total, t.modes.esp, t.modes.chq, t.modes.bon, t.nbChq, t.rayons.deco], [3, 4000, 1000, 500, 2500, 1, 3100]); assert.equal(Object.values(t.modes).reduce((a, b) => a + b), t.total);
  assert.equal(L.attendu({ fond: 10000, prel: [{ m: 3000 }] }, t), 8000);
});
test("bons cadeaux", () => {
  const r = L.repartir([{ t: "benef", m: 1000 }, { t: "carte", m: 2000 }], 1500); assert.deepEqual([r.bon, r.du, r.bons.map(b => b.u), r.bons.map(b => b.reste)], [1500, 0, [1000, 500], [0, 1500]]);
  assert.equal(L.repartir([{ t: "benef", m: 1000 }], 2500).du, 1500);
  const t = L.totaux([{ total: 2500, bon: 1000, bons: [{ t: "benef", u: 1000 }], mode: "esp", lignes: [] }]); assert.deepEqual([t.total, t.modes.esp, t.bonsT.benef], [2500, 1500, 1000]);
});
test("numéro de bon", () => { for (const v of ["12", "0012", "n° 12", " N°0012 "]) assert.equal(L.cleBon("benef", v), "benef-12"); assert.equal(L.numBon("ab-07"), "AB07"); assert.equal(L.numBon("0"), "0"); assert.equal(L.numBon(""), ""); });
test("ticket par mail", async () => {
  const { ticket, envoyerTickets } = await import("../envoi/tickets.mjs"), v = { ticket: "1-4", at: "2027-02-06T10:00:00Z", lignes: [{ r: "livres", m: 350 }, { r: "boutique", m: 700, n: "<b>5 vêtements" }], total: 1050, bon: 1000, bons: [{ t: "benef", u: 1000, num: "7" }], mode: "esp", annule: "" };
  const t = ticket(v, { nom: "Entraide", ville: "Anglet" }); assert.match(t.text, /Total : 10,50/); assert.match(t.text, /Espèces : 0,50/); assert.ok(!t.html.includes("<b>5")); assert.ok(!/éficiaire/.test(t.text + t.html));
  const now = Date.now(), D = { "ouv/o/ventes/a": v, "ouv/o/ventes/b": { ...v, annule: "x" } }, F = Object.fromEntries([["a", 0], ["b", 0], ["c", 0], ["d", 3]].map(([k, j]) => [k, { mail: k + "@x.fr", ouv: "o", vente: k, at: new Date(now - j * 864e5).toISOString() }])), partis = [];
  const db = { doc: p => ({ get: async () => ({ data: () => D[p] }), set: async d => { D[p] = { ...D[p], ...d }; } }), collection: () => ({ limit: () => ({ get: async () => ({ docs: Object.entries(F).map(([k, d]) => ({ data: () => d, ref: { delete: async () => { delete F[k]; } } })) }) }) }) };
  const enPanne = { adresse: "e@x.fr", sendMail: async () => { throw { code: "EAUTH" }; } }; assert.equal((await envoyerTickets(db, enPanne, now)).panne, "EAUTH"); assert.ok(F.a);
  const r = await envoyerTickets(db, { adresse: "e@x.fr", sendMail: async m => partis.push(m) }, now); assert.equal(r.tickets, 1); assert.equal(partis[0].to.address, "a@x.fr"); assert.deepEqual(Object.keys(F), ["c"]); assert.equal(D["settings/caisse"].mail, true);
});
test("numéros tirés", () => { let i = 0; const l = L.tirer(3, ["10001"], () => [1, 2, 2, 3, 4][i++]); assert.deepEqual(l, ["10002", "10003", "10004"]); const m = L.tirer(80, []); assert.equal(new Set(m).size, 80); assert.ok(m.every(x => /^\d{5}$/.test(x))); });
test("reçu fiscal : lettres et barème", () => {
  for (const [v, t] of [[80, "quatre-vingts euros"], [71, "soixante et onze euros"], [91.21, "quatre-vingt-onze euros et vingt et un centimes"], [200, "deux cents euros"], [1200.5, "mille deux cents euros et cinquante centimes"], [280, "deux cent quatre-vingts euros"], [80000, "quatre-vingt mille euros"], [1, "un euro"], [0.01, "zéro euro et un centime"], [2301, "deux mille trois cent un euros"]]) assert.equal(L.enLettres(v), t);
  assert.equal(L.calcul(5, false, 100).total, 63.6); assert.equal(L.calcul(5, true, 100).total, 76.3); assert.equal(L.calcul(5, false, 6000).total, 3537); assert.equal(L.calcul("m1", false, 4000).total, 1287); assert.equal(L.calcul(5, false, 0).total, 0);
});
test("serveur de mail", async () => { const { serveur } = await import("../envoi/tickets.mjs"); assert.deepEqual(serveur(""), { host: "smtp.gmail.com", port: 465, secure: true, requireTLS: true }); assert.deepEqual(serveur("smtp.x.fr:587"), { host: "smtp.x.fr", port: 587, secure: false, requireTLS: true }); });
test("remise des bénévoles : réglée par catégorie, jamais sur les lots ni deux fois", () => {
  assert.equal(L.remiseB({}), 20); const r = (v, rc = {}, o) => L.remiser([v], rc, o)[0].m;
  assert.equal(r({ r: "boutique", m: 350 }), 280); assert.equal(r({ r: "deco", m: 350 }), 350); assert.equal(r({ r: "chauss2", m: 400 }), 300); assert.equal(r({ r: "chauss2", m: 150 }), 100); assert.equal(r({ r: "jouets", m: 200 }), 200); assert.equal(r({ r: "jouets", m: 300 }), 240); assert.equal(r({ r: "linge", m: 50 }), 50); assert.equal(r({ r: "carte", m: 1000 }), 1000);
  assert.equal(r({ r: "boutique", m: 700, lot: true }), 700); assert.equal(r({ r: "boutique", m: 700, lot: true }, {}, { lots: true }), 560); assert.equal(r({ r: "boutique", m: 800, c: "k1" }), 800); assert.equal(L.remiser([{ r: "boutique", m: 350 }], {})[0].b, 350); assert.equal(r({ r: "jouets", m: 1000 }, {}, { jouets: 50 }), 500);
});
test("tarifs : lots, grilles et prix des bénévoles", () => {
  const T = Object.fromEntries(L.TARIFS.map(x => [x.id, x])); assert.equal(L.prixTarif(T.vet, "X", 0, 5), 1400); assert.equal(L.prixTarif(T.vet, "X", 0, 6), 1700); assert.equal(L.prixTarif(T.vet, "X", 0, 15), 3800); assert.equal(L.prixTarif(T.vet, "S", 0, 5), 700); assert.equal(L.prixTarif(T.livre, "X", 0, 10), 600);
  for (const x of L.TARIFS) for (const g of ["X", "S", "G"]) for (const pub of [0, 1]) if (x.p[g][pub]) for (const q of [1, 5, 10]) assert.ok(L.prixTarif(x, g, pub, q, true) <= L.prixTarif(x, g, pub, q), x.id + g + pub + q);
  assert.equal(L.grilleDe({}, { id: "a", type: "S" }), "S"); assert.equal(L.grilleDe({}, { id: "a", type: "X" }), "X"); assert.equal(L.grilleDe({ grilles: { a: "G" } }, { id: "a", type: "S" }), "G"); assert.equal(L.tarifsDe({ tarifs: JSON.stringify([T.vet]) }).length, 1); assert.equal(L.tarifsDe({ tarifs: "x{" }), L.TARIFS);
});
test("date limite des bons : mois d'ouverture seulement", () => {
  assert.equal(L.finBon("2027-01-20", {}), "2027-09-20"); assert.equal(L.finBon("2027-05-12", {}), "2028-03-22"); assert.equal(L.finBon("2027-01-20", { validite: 0 }), ""); assert.equal(L.finBon("2027-01-20", { validite: 6, fermetures: [] }).slice(0, 7), "2027-07"); assert.equal(L.finBon("2027-05-12", { fermetures: [{ a: "07-01", b: "08-31" }, { a: "11-08", b: "01-15" }] }), "2028-03-22");
});
test("dotation gratuite : couvre l'achat, sans solde", () => { const r = L.repartir([{ t: "ccas", m: 1500, dot: true }], 1500); assert.deepEqual([r.bon, r.du], [1500, 0]); assert.equal(L.TYPES_BONS.filter(x => x.dot).length, 3); });
test("bénévole occasionnel : ni relance, ni réponse manquante", () => { const o = { id: "o", type: "X", date: "2027-01-19" }; assert.deepEqual(L.sansReponse(o, {}, [{ id: "a" }, { id: "b", occ: true }]).map(m => m.id), ["a"]); assert.ok(L.concerne(o, { occ: true })); });
test("semaine à 13, heures de départ et d'arrivée", () => { assert.equal(Object.values(L.BESOINS.X).reduce((a, b) => a + b), 13); assert.equal(L.heureDe({ m: "m11" }, "m"), "→ 11h30"); assert.equal(L.heureDe({ a: "a13", tot: true }, "a"), "dès 13h → 16h30"); assert.equal(L.heureDe({ m: "m", a: "a14" }, "m"), ""); });
test("bon cadeau en plusieurs fois", () => {
  let b = { montant: 2000, t: "carte" }; assert.equal(L.resteBon(b), 2000); assert.equal(L.resteBon({ montant: 2000, utilise: "2027-01-05" }), 0);
  b = { ...b, ...L.debiter(b, "o v1", 1250, "2027-01-19", "a") }; assert.deepEqual([b.reste, b.utilise, b.usages["o v1"]], [750, "", 1250]); assert.equal(L.debiter(b, "o v2", 800, "x", "a"), null); assert.equal(L.debiter(b, "o v1", 10, "x", "a"), null);
  b = { ...b, ...L.debiter(b, "o v2", 750, "2027-02-06", "a") }; assert.deepEqual([b.reste, b.utilise], [0, "2027-02-06"]);
  b = { ...b, ...L.crediter(b, "o v1", "a") }; assert.deepEqual([b.reste, b.utilise, Object.keys(b.usages)], [1250, "", ["o v2"]]); assert.equal(L.crediter(b, "o v1", "a"), null);
});

test("QR code des bons", () => {
  assert.deepEqual(L.lireCode(L.codeBon("carte", "25754")), { t: "carte", num: "25754" }); assert.deepEqual(L.lireCode(L.codeBon("t-1a_b", "n° 0012")), { t: "t-1a_b", num: "12" });
  for (const x of ["", null, "https://exemple.fr", "25754", "ENTRAIDE:carte:", 'ENTRAIDE:a"]:1']) assert.equal(L.lireCode(x), null);
});

test("catégories de la caisse réglables", async () => { const { ticket } = await import("../envoi/tickets.mjs");
  assert.equal(L.rayonsActifs({}).length, L.RAYONS.length); assert.equal(L.rayon({}, "livres").nom, "Livres"); assert.equal(L.rayon({}, "inconnu").nom, "Article");
  const rc = { rayons: [{ id: "livres", nom: "Livres et BD", ico: "📚" }, { id: "rx", nom: "Vaisselle", ico: "🍽️", off: true }] };
  assert.deepEqual(L.rayonsActifs(rc).map(r => r.id), ["livres"]); assert.equal(L.rayon(rc, "rx").nom, "Vaisselle"); assert.equal(L.rayon(rc, "bijoux").nom, "Bijoux");
  assert.match(ticket({ ticket: "1-1", at: "2027-01-16T10:00:00Z", total: 500, mode: "esp", lignes: [{ r: "rx", m: 500 }] }, { nom: "E", ville: "A" }, rc).text, /Vaisselle : 5,00/);
});
test("habitudes : « je ne viens jamais »", () => {
  const D = (id, date, type) => ({ id, date, type }), mar = D("m", "2027-01-19", "X"), sam = D("s", "2027-02-06", "S"), noel = D("n", "2027-01-19", "N"), auj = "2027-01-04";
  const a = { id: "a", habitudes: { 2: { m: false, a: false, repas: false, non: true }, 6: { m: true, a: false, repas: false } } }, b = { id: "b", habitudes: { 2: { m: true, a: false, repas: false } } };
  assert.deepEqual(L.sansReponse(mar, {}, [a, b]).map(m => m.id), ["b"]); assert.deepEqual(L.sansReponse(sam, {}, [a, b]).map(m => m.id), ["a", "b"]); assert.deepEqual(L.sansReponse(noel, {}, [a]).map(m => m.id), ["a"]);
  assert.equal(L.present(L.reponse(mar, {}, a)), false); assert.ok(L.present(L.reponse(mar, { m: { r: { a: { m: "m", a: "" } } } }, a)));
  assert.deepEqual(L.relancesDuJour({ ouv: [mar], rep: {}, membres: [a, b], auj, now: L.jour(auj).getTime() }).map(x => x.m.id), ["b"]);
});
