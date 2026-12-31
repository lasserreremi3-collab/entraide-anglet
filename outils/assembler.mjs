// Assemble le site : node outils/assembler.mjs site|demo dossier
import { cp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
const [, , mode, sortie] = process.argv, R = new URL("../", import.meta.url).pathname; if (!["site", "demo"].includes(mode) || !sortie) throw new Error("Usage : assembler.mjs site|demo dossier");
await rm(sortie, { recursive: true, force: true }); await mkdir(sortie, { recursive: true }); await cp(R + "public", sortie, { recursive: true });
await mkdir(sortie + "/qr", { recursive: true }); for (const f of ["jsqr/dist/jsQR.js", "qrcode-generator/dist/qrcode.js"]) await cp(R + "node_modules/" + f, sortie + "/qr/" + f.split("/").pop());
if (mode === "site") {
  await mkdir(sortie + "/lib", { recursive: true }); await cp(R + "node_modules/pdf-lib/dist/pdf-lib.min.js", sortie + "/lib/pdf-lib.min.js");
  for (const m of ["app", "auth", "firestore", "messaging"]) await writeFile(`${sortie}/lib/firebase-${m}.js`, (await readFile(`${R}node_modules/firebase/firebase-${m}.js`, "utf8")).replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\//g, "./").replace(/\/\/# sourceMappingURL=.*$/m, ""));
  const fb = JSON.parse(await readFile(R + "outils/firebase.json", "utf8")), c = process.env.FIREBASE_CONFIG || JSON.stringify(fb.config); // valeurs publiques par nature
  let cfg = null;
  if (c) { try { cfg = JSON.parse(c); } catch (e) { const o = {}; for (const [, k, v] of c.matchAll(/["']?(\w+)["']?\s*:\s*["']([^"']+)["']/g)) o[k] = v; cfg = o; } if (!cfg.apiKey || !cfg.projectId) throw new Error("FIREBASE_CONFIG incomplète"); }
  await writeFile(sortie + "/config.js", `export const config = ${JSON.stringify(cfg)};\nexport const cleVapid = ${JSON.stringify((process.env.CLE_VAPID || fb.vapid || "").trim())};\n`);
} else {
  for (const f of ["pont.js", "config.js", "sw.js", "manifest.webmanifest", "carte.html"]) await rm(`${sortie}/${f}`, { force: true }); for (const f of ["lib", "modeles", "pdf.js"]) await rm(`${sortie}/${f}`, { recursive: true, force: true });
  await cp(R + "demo", sortie, { recursive: true }); const h = await readFile(sortie + "/index.html", "utf8");
  await writeFile(sortie + "/index.html", h.replace("pont.js", "demo.js").replace('<link rel="manifest" href="manifest.webmanifest">', ""));
}
