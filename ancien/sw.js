// Remplace l'ancien service de l'appli : il s'efface, puis les pages ouvertes vont à la nouvelle adresse.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => { for (const c of await caches.keys()) if (c.startsWith("entraide")) await caches.delete(c); await self.registration.unregister(); for (const w of await self.clients.matchAll({ type: "window" })) w.navigate(w.url); })()));
