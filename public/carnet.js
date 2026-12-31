/* Carnet des bénévoles : ce qu'ils prennent et paient plus tard, ou emportent pour essayer. Un document par article, comme une ligne du cahier.
   Une ligne n'est jamais effacée : elle est réglée, ou rayée quand l'article est rendu. Montants en centimes, remise déjà déduite. */
import * as L from "./logique.js";
export function carnet(o) {
  const { el, btn, state, render, go, tete, vide, champ, coches, val, formulaire, fenetre, confirmer, ecrire, toast, csv, imprimer, onglets, moi, M, nomDe, actifs, auj, fLong, fCourt, dateTuile, fermer, pli, liensMsg, modes } = o;
  const { eur, cts, MODES } = L, ray = id => L.rayon(state.rc, id), gere = () => state.tres || state.cais, som = l => l.reduce((s, z) => s + z.m, 0), arts = n => `${n} article${n > 1 ? "s" : ""}`;
  const du = b => (state.carnet || []).filter(z => z.ben === b && !z.etat).sort((x, y) => x.at.localeCompare(y.at)), nomA = z => z.n || ray(z.r).nom;
  const pct = () => L.remiseB(state.rc), jourR = () => state.rc.carnetJour ?? 25;
  function bilanDe(l) { const e = l.filter(z => z.essai), d = l.filter(z => !z.essai); return [d.length ? `${arts(d.length)} à régler` : "", e.length ? `${e.length} à l'essai` : ""].filter(Boolean).join(", "); }
  // Choix d'un bénévole, inscrit dans l'appli ou non
  function choisirBen(titre, f) { const q = el("input", { type: "search", id: "cb-q", placeholder: "Chercher un nom", "aria-label": "Chercher un nom" }), box = el("div", { class: "liste choisir" });
    const r = () => box.replaceChildren(...actifs().filter(m => pli(m.name).includes(pli(q.value))).sort((a, b) => a.name.localeCompare(b.name, "fr")).map(m => btn("row", m.name, () => { fermer(); f(m.id); }))); q.addEventListener("input", r); r(); fenetre(titre, el("div", {}, q, box)); }
  const neuf = (ben, z, ouv = "") => ({ ben, r: z.r, n: z.n || "", brut: z.b ?? z.m, m: z.m, essai: !!z.essai, date: auj(), ouv, par: state.me, at: new Date().toISOString(), etat: "", le: "", mode: "", vente: "", ticket: "", parFin: "" });
  const nouvelId = () => "k" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  // Pas d'attente du serveur : en caisse, sans réseau, les lignes partent au retour de la connexion.
  const inscrire = (ben, l, ouv) => l.forEach(z => state.db.doc("carnet/" + nouvelId()).set(neuf(ben, z, ouv)).catch(e => { console.error(e); fenetre("Carnet non enregistré", el("p", {}, `« ${nomA(z)} », ${eur(z.m)}, pour ${nomDe(ben)}, a été refusé. Notez-le sur papier et prévenez la trésorerie.`)); }));
  const maj = (z, d) => state.db.doc("carnet/" + z.id).update({ parFin: state.me, ...d });
  const regler = (z, mode, vente = "", ticket = "") => maj(z, { etat: "paye", le: auj(), mode, vente, ticket, essai: false });
  const rouvrir = z => maj(z, { etat: "", le: "", mode: "", vente: "", ticket: "" });
  // Fenêtre commune à la caisse et à la page : cocher les articles que la personne règle
  function cocher(ben, titre, bouton, fin, extra) {
    const l = du(ben), tot = el("b", {}), f = formulaire([el("fieldset", {}, el("legend", {}, "Articles à régler"), el("div", { class: "coches une" }, l.map(z => el("label", {}, el("input", { type: "checkbox", name: "z", value: z.id, checked: !z.essai }), el("span", {}, `${nomA(z)}, ${eur(z.m)}`, el("small", {}, ` du ${fCourt(z.date)}${z.essai ? ", à l'essai" : ""}`)))))), el("p", { class: "rendu", role: "status" }, "Total ", tot), extra], bouton, async (fd, err) => { const s = fd.getAll("z"), c = l.filter(z => s.includes(z.id)); if (!c.length) return err("Cochez au moins un article."); return fin(c, fd, err); });
    const m = () => { tot.textContent = eur(som(l.filter(z => f.querySelector(`[value="${z.id}"]`)?.checked))); }; f.addEventListener("change", m); m(); fenetre(titre, f);
  }
  function encaisser(ben) { const v = state.ouv.some(x => x.date === auj() && L.TYPES[x.type].vente);
    cocher(ben, "Paiement de " + nomDe(ben), "Enregistrer le paiement", async (c, fd) => { const mode = val(fd, "mode"); for (const z of c) await regler(z, mode); return `${eur(som(c))} réglés, merci`; }, [champ("Moyen de paiement", "mode", "esp", { options: modes().map(m => [m, MODES[m]]) }), v ? el("p", { class: "alerte-t" }, "Une vente a lieu aujourd'hui. Passez plutôt par la caisse, dans « Achat d'un bénévole », pour que le compte du tiroir tombe juste.") : null]); }
  function noter(ben) {
    const box = el("div", { class: "qs" }), ajoute = () => box.append(el("div", { class: "qf" }, champ("Article", "n", "", { maxlength: 60, placeholder: "Ex. Robe bleue" }), el("div", { class: "cols" }, champ("Prix (€)", "m", "", { inputmode: "decimal" }), champ("Catégorie", "r", L.rayonsActifs(state.rc)[0].id, { options: L.rayonsActifs(state.rc).filter(r => r.id !== "carte").map(r => [r.id, r.nom]) })))); ajoute();
    fenetre("Noter pour " + nomDe(ben), formulaire([el("p", {}, pct() ? "Écrivez le prix affiché : la remise de la catégorie est déduite toute seule." : "Écrivez le prix de chaque article."), box, btn("ghost", "Ajouter un article", ajoute), coches("Pour essayer", "essai", [["1", "À l'essai : la personne rapporte ce qui ne convient pas"]], [])], "Noter sur le carnet", async (fd, err) => {
      const n = fd.getAll("n"), m = fd.getAll("m"), r = fd.getAll("r"), l = m.map((x, i) => ({ m: cts(x), r: r[i], n: String(n[i]).trim() })).filter((z, i) => z.n || String(m[i]).trim()); if (!l.length || l.some(z => !(z.m > 0))) return err("Indiquez le prix de chaque article."); if (l.some(z => z.m > 500000)) return err("Un montant est trop élevé.");
      for (const z of L.remiser(l, state.rc, { lots: true })) await state.db.doc("carnet/" + nouvelId()).set(neuf(ben, { ...z, essai: !!fd.get("essai") })); return "C'est noté sur le carnet"; }));
  }
  const ligne = (z, act) => el("div", { class: "row fixe" + (z.etat === "rendu" ? " raye" : "") }, dateTuile(z.date), el("span", { class: "txt" }, el("b", {}, nomA(z)), el("small", {}, z.etat === "rendu" ? "Rendu le " + fCourt(z.le) : z.etat ? `Réglé le ${fCourt(z.le)}, ${(MODES[z.mode] || "").toLowerCase()}${z.ticket ? ", ticket " + z.ticket : ""}` : z.brut > z.m ? `${eur(z.brut)}, remise déduite` : ray(z.r).nom)), z.essai && !z.etat ? el("span", { class: "etiq", style: "--c:#c2410c" }, "À l'essai") : null, el("b", {}, eur(z.m)), act);
  /* ---------- Page ---------- */
  function vCarnet(id) {
    if (!moi() && !gere()) return vide("Reliez d'abord votre compte à une fiche de bénévole.");
    if (!gere() || id === state.me) return perso(); if (id) return fiche(id);
    const tab = state.kTab ||= "du"; if (tab === "du") oublier();
    return [tete("Carnet des bénévoles", "Ce que chacun a pris et paiera plus tard, ou emporté pour essayer.", moi() && !moi().support ? btn("ghost", "Mon carnet", () => go("carnet-" + state.me)) : null, btn("primary", "Noter des articles", () => choisirBen("Pour qui ?", noter))), onglets("kTab", [["du", "À régler"], ["hist", "Historique"]]), tab === "du" ? pDu() : pHist()];
  }
  function pDu() {
    const g = {}; (state.carnet || []).filter(z => !z.etat).forEach(z => (g[z.ben] ||= []).push(z)); const l = Object.entries(g).sort((a, b) => nomDe(a[0]).localeCompare(nomDe(b[0]), "fr")), tous = l.flatMap(x => x[1]);
    return [el("div", { class: "resume" }, el("p", {}, el("b", {}, eur(som(tous.filter(z => !z.essai)))), " à régler"), el("p", {}, el("b", {}, eur(som(tous.filter(z => z.essai)))), " à l'essai")),
      el("p", { class: "note" }, jourR() ? `Rappel automatique le ${jourR()} de chaque mois, sur le téléphone de chaque personne concernée.` : "Le rappel automatique est arrêté."),
      el("section", { class: "bloc" }, l.length ? el("div", { class: "liste" }, l.map(([b, x]) => el("button", { type: "button", class: "row", onclick: () => go("carnet-" + b) }, el("span", { class: "txt" }, el("b", {}, nomDe(b)), el("small", {}, `${bilanDe(x)}, depuis le ${fCourt(x.map(z => z.date).sort()[0])}`)), el("b", {}, eur(som(x)))))) : vide("Tous les carnets sont réglés."))];
  }
  function fiche(b) {
    const l = du(b), m = M(b), t = `Bonjour ${m?.prenom || ""}, votre carnet à l'Entraide : ${l.map(z => `${nomA(z)} ${eur(z.m)}${z.essai ? " (à l'essai)" : ""}`).join(", ")}. Total : ${eur(som(l))}. Merci de passer régler ou rapporter les articles quand vous pouvez.`;
    suivreFini("ben", b);
    return [tete(nomDe(b), l.length ? bilanDe(l) + "." : "Carnet réglé.", btn("ghost", "‹ Tous les carnets", () => go("carnet")), m ? btn("ghost", "Noter des articles", () => noter(b)) : null),
      el("section", { class: "bloc" }, el("div", { class: "h2" }, el("h2", {}, "À régler"), el("b", { class: "gros" }, eur(som(l)))), l.length ? [el("div", { class: "liste" }, l.map(z => ligne(z, el("span", { class: "liens" }, z.essai ? btn("ghost", "Gardé", () => ecrire(() => maj(z, { essai: false }), "À régler")) : null, confirmer(btn("ghost", "Rendu"), "Confirmer", () => ecrire(() => maj(z, { etat: "rendu", le: auj() }), "Ligne rayée")))))), el("div", { class: "actions" }, btn("primary", "Encaisser", () => encaisser(b)))] : vide("Rien à régler.")),
      l.length && m ? el("section", { class: "bloc" }, el("h2", {}, "Rappeler maintenant"), el("p", { class: "msgt cite" }, t), liensMsg(m, t, "Votre carnet à l'Entraide")) : null, fini()];
  }
  function perso() {
    const l = du(state.me); suivreFini("ben", state.me);
    return [tete("Mon carnet", pct() ? `Vos achats à régler plus tard, au tarif des bénévoles.` : "Vos achats à régler plus tard.", gere() ? btn("ghost", "‹ Tous les carnets", () => go("carnet")) : null), el("section", { class: "bloc" }, el("div", { class: "h2" }, el("h2", {}, "À régler"), el("b", { class: "gros" }, eur(som(l)))), l.length ? [el("div", { class: "liste" }, l.map(z => ligne(z))), el("p", { class: "note" }, "Réglez à la caisse ou auprès de la trésorerie, quand vous voulez." + (l.some(z => z.essai) ? " Rapportez les articles à l'essai qui ne conviennent pas : la ligne sera rayée." : ""))] : vide("Rien à régler.")), fini()];
  }
  /* Lignes terminées : chargées seulement quand on les regarde, par personne ou par mois */
  let cle = "", stop = null; const oublier = () => { stop?.(); stop = null; cle = ""; state.carnetF = null; };
  function suivreFini(champC, v) { const k = champC + v; if (cle === k) return; oublier(); cle = k; const C = state.db.collection("carnet"); stop = (champC === "ben" ? C.where("ben", "==", v) : C.where("le", ">=", v + "-01").where("le", "<=", v + "-31")).onSnapshot(s => { state.carnetF = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(z => z.etat).sort((a, b) => (b.le + b.at).localeCompare(a.le + a.at)); render(); }, e => { console.error(e); toast("L'historique n'a pas pu être chargé."); }); }
  const corriger = z => gere() && !z.vente ? confirmer(btn("ghost", "Remettre"), "Confirmer", () => ecrire(() => rouvrir(z), "Remis sur le carnet")) : null;
  const fini = () => state.carnetF?.length ? el("details", { class: "bloc" }, el("summary", {}, `Réglés et rendus (${state.carnetF.length})`), el("div", { class: "liste" }, state.carnetF.slice(0, 60).map(z => ligne(z, corriger(z))))) : null;
  function pHist() {
    const mo = state.kMois ||= auj().slice(0, 7), [a, n] = mo.split("-").map(Number), bouge = k => { const d = new Date(a, n - 1 + k, 1, 12); state.kMois = L.iso(d).slice(0, 7); render(); }, titre = new Date(a, n - 1, 1, 12).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }); suivreFini("mois", mo);
    const l = state.carnetF || [], p = l.filter(z => z.etat === "paye"), hors = p.filter(z => !z.vente), eu = v => (v / 100).toFixed(2).replace(".", ",");
    return [el("div", { class: "semnav" }, btn("ghost", "‹", () => bouge(-1), { "aria-label": "Mois précédent" }), el("b", {}, titre), btn("ghost", "›", () => bouge(1), { "aria-label": "Mois suivant" })),
      el("div", { class: "resume" }, el("p", {}, el("b", {}, eur(som(p))), " réglés"), el("p", {}, el("b", {}, eur(som(hors))), " reçus hors caisse")), hors.length ? el("p", { class: "note" }, "Hors caisse : " + modes().map(k => [k, som(hors.filter(z => z.mode === k))]).filter(x => x[1]).map(([k, v]) => `${MODES[k].toLowerCase()} ${eur(v)}`).join(", ") + ". Ces sommes ne sont pas dans les bilans des ventes.") : null,
      el("section", { class: "bloc" }, state.carnetF ? l.length ? [el("div", { class: "actions" }, btn("ghost", "Télécharger pour Excel", () => csv(`carnet-${mo}.csv`, [["Bénévole", "Article", "Catégorie", "Pris le", "Prix", "Après remise", "État", "Le", "Paiement", "Ticket"], ...l.map(z => [nomDe(z.ben), nomA(z), ray(z.r).nom, z.date, eu(z.brut), eu(z.m), z.etat === "paye" ? "réglé" : "rendu", z.le, z.etat === "paye" ? MODES[z.mode] : "", z.ticket])]))), el("div", { class: "liste" }, l.map(z => ligne({ ...z, n: `${nomDe(z.ben)} : ${nomA(z)}` }, corriger(z))))] : vide("Rien ce mois-ci.") : vide("Chargement…"))];
  }
  return { vCarnet, du, som, arts, bilanDe, choisirBen, inscrire, regler, rouvrir, cocher, nomA, pct, oublier };
}
