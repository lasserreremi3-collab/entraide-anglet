// Dépose un dossier sur l'hébergement gratuit de Firebase : node outils/hebergement.mjs dossier. Le journal est public : aucun détail du compte n'y est écrit.
import { cert } from "firebase-admin/app"; import { readdir, readFile } from "node:fs/promises"; import { gzipSync } from "node:zlib"; import { createHash } from "node:crypto";
const API = "https://firebasehosting.googleapis.com/v1beta1/";
try {
  const compte = JSON.parse(process.env.COMPTE_SERVICE), jeton = (await cert(compte).getAccessToken()).access_token, site = "sites/" + compte.project_id;
  const appel = async (quoi, url, methode, corps, brut) => {
    const r = await fetch(url.startsWith("https:") ? url : API + url, { method: methode, headers: { Authorization: "Bearer " + jeton, "Content-Type": brut ? "application/octet-stream" : "application/json" }, body: brut ? corps : JSON.stringify(corps || {}) });
    if (!r.ok) { let c = ""; try { c = (await r.json()).error.status || ""; } catch (e) {} throw { code: `${quoi}, ${r.status} ${c}` }; } return brut ? null : r.json();
  };
  const dossier = process.argv[2], files = {}, contenu = {};
  for (const f of await readdir(dossier, { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue; const p = `${f.parentPath}/${f.name}`, z = gzipSync(await readFile(p), { level: 9 }), h = createHash("sha256").update(z).digest("hex"); files["/" + p.slice(dossier.replace(/\/$/, "").length + 1)] = h; contenu[h] = z;
  }
  // « no-cache » : le navigateur vérifie à chaque ouverture s'il a la dernière version.
  const v = (await appel("création", site + "/versions", "POST", { config: { headers: [{ glob: "**", headers: { "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin" } }] } })).name;
  const p = await appel("liste des fichiers", v + ":populateFiles", "POST", { files }), manque = p.uploadRequiredHashes || [];
  for (const h of manque) await appel("envoi d'un fichier", p.uploadUrl + "/" + h, "POST", contenu[h], true);
  await appel("validation", v + "?updateMask=status", "PATCH", { status: "FINALIZED" });
  await appel("mise en ligne", `${site}/releases?versionName=${v}`, "POST");
  const net = await fetch(`https://${compte.project_id}.web.app/`), page = await net.text(); if (!net.ok || !page.includes("app.js")) throw { code: "page d'accueil, " + net.status };
  for (const f of ["/app.js", "/config.js", "/sw.js", "/lib/firebase-app.js", "/modeles/cerfa-11580.pdf", "/carte.html"]) { const r = await fetch(`https://${compte.project_id}.web.app${f}`); if (!r.ok) throw { code: `${f}, ${r.status}` }; }
  console.log(`En ligne : ${Object.keys(files).length} fichiers, dont ${manque.length} nouveaux.`);
} catch (e) { console.error("Échec : " + (e?.code || e?.name || "erreur")); process.exit(1); }
