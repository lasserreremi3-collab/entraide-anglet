// Impression sur iPhone et iPad : une appli posée sur l'écran d'accueil ne peut pas ouvrir la fenêtre d'impression.
// La feuille est donc mise en page par le navigateur, puis recopiée dans un vrai PDF, à imprimer ou à envoyer.
import { charger } from "./pdf.js";
const STYLE = `.pdfp{position:absolute;left:-9999px;top:0;padding:0!important;font-size:15px;line-height:1.4}.pdfp *{font-family:Helvetica,Arial,sans-serif!important;color:#000!important;letter-spacing:0!important;text-transform:none!important;text-shadow:none!important;position:static!important}
.pdfp button{border:0!important;padding:2px!important;margin:0!important;height:auto!important;min-width:0!important;min-height:0!important;display:block;width:100%;font-size:inherit}.pdfp th,.pdfp td{height:auto!important;min-width:0!important;font-size:11px!important;padding:4px 5px!important;border:1px solid #888!important}.pdfp .nom{text-align:left!important}.pdfp .sign{height:38px!important}.pdfp small{display:block;font-size:10px}.pdfp img{max-width:none}`;
const net = t => t.replace(/[\u00a0\u202f\u2009]/g, " ").replace(/\u2212/g, "-").replace(/\u2192/g, "vers").replace(/[^\x20-\x7e\u00a1-\u00ff\u0152\u0153\u0178\u20ac\u2018\u2019\u201c\u201d\u2013\u2014\u2026\u2022\u2713]/g, "");
async function image(i) { await i.decode().catch(() => {}); const c = document.createElement("canvas"); c.width = i.naturalWidth || 1; c.height = i.naturalHeight || 1; c.getContext("2d").drawImage(i, 0, 0); return c.toDataURL("image/png"); }

export async function enPdf(feuille, titre, { unePage } = {}) {
  const P = await charger(), doc = await P.PDFDocument.create(), F = await doc.embedFont(P.StandardFonts.Helvetica), G = await doc.embedFont(P.StandardFonts.HelveticaBold);
  const css = document.createElement("style"); css.textContent = STYLE; const f = feuille; f.classList.add("pdfp"); f.style.width = "710px"; document.body.append(css, f);
  try {
    const imgs = [...f.querySelectorAll("img")], png = new Map(); for (const i of imgs) { i.loading = "eager"; try { png.set(i, await doc.embedPng(await image(i))); } catch (e) { console.error(e); } }
    // Tableau trop large : la page passe en paysage, puis tout est réduit si nécessaire.
    const M = 31; let W = 595, H = 842; if (f.scrollWidth > 720) { [W, H] = [H, W]; f.style.width = "1040px"; }
    // Une lettre tient sur une seule page : on réduit le texte jusqu'à ce que tout rentre.
    if (unePage) for (let z = 15; z > 9 && f.scrollHeight > (H - 2 * M) / .75; z -= .5) f.style.fontSize = z - .5 + "px";
    const larg = Math.max(f.scrollWidth, f.clientWidth), k = Math.min(.75, (W - 2 * M) / larg), haut = (H - 2 * M) / k, o = f.getBoundingClientRect(), R = r => ({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }), items = [], blocs = [];
    for (const e of f.querySelectorAll("th,td,.bon,.coupon")) { const r = R(e.getBoundingClientRect()); if (r.w && r.h) items.push({ ...r, t: "cadre", gris: e.tagName === "TH", tirets: e.matches(".coupon"), tete: e.closest("thead") }); }
    for (const e of f.querySelectorAll("tr,.bon,.coupon,img")) { const r = R(e.getBoundingClientRect()); if (r.h) blocs.push(r); }
    for (const [i, p] of png) { const r = R(i.getBoundingClientRect()); if (r.w && r.h) items.push({ ...r, t: "image", p, tete: i.closest("thead") }); }
    const marche = document.createTreeWalker(f, NodeFilter.SHOW_TEXT), g = document.createRange();
    for (let n; n = marche.nextNode();) { const s = getComputedStyle(n.parentElement), z = parseFloat(s.fontSize), gras = +s.fontWeight > 550; if (s.visibility === "hidden") continue;
      for (const m of n.data.matchAll(/\S+/g)) { g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const rs = [...g.getClientRects()].filter(r => r.width); if (!rs.length) continue;
        // Un mot trop long peut être coupé sur deux lignes : on le recopie lettre par lettre.
        const morceaux = rs.length === 1 ? [[m[0], rs[0]]] : [...m[0]].map((c, i, a) => { const d = m.index + a.slice(0, i).join("").length; g.setStart(n, d); g.setEnd(n, d + c.length); return [c, g.getBoundingClientRect()]; });
        for (const [mot, r] of morceaux) { const q = R(r); items.push({ ...q, t: "mot", mot: net(mot), z, gras, tete: n.parentElement.closest("thead") }); blocs.push(q); } } }
    const fin = Math.max(1, ...items.map(i => i.y + i.h)), tables = [...f.querySelectorAll("table")].filter(t => t.tHead).map(t => ({ r: R(t.getBoundingClientRect()), th: R(t.tHead.getBoundingClientRect()), tete: t.tHead }));
    for (let deb = 0, n = 0; deb < fin - 1 && n < 60; n++) {
      const t = tables.find(t => deb > t.th.y + t.th.h - 2 && deb < t.r.y + t.r.h - 2), dec = t ? t.th.h : 0; let stop = deb + haut - dec; // l'en-tête du tableau est répété en haut de page
      if (stop < fin) for (let b, tour = 0; tour < 50 && (b = blocs.find(b => b.y > deb + 1 && b.y < stop - .5 && b.y + b.h > stop + .5 && b.h < haut / 2)); tour++) stop = b.y; else stop = fin + 1;
      const page = doc.addPage([W, H]), pose = (i, y) => { const X = M + i.x * k, Y = H - M - y * k;
        if (i.t === "cadre") page.drawRectangle({ x: X, y: Y - i.h * k, width: i.w * k, height: i.h * k, borderWidth: .5, borderColor: P.rgb(.5, .5, .5), ...(i.tirets ? { borderDashArray: [4, 3] } : {}), ...(i.gris ? { color: P.rgb(.95, .95, .97) } : {}) });
        else if (i.t === "image") page.drawImage(i.p, { x: X, y: Y - i.h * k, width: i.w * k, height: i.h * k });
        else { let x = X; const z = i.z * k, b = Y - (i.h * k + z * .72) / 2; for (const s of i.mot.split(/(\u2713)/)) if (s === "\u2713") { const c = (a, b2) => ({ x: x + a * z, y: b + b2 * z }), l = { thickness: z * .12, color: P.rgb(0, 0, 0) }; page.drawLine({ start: c(.08, .32), end: c(.3, .05), ...l }); page.drawLine({ start: c(.3, .05), end: c(.75, .68), ...l }); x += z * .8; } else if (s) { const p = i.gras ? G : F; page.drawText(s, { x, y: b, size: z, font: p }); x += p.widthOfTextAtSize(s, z); } } };
      if (t) for (const i of items) if (i.tete === t.tete) pose(i, i.y - t.th.y);
      for (const i of items) if (i.y >= deb - .5 && i.y < stop - .5) pose(i, i.y - deb + dec);
      deb = stop;
    }
    const n = doc.getPageCount(); if (n > 1) doc.getPages().forEach((p, i) => p.drawText(`${i + 1} / ${n}`, { x: W - M - 20, y: 14, size: 8, font: F }));
    doc.setTitle(net(titre)); return new Blob([await doc.save()], { type: "application/pdf" });
  } finally { f.remove(); css.remove(); }
}
