// Notifications de l'Entraide et message hors connexion.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
const ici = f => new URL(f, self.registration.scope).href;
const horsLigne = () => new Response('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Entraide</title><body style="font:18px system-ui;padding:48px 20px;text-align:center;color:#2b2560"><h1>Pas de connexion</h1><p>L\'appli a besoin d\'Internet. Réessayez dans un instant.</p><button onclick="location.reload()" style="font:inherit;padding:12px 22px;border:0;border-radius:12px;background:#b80f66;color:#fff">Réessayer</button></body></html>', { headers: { "Content-Type": "text/html; charset=utf-8" } });
// Sur un appareil de caisse, l'appli elle-même est gardée : elle s'ouvre sans réseau. En ligne, on prend toujours la dernière version.
const RESERVE = "entraide-caisse", FICHIERS = ["./", "style.css", "app.js", "caisse.js", "carnet.js", "frais.js", "aides.js", "carte.js", "convocations.js", "logique.js", "qr.js", "qr/jsQR.js", "qr/qrcode.js", "pont.js", "config.js", "logo.png", "icon-192.png", "lib/firebase-app.js", "lib/firebase-auth.js", "lib/firebase-firestore.js", "lib/firebase-messaging.js"];
self.addEventListener("message", e => { if (e.data?.garder) e.waitUntil(caches.open(RESERVE).then(c => c.addAll(FICHIERS.map(ici)))); });
self.addEventListener("fetch", e => {
  const r = e.request, nav = r.mode === "navigate"; if (r.method !== "GET" || !r.url.startsWith(self.registration.scope) || r.url.startsWith(ici("carte.html"))) return; const cle = nav ? ici("./") : r.url.split("?")[0];
  e.respondWith((async () => { const c = await caches.has(RESERVE) ? await caches.open(RESERVE) : null, vieux = c && await c.match(cle);
    const net = fetch(r).then(x => { if (vieux && x.ok) c.put(cle, x.clone()); return x; }); if (!vieux) return net.catch(x => { if (nav) return horsLigne(); throw x; });
    return Promise.race([net.catch(() => vieux), new Promise(ok => setTimeout(() => ok(vieux), 5000))]); })());
});
self.addEventListener("push", e => {
  let d = {}; try { const p = e.data.json(); d = { ...(p.notification || {}), ...(p.data || {}) }; } catch (x) {}
  // icon : logo en couleur. badge : silhouette blanche sur fond transparent, la seule forme qu'Android accepte dans la barre du haut (sinon il met le logo de Chrome).
  e.waitUntil(self.registration.showNotification(d.title || "Entraide Anglet", { body: d.body || "", icon: ici("icon-192.png"), badge: ici("badge-96.png"), tag: d.tag || undefined, renotify: !!d.tag, lang: "fr", vibrate: [200, 100, 200], data: { hash: d.hash || "accueil" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close(); const hash = String(e.notification.data?.hash || "accueil").replace(/[^\w-]/g, "");
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => { for (const c of l) if (c.url.startsWith(self.registration.scope)) { c.postMessage({ hash }); return c.focus(); } return self.clients.openWindow(ici("#" + hash)); }));
});
