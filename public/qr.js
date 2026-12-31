// QR code des bons : le dessiner à la création, le lire en caisse avec l'appareil photo. Tout se passe dans le téléphone, aucune image n'est envoyée.
const cours = {}, charger = (f, nom) => globalThis[nom] ? Promise.resolve(globalThis[nom]) : cours[nom] ||= new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "qr/" + f; s.onload = () => ok(globalThis[nom]); s.onerror = () => { delete cours[nom]; s.remove(); ko(new Error(f)); }; document.head.append(s); });
const lecteur = () => charger("jsQR.js", "jsQR");
export async function dessin(texte) { const q = (await charger("qrcode.js", "qrcode"))(0, "M"); q.addData(texte); q.make(); return q.createDataURL(8, 16); }
const toile = document.createElement("canvas"), cx = () => toile.getContext("2d", { willReadFrequently: true });
function decoder(jsQR, src, l, h, max) { const k = Math.min(1, max / Math.max(l, h)); toile.width = Math.round(l * k); toile.height = Math.round(h * k); const c = cx(); c.drawImage(src, 0, 0, toile.width, toile.height); return jsQR(c.getImageData(0, 0, toile.width, toile.height).data, toile.width, toile.height, { inversionAttempts: "dontInvert" })?.data || ""; }
// Lit une photo : plusieurs tailles, car un QR code trop grand ou trop petit dans l'image se lit mal.
export async function photo(fichier) { const jsQR = await lecteur(), u = URL.createObjectURL(fichier), i = new Image(); try { i.src = u; await i.decode(); for (const m of [800, 1400, 500]) { const t = decoder(jsQR, i, i.naturalWidth, i.naturalHeight, m); if (t) return t; } return ""; } finally { URL.revokeObjectURL(u); } }
// Lit en direct jusqu'à ce que « lu » accepte un code. L'appareil photo s'éteint dès que l'image quitte l'écran.
export async function camera(video, lu) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("pas d'appareil photo");
  const [jsQR, flux] = await Promise.all([lecteur(), navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } })]);
  const stop = () => { flux.getTracks().forEach(t => t.stop()); video.srcObject = null; }; if (!video.isConnected) return stop();
  video.muted = true; video.setAttribute("playsinline", ""); video.srcObject = flux; try { await video.play(); } catch (e) { stop(); throw e; }
  const tour = () => { if (!video.isConnected) return stop(); const t = video.videoWidth ? decoder(jsQR, video, video.videoWidth, video.videoHeight, 720) : ""; if (t && lu(t)) return stop(); setTimeout(tour, 120); }; tour();
}
