/* Convocations, sur le modèle de Folk'Ondres : on choisit le type de réunion, la lettre se fabrique avec l'ordre du jour et, si on le souhaite, un pouvoir à découper.
   Ici, la lettre est reliée à la réunion : les personnes convoquées répondent dans l'appli et peuvent relire ou imprimer la lettre. */
export default function convocations({ el, btn, state, champ, coches, val, formulaire, fenetre, fermer, confirmer, ecrire, toast, copier, imprimerPdf, GROUPES, auj, fAn, fHeure, maj1, mesSalons, salonNom, salonIcone, estPrive, nomDe }) {
  const TYPES = [
    { k: "benevoles", t: "Réunion des bénévoles", g: ["benevoles"], dest: "À l'ensemble des bénévoles de l'association", intro: "Vous êtes invité(e) à participer à la réunion des bénévoles", odj: ["Point sur les prochaines ventes", "Organisation et répartition des postes", "Questions diverses"], qui: ["bénévole", "un(e) autre bénévole"] },
    { k: "bureau", t: "Réunion du Bureau", g: ["bureau"], dest: "Aux membres du Bureau", intro: "Vous êtes convoqué(e) à la réunion du Bureau", odj: ["Approbation du compte rendu de la dernière réunion", "Point financier", "Préparation des prochaines ventes", "Questions diverses"], qui: ["membre du Bureau", "un autre membre du Bureau"] },
    { k: "ca", t: "Conseil d'administration", g: ["ca"], dest: "Aux membres du Conseil d'administration", intro: "Vous êtes convoqué(e) à la réunion du Conseil d'administration", odj: ["Approbation du compte rendu du dernier Conseil d'administration", "Point financier", "Bilan des dernières actions", "Projets à venir", "Questions diverses"], excuse: true, qui: ["membre du Conseil d'administration", "un autre membre du Conseil d'administration"] },
    { k: "ago", t: "Assemblée générale ordinaire", g: ["benevoles"], dest: "Aux membres de l'association", intro: "Conformément aux statuts, vous êtes convoqué(e) à l'Assemblée générale ordinaire", odj: ["Rapport moral", "Rapport d'activité", "Rapport financier et approbation des comptes", "Vote du budget prévisionnel", "Montant de la cotisation", "Renouvellement des membres du Conseil d'administration", "Questions diverses"], ag: true, qui: ["membre", "un autre membre"] },
    { k: "age", t: "Assemblée générale extraordinaire", g: ["benevoles"], dest: "Aux membres de l'association", intro: "Conformément aux statuts, vous êtes convoqué(e) à l'Assemblée générale extraordinaire", odj: ["Modification des statuts", "Questions diverses"], ag: true, qui: ["membre", "un autre membre"] },
    { k: "commission", t: "Réunion de commission", g: ["ics"], dest: "Aux membres de la commission", intro: "Vous êtes invité(e) à la réunion de la commission", odj: ["Point sur les actions en cours", "Prochaines échéances", "Questions diverses"], qui: ["membre de la commission", "un autre membre de la commission"] },
    { k: "autre", t: "Autre réunion", g: [], dest: "", intro: "Vous êtes invité(e) à la réunion", odj: ["Questions diverses"], qui: ["membre", "un autre membre"] }];
  const asso = () => { const v = state.r.ville || ""; return state.r.nom + (v ? (/^[aeiouyhéèêâîô]/i.test(v) ? " d'" : " de ") + v : ""); };
  // Une réunion créée avant ce système n'a pas de type : on le devine d'après son titre et ses groupes.
  const devine = m => { const t = (m.title || "").toLowerCase(), g = m.groups || []; return /extraordinaire/.test(t) ? "age" : /assembl/.test(t) ? "ago" : /conseil/.test(t) || (g.length === 1 && g[0] === "ca") ? "ca" : /bureau/.test(t) || (g.length === 1 && g[0] === "bureau") ? "bureau" : /commission/.test(t) ? "commission" : /bénévole/.test(t) ? "benevoles" : "autre"; };
  const typeDe = m => TYPES.find(x => x.k === (m.type || devine(m)));
  const defaut = ty => ({ type: ty.k, title: ty.k === "autre" ? "" : ty.t, groups: ty.g, dest: ty.dest, intro: ty.intro, agenda: ty.odj.join("\n"), extra: "", pouvoir: !!ty.ag, signer: "Le Bureau", signNom: "", lieuSig: state.r.ville || "" });
  // Ce qui manque à une réunion est complété par le modèle de son type. Le titre et l'ordre du jour déjà écrits sont gardés.
  const complet = m => { const d = defaut(typeDe(m)); return { ...d, ...m, type: d.type, agenda: m.agenda || (m.type ? "" : d.agenda), groups: m.groups || [] }; };
  const points = m => String(m.agenda || "").split("\n").map(x => x.trim()).filter(Boolean);
  const quand = m => fAn(m.date) + (m.start ? " à " + fHeure(m.start) : "") + (m.end ? " (fin prévue vers " + fHeure(m.end) + ")" : "");
  const lors = t => /^assembl/i.test(t) ? "de l'" + t : /^conseil/i.test(t) ? "du " + t : /^réunion/i.test(t) ? "de la " + t[0].toLowerCase() + t.slice(1) : "de la réunion « " + t + " »";

  function lettre(m0) {
    const m = complet(m0), ty = typeDe(m), p = points(m), fin = [ty.ag ? "Seuls les membres à jour de leur cotisation pourront prendre part aux votes." : "", m.pouvoir ? `En cas d'empêchement, vous pouvez vous faire représenter par ${ty.qui[1]} au moyen du pouvoir ci-dessous.` : ty.excuse ? "En cas d'empêchement, merci de prévenir le Bureau au plus tôt." : ""].filter(Boolean).join(" ");
    return el("div", { class: "papier lettre" },
      el("div", { class: "entete" }, el("img", { src: "logo.png", alt: "" }), el("div", {}, el("b", {}, asso()))),
      el("p", { class: "droite" }, `${m.lieuSig ? m.lieuSig + ", le " : "Le "}${fAn(m.dateLettre || auj()).replace(/^\S+ /, "")}`), m.dest ? el("p", { class: "droite" }, el("b", {}, m.dest)) : null,
      el("p", {}, el("b", {}, "Objet : "), "Convocation, " + m.title), el("p", {}, "Madame, Monsieur,"),
      el("p", {}, `${m.intro} de l'association ${asso()}, qui se tiendra le `, el("b", {}, quand(m)), m.place ? [", ", el("b", {}, m.place)] : null, "."),
      m.visio ? el("p", {}, "Il sera possible d'y participer en visioconférence : " + m.visio) : null,
      p.length ? el("div", { class: "odj" }, el("p", {}, el("b", {}, "Ordre du jour :")), p.map((x, i) => el("p", { class: "pt" }, `${i + 1}. ${x}`))) : null,
      m.extra ? el("p", { class: "msgt" }, m.extra) : null, fin ? el("p", {}, fin) : null, el("p", {}, "Merci d'indiquer votre présence dans l'appli, page Réunions."),
      el("p", {}, "Comptant sur votre présence, nous vous prions d'agréer, Madame, Monsieur, l'expression de nos salutations."),
      el("p", { class: "droite" }, m.signer || "Le Bureau", m.signNom ? [el("br"), el("b", {}, m.signNom)] : null),
      m.pouvoir ? el("div", { class: "coupon" }, el("p", {}, el("b", {}, "POUVOIR"), " (à découper)"), el("p", {}, `Je soussigné(e) ..............................................................., ${ty.qui[0]} de l'association ${asso()}, donne pouvoir à ............................................................... pour me représenter et voter en mon nom lors ${lors(m.title)} du ${fAn(m.date).replace(/^\S+ /, "")}.`),
        el("p", {}, "Fait à ................................, le ................................"), el("p", {}, "Signature, précédée de « Bon pour pouvoir » :"), el("p", { class: "vide" }, "\u00a0"), el("p", { class: "vide" }, "\u00a0")) : null);
  }
  const resume = m0 => { const m = complet(m0), p = points(m); return [`📨 Convocation : ${m.title}`, `🗓️ ${maj1(quand(m))}`, m.place && `📍 ${m.place}`, m.visio && `💻 ${m.visio}`, p.length && "\nOrdre du jour :\n" + p.map((x, i) => `${i + 1}. ${x}`).join("\n"), `\nRépondez et lisez la lettre dans l'appli, page Réunions.${m.pouvoir ? " Le pouvoir à découper est en bas de la lettre." : ""}`, "\n" + (m.signer || "Le Bureau") + (m.signNom ? ", " + m.signNom : "")].filter(Boolean).join("\n").slice(0, 3900); };

  function voir(m) {
    const pdf = () => state.demo ? toast("Dans la vraie appli, le PDF se prépare ici.") : imprimerPdf("Convocation " + m.title + " " + m.date, lettre(m), { unePage: true });
    fenetre("Convocation", el("div", {}, el("div", { class: "actions" }, btn("primary", "Imprimer ou envoyer", pdf), state.bur ? btn("ghost", "Envoyer dans un salon", () => envoyer(m)) : null, state.bur ? btn("ghost", "Copier le texte", () => copier(resume(m), "Convocation copiée")) : null), lettre(m)), true);
  }
  function envoyer(m) {
    const l = mesSalons().filter(s => !estPrive(s) && (!s.lecture || state.bur)), mot = champ("Petit mot, facultatif", "mot", "", { maxlength: 300 });
    fenetre("Envoyer la convocation", el("div", {}, el("p", { class: "note" }, "Le message donne la date, le lieu et l'ordre du jour. La lettre et le pouvoir se lisent dans Réunions."), mot, l.length ? el("div", { class: "liste" }, l.map(s => btn("row", salonIcone(s) + " " + salonNom(s), async ev => {
      const b = ev.currentTarget, at = new Date().toISOString(), t = mot.querySelector("input").value.trim(), text = (t ? t + "\n\n" : "") + resume(m); b.disabled = true;
      if (await ecrire(async () => { await state.db.collection("salons/" + s.id + "/messages").add({ uid: state.me, name: nomDe(state.me), at, text, reactions: {} }); await state.db.doc("salons/" + s.id).update({ lastAt: at, lastText: text.slice(0, 120), lastName: nomDe(state.me), lastBy: state.me }); }, "Convocation envoyée dans « " + salonNom(s) + " »")) fermer(); else b.disabled = false; }))) : el("p", {}, "Vous ne faites partie d'aucun salon.")));
  }

  function formReunion(m) {
    const d = m ? complet(m) : { ...defaut(TYPES[1]), date: "", start: "", place: "" }; let f;
    const texte = (n, v) => { f.querySelector(`[name=${n}]`).value = v; }, choix = champ("Quelle réunion ?", "type", d.type, { options: TYPES.map(x => [x.k, x.t]) });
    // Changer de type remet le modèle : titre, groupes, ordre du jour et pouvoir. La date et le lieu restent.
    choix.querySelector("select").addEventListener("change", e => { const n = defaut(TYPES.find(x => x.k === e.target.value)); for (const k of ["title", "dest", "intro", "agenda"]) texte(k, n[k]); f.querySelectorAll("[name=groups]").forEach(c => { c.checked = n.groups.includes(c.value); }); f.querySelector("[name=pouvoir]").checked = n.pouvoir; });
    f = formulaire([choix, champ("Titre", "title", d.title, { maxlength: 120, placeholder: "Ex. Réunion de préparation de la grande vente" }),
      el("div", { class: "cols" }, champ("Jour", "date", d.date || "", { type: "date" }), champ("Lieu", "place", d.place || "", { maxlength: 160 })), el("div", { class: "cols" }, champ("Début", "start", d.start || "", { type: "time" }), champ("Fin, facultatif", "end", d.end || "", { type: "time" })),
      coches("Qui est convoqué ?", "groups", [...GROUPES.slice(0, 6), GROUPES[GROUPES.length - 1]], d.groups), champ("Ordre du jour, un point par ligne", "agenda", d.agenda, { type: "textarea", rows: 7 }),
      coches("Pouvoir", "pouvoir", [["1", "Ajouter un pouvoir à découper en bas de la lettre"]], d.pouvoir ? ["1"] : []),
      el("details", {}, el("summary", {}, "Texte et signature de la lettre"), champ("Destinataires", "dest", d.dest, { maxlength: 160 }), champ("Début de la lettre", "intro", d.intro, { maxlength: 300, aide: "Suivi du nom de l'association et de la date" }), champ("Lien pour participer à distance, facultatif", "visio", d.visio || "", { type: "url", maxlength: 300 }), champ("Mot complémentaire, facultatif", "extra", d.extra, { type: "textarea", rows: 2, placeholder: "Ex. Un pot de l'amitié suivra la réunion." }), el("div", { class: "cols" }, champ("Signé", "signer", d.signer, { maxlength: 80 }), champ("Nom, facultatif", "signNom", d.signNom, { maxlength: 80 })), champ("Fait à", "lieuSig", d.lieuSig, { maxlength: 60 }))], "Enregistrer", async (fd, err) => {
      const n = { type: val(fd, "type"), title: val(fd, "title"), date: val(fd, "date"), start: val(fd, "start"), end: val(fd, "end"), place: val(fd, "place"), agenda: val(fd, "agenda"), groups: fd.getAll("groups"), people: m?.people || [], pouvoir: !!fd.get("pouvoir"), dest: val(fd, "dest"), intro: val(fd, "intro") || TYPES.find(x => x.k === val(fd, "type")).intro, visio: val(fd, "visio"), extra: val(fd, "extra"), signer: val(fd, "signer"), signNom: val(fd, "signNom"), lieuSig: val(fd, "lieuSig"), dateLettre: m?.dateLettre || auj() };
      if (!n.title || !n.date) return err("Donnez un titre et un jour."); if (!n.groups.length) return err("Cochez au moins un groupe.");
      if (m) { await state.db.doc("meetings/" + m.id).update(n); Object.assign(m, n); } else await state.db.collection("meetings").add({ ...n, rsvp: {}, by: state.me, at: new Date().toISOString() });
      setTimeout(() => voir({ ...(m || {}), ...n }), 60); return "Réunion enregistrée"; }, m ? confirmer(btn("danger", "Supprimer"), "Confirmer la suppression", async () => { if (await ecrire(() => state.db.doc("meetings/" + m.id).delete(), "Réunion supprimée")) fermer(); }) : null);
    fenetre(m ? "Modifier la réunion" : "Nouvelle réunion", f, true);
  }
  return { formReunion, voir, complet, points };
}
