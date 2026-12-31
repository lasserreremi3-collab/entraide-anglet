/* Frais de déplacement abandonnés, repris de Folk'Ondres : trajets à confirmer, note signée au doigt, puis reçu fiscal Cerfa 11580.
   Une note signée ne bouge plus : le reçu reprend exactement son montant. Personne ne fait son propre reçu. */
import * as L from "./logique.js";
export function frais(o) {
  const { el, btn, state, render, go, tete, vide, champ, coches, val, formulaire, fenetre, confirmer, ecrire, toast, csv, moi, M, nomDe, auj, fLong, fCourt, dateTuile, fermer, repDe, present, icsTout, actifs, champsKm, lireKm } = o, { eur } = L;
  const e2 = v => eur(Math.round(v * 100)), kmT = v => String(Math.round(v * 10) / 10).replace(".", ",") + " km", nT = n => `${n} trajet${n > 1 ? "s" : ""}`, annee = () => String(state.anF), jma = d => d.split("-").reverse().join("/");
  const N = b => (state.notes || {})[annee() + "-" + b] || {}, F = b => (state.fiches || {})[b] || {}, recu = () => state.asso || {};
  const VIDE = b => ({ ben: b, annee: annee(), trips: {}, extra: [], note: null, signe: "", sig: null, cerfa: null, annules: [] });
  const ecrireNote = (b, d) => { const r = state.db.doc("notes/" + annee() + "-" + b), at = new Date().toISOString(); return N(b).ben ? r.update({ ...d, at }) : r.set({ ...VIDE(b), ...d, at }); };

  /* Abonnements, seulement sur cette page */
  let cle = "", stops = [];
  function suivre() {
    const k = [annee(), state.tres, state.me].join(); if (k === cle || !moi()) return; cle = k; stops.forEach(f => f()); stops = []; state.notes = {}; state.fiches = {};
    const ko = e => { console.error(e); toast("Une partie des frais n'a pas pu être chargée."); }, un = (p, f) => stops.push(state.db.doc(p).onSnapshot(d => { f(d.exists ? d.data() : null); render(); }, ko)), carte = s => Object.fromEntries(s.docs.map(d => [d.id, d.data()]));
    un("settings/asso", d => { state.asso = d || {}; });
    if (state.tres) { stops.push(state.db.collection("notes").where("annee", "==", annee()).onSnapshot(s => { state.notes = carte(s); render(); }, ko), state.db.collection("fiches").onSnapshot(s => { state.fiches = carte(s); render(); }, ko)); un("signatures/" + state.me, d => { state.maSign = d; }); }
    else { un("notes/" + annee() + "-" + state.me, d => { state.notes = d ? { [annee() + "-" + state.me]: d } : {}; }); un("fiches/" + state.me, d => { state.fiches = { [state.me]: d || {} }; }); }
  }

  /* Trajets possibles : jours où la personne a répondu présente, réunions acceptées, commission ICS. Une réponse ne prouve pas la venue : chacun confirme. */
  function trajets(b) {
    const y = annee() + "-", lim = state.demo ? L.plus(auj(), 60) : auj(), dans = d => d.startsWith(y) && d <= lim, J = {}, n = N(b), out = [];
    state.ouv.filter(x => dans(x.date)).forEach(x => { const r = repDe(x.id, b), k = present(r) ? L.allersRetours(r) : 0; if (k && k > (J[x.date]?.n || 0)) J[x.date] = { k: "o-" + x.date, date: x.date, motif: L.TYPES[x.type]?.nom || "Ouverture", n: k, src: "Vous aviez répondu présent" }; });
    state.meetings.filter(m => dans(m.date) && m.rsvp?.[b] === "oui" && !J[m.date]).forEach(m => { J[m.date] = { k: "r-" + m.id, date: m.date, motif: m.title, lieu: m.place, n: 1, src: "Réunion acceptée" }; });
    Object.entries(icsTout()).filter(([d, x]) => x === b && dans(d) && !J[d]).forEach(([d]) => { J[d] = { k: "i-" + d, date: d, motif: "Commission ICS", n: 1, src: "Votre tour" }; });
    const km = +(state.prive[b]?.km) || 0; Object.values(J).forEach(t => { const c = (n.trips || {})[t.k] || {}; out.push({ ...t, lieu: t.lieu || state.r.ville, ok: c.ok ?? null, km: c.km ?? Math.round(t.n * km * 10) / 10 }); });
    (n.extra || []).forEach(t => out.push({ ...t, ok: true, main: true, n: 1, src: "Ajouté à la main" })); return out.sort((a, c) => a.date.localeCompare(c.date));
  }
  function bilan(b) {
    const n = N(b), f = F(b), p = state.prive[b] || {}, l = trajets(b), ok = l.filter(t => t.ok), km = Math.round(ok.reduce((s, t) => s + t.km, 0) * 10) / 10, c = L.calcul(p.cv || 5, p.elec, km), att = l.filter(t => t.ok === null).length;
    const manque = [!(f.adresse && f.cp && f.commune) && "l'adresse", !p.km && "la distance", !f.immat && "la voiture"].filter(Boolean), et = n.cerfa ? "recu" : n.signe ? "signe" : n.note ? "note" : !l.length ? "rien" : att || manque.length || !ok.length ? "todo" : "pret";
    return { n, f, p, l, ok, att, manque, et, km: n.note ? n.note.km : km, total: n.note ? n.note.total : c.total, calcul: c.txt, kmVif: km, totalVif: c.total };
  }
  const ETAT = { todo: ["À compléter", "#b45309"], pret: ["À signer", "#7c3aed"], note: ["À signer sur papier", "#7c3aed"], signe: ["Reçu à faire", "#2563eb"], recu: ["Reçu fait", "#467c0d"] };
  const etiq = et => ETAT[et] ? el("span", { class: "etiq", style: "--c:" + ETAT[et][1] }, ETAT[et][0]) : null;

  /* Fiche : adresse et voiture. Seule la personne et la trésorerie la lisent. */
  function ficheForm(b) {
    const f = F(b), p = state.prive[b] || {}, dit = el("small", {}, "");
    const auto = btn("ghost", "Calculer depuis ma commune", async e => { const z = e.currentTarget, q = z.form.elements; z.disabled = true; dit.textContent = "Calcul en cours…"; try { const km = await distance(q.commune.value.trim(), q.cp.value.trim()); if (km) { q.km.value = km; dit.textContent = `${km} km aller-retour par la route, de commune à commune. Corrigez si besoin.`; } else dit.textContent = `Vous habitez ${state.r.ville} : indiquez vous-même la distance, avec un itinéraire.`; } catch (x) { dit.textContent = "Calcul impossible. Indiquez la distance vous-même."; } z.disabled = false; });
    fenetre(b === state.me ? "Mon adresse et ma voiture" : "Fiche de " + nomDe(b), formulaire([champ("Adresse", "adresse", f.adresse, { maxlength: 120, placeholder: "Ex. 12 rue des Pins", autocomplete: "street-address" }), el("div", { class: "cols" }, champ("Code postal", "cp", f.cp, { inputmode: "numeric", maxlength: 5 }), champ("Commune", "commune", f.commune, { maxlength: 60 })),
      champsKm(p), el("div", { class: "champ" }, auto, dit), el("div", { class: "cols" }, champ("Marque et modèle", "marque", f.marque, { maxlength: 60, placeholder: "Ex. Renault Clio" }), champ("Immatriculation", "immat", f.immat, { maxlength: 15, placeholder: "AB-123-CD" })), el("p", { class: "note" }, "Ces informations figurent sur la note et sur le reçu fiscal. Seule la trésorerie les voit.")], "Enregistrer", async (fd, err) => {
      const d = { adresse: val(fd, "adresse"), cp: val(fd, "cp"), commune: val(fd, "commune"), marque: val(fd, "marque"), immat: val(fd, "immat").toUpperCase() }, k = lireKm(fd); if (d.cp && !/^\d{5}$/.test(d.cp)) return err("Le code postal a 5 chiffres."); if (k.km > 500) return err("Cette distance est trop grande.");
      await state.db.doc("fiches/" + b).set(d); await state.db.doc("prive/" + b).set({ ...p, ...k }); return "Fiche enregistrée"; }));
  }
  // Distance par la route, calculée par le service public de l'IGN : seuls les noms des communes partent, jamais l'adresse ni le nom.
  async function distance(commune, cp) {
    if (!commune || !/^\d{5}$/.test(cp)) throw 0; const lire = async u => { const r = await fetch("https://data.geopf.fr/" + u, { signal: AbortSignal.timeout(12000), referrerPolicy: "no-referrer", credentials: "omit" }); if (!r.ok) throw 0; return r.json(); };
    const net = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\bst\b/g, "saint").replace(/\bste\b/g, "sainte").replace(/[^a-z0-9]+/g, " ").trim(); if (net(commune) === net(state.r.ville)) return 0;
    const point = async (q, postcode) => (await lire("geocodage/search?" + new URLSearchParams({ q, type: "municipality", limit: "5", ...(postcode ? { postcode } : {}) }))).features.find(x => net(x.properties.name) === net(q)).geometry.coordinates.join(",");
    const km = Math.round((await lire("navigation/itineraire?" + new URLSearchParams({ resource: "bdtopo-osrm", profile: "car", optimization: "shortest", start: await point(commune.replace(/\bSt\b/gi, "Saint"), cp), end: await point(state.r.ville), distanceUnit: "kilometer", getSteps: "false", getBbox: "false" }))).distance * 2); if (!(km > 0 && km < 500)) throw 0; return km;
  }
  const kmLu = v => { const n = Math.round(parseFloat(String(v).replace(",", ".")) * 10) / 10; return n > 0 && n < 3000 ? n : 0; };
  function trajetForm(b, t) {
    fenetre(t ? "Trajet du " + fLong(t.date) : "Ajouter un trajet", formulaire([t && !t.main ? null : champ("Date", "date", t?.date || "", { type: "date", min: annee() + "-01-01", max: annee() + "-12-31" }), t && !t.main ? null : champ("Motif", "motif", t?.motif || "", { maxlength: 100, placeholder: "Ex. Collecte, achat, livraison" }), t && !t.main ? null : champ("Lieu", "lieu", t?.lieu || state.r.ville, { maxlength: 80 }), champ("Kilomètres aller-retour", "km", t ? String(t.km).replace(".", ",") : "", { inputmode: "decimal" })], "Enregistrer", async (fd, err) => {
      const km = kmLu(val(fd, "km")); if (!km) return err("Indiquez les kilomètres."); const n = N(b); if (t && !t.main) { await ecrireNote(b, { trips: { ...n.trips, [t.k]: { ok: true, km } } }); return "Trajet corrigé"; }
      const d = { k: t?.k || "x" + Date.now().toString(36), date: val(fd, "date"), motif: val(fd, "motif"), lieu: val(fd, "lieu"), km }; if (!d.date.startsWith(annee() + "-")) return err(`Choisissez une date de ${annee()}.`); if (d.date > auj() && !state.demo) return err("Ce jour n'est pas encore passé."); if (!d.motif || !d.lieu) return err("Indiquez le motif et le lieu.");
      await ecrireNote(b, { extra: [...(n.extra || []).filter(x => x.k !== d.k), d] }); return t ? "Trajet corrigé" : "Trajet ajouté"; }, t?.main ? confirmer(btn("danger", "Supprimer"), "Confirmer", async () => { if (await ecrire(() => ecrireNote(b, { extra: N(b).extra.filter(x => x.k !== t.k) }), "Trajet supprimé")) fermer(); }) : null));
  }

  /* Note et signature au doigt */
  const tri = v => Array.isArray(v) ? v.map(tri) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, tri(v[k])])) : v;
  const empreinte = async n => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(tri(n)))))].map(x => x.toString(16).padStart(2, "0")).join("");
  const preparer = b => { const z = bilan(b), m = M(b); return { id: { nom: m.nom, prenom: m.prenom, adresse: z.f.adresse, cp: z.f.cp, commune: z.f.commune, cv: z.p.cv || 5, elec: !!z.p.elec, marque: z.f.marque || "", immat: z.f.immat }, lignes: z.ok.map(t => ({ date: t.date, motif: t.motif + (t.n > 1 ? " (deux allers-retours)" : ""), lieu: t.lieu, km: t.km })), km: z.kmVif, total: z.totalVif, calcul: z.calcul, at: new Date().toISOString() }; };
  const dateKo = (n, d) => state.demo ? "" : d.slice(0, 4) !== annee() ? `La note porte sur ${annee()} : elle doit être signée en ${annee()}. Pour une autre date, demandez conseil au service des impôts.` : d < n.lignes[n.lignes.length - 1].date ? "La note a été signée avant le dernier trajet." : "";
  function cadre() {
    const cv = el("canvas", { class: "pad", role: "img", "aria-label": "Zone de signature" }), g = cv.getContext("2d"), T = []; let cur = null;
    const trace = (c, k, dx, dy) => { c.strokeStyle = "#0b1f5c"; c.lineWidth = 2.6 * k; c.lineCap = c.lineJoin = "round"; for (const t of T) { c.beginPath(); c.moveTo((t[0][0] - dx) * k, (t[0][1] - dy) * k); for (const p of t.length > 1 ? t.slice(1) : [[t[0][0] + .1, t[0][1]]]) c.lineTo((p[0] - dx) * k, (p[1] - dy) * k); c.stroke(); } };
    const dessine = () => { const w = Math.round(cv.clientWidth * 2), h = Math.round(cv.clientHeight * 2); if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; } g.clearRect(0, 0, cv.width, cv.height); trace(g, 2, 0, 0); }, pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener("pointerdown", e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} cur = [pt(e)]; T.push(cur); dessine(); }); cv.addEventListener("pointermove", e => { if (cur) { e.preventDefault(); cur.push(pt(e)); dessine(); } });
    for (const x of ["pointerup", "pointercancel"]) cv.addEventListener(x, () => { cur = null; }); cv.addEventListener("touchmove", e => e.preventDefault(), { passive: false }); addEventListener("resize", () => cv.isConnected && dessine());
    return { bloc: el("fieldset", {}, el("legend", {}, "Signez avec le doigt dans le cadre"), cv, btn("lien", "Effacer la signature", () => { T.length = 0; dessine(); })), assez: () => T.reduce((s, t) => s + t.slice(1).reduce((q, p, i) => q + Math.hypot(p[0] - t[i][0], p[1] - t[i][1]), 0), 0) > 60,
      image: () => { const P = T.flat(), x0 = Math.min(...P.map(p => p[0])) - 4, y0 = Math.min(...P.map(p => p[1])) - 4, w = Math.max(...P.map(p => p[0])) + 4 - x0, h = Math.max(...P.map(p => p[1])) + 4 - y0, k = Math.min(2, 640 / w), c = document.createElement("canvas"); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); trace(c.getContext("2d"), k, x0, y0); return c.toDataURL("image/png"); } };
  }
  function signer() {
    const b = state.me, n = N(b).note || preparer(b), s = cadre();
    fenetre("Signer ma note de frais", formulaire([el("div", { class: "tl tot" }, el("span", {}, kmT(n.km)), el("b", {}, e2(n.total))), el("details", {}, el("summary", {}, `Relire les trajets (${n.lignes.length})`), el("div", { class: "liste" }, n.lignes.map(t => el("div", { class: "tl" }, el("span", {}, `${fCourt(t.date)}, ${t.motif}`), el("b", {}, kmT(t.km)))))),
      el("p", {}, "En signant, je certifie avoir fait ces déplacements avec mon véhicule, à titre bénévole, sans être remboursé. Je renonce au remboursement et je laisse cette somme à l'association en tant que don."), coches("Vérification", "lu", [["1", "J'ai relu les trajets, ils sont exacts"]], []), s.bloc, champ("Fait à", "lieu", n.id.commune, { maxlength: 60 })], "Signer", async (fd, err) => {
      const lieu = val(fd, "lieu"), d = auj(), ko = dateKo(n, d); if (ko) return err(ko); if (!fd.get("lu")) return err("Relisez les trajets, puis cochez la case."); if (!s.assez()) return err("Signez dans le cadre."); if (!lieu) return err("Indiquez la commune où vous signez.");
      await ecrireNote(b, { note: n, signe: d, sig: { img: s.image(), nom: nomDe(b), lieu, ms: Date.now(), emp: await empreinte(n) } }); return "Note signée, merci"; }));
  }
  function maSignature() { const s = cadre(); fenetre("Ma signature pour les reçus", formulaire([el("p", {}, "Signez une seule fois. Votre signature ira sur les reçus fiscaux que vous ferez, et sur aucun autre document."), s.bloc], "Enregistrer ma signature", async (fd, err) => { if (!s.assez()) return err("Signez dans le cadre."); await state.db.doc("signatures/" + state.me).set({ img: s.image(), at: new Date().toISOString() }); return "Signature enregistrée"; })); }

  /* PDF */
  async function montrer(titre, nom, faire, exemple) {
    if (state.demo) return fenetre(titre, el("div", {}, el("p", { class: "note" }, "Exemple avec une personne inventée. Dans la vraie appli, le PDF s'ouvre avec les vraies informations."), el("img", { class: "apercu", src: exemple, alt: titre })), true);
    try { const f = new File([await faire()], nom + ".pdf", { type: "application/pdf" }), u = URL.createObjectURL(f), part = navigator.canShare?.({ files: [f] });
      fenetre(titre, el("div", { class: "actions" }, el("a", { class: "primary", href: u, target: "_blank", rel: "noopener" }, "Ouvrir le PDF"), el("a", { class: "ghost", href: u, download: f.name }, "Télécharger"), part ? btn("ghost", "Partager", () => navigator.share({ files: [f] }).catch(() => {})) : null)); } catch (e) { console.error(e); toast("Le document n'a pas pu être préparé. Vérifiez la connexion."); }
  }
  const fichier = b => `${annee()} ${M(b)?.prenom || ""} ${M(b)?.nom || ""}`.trim();
  const voirNote = b => { const n = N(b); return montrer("Note de frais " + annee(), "Note de frais " + fichier(b), async () => { if (n.sig && await empreinte(n.note) !== n.sig.emp) throw new Error("empreinte"); return (await import("./pdf.js")).note({ ...n.note, annee: annee(), sig: n.sig }, { nom: `${state.r.nom} ${state.r.ville}`, ...recu() }); }, "exemple-note.png"); };
  const voirRecu = b => { const c = N(b).cerfa, n = N(b); return montrer("Reçu fiscal " + c.num, "Reçu fiscal " + fichier(b), async () => (await import("./pdf.js")).cerfa({ id: n.note.id, total: n.note.total, dateDon: n.signe, ...c }), "exemple-recu.png"); };
  const papier = b => ecrire(async () => { await ecrireNote(b, { note: preparer(b) }); }, "Note préparée").then(ok => { if (ok) voirNote(b); });

  /* Trésorerie */
  function assoForm() { const a = recu(); fenetre("L'association sur les reçus", formulaire([champ("Nom exact de l'association", "nom", a.nom || `${state.r.nom} ${state.r.ville}`, { maxlength: 100 }), champ("Numéro SIREN ou RNA", "siren", a.siren, { maxlength: 20, placeholder: "Ex. W641234567" }), el("div", { class: "cols" }, champ("Numéro", "num", a.num, { maxlength: 8 }), champ("Rue", "rue", a.rue, { maxlength: 100 })), el("div", { class: "cols" }, champ("Code postal", "cp", a.cp, { inputmode: "numeric", maxlength: 5 }), champ("Commune", "commune", a.commune || state.r.ville, { maxlength: 60 })),
      champ("Objet de l'association, tel qu'écrit dans les statuts", "objet", a.objet, { type: "textarea", rows: 3 }), champ("L'association est", "genre", a.genre || "loi", { options: [["loi", "Une association loi 1901"], ["aide", "Un organisme d'aide alimentaire, de soins ou de logement gratuits"]] }), coches("Droit de faire des reçus", "droit", [["1", "La Présidence confirme que l'association peut délivrer des reçus fiscaux"]], a.droit ? ["1"] : [])], "Enregistrer", async (fd, err) => {
      const d = Object.fromEntries(["nom", "siren", "num", "rue", "cp", "commune", "objet", "genre"].map(k => [k, val(fd, k)])); d.droit = !!fd.get("droit"); if (!d.nom || !d.siren || !d.rue || !/^\d{5}$/.test(d.cp) || !d.commune || !d.objet) return err("Remplissez le nom, le numéro, l'adresse et l'objet."); await state.db.doc("settings/asso").set(d); return "Informations enregistrées"; })); }
  const bloqueRecu = b => b === state.me ? "Une autre personne de la trésorerie ou de la Présidence doit faire votre reçu." : moi()?.support ? "Le reçu doit être fait par la Présidence ou la trésorerie." : !recu().siren ? "Complétez d'abord les informations de l'association." : !recu().droit ? "La Présidence doit d'abord confirmer que l'association peut délivrer des reçus fiscaux." : !state.maSign?.img ? "Enregistrez d'abord votre signature." : "";
  function faireRecu(b) {
    const n = N(b).note; fenetre("Reçu fiscal de " + nomDe(b), formulaire([el("div", { class: "tl tot" }, el("span", {}, "Don de frais"), el("b", {}, e2(n.total))), el("p", {}, `Note signée le ${fLong(N(b).signe)}. Le reçu portera votre signature et ne pourra plus être modifié.`), el("details", {}, el("summary", {}, `Trajets (${n.lignes.length})`), el("div", { class: "liste" }, n.lignes.map(t => el("div", { class: "tl" }, el("span", {}, `${fCourt(t.date)}, ${t.motif}`), el("b", {}, kmT(t.km)))))), coches("Vérification", "ok", [["1", "J'ai vérifié les trajets et le montant"]], [])], "Faire le reçu", async (fd, err) => {
      if (!fd.get("ok")) return err("Vérifiez la note, puis cochez la case."); const pris = Object.values(state.notes).flatMap(x => [x.cerfa?.num, ...(x.annules || [])]).map(x => +String(x || "").split("/")[1] || 0); let k = Math.max(0, ...pris), id;
      // Chaque numéro n'est donné qu'une fois : le serveur refuse d'écrire deux fois le même.
      for (let i = 0; ; i++) { k++; id = `F${annee()}-${String(k).padStart(3, "0")}`; if ((await state.db.doc("recus/" + id).get()).exists) continue; try { await state.db.doc("recus/" + id).set({ ben: b, par: state.me, total: n.total, at: new Date().toISOString() }); break; } catch (e) { if (i > 5) throw e; } }
      const { droit, ...org } = recu(); await ecrireNote(b, { cerfa: { num: id.replace("-", "/"), date: auj(), par: state.me, nom: nomDe(state.me), signature: state.maSign.img, org } }); return "Reçu fait"; }));
  }
  const refaire = b => confirmer(btn("danger", N(b).cerfa ? "Annuler ce reçu et refaire la note" : "Refaire la note"), "Confirmer", () => ecrire(() => ecrireNote(b, { note: null, signe: "", sig: null, cerfa: null, papier: false, annules: [...(N(b).annules || []), ...(N(b).cerfa ? [N(b).cerfa.num] : [])] }), "La note est à refaire"));

  function personne(b) {
    const z = bilan(b), soi = b === state.me, { n } = z, out = [], info = (t, v) => el("p", {}, el("small", {}, t), el("br"), v || el("span", { class: "alerte-t" }, "à compléter"));
    if (!n.note) {
      out.push(el("section", { class: "bloc" }, el("div", { class: "h2" }, el("h2", {}, "1. Adresse et voiture"), btn(z.manque.length ? "primary" : "ghost", z.manque.length ? "Compléter" : "Modifier", () => ficheForm(b))), el("div", { class: "resume petit-r" }, info("Adresse", z.f.adresse && `${z.f.adresse}, ${z.f.cp} ${z.f.commune}`), info("Voiture", z.f.immat && [z.f.marque, z.f.immat, L.VEH[z.p.cv || 5][0].replace("Voiture, ", "") + (z.p.elec ? ", électrique" : "")].filter(Boolean).join(", ")), info("Aller-retour", z.p.km && kmT(z.p.km)))));
      const fixe = !soi, mettre = (t, ok) => ecrire(() => ecrireNote(b, { trips: { ...N(b).trips, [t.k]: { ...(N(b).trips?.[t.k] || {}), ok } } }));
      out.push(el("section", { class: "bloc" }, el("div", { class: "h2" }, el("h2", {}, "2. Trajets"), fixe ? null : el("div", { class: "actions" }, z.att > 1 ? confirmer(btn("ghost", `Tout compter (${z.att})`), "Oui, je suis venu à chaque fois", () => ecrire(() => ecrireNote(b, { trips: { ...N(b).trips, ...Object.fromEntries(z.l.filter(t => t.ok === null).map(t => [t.k, { ...(N(b).trips?.[t.k] || {}), ok: true }])) } }), "Trajets comptés")) : null, btn("ghost", "Ajouter un trajet", () => trajetForm(b)))),
        z.att ? el("p", { class: "note" }, fixe ? `${nT(z.att)} à confirmer par la personne.` : "Comptez seulement les jours où vous êtes vraiment venu avec votre voiture, sans être remboursé.") : null,
        z.l.length ? el("div", { class: "liste" }, z.l.map(t => el("div", { class: "row fixe trajet" }, dateTuile(t.date), el("span", { class: "txt" }, el("b", {}, t.motif), el("small", {}, [t.lieu, t.n > 1 ? "deux allers-retours" : "", kmT(t.km)].filter(Boolean).join(" · "))),
          fixe ? el("span", { class: "etiq", style: "--c:" + (t.ok ? "#467c0d" : "#6b6690") }, t.ok ? "Compté" : t.ok === false ? "Non" : "À confirmer") : el("div", { class: "actions" }, t.main ? null : [btn("ouinon", "Compté", () => mettre(t, true), { "aria-pressed": String(t.ok === true) }), btn("ouinon", "Non", () => mettre(t, false), { "aria-pressed": String(t.ok === false) })], btn("ghost", "✎", () => trajetForm(b, t), { "aria-label": "Modifier le trajet du " + fLong(t.date) }))))) : vide("Aucun trajet pour l'instant. Ils viennent de vos présences.")));
      const ko = z.manque.length ? "Il manque " + z.manque.join(", ") + "." : z.att ? `Confirmez d'abord ${z.att > 1 ? "les " + nT(z.att) : "le trajet"} en attente.` : !z.ok.length ? "Aucun trajet compté." : "";
      out.push(el("section", { class: "bloc" }, el("h2", {}, "3. Note de frais"), el("div", { class: "tl tot" }, el("span", {}, z.calcul || "0 km"), el("b", {}, e2(z.total))), el("p", { class: "note" }, ko || `Signez une seule fois, quand les trajets de l'année sont finis, et au plus tard le 31 décembre ${annee()}.`),
        soi ? el("div", { class: "actions" }, btn("primary", "✍️ Signer au doigt", signer, { disabled: !!ko }), btn("ghost", "Préparer pour signer sur papier", () => papier(b), { disabled: !!ko })) : null));
    } else {
      const parti = [el("div", { class: "tl tot" }, el("span", {}, `${nT(n.note.lignes.length)}, ${kmT(n.note.km)}`), el("b", {}, e2(n.note.total)))], bl = bloqueRecu(b);
      out.push(el("section", { class: "bloc" }, el("div", { class: "h2" }, el("h2", {}, "Note de frais"), etiq(z.et)), parti, el("p", {}, n.signe ? `Signée ${n.sig ? "au doigt " : "sur papier "}le ${fLong(n.signe)}.` : "Prête, pas encore signée."), n.sig ? el("img", { class: "sign", src: n.sig.img, alt: "Signature de " + nomDe(b) }) : null,
        el("div", { class: "actions" }, soi && !n.signe ? btn("primary", "✍️ Signer au doigt", signer) : null, btn("ghost", "Voir la note", () => voirNote(b)), soi && !n.signe ? btn("ghost", "Modifier les trajets", () => ecrire(() => ecrireNote(b, { note: null }), "Vous pouvez modifier les trajets")) : null, state.tres && !n.signe ? btn("ghost", "Elle est signée sur papier", () => fenetre("Note signée sur papier", formulaire([champ("Date écrite sur la note", "d", "", { type: "date", max: auj() })], "Enregistrer", async (fd, err) => { const d = val(fd, "d"), ko = d && d <= auj() ? dateKo(n.note, d) : "Indiquez une date passée."; if (ko) return err(ko); await ecrireNote(b, { signe: d, papier: true }); return "Signature notée. Gardez l'original."; }))) : null, state.tres && n.signe ? refaire(b) : null)));
      if (n.signe) out.push(el("section", { class: "bloc" }, el("h2", {}, "Reçu fiscal, Cerfa 11580"), n.cerfa ? [el("p", {}, `Reçu ${n.cerfa.num}, fait le ${fLong(n.cerfa.date)} par ${n.cerfa.nom}.`), el("div", { class: "actions" }, btn("primary", "Voir le reçu", () => voirRecu(b)))] : state.tres ? [bl ? el("p", { class: "note" }, bl) : null, el("div", { class: "actions" }, btn("primary", "Faire le reçu fiscal", () => faireRecu(b), { disabled: !!bl }))] : el("p", {}, "La trésorerie prépare votre reçu. Il apparaîtra ici.")));
    }
    return out;
  }
  function vFrais(id) {
    state.anF ||= state.demo ? 2027 : new Date().getMonth() < 1 ? new Date().getFullYear() - 1 : new Date().getFullYear(); suivre(); state.besoin(annee() + "-01-01", annee() + "-12-31");
    const an = +annee(), nav = [btn("ghost", "‹ " + (an - 1), () => { state.anF = an - 1; render(); }), btn("ghost", an + 1 + " ›", () => { state.anF = an + 1; render(); })];
    if (id && state.tres && M(id)) return [tete("Frais de " + nomDe(id), String(an), btn("ghost", "‹ Tous les frais", () => go("frais"))), ...personne(id)];
    const out = [tete("Frais de déplacement " + an, "Vous laissez vos frais à l'association et vous recevez un reçu fiscal.", nav)]; if (moi() && !moi().support) out.push(...personne(state.me));
    if (state.tres) { const l = actifs().map(m => ({ m, z: bilan(m.id) })).filter(x => x.z.et !== "rien").sort((a, b) => a.m.name.localeCompare(b.m.name, "fr")), s = l.filter(x => x.z.n.signe), tot = s.reduce((t, x) => t + x.z.total, 0), c = k => l.filter(x => k.includes(x.z.et)).length;
      out.push(el("section", { class: "bloc" }, el("div", { class: "h2" }, el("h2", {}, "Tous les bénévoles"), btn("ghost", "Télécharger pour Excel", () => csv(`frais-${an}.csv`, [["Bénévole", "État", "Trajets comptés", "Km", "Montant", "Signée le", "Reçu"], ...l.map(({ m, z }) => [m.name, ETAT[z.et][0], z.n.note ? z.n.note.lignes.length : z.ok.length, String(z.km).replace(".", ","), String(z.total).replace(".", ","), z.n.signe ? jma(z.n.signe) : "", z.n.cerfa?.num || ""])]))),
        el("div", { class: "resume" }, [["à compléter", c(["todo"])], ["à signer", c(["pret", "note"])], ["reçus à faire", c(["signe"])], ["reçus faits", c(["recu"])]].map(([t, v]) => el("p", {}, el("b", {}, String(v)), " " + t))),
        l.length ? el("div", { class: "liste" }, l.map(({ m, z }) => el("button", { type: "button", class: "row", onclick: () => go("frais-" + m.id) }, el("span", { class: "txt" }, el("b", {}, m.name), el("small", {}, `${nT(z.n.note ? z.n.note.lignes.length : z.ok.length)}, ${kmT(z.km)}${z.att ? `, ${z.att} à confirmer` : ""}`)), el("span", { class: "txt droite" }, el("b", {}, e2(z.total)), etiq(z.et))))) : vide("Aucun trajet cette année.")),
      el("section", { class: "bloc" }, el("h2", {}, "Pour faire les reçus"), el("div", { class: "actions" }, btn(recu().siren ? "ghost" : "primary", recu().siren ? "L'association sur les reçus" : "Compléter les informations de l'association", assoForm), moi()?.support ? null : btn(state.maSign?.img ? "ghost" : "primary", state.maSign?.img ? "Changer ma signature" : "Enregistrer ma signature", maSignature)), state.maSign?.img ? el("img", { class: "sign", src: state.maSign.img, alt: "Ma signature" }) : null,
        tot ? el("p", {}, `Notes signées en ${an} : ${e2(tot)}. À inscrire deux fois dans les comptes, du même montant : en dépense (frais de déplacement) et en recette (abandon de frais par les bénévoles).`) : null, el("p", { class: "note" }, "Le barème kilométrique est à vérifier chaque année avant de faire les reçus."))); }
    return out;
  }
  return { vFrais, signature: { cadre, empreinte, montrer } };
}
