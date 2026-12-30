/* Fassung 1 „Mauersturm“: Bühne (Burgmauer bei Abendlicht), Drehbuch, Zurufe, HUD-Daten. Alles gestellt, nichts gerechnet.
   Welt: Mauer x 0..14 m, Tiefe y -3..0 (Vorderseite y = 0), Höhe z 0..12; Wehrgang oben, Rundturm links, Lager davor. */
"use strict";
(function () {
  const K = window.Kern, { P, sm, klemm, lerp, hash, kf, de, leinwand } = K;
  const HEIM = "#F2A03D", GAST = "#45B0C9", FARBE = [HEIM, GAST];
  const NAME = { impulse: "Impulse", knoedelsohn: "Knoedelsohn", cyra: "Cyra", "black-death": "Black Death", "ser-camelot": "Ser Camelot", "tollim-ks": "Tollim KS",
    nemenlirea: "Nemenlirea", robotnik: "Robotnik", ashanti: "Ashanti", teravolt: "Teravolt", katniss: "Katniss", vigil: "Vigil" };
  const S = "../sprites/arena/";
  const BILDER = {
    stein: S + "tdm/stein_oben.png", wiese: S + "boden_wiese.png", erde: S + "boden_erde.png", pflaster: S + "boden_pflaster.png",
    zelt: S + "vielfalt/viel-zelt.png", feuer: S + "vielfalt/viel-lagerfeuer.png", faesser: S + "vielfalt/viel-faesser.png", kisten: S + "vielfalt/viel-kisten.png",
    standarte: S + "takeshi-hof/hof_standarte.png", galerie: S + "takeshi-hof/hof_galerie.png", bank: S + "takeshi-iso/bank.png", fackel: S + "takeshi-hof/hof_fackel.png",
    volk_a: S + "tdm/publikum_sitz_a.png", volk_b: S + "tdm/publikum_sitz_b.png", jubel: S + "tdm/publikum_jubel_a.png",
    glocke: S + "climbing/canyon_glocke.png", bloecke: S + "climbing/canyon_bloecke.png", fass: S + "falle_fass.png",
    b1: S + "baum_1.png", b2: S + "baum_2.png", b3: S + "baum_3.png", karte: "../sprites/dirty-sport/karte-rot.png",
  };
  const FIGUREN = Object.keys(NAME).concat("__schiri");

  /* ================= Statische Welt ================= */
  const OX = 1000, OY = 800, WB = 2300, HB = 1500;            // Versatz und Größe der vorgerenderten Ebenen (Weltpixel)
  let karte, hinten, zinnen, texStein, texWand, texDach, holz, steinKlein, stein1, standH, standG;

  function pixel(c, f) { const g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) if (a[i + 3]) f(a, i); g.putImageData(d, 0, 0); return c; }
  function kopie(img, w, h) { const c = leinwand(w || img.width, h || img.height), g = c.getContext("2d"); g.imageSmoothingEnabled = !!w; g.drawImage(img, 0, 0, c.width, c.height); return c; }
  function texturen() {
    // eine Steinfamilie: stein_oben ohne Blutflecken, warm getönt, halbe Größe (Ziegel etwa 0,9 x 0,55 m)
    const roh = kopie(K.bild("stein")), g = roh.getContext("2d"), d = g.getImageData(0, 0, 256, 256), a = d.data, q = new Uint8ClampedArray(a);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4; if (q[i] > q[i + 1] * 1.3 + 6) { for (const dx of [128, 64, 192, 96, 160, 32]) { const j = (y * 256 + ((x + dx) % 256)) * 4; if (!(q[j] > q[j + 1] * 1.3 + 6)) { a[i] = q[j]; a[i + 1] = q[j + 1]; a[i + 2] = q[j + 2]; break; } } }
    }
    g.putImageData(d, 0, 0);
    texStein = pixel(kopie(roh, 128, 128), (a, i) => { const l = (a[i] + a[i + 1] + a[i + 2]) / 3; a[i] = klemm(l * 1.16 + (a[i] - l) + 14, 0, 255); a[i + 1] = klemm(l * 1.07 + (a[i + 1] - l) + 8, 0, 255); a[i + 2] = klemm(l * 0.98 + (a[i + 2] - l) + 8, 0, 255); });
    // große Wandfläche: Stein plus Flecken, Wasserläufe, Moos, Ausbesserungen
    texWand = leinwand(14 * 28, 12 * 28); const w = texWand.getContext("2d"); w.fillStyle = w.createPattern(texStein, "repeat"); w.fillRect(0, 0, texWand.width, texWand.height);
    for (let i = 0; i < 90; i++) { const x = hash(i, 1, 5) * 392, y = hash(i, 2, 5) * 336, r = 8 + hash(i, 3, 5) * 34, hell = hash(i, 4, 5) > 0.6; K.glut(w, x, y, r, r * 0.7, hell ? "255,214,160" : "20,14,30", hell ? 0.16 : 0.26); }
    for (let i = 0; i < 26; i++) { const x = Math.floor(hash(i, 1, 8) * 392), y = hash(i, 2, 8) > 0.5 ? 0 : Math.floor(hash(i, 3, 8) * 200), l = 20 + hash(i, 4, 8) * 80; const gr = w.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, "rgba(16,12,22,.34)"); gr.addColorStop(1, "rgba(16,12,22,0)"); w.fillStyle = gr; w.fillRect(x, y, 2 + Math.floor(hash(i, 5, 8) * 5), l); }
    for (let i = 0; i < 2600; i++) { const n = Math.floor(i / 130), cx = hash(n, 1, 9) * 392, cy = n < 11 ? 336 - hash(n, 2, 9) * 30 : hash(n, 2, 9) * 336, x = cx + (hash(i, 3, 9) - 0.5) * 30, y = cy + (hash(i, 4, 9) - 0.5) * (hash(i, 6, 9) * 16); w.fillStyle = ["#46602f", "#5c7636", "#384d2a", "#6d8540"][Math.floor(hash(i, 5, 9) * 4)]; w.fillRect(Math.floor(x), Math.floor(y), 2, 2); }
    for (let i = 0; i < 16; i++) { let x = hash(i, 1, 11) * 392, y = hash(i, 2, 11) * 330; for (let j = 0; j < 14; j++) { w.fillStyle = "rgba(14,8,12,.65)"; w.fillRect(Math.floor(x), Math.floor(y), 1, 2); y += 1.6; x += (hash(i, j, 12) - 0.5) * 4; } }
    // Holzbohlen
    holz = leinwand(64, 64); const h = holz.getContext("2d");
    for (let y = 0; y < 64; y += 8) { h.fillStyle = ["#7a4f30", "#6d452a", "#855836", "#73492c"][(y / 8) % 4]; h.fillRect(0, y, 64, 8); h.fillStyle = "#3a2316"; h.fillRect(0, y + 7, 64, 1); h.fillStyle = "#9a6d45"; h.fillRect(0, y, 64, 1); h.fillRect(((y * 7) % 64), y, 1, 8); for (let i = 0; i < 9; i++) { h.fillStyle = "rgba(40,22,12,.55)"; h.fillRect(Math.floor(hash(i, y, 3) * 60), y + 2 + Math.floor(hash(i, y, 4) * 4), 3 + Math.floor(hash(i, y, 5) * 6), 1); } }
    // Wurfstein aus den Felsblöcken, entfärbt
    stein1 = leinwand(17, 15); const s = stein1.getContext("2d"); s.imageSmoothingEnabled = true; s.drawImage(K.bild("bloecke"), 28, 0, 36, 33, 0, 0, 17, 15);
    pixel(stein1, (a, i) => { a[i + 3] = a[i + 3] > 110 ? 255 : 0; const l = (a[i] + a[i + 1] + a[i + 2]) / 3; a[i] = l * 0.98; a[i + 1] = l * 0.92; a[i + 2] = l * 0.95; });
    // Standarten in Teamfarbe (rotes Tuch umfärben)
    const um = (r, g2, b) => pixel(kopie(K.bild("standarte")), (a, i) => { if (a[i] > a[i + 1] * 1.7 && a[i] > a[i + 2] * 1.4) { const l = a[i] / 150; a[i] = klemm(r * l, 0, 255); a[i + 1] = klemm(g2 * l, 0, 255); a[i + 2] = klemm(b * l, 0, 255); } });
    standH = um(214, 126, 36); standG = um(44, 138, 170);
    { const k = kopie(K.bild("karte")), d = k.getContext("2d").getImageData(0, 0, k.width, k.height).data; let x0 = k.width, y0 = k.height, x1 = 0, y1 = 0;
      for (let y = 0; y < k.height; y++) for (let x = 0; x < k.width; x++) if (d[(y * k.width + x) * 4 + 3] > 120) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      karte = leinwand(x1 - x0 + 1, y1 - y0 + 1); karte.getContext("2d").drawImage(k, -x0, -y0); }
  }

  function boden() {
    const s = 24, x0 = -34, y0 = -34, c = leinwand(78 * s, 72 * s), g = c.getContext("2d"), X = (x) => (x - x0) * s, Y = (y) => (y - y0) * s;
    const muster = (img, f) => { const t = kopie(img); pixel(t, f); return t; };
    const gras = muster(K.bild("wiese"), (a, i) => { a[i] = a[i] * 0.55 + 30; a[i + 1] = a[i + 1] * 0.45 + 34; a[i + 2] = a[i + 2] * 0.6 + 22; });
    const erde = muster(K.bild("erde"), (a, i) => { a[i] *= 0.82; a[i + 1] *= 0.8; a[i + 2] *= 0.82; });
    const pfl = muster(K.bild("pflaster"), (a, i) => { a[i] = a[i] * 0.55 + 14; a[i + 1] = a[i + 1] * 0.52 + 12; a[i + 2] = a[i + 2] * 0.55 + 18; });
    for (let ty = 0; ty < c.height; ty += 32) for (let tx = 0; tx < c.width; tx += 32) { g.save(); g.translate(tx + 16, ty + 16); g.rotate(Math.floor(hash(tx, ty, 1) * 4) * Math.PI / 2); g.drawImage(gras, -16, -16); g.restore(); }
    for (let i = 0; i < 520; i++) K.glut(g, hash(i, 1, 21) * c.width, hash(i, 2, 21) * c.height, 20 + hash(i, 3, 21) * 70, 20 + hash(i, 4, 21) * 40, hash(i, 5, 21) > 0.55 ? "170,160,60" : "14,28,22", 0.3);
    /* unregelmäßige Flecken: viele versetzte Kreise, als Schablone für eine Textur */
    const fleck = (tex, teile, saum) => {
      const m = leinwand(c.width, c.height), q = m.getContext("2d");
      teile.forEach(([cx, cy, rx, ry], n) => { for (let i = 0; i < 110; i++) { const w = hash(i, n, 31) * 6.29, r = Math.sqrt(hash(i, n, 32)), px = X(cx + Math.cos(w) * r * rx), py = Y(cy + Math.sin(w) * r * ry); q.beginPath(); q.arc(px, py, 5 + hash(i, n, 33) * 12, 0, 7); q.fill(); }
        for (let i = 0; i < 180; i++) { const w = hash(i, n, 34) * 6.29, r = 0.9 + hash(i, n, 35) * 0.42; q.fillRect(X(cx + Math.cos(w) * r * rx), Y(cy + Math.sin(w) * r * ry), 3, 3); } });
      if (saum) { const sm2 = leinwand(c.width, c.height), v = sm2.getContext("2d"); v.drawImage(m, 0, 0); v.globalCompositeOperation = "source-in"; v.fillStyle = saum; v.fillRect(0, 0, c.width, c.height); g.drawImage(sm2, 2, 2); g.drawImage(sm2, -2, -1); }
      q.globalCompositeOperation = "source-in"; q.fillStyle = q.createPattern(tex, "repeat"); q.fillRect(0, 0, c.width, c.height); g.drawImage(m, 0, 0);
    };
    fleck(erde, [[2, 1.4, 3.4, 1.6], [6.5, 1.2, 4, 1.7], [11, 1.5, 3.6, 1.8], [14, 0.5, 2.2, 2], [4.5, 7, 2.6, 2], [-1, 5, 2.8, 1.8], [14.5, 3.6, 2.6, 1.8], [-4, 2.5, 2, 1.6]], "rgba(36,36,18,.55)");
    fleck(pfl, [[7.2, 2.6, 1.1, 1.0], [6.6, 4.2, 1.0, 1.0], [6.0, 5.6, 0.9, 0.9], [7.6, 8.6, 1.1, 1.1], [8.4, 10.4, 1.0, 1.1], [9.4, 12.4, 1.1, 1.2], [10.4, 14.4, 1.2, 1.3], [11.6, 16.8, 1.4, 1.5]], "rgba(30,26,22,.6)");
    for (let i = 0; i < 2600; i++) { const x = hash(i, 1, 41) * c.width, y = hash(i, 2, 41) * c.height, art = hash(i, 3, 41); g.fillStyle = art < 0.6 ? "#3c5a2c" : art < 0.9 ? "#6f8236" : art < 0.95 ? "#c9b45a" : "#b9b2a0"; g.fillRect(Math.floor(x), Math.floor(y), art < 0.9 ? 1 : 2, art < 0.9 ? 3 : 2); }
    // Schlagschatten am Mauerfuß und unter dem Turm
    const gr = g.createLinearGradient(0, Y(0.5), 0, Y(2.6)); gr.addColorStop(0, "rgba(12,10,28,.6)"); gr.addColorStop(1, "rgba(12,10,28,0)"); g.fillStyle = gr; g.fillRect(X(-1), Y(0), 15.4 * s, 3 * s);
    const gr2 = g.createLinearGradient(X(14), 0, X(17), 0); gr2.addColorStop(0, "rgba(12,10,28,.55)"); gr2.addColorStop(1, "rgba(12,10,28,0)"); g.fillStyle = gr2; g.fillRect(X(14), Y(-3), 3 * s, 3.6 * s);
    return { c, s, x0, y0 };
  }

  function himmel(g) {
    const HOR = -150;
    const gr = g.createLinearGradient(0, -640, 0, HOR); gr.addColorStop(0, "#171a3a"); gr.addColorStop(0.42, "#3c3364"); gr.addColorStop(0.68, "#8c4a68"); gr.addColorStop(0.86, "#d8775a"); gr.addColorStop(1, "#f4bd76"); g.fillStyle = gr; g.fillRect(-OX, -OY, WB, HOR + OY + 60);
    K.glut(g, 330, HOR - 46, 210, 120, "255,214,140", 0.75); g.fillStyle = "#ffe3a8"; g.beginPath(); g.arc(330, HOR - 58, 17, 0, 7); g.fill();
    for (let i = 0; i < 90; i++) { g.fillStyle = "rgba(255,240,220," + (0.25 + hash(i, 3, 51) * 0.5) + ")"; g.fillRect(Math.floor(hash(i, 1, 51) * WB - OX), Math.floor(-640 + hash(i, 2, 51) * 190), 1, 1); }
    for (let i = 0; i < 17; i++) { const cx = hash(i, 1, 52) * 1500 - 750, cy = -470 + hash(i, 2, 52) * 250, l = 50 + hash(i, 3, 52) * 130; g.fillStyle = cy > -300 ? "rgba(255,170,130,.5)" : "rgba(116,86,140,.55)"; for (let j = 0; j < 5; j++) g.fillRect(Math.floor(cx + hash(i, j, 53) * 30 - j * 5), Math.floor(cy + j * 3), Math.floor(l * (1 - Math.abs(j - 2) * 0.22)), 3); }
    const hang = (basis, hoehe, farbe, saat, welle) => { g.fillStyle = farbe; for (let x = -OX; x < WB - OX; x += 3) { const y = basis - hoehe * (0.5 + 0.32 * Math.sin(x / welle + saat) + 0.18 * Math.sin(x / (welle * 0.37) + saat * 2.1)) - hash(Math.floor(x / 9), saat, 3) * 3; g.fillRect(x, Math.floor(y), 3, HOR + 90 - y); } };
    hang(HOR - 12, 100, "#6a4068", 2, 190); hang(HOR + 2, 70, "#4c3355", 5, 120); hang(HOR + 16, 40, "#33304a", 9, 80);
    return HOR;
  }
  function baum(g, key, x, y, f, dunkel) { const im = K.bild(key), p = P(x, y, 0); g.save(); K.glut(g, p[0], p[1], 16 * f, 7 * f, "10,8,20", 0.45); if (dunkel) g.filter = "brightness(" + dunkel + ") saturate(.8)"; g.drawImage(im, Math.round(p[0] - im.width * f / 2), Math.round(p[1] - im.height * f + 3), Math.round(im.width * f), Math.round(im.height * f)); g.restore(); }

  /* Zinne: kleiner Quader */
  const zinne = (g, x0, x1, y0, y1, z0, z1) => K.quader(g, x0, x1, y0, y1, z0, z1, texStein, { oben: "rgba(255,224,170,.45)" });

  const LOCH = [[11.25, 5.2], [11.6, 4.75], [12.35, 4.9], [12.75, 5.5], [12.55, 6.0], [12.85, 6.5], [12.2, 6.95], [11.8, 6.6], [11.3, 6.8], [11.05, 5.9]];
  function mauer(g) {
    // Körper: Vorderseite (hell), Stirnseite rechts (dunkel), Wehrgang oben
    K.flaeche(g, texWand, [0, 0, 12], [1, 0, 0], [0, 0, -1], 14, 12, { s: 28, mal: (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(255,176,100,.20)"); gr.addColorStop(0.45, "rgba(255,160,110,.05)"); gr.addColorStop(1, "rgba(20,16,50,.34)"); c.fillStyle = gr; c.fillRect(0, 0, w, h); const gl = c.createLinearGradient(0, 0, w, 0); gl.addColorStop(0, "rgba(20,14,44,.18)"); gl.addColorStop(0.35, "rgba(20,14,44,0)"); gl.addColorStop(1, "rgba(255,190,120,.10)"); c.fillStyle = gl; c.fillRect(0, 0, w, h); } });
    K.flaeche(g, texStein, [14, 0, 12], [0, -1, 0], [0, 0, -1], 3, 12, { s: 28, farbe: "rgba(16,12,42,.56)" });
    K.flaeche(g, texStein, [0, -3, 12], [1, 0, 0], [0, 1, 0], 14, 3, { s: 28, farbe: "rgba(255,206,150,.22)", mal: (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h * 0.4); gr.addColorStop(0, "rgba(16,10,30,.55)"); gr.addColorStop(1, "rgba(16,10,30,0)"); c.fillStyle = gr; c.fillRect(0, 0, w, h); } });
    K.vieleck(g, [[14, 0, 0], [14, 0, 12]], null, "rgba(255,214,160,.55)", 2);
    // hintere Zinnen
    K.quader(g, 0, 14, -3, -2.7, 12, 12.45, texStein, {});
    for (let x = 0.2; x < 13.6; x += 1.5) zinne(g, x, x + 0.8, -3, -2.7, 12.45, 13.0);
    // Gesims unter dem Wehrgang
    K.flaeche(g, null, [0, 0, 11.55], [1, 0, 0], [0, 0, -1], 14, 0.35, { farbe: "rgba(14,10,30,.45)" });
    for (let x = 0.4; x < 13.8; x += 0.95) K.quader(g, x, x + 0.34, 0, 0.3, 11.5, 11.85, texStein, {});
    K.quader(g, 0, 14.12, 0, 0.34, 11.85, 12.05, texStein, {});
    // eingestürztes Loch
    const lp = LOCH.map(([x, z]) => [x, 0, z]);
    K.vieleck(g, lp, "#140d14", "#0a060a", 2);
    g.save(); K.vieleck(g, lp, null); g.clip(); K.vieleck(g, LOCH.map(([x, z]) => [x, -0.55, z]), "#05030a"); K.vieleck(g, [[11, -0.55, 4.9], [13, -0.55, 4.9], [13, 0, 4.9], [11, 0, 4.9]], "rgba(120,96,80,.6)"); g.restore();
    LOCH.forEach(([x, z], i) => { if (i % 2 === 0 || z < 5.4) zinne(g, x - 0.26, x + 0.12, 0, 0.14 + hash(i, 1, 61) * 0.18, z - 0.24, z + 0.03); });
    // Fenster (Schießscharten)
    for (const [x, z] of [[3.1, 6.1], [9.6, 2.3], [2.4, 9.4], [13.0, 10.1]]) { K.vieleck(g, [[x, 0, z], [x + 0.28, 0, z], [x + 0.28, 0, z + 1.0], [x + 0.14, 0, z + 1.2], [x, 0, z + 1.0]], "#120b12", "#d9b98a", 1); zinne(g, x - 0.12, x + 0.4, 0, 0.16, z - 0.2, z); }
    // Griffe: vorstehende Steinnasen entlang der Routen
    for (let i = 0; i < 190; i++) { const x = 2.7 + hash(i, 1, 62) * 9.9, z = 1.4 + hash(i, 2, 62) * 9.8, p = P(x, 0.06, z); g.fillStyle = "rgba(10,6,16,.6)"; g.fillRect(p[0] | 0, (p[1] | 0) + 2, 5, 2); g.fillStyle = hash(i, 3, 62) > 0.5 ? "#c9b49a" : "#a8977f"; g.fillRect(p[0] | 0, p[1] | 0, 5, 2); g.fillStyle = "#ecdcb8"; g.fillRect(p[0] | 0, p[1] | 0, 3, 1); }
    // Sockel (geböscht)
    K.flaeche(g, texStein, [0, 0, 1.3], [1, 0, 0], [0, 0.5, -0.867], 14, 1.5, { s: 28, ox: 11, oy: 40, farbe: "rgba(255,200,140,.16)" });
    K.vieleck(g, [[14, 0, 1.3], [14, 0.75, 0], [14, 0, 0]], "#2a2230", "#140e18", 1);
    K.vieleck(g, [[0, 0, 1.3], [14, 0, 1.3]], null, "rgba(255,226,170,.6)", 2); K.vieleck(g, [[0, 0.75, 0], [14, 0.75, 0]], null, "rgba(12,8,16,.8)", 2);
    // Strebepfeiler
    const pfeiler = (x0, x1, tief, hoch) => {
      K.vieleck(g, [[x1, 0, 0], [x1 + 0.35, 0, 0], [x1 + 0.35, 0, hoch - 0.4], [x1, 0, hoch + 0.7]], "rgba(10,6,22,.38)");
      K.quader(g, x0 - 0.12, x1 + 0.12, 0, tief + 0.14, 0, 1.0, texStein, {});
      K.quader(g, x0, x1, 0, tief, 1.0, hoch, texStein, {});
      K.flaeche(g, texStein, [x0, 0, hoch + 0.9], [1, 0, 0], [0, tief / Math.hypot(tief, 0.9), -0.9 / Math.hypot(tief, 0.9)], x1 - x0, Math.hypot(tief, 0.9), { s: 28, farbe: "rgba(255,224,170,.42)" });
      K.vieleck(g, [[x1, 0, hoch + 0.9], [x1, tief, hoch], [x1, 0, hoch]], "#3a3040", "#140e18", 1);
    };
    pfeiler(1.55, 2.35, 0.7, 5.6); pfeiler(13.0, 14.05, 0.85, 8.6);
    // Haken
    for (const x of [3.6, 6.0, 8.4, 10.0]) for (const z of [3.2, 5.2, 7.2, 9.2]) { const p = P(x, 0.04, z); g.fillStyle = "#14121a"; g.fillRect(p[0] - 2, p[1] - 2, 5, 5); g.fillStyle = "#d7dde6"; g.fillRect(p[0] - 1, p[1] - 1, 2, 2); g.fillRect(p[0], p[1] + 3, 1, 3); }
  }

  function turm(g) {
    const cx = -1.3, cy = -1.1, r = 1.9, z = 14.2, c = P(cx, cy, 0), rx = r * K.KX * Math.SQRT2;
    K.glut(g, c[0] + 8, c[1] + 6, rx * 1.5, rx * 0.8, "10,8,24", 0.55);
    K.zylinder(g, cx, cy, r + 0.22, 0, 1.1, texStein); K.zylinder(g, cx, cy, r, 1.0, z, texStein); K.zylinder(g, cx, cy, r + 0.22, z - 0.7, z, texStein);
    for (const [w, hz] of [[0.35, 4.2], [-0.2, 7.6], [0.45, 10.8]]) { const x = c[0] + Math.sin(w) * rx, y = c[1] + Math.cos(w) * rx / 2 - hz * K.PPM; g.fillStyle = "#d9b98a"; g.fillRect(x - 4, y - 21, 8, 24); g.fillStyle = "#130c14"; g.fillRect(x - 2, y - 19, 5, 20); g.fillStyle = "#ffb45c"; g.fillRect(x - 1, y - 12, 2, 6); }
    const top = c[1] - z * K.PPM, R = (r + 0.22) * K.KX * Math.SQRT2;
    g.fillStyle = "#a89880"; g.beginPath(); g.ellipse(c[0], top, R, R / 2, 0, 0, 7); g.fill();
    g.fillStyle = "rgba(40,28,40,.45)"; g.beginPath(); g.ellipse(c[0], top, R - 7, R / 2 - 4, 0, 0, 7); g.fill();
  }
  /* Zinnenkranz des Turms, halb = 0 hinten, 1 vorn */
  function kranz(g, halb) {
    const c = P(-1.3, -1.1, 14.2), R = 2.12 * K.KX * Math.SQRT2;
    for (let i = 0; i < 12; i++) { const w = i / 12 * 6.2832 + 0.26, vorn = Math.sin(w) > 0; if (vorn !== !!halb) continue; const x = c[0] + Math.cos(w) * (R - 5), y = c[1] + Math.sin(w) * (R / 2 - 3), licht = Math.cos(w - 2.3);
      const h = halb ? 11 : 15, br = 11; g.fillStyle = licht > 0.3 ? "#a39079" : licht > -0.4 ? "#7d6c62" : "#564a52"; g.fillRect(x - br / 2, y - h, br, h); g.fillStyle = "#d8c3a0"; g.fillRect(x - br / 2, y - h - 3, br, 3); g.fillStyle = "#231a24"; g.fillRect(x - br / 2, y - h, 1, h); g.fillRect(x + br / 2 - 1, y - h, 1, h); }
  }

  function bereit() {
    texturen();
    hinten = leinwand(WB, HB); const g = hinten.getContext("2d"); g.translate(OX, OY);
    const HOR = himmel(g), bo = boden();
    g.save(); g.beginPath(); g.rect(-OX, HOR, WB, HB); g.clip(); const o = P(bo.x0, bo.y0, 0); g.save(); g.transform(K.KX / bo.s, K.KX / 2 / bo.s, -K.KX / bo.s, K.KX / 2 / bo.s, o[0], o[1]); g.drawImage(bo.c, 0, 0); g.restore();
    // Abendlicht und Dunst zum Horizont
    const gr = g.createLinearGradient(0, HOR, 0, HOR + 170); gr.addColorStop(0, "rgba(120,74,110,.92)"); gr.addColorStop(1, "rgba(120,74,110,0)"); g.fillStyle = gr; g.fillRect(-OX, HOR, WB, 170);
    g.fillStyle = "rgba(255,150,80,.07)"; g.fillRect(-OX, HOR, WB, HB); g.restore();
    // Waldsaum am Horizont
    for (let i = 0; i < 240; i++) { const x = hash(i, 1, 71) * 1900 - 950, y = HOR + 4 + hash(i, 2, 71) * 26 - 10, im = K.bild(["b1", "b2", "b3"][i % 3]), f = 0.55 + hash(i, 3, 71) * 0.4; g.filter = "brightness(.42) saturate(.6)"; g.drawImage(im, x, y - im.height * f, im.width * f, im.height * f); g.filter = "none"; }
    // Bäume hinter der Mauer und an den Seiten
    const B = [[-8, -6], [-10, -2], [-11.5, 3], [-6, -9], [3, -13], [8, -12], [12, -10], [16.5, -9], [18, -5], [20, -1], [21, 3], [-13, 7], [-9, -4], [15, -12], [19, -8], [-3, -12], [23, 0], [-14, 1], [22, 7]];
    B.sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach(([x, y], i) => baum(g, ["b1", "b2", "b3"][i % 3], x, y, 1.5 + hash(i, 1, 72) * 0.8, 0.78));
    mauer(g); turm(g);
    // vordere Zinnen als eigene Ebene (die Werfer stehen dahinter)
    zinnen = leinwand(WB, HB); const z = zinnen.getContext("2d"); z.translate(OX, OY);
    K.quader(z, 0, 14, -0.34, 0.02, 12, 12.32, texStein, {});
    for (let x = 0.55; x < 13.5; x += 1.9) zinne(z, x, x + 0.72, -0.34, 0.02, 12.32, 12.98);
  }

  /* ================= Drehbuch ================= */
  const ROT_U = 12.4;
  const INTRO = 4, TAUSCH = 2.6, DAUER_D = [21, 21, 21, 22], ENDE = 6.5;
  const START = []; { let t = INTRO; for (let i = 0; i < 4; i++) { START.push(t); t += DAUER_D[i] + (i < 3 ? TAUSCH : 0); } }
  const GESAMT = START[3] + DAUER_D[3] + ENDE;

  /* Ein Durchgang: Kletterer [slug, x-Stützen, z-Stützen, kraft-Stützen], Werfer [slug, x-Stützen, kraft-Stützen].
     z = Zielhöhe der Füße; was am Seil wirklich möglich ist, rechnet hoehen() aus (Partner höchstens SEIL_DZ darüber).
     Werfer stehen immer in einer Zinnenlücke (LUECKE). */
  const LUECKE = [1.86, 3.76, 5.66, 7.56, 9.46];
  /* Zuruf-Folge: ab u0 bis u1 wächst ein Höhenunterschied dz an (und bleibt) */
  const mehr = (f, u0, u1, dz) => { const b = f.z, ts = [...new Set(b.map((q) => q[0]).concat([u0, u1]))].sort((x, y) => x - y); f.z = ts.map((u) => [u, klemm(kf(b, u) + dz * klemm((u - u0) / (u1 - u0), 0, 1), 0, 12)]); };
  function durchgang(n, w) {
    const k = (slug, x, z, kraft, o) => Object.assign({ slug, x, z, kraft, fall: [], status: [] }, o || {});
    const fest = (i, ab) => [[0, LUECKE[i]]];
    if (n === 0) {
      const A = k("impulse", [[0, 5.0]], [[0, 0], [3, 2.5], [5.5, 4.5], [8, 5.0], [11, 5.5], [14, 7.0], [17, 8.5], [21, 10]], [[0, 1], [3, .62], [6, .44], [8, .42], [11.5, .2], [14, .34], [21, .22]]);
      const B = k("knoedelsohn", [[0, 6.4]], [[1, 0], [3, 1.5], [5, 3.0], [8, 4.5], [8.8, 3.0], [11.8, 3.0], [14, 4.5], [17, 6.0], [21, 8.0]], [[0, 1], [8, .72], [8.6, .5], [12, .56], [21, .34]]);
      const C = k("cyra", [[0, 7.8], [14.4, 7.8], [15.2, 8.1], [18, 7.8]], [[2, 0], [4, 1.0], [8, 3.0], [11, 4.0], [14.4, 4.0], [17, 6.0], [21, 7.5]], [[0, 1], [21, .5]]);
      B.fall = [[8, 11.8]]; A.status = [[8.2, 12, "hält Knoedelsohn"]]; B.status = [[8, 12, "hängt im Seil"]]; C.status = [[11, 14.4, "rastet auf dem Absatz"]];
      if (w.s1 === "warte") { B.z = [[1, 0], [3, 1.5], [5, 3.0], [7.6, 4.0], [9.2, 4.0], [12, 5.5], [17, 7.5], [21, 9.0]]; B.kraft = [[0, 1], [8, .72], [21, .46]]; A.kraft = [[0, 1], [3, .62], [6, .44], [21, .3]]; B.fall = []; A.status = []; B.status = [[7.6, 9.2, "wartet"]]; mehr(A, 14, 21, 0.5); }
      else if (w.s1 === "zieh") { A.z = [[0, 0], [3, 2.5], [5.5, 4.5], [7.6, 5.0], [8.8, 4.0], [10.5, 4.0], [14, 6.0], [17, 7.5], [21, 9.0]]; A.fall = [[7.8, 10]]; B.z = [[1, 0], [3, 1.5], [5, 3.0], [8, 4.5], [8.8, 2.0], [11.8, 2.0], [14, 3.5], [17, 5.0], [21, 7.0]]; A.kraft = [[0, 1], [3, .62], [6, .44], [7.6, .4], [9, .1], [14, .24], [21, .16]]; }
      else if (w.s1 === "alles") { mehr(A, 7.6, 10, 1.0); mehr(A, 12, 21, -2.5); mehr(B, 14, 21, -0.5); A.kraft = [[0, 1], [3, .62], [6, .44], [7.8, .4], [10, .12], [13, .03], [21, .1]]; }
      return { nr: 0, team: 0, kl: [A, B, C], wurf: [
        { slug: "teravolt", x: fest(3), kraft: [[0, 1], [6.6, 1], [8, .84], [21, .78]] },
        { slug: "katniss", x: fest(1), kraft: [[0, 1], [21, .92]] },
        { slug: "vigil", x: fest(4), kraft: [[0, 1], [13.6, 1], [15, .84], [21, .82]] }],
        steine: [{ u: 8.0, w: 0, ziel: 1, trifft: w.s1 !== "warte" }, { u: 15.0, w: 2, ziel: 2, trifft: false, xy: [7.4, 5.2] }],
        ev: [[0.2, "Heim, Seil 1 an der Mauer. Gast steht oben."], [3.4, "Impulse prescht vor und ist schon außer Atem."], [5.2, "Teravolt hebt einen Stein über Knoedelsohn."],
          [8.1, w.s1 === "warte" ? "Knoedelsohn wartet. Der Stein fällt vorbei." : "Treffer. Knoedelsohn stürzt ins Seil."], [9.2, w.s1 === "warte" ? "Heim klettert geschlossen weiter." : "Impulse hält. Knoedelsohn pendelt an der Mauer."],
          [11.2, "Cyra rastet auf dem 4-m-Absatz."], [13.8, "Vigil zielt auf Cyra."], [15.1, "Cyra weicht seitlich aus."], [18, "Impulse führt die Seilschaft Richtung Wehrgang."]],
        fokus: [{ u0: 5.4, u1: 9.0, w: [0], k: [1] }, { u0: 9.0, u1: 11.6, k: [0, 1] }, { u0: 13.4, u1: 16, w: [2], k: [2] }] };
    }
    if (n === 1) {
      const A = k("nemenlirea", [[0, 9.3]], [[1, 0], [3, 3.0], [5, 5.0], [7, 6.5], [9, 7.0], [9.3, 7.0], [10.1, 4.0], [11.2, 4.0], [13, 5.0], [17, 7.5], [21, 9.5]], [[0, 1], [9, .78], [10.4, .56], [21, .34]], { leiter: [0, 9.2] });
      const B = k("robotnik", [[0, 7.6]], [[1, 0], [3, 3.0], [4.4, 4.5], [5.4, 3.5], [7, 4.0], [9, 4.5], [13.2, 4.5], [14.6, 5.0], [17, 6.5], [21, 8.5]], [[0, 1], [4.4, .82], [5.4, .7], [13.2, .62], [14.6, .36], [21, .28]]);
      const C = k("ashanti", [[0, 5.8]], [[1.5, 0], [3, 2.0], [4.6, 3.5], [7, 4.0], [9, 3.0], [13.4, 3.0], [14.6, 4.0], [17, 5.5], [21, 7.0]], [[0, 1], [13, .34], [14.6, .44], [21, .24]]);
      A.fall = [[9.2, 11.2]]; A.status = [[1, 9.2, "auf der Leiter"], [9.2, 11.2, "pendelt im Seil"]]; B.status = [[4.4, 7, "rutscht im Öl"], [13.2, 15, "zieht Ashanti"]]; C.status = [[10, 13.4, "kommt nicht weiter"]];
      return { nr: 1, team: 1, kl: [A, B, C], wurf: [
        { slug: "black-death", x: fest(3), kraft: [[0, 1], [3.4, 1], [5.4, .8], [21, .76]] },
        { slug: "ser-camelot", x: fest(4), kraft: [[0, 1], [8.8, 1], [9.6, .78], [21, .76]] },
        { slug: "tollim-ks", x: fest(2), kraft: [[0, 1], [15.4, 1], [16.6, .84], [21, .82]] }],
        steine: [{ u: 17.0, w: 2, ziel: 2, trifft: false, xy: [5.3, 5.6] }], oel: { u: 4.2, x: 7.2, w: 0 }, leiter: { u: 9.2, x: 9.3, w: 1 },
        ev: [[0.2, "Gast, Seil 1 klettert. Nemenlirea nimmt die Leiter."], [3.4, "Black Death kippt den Ölkessel."], [4.6, "Öl. Robotnik rutscht und hängt an den Griffen."], [7.2, "Nemenlirea ist weit oben. Ser Camelot greift zur Stange."],
          [9.3, "Die Leiter kippt. Nemenlirea stürzt ins Seil."], [11.3, "Ashanti kommt nicht weiter."], [13.3, "Robotnik zieht Ashanti mit. Das kostet Kraft."], [16.0, "Tollim KS wirft. Ashanti duckt sich unter dem Stein."], [18.4, "Gast schiebt sich nach oben."]],
        fokus: [{ u0: 3.2, u1: 6.4, w: [0], k: [1] }, { u0: 7.6, u1: 11.4, w: [1], k: [0] }, { u0: 12.6, u1: 15.2, k: [1, 2] }, { u0: 15.2, u1: 17.6, w: [2], k: [2] }] };
    }
    if (n === 2) {
      const A = k("black-death", [[0, 3.76]], [[0, 0], [3, 2.5], [6, 5.0], [8, 8.0], [9.6, 10.5], [11.8, 10.5], [12.5, 8.0], [14, 8.0], [16, 9.0], [18, 10.0], [21, 11.5]], [[0, 1], [6, .72], [10, .58], [12.4, .36], [14, .44], [21, .2]]);
      const B = k("ser-camelot", [[0, 5.0]], [[1, 0], [3, 1.5], [6, 4.0], [8, 6.5], [9.6, 8.5], [14, 8.5], [17, 9.5], [21, 11.5]], [[0, 1], [6, .74], [12, .6], [21, .3]]);
      const C = k("tollim-ks", [[0, 6.4]], [[2, 0], [4, 1.0], [6.4, 2.0], [8, 4.0], [9.6, 6.5], [17.4, 6.5], [18.0, 4.0]], [[0, 1], [6, .46], [15, .3], [17.4, .24], [17.6, .06]]);
      A.fall = [[11.8, 13.4]]; A.status = [[9.6, 11.8, "hängt am obersten Haken"], [11.8, 14, "Seil gekappt"]]; C.status = [[5, 6.6, "hängt zurück"], [17.4, 99, "verletzt, sitzt"]];
      C.verletzt = 17.4; let trifft = true;
      if (w.s2 === "zieh") { C.z = [[2, 0], [4, 1.0], [6.4, 2.0], [7.6, 4.5], [9.6, 7.0], [14, 7.5], [17, 8.0], [21, 8.5]]; B.kraft = [[0, 1], [6, .74], [7.6, .6], [12, .48], [21, .2]]; delete C.verletzt; trifft = false; C.status = [[6.4, 7.8, "wird hochgezogen"]]; }
      else if (w.s2 === "warte") { mehr(A, 14, 17, -1.0); mehr(B, 14, 17, -1.0); }
      else if (w.s2 === "alles") { mehr(A, 14, 20, -2.0); mehr(B, 14, 20, -1.5); A.kraft = [[0, 1], [6.4, .7], [8, .34], [12, .18], [21, .05]]; }
      if (w.s3 === "alles") { mehr(A, 16, 19.6, 0.5); mehr(B, 16, 19.2, 1.0); }
      else if (w.s3 === "zieh") { mehr(A, 16, 17, -1.0); mehr(B, 16, 17, -1.0); A.fall.push([16, 17.2]); }
      else if (w.s3 === "warte") { mehr(A, 16, 18, -1.0); mehr(B, 16, 18, -1.0); }
      return { nr: 2, team: 0, kl: [A, B, C], wurf: [
        { slug: "nemenlirea", x: [[0, LUECKE[1]], [15.0, LUECKE[1]], [16.2, LUECKE[0]]], kraft: [[0, .34], [21, .32]], lehnt: [10.2, 12.9], rot: ROT_U, weg: 15.0 },
        { slug: "ashanti", x: fest(2), kraft: [[0, .28], [2.6, .28], [4, .18], [21, .2]] },
        { slug: "robotnik", x: fest(3), kraft: [[0, .3], [16, .3], [17.4, .14], [21, .14]] }],
        steine: [{ u: 3.8, w: 1, ziel: 1, trifft: false, xy: [5.9, 2.8] }, { u: 17.4, w: 2, ziel: 2, trifft, schwer: true, xy: trifft ? null : [6.4, 6.0] }],
        schnitt: { u: 11.8, x: 3.76 },
        ev: [[0.2, "Heim, Seil 2 ist dran. Gast wirft mit müden Armen."], [2.6, "Ashanti wirft. Ser Camelot drückt sich an die Mauer."], [4.6, "Tollim KS hängt zurück."],
          [6.6, w.s2 === "zieh" ? "Ser Camelot zieht Tollim KS am Seil hoch." : w.s2 === "warte" ? "Die Seilschaft wartet. Von oben kommt nichts." : "Die Seilschaft klettert weiter."], [9.6, "Black Death hängt am obersten Haken, direkt unter der Zinne."],
          [10.4, "Nemenlirea beugt sich darüber und zieht das Messer."], [11.8, "Schnitt! Black Death stürzt auf den 8-m-Absatz."], [12.4, "Pfiff. Rote Karte für Nemenlirea: Gast verliert 2 m."], [15.2, "Die letzten Meter. Robotnik hebt einen schweren Stein."],
          [17.5, w.s2 === "zieh" ? "Der Stein fliegt unter Tollim KS durch." : "Kopftreffer. Das Seil ist los, Tollim KS sitzt verletzt auf 4 m."], [19.4, "Black Death und Ser Camelot kämpfen sich nach oben."]],
        fokus: [{ u0: 2.4, u1: 4.2, w: [1], k: [1] }, { u0: 9.4, u1: 12.3, w: [0], k: [0], schnitt: true }, { u0: 12.3, u1: 14.6, w: [0], k: [0], schiri: true }, { u0: 15.8, u1: 18.8, w: [2], k: [2] }] };
    }
    const A = k("teravolt", [[0, 9.4], [15, 9.4], [20.5, 11.9]], [[0, 0], [3, 3.0], [6, 5.5], [8, 6.0], [13.2, 6.0], [14, 6.5], [16, 8.0], [17.2, 8.5], [19, 10.5], [20.5, 12]], [[0, 1], [6, .76], [8.4, .66], [12.8, .08], [15.8, .12], [16.6, .38], [20.5, .08], [22, .08]]);
    const B = k("katniss", [[0, 8.0], [15, 8.0], [20.5, 10.6]], [[1, 0], [3, 2.0], [6, 4.5], [8, 5.5], [8.7, 4.0], [12.6, 4.0], [14, 5.0], [17, 7.0], [19, 9.0], [20, 10.0]], [[0, 1], [8.6, .5], [13, .56], [22, .22]]);
    const C = k("vigil", [[0, 6.6], [3.6, 6.6], [4.4, 5.9], [7, 6.3], [15, 6.6], [20.5, 9.2]], [[2, 0], [3.8, 1.5], [4.8, 1.5], [6, 2.5], [8, 3.5], [11, 4.0], [14, 4.5], [17, 6.0], [20, 7.8]], [[0, 1], [22, .36]]);
    B.fall = [[8, 12.6]]; A.status = [[8.2, 13, "hält Katniss"], [16.4, 20.5, "alles raus"], [20.5, 99, "an der Glocke"]]; B.status = [[8, 12.6, "hängt im Seil"]];
    return { nr: 3, team: 1, kl: [A, B, C], wurf: [
      { slug: "impulse", x: fest(2), kraft: [[0, .22], [21, .18]] },
      { slug: "knoedelsohn", x: fest(3), kraft: [[0, .34], [16, .34], [17.6, .16], [22, .14]] },
      { slug: "cyra", x: fest(4), kraft: [[0, .5], [6.6, .5], [8.2, .34], [22, .3]] }],
      steine: [{ u: 4.3, w: 0, ziel: 2, trifft: false, xy: [6.7, 2.0] }, { u: 8.0, w: 2, ziel: 1, trifft: true }, { u: 17.6, w: 1, ziel: 1, trifft: false, xy: [8.2, 7.6] }],
      ev: [[0.2, "Letzter Durchgang. Gast, Seil 2 braucht jeden Meter."], [3.0, "Impulse wirft. Vigil weicht zur Seite aus."], [6.4, "Cyra zielt auf Katniss."], [8.1, "Katniss stürzt. Teravolt hält."],
        [10.0, "Teravolt hält Katniss bis zum letzten Rest Kraft."], [12.8, "Katniss ist wieder an der Wand."], [15.8, "Gast ruft: Alles raus!"], [17.2, "Knoedelsohn wirft. Katniss zieht den Kopf ein."], [19.0, "Teravolt greift nach der Glocke."], [20.5, "Die Glocke läutet. Teravolt ist oben."]],
      fokus: [{ u0: 3.0, u1: 4.8, w: [0], k: [2] }, { u0: 6.4, u1: 9.0, w: [2], k: [1] }, { u0: 9.0, u1: 12.6, k: [0, 1] }, { u0: 16.2, u1: 18.2, w: [1], k: [1] }, { u0: 18.6, u1: 22.1, k: [0], glocke: true }] };
  }

  /* Höhe mit Griff-zu-Griff-Zügen: greifen (f < 0,35), hochziehen (bis 0,8), kurze Pause */
  const ZUG = 0.5, SEIL_DZ = 2.2;
  const zug = (z) => { const n = Math.floor(z / ZUG + 1e-6), f = z / ZUG - n; return Math.min(12, (n + sm((f - 0.35) / 0.45)) * ZUG); };
  const GLOCKE_X = 13.1;
  const ABSATZ = [[2.6, 5.1, 4.0], [6.3, 9.3, 4.0], [10.6, 12.6, 3.5], [2.8, 4.6, 8.0], [7.6, 10.6, 8.0]];
  const ERKER = [3.2, 5.4, 9.6];
  const faellt = (f, u) => f.fall.some(([a, b]) => u >= a && u < b);
  const verletztAb = (f, u) => f.verletzt != null && u >= f.verletzt;   // mit dem Treffer ist das Seil los
  /* Höhenverlauf eines Durchgangs, 20 Werte je Sekunde: nie weiter als SEIL_DZ vom Partner am Seil entfernt */
  function hoehen(d) {
    const N = DAUER_D[d.nr] * 20, Z = [[], [], []];
    for (let j = 0; j <= N; j++) {
      const u = j / 20;
      const z = d.kl.map((f) => { const roh = kf(f.z, u), sinkt = kf(f.z, u + 0.05) < roh - 1e-4 || roh < kf(f.z, u - 0.05) - 1e-4; return sinkt ? roh : zug(roh); });
      const am = d.kl.map((f) => !verletztAb(f, u));
      for (let i = 1; i < 3; i++) if (am[i] && am[i - 1] && faellt(d.kl[i], u)) z[i] = Math.max(z[i], z[i - 1] - SEIL_DZ);       // der Partner darüber hält
      for (let i = 0; i < 2; i++) if (am[i] && am[i + 1] && faellt(d.kl[i], u)) z[i] = Math.max(z[i], z[i + 1] - SEIL_DZ);
      for (let i = 1; i >= 0; i--) if (am[i] && am[i + 1]) z[i] = Math.min(z[i], z[i + 1] + SEIL_DZ);                             // wer vorn ist, wartet
      z.forEach((v, i) => Z[i].push(v));
    }
    return Z;
  }
  const hoehe = (d, i, u) => { const a = d.Z[i], j = klemm(u * 20, 0, a.length - 1), k = Math.floor(j); return lerp(a[k], a[Math.min(a.length - 1, k + 1)], j - k); };
  const aufAbsatz = (x, z) => ABSATZ.find(([x0, x1, lz]) => x >= x0 - 0.15 && x <= x1 + 0.15 && Math.abs(z - lz) < 0.03);
  /* Seilschaft auffächern (Durchgang 2): je näher die Höhen, desto weiter nebeneinander, höchstens 2,2 m, das Seil bleibt unter 3 m */
  function breit(D, i, u) {
    const dz = (j) => Math.max(...[-0.3, -0.15, 0, 0.15, 0.3].map((v) => { const t = klemm(u + v, 0, DAUER_D[D.nr]); return Math.abs(hoehe(D, j - 1, t) - hoehe(D, j, t)); }));
    let x = kf(D.kl[0].x, u, true);
    // unten an der Leiter steht der Vorsteiger weit vor der Wand, dann rücken die beiden enger zusammen
    const dy = D.kl[0].leiter && u < 10.8 ? Math.max(0, 2.44 - hoehe(D, 0, u) / 9 * 2.35) * klemm((10.8 - u) / 1.6, 0, 1) : 0;
    for (let j = 1; j <= i; j++) x -= Math.min(2.2, Math.sqrt(Math.max(0.8, 7.1 - Math.pow(dz(j), 2) - (j === 1 ? dy * dy : 0))));
    return x;
  }
  /* Weltposition eines Kletterers in Durchgang D zur Zeit u; z = Höhe der Füße = gezeigte Höhe */
  function ort(D, i, u) {
    const f = D.kl[i], z = hoehe(D, i, u); let x = D.nr === 1 ? breit(D, i, u) : kf(f.x, u, true), y = 0.14 + Math.max(0, 1.0 - z) * 0.45;
    for (const [x0, x1, lz] of ABSATZ) if (x > x0 - 0.4 && x < x1 + 0.4 && z < lz - 0.03) y = Math.max(y, 0.14 + 0.76 * sm((z - (lz - 2.1)) / 0.7));   // über die Kante
    const rast = aufAbsatz(x, z); if (rast) y = 0.5;
    if (x > ERKER[0] - 0.4 && x < ERKER[1] + 0.4) y = Math.max(y, 0.14 + sm(1 - Math.abs(z - 9.4) / 1.6) * 1.0);
    if (D.schnitt && i === 0) y = lerp(y, 0.45, sm((u - 8.8) / 0.8) * sm((13.2 - u) / 0.7));
    if (f.leiter && u < 11.2) { const ly = 2.4 - z / 9.0 * 2.35 + 0.18; y = u < 9.2 ? ly : lerp(ly, y, sm((u - 9.2) / 1.6)); }
    let pendel = 0;
    for (const [a, b] of f.fall) if (u >= a && u < b + 0.6) { const r = u - a; pendel = Math.sin(r * 3.4) * 0.3 * Math.exp(-r * 0.55) * klemm((b + 0.6 - u) / 0.6, 0, 1); x += pendel; }
    const verletzt = verletztAb(f, u) && u >= f.verletzt + 0.6, los = verletztAb(f, u); if (verletzt) y = 0.5;
    if (z >= 11.6) y = lerp(y, -0.05, sm((z - 11.6) / 0.4));
    return { x, y, z, pendel, fallend: faellt(f, u) && hoehe(D, i, u + 0.1) < z - 0.02, rast: !!rast, verletzt, los };
  }

  /* Vorberechnung je Wahl */
  const SPEICHER = {};
  function lauf(wahl) {
    const key = (wahl.s1 || "") + "|" + (wahl.s2 || "") + "|" + (wahl.s3 || "");
    if (SPEICHER[key]) return SPEICHER[key];
    const D = [0, 1, 2, 3].map((n) => durchgang(n, wahl));
    for (const d of D) d.Z = hoehen(d);
    return (SPEICHER[key] = D);
  }
  const zehntel = (v) => Math.round(v * 10) / 10;
  const seilSumme = (d, u) => [0, 1, 2].reduce((s, i) => s + zehntel(hoehe(d, i, u)), 0);
  /* Wo stehen wir: phase intro | lauf | tausch | ende */
  function lage(t) {
    if (t < INTRO) return { phase: "intro", n: 0, u: 0 };
    for (let n = 0; n < 4; n++) { if (t < START[n] + DAUER_D[n]) return t >= START[n] ? { phase: "lauf", n, u: t - START[n] } : { phase: "tausch", n, u: 0, seit: t - (START[n] - TAUSCH) }; }
    return { phase: "ende", n: 3, u: DAUER_D[3] };
  }
  function stand(D, L) {
    const s = [0, 0]; for (let n = 0; n <= L.n; n++) { if (n === L.n && L.phase === "tausch") break; if (L.phase === "intro") break; s[D[n].team] += seilSumme(D[n], n === L.n ? L.u : DAUER_D[n]); }
    const strafe = L.n > 2 || (L.n === 2 && L.u >= ROT_U && L.phase !== "tausch") ? 2 : 0; s[1] -= strafe; return { s: s.map(zehntel), strafe };
  }

  /* ================= Zeichnen ================= */
  const fertig = (b, x, y, f) => [Math.round(x - b.width * f / 2), Math.round(y - b.height * f), Math.round(b.width * f), Math.round(b.height * f)];
  function ding(g, im, x, y, z, f, o) { const p = P(x, y, z || 0); if (o && o.schatten) K.glut(g, p[0], p[1] - 3, im.width * f * 0.5, im.width * f * 0.22, "12,8,20", 0.55); g.drawImage(im, ...fertig(im, p[0], p[1] + (o && o.tief || 0), f)); }
  const LAGER = [[[-1.9, 6.1], [-0.6, 4.8], [0.7, 3.6], [0.6, 8.0], [2.0, 6.8], [3.3, 5.5]], [[15.0, 4.0], [16.3, 2.8], [17.6, 1.7], [16.0, 6.9], [17.3, 5.7], [18.5, 4.5]]];
  const SEIL = [["impulse", "knoedelsohn", "cyra"], ["black-death", "ser-camelot", "tollim-ks"], ["nemenlirea", "robotnik", "ashanti"], ["teravolt", "katniss", "vigil"]];
  function figur(g, slug, pos, o) {
    const p = P(pos[0], pos[1], pos[2]);
    if (o.schattenBoden) { K.glut(g, p[0], p[1], 17, 8, "10,6,18", 0.6); g.strokeStyle = o.ring || "transparent"; g.lineWidth = 2; g.beginPath(); g.ellipse(p[0], p[1], 14, 7, 0, 0, 7); g.stroke(); }
    K.zeichneFigur(g, slug, p[0], p[1], o);
  }
  function lagerZeug(g, t, L, liste) {
    const da = (slug) => liste.some((e) => e === slug);
    const dinge = [
      [-4.0, 3.6, () => ding(g, K.bild("zelt"), -4.0, 3.6, 0, 1.15, { schatten: true, tief: 14 })],
      [18.2, 1.0, () => ding(g, K.bild("zelt"), 18.2, 1.0, 0, 1.05, { schatten: true, tief: 14 })],
      [-2.8, 5.6, () => ding(g, standH, -2.8, 5.6, 0, 1.2, { schatten: true })],
      [1.6, 3.0, () => ding(g, standH, 1.6, 3.0, 0, 1.0, { schatten: true })],
      [18.4, 3.6, () => ding(g, standG, 18.4, 3.6, 0, 1.1, { schatten: true })],
      [14.7, 1.4, () => ding(g, standG, 14.7, 1.4, 0, 0.95, { schatten: true })],
      [-4.0, 6.2, () => ding(g, K.bild("faesser"), -4.0, 6.2, 0, 0.8, { schatten: true, tief: 8 })],
      [18.8, 2.4, () => ding(g, K.bild("kisten"), 18.8, 2.4, 0, 0.8, { schatten: true, tief: 8 })],
      [-1.4, 8.2, () => ding(g, K.bild("bank"), -1.4, 8.2, 0, 0.9, { schatten: true, tief: 10 })],
      [4.0, 7.4, () => { const p = P(4.0, 7.4, 0); K.glut(g, p[0], p[1], 80 + Math.sin(t * 11) * 4, 40, "255,150,60", 0.34); ding(g, K.bild("feuer"), 4.0, 7.4, 0, 0.8, { tief: 14 });
        for (let i = 0; i < 9; i++) { const ph = (t * 0.6 + i / 9) % 1; g.fillStyle = "rgba(255," + (190 - ph * 90 | 0) + ",70," + (1 - ph) + ")"; g.fillRect(p[0] + Math.sin(ph * 7 + i * 2) * 9, p[1] - 30 - ph * 46, 2, 2); } }],
      [-7.0, 1.0, () => ding(g, K.bild("galerie"), -7.0, 1.0, 0, 1.2, { tief: 8 })],
      [-5.6, 4.4, () => { const jubelt = L.phase === "ende" || (L.n === 3 && L.u > 20.4); ding(g, K.bild(jubelt ? "jubel" : "volk_a"), -5.6, 4.4, 0, 1.25, { schatten: true, tief: 6 + (jubelt ? Math.round(Math.sin(t * 12) * 2) : 0) }); }],
      [-7.2, 6.0, () => ding(g, K.bild("volk_b"), -7.2, 6.0, 0, 1.2, { schatten: true, tief: 6 })],
      [8.4, 1.3, () => ding(g, K.bild("fackel"), 12.9, 1.4, 0, 1.0, { schatten: true })],
      [1.0, 1.6, () => ding(g, K.bild("fackel"), 1.0, 1.6, 0, 1.0, { schatten: true })],
    ];
    for (let team = 0; team < 2; team++) {
      let n = 0; const alle = SEIL[team ? 2 : 0].concat(SEIL[team ? 3 : 1]);
      for (const slug of alle) { if (da(slug)) continue; const [x, y] = LAGER[team][n % 6]; n++;
        dinge.push([x, y, () => figur(g, slug, [x, y, 0], { ansicht: "north-east", spiegel: team === 1, schattenBoden: true, ring: FARBE[team] })]); }
    }
    dinge.sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach((d) => d[2]());
  }

  function absatz(g, x0, x1, z) {
    K.vieleck(g, [[x0 + 0.15, 0, z - 0.3], [x1 + 0.3, 0, z - 0.3], [x1 + 0.3, 0, z - 1.15], [x0 + 0.5, 0, z - 0.85]], "rgba(10,6,24,.34)");
    for (let x = x0 + 0.2; x < x1 - 0.2; x += Math.max(0.9, (x1 - x0 - 0.55) / 2)) K.quader(g, x, x + 0.22, 0, 0.45, z - 0.62, z - 0.28, texStein, {});
    K.quader(g, x0, x1, 0, 0.75, z - 0.28, z, texStein, { oben: "rgba(255,226,176,.55)" });
    for (let i = 0; i < 22; i++) { const p = P(x0 + hash(i, z * 10, 81) * (x1 - x0), 0.1 + hash(i, z * 10, 82) * 0.6, z); g.fillStyle = i % 3 ? "#5f7a3a" : "#e2d2ae"; g.fillRect(p[0] | 0, p[1] | 0, 2, 1); }
  }
  function erker(g) {
    const [x0, x1] = ERKER, z = 9.6;
    K.vieleck(g, [[x0, 0, z], [x1 + 0.5, 0, z], [x1 + 0.5, 0, z - 1.5], [x0 + 0.6, 0, z - 1.1]], "rgba(10,6,24,.34)");
    for (const x of [x0 + 0.1, x1 - 0.28]) { K.vieleck(g, [[x, 0, z - 1.2], [x + 0.18, 0, z - 1.2], [x + 0.18, 0.95, z], [x, 0.95, z]], "#4a2f1e", "#201209", 1); K.quader(g, x, x + 0.18, 0, 1.05, z - 0.02, z + 0.14, holz, { s: 32 }); }
    K.quader(g, x0 - 0.12, x1 + 0.12, 0, 1.05, z + 0.14, z + 0.4, holz, { s: 32 });
    for (let x = x0; x <= x1; x += (x1 - x0) / 3) K.quader(g, x - 0.05, x + 0.07, 0.93, 1.05, z + 0.4, z + 0.95, holz, { s: 32 });
    K.quader(g, x0 - 0.12, x1 + 0.12, 0.93, 1.05, z + 0.95, z + 1.07, holz, { s: 32 });
  }
  function leiter(g, D, u) {
    const e = D.leiter; if (!e) return;
    const a0 = Math.atan2(9.0, 2.35), kipp = klemm((u - e.u) / 1.5, 0, 1), a = lerp(a0, Math.PI - 0.02, kipp * kipp), L = Math.hypot(9.0, 2.35) + 0.25;
    const pkt = (s, dx) => P(e.x + dx, 2.4 + Math.cos(a) * s, Math.sin(a) * s);
    for (const dx of [-0.42, 0.42]) { K.pxLinie(g, pkt(0, dx), pkt(L, dx), "#24140a", 5); }
    for (let s = 0.4; s < L; s += 0.46) { K.pxLinie(g, pkt(s, -0.42), pkt(s, 0.42), "#24140a", 4); K.pxLinie(g, pkt(s, -0.42), pkt(s, 0.42), "#c08a50", 2); }
    for (const dx of [-0.42, 0.42]) K.pxLinie(g, pkt(0, dx), pkt(L, dx), "#a97442", 3);
  }
  /* Öl: Kessel auf der Zinne, zäher glänzender Lauf mit dicker Front und Tropfen */
  function oel(g, D, u) {
    const e = D.oel; if (!e || u < e.u || u > e.u + 9) return;
    const flie = klemm((u - e.u) * 3.4, 0, 9.0), alt = klemm((e.u + 9 - u) / 2.5, 0, 1);
    const mitte = (d) => e.x + Math.sin(d * 1.3) * 0.12, breite = (d) => (0.2 + Math.sin(d * 2.3 + 1) * 0.05 + d * 0.014) * (1 - 0.35 * klemm((u - e.u - 5) / 4, 0, 1));
    const band = (f0, f1, farbe) => { const l = [], r = []; for (let d = 0; d <= flie + 1e-6; d += 0.3) { l.push([mitte(d) + breite(d) * f0, 0.05, 11.85 - d]); r.unshift([mitte(d) + breite(d) * f1, 0.05, 11.85 - d]); } if (l.length > 1) K.vieleck(g, l.concat(r), farbe); };
    g.save(); g.globalAlpha = alt;
    band(-1.15, 1.15, "rgba(30,16,2,.85)"); band(-0.95, 0.95, "rgba(120,74,8,.92)"); band(-0.6, 0.25, "rgba(196,132,18,.9)"); band(-0.45, -0.22, "rgba(255,214,110,.85)");
    for (let i = 0; i < 16; i++) { const d = (u * 2.2 + i * 0.62) % 9.6; if (d > flie) continue; const p = P(mitte(d) + (hash(i, 1, 91) - 0.5) * breite(d), 0.07, 11.85 - d); g.fillStyle = "rgba(255,246,200,.95)"; g.fillRect(p[0] | 0, p[1] | 0, 2, 5); g.fillStyle = "rgba(255,206,90,.8)"; g.fillRect((p[0] | 0) - 1, (p[1] | 0) + 4, 4, 2); }
    const f = P(mitte(flie), 0.08, 11.85 - flie), rx = breite(flie) * 30;
    g.fillStyle = "#8a560a"; g.beginPath(); g.ellipse(f[0], f[1], rx, rx * 0.75, 0.45, 0, 7); g.fill(); g.fillStyle = "#ffd66a"; g.fillRect(f[0] - rx * 0.4, f[1] - 3, 4, 3);
    for (let i = 0; i < 4; i++) { const ph = (u * 1.4 + i / 4) % 1, p = P(mitte(flie) + (i - 1.5) * 0.12, 0.2, 11.85 - flie - ph * 1.4); g.fillStyle = "rgba(190,126,16," + (1 - ph) + ")"; g.fillRect(p[0] | 0, p[1] | 0, 3, 6); }
    g.restore();
  }
  /* Kessel steht an der Lücke und kippt über die Kante */
  function kessel(g, D, u) {
    const e = D.oel; if (!e) return; const kipp = sm((u - e.u + 0.5) / 0.6) * sm((e.u + 3 - u) / 0.6);
    const p = P(e.x + 0.05, 0.0, 12.45); g.save(); g.translate(p[0], p[1]); g.rotate(-kipp * 1.9); const im = K.bild("fass"), f = 0.62; g.drawImage(im, -im.width * f / 2, -im.height * f * 0.7, im.width * f, im.height * f); g.restore();
    if (kipp > 0.5 && u < e.u + 2.6) { const a = P(e.x - 0.25, 0.2, 12.5), b = P(e.x, 0.1, 11.8); K.pxLinie(g, a, b, "#8a560a", 6); K.pxLinie(g, a, b, "#ffd66a", 2); }
  }
  const FLUG = 1.45;
  const wurfStart = (D, s) => [kf(D.wurf[s.w].x, s.u - 1.5), -0.6, 14.45];
  /* Flugbahn: erst über die Zinne hinaus, dann an der Wand entlang nach unten */
  function bahn(a, b, r) {
    const k = [b[0], 0.75, a[2] - 0.6];
    if (r < 0.34) { const q = r / 0.34; return [lerp(a[0], k[0], q), lerp(a[1], k[1], q), lerp(a[2], k[2], q) + Math.sin(q * Math.PI) * 0.45]; }
    const q = (r - 0.34) / 0.66; return [b[0], lerp(k[1], b[1], q), lerp(k[2], b[2], q * q)];
  }
  function steine(g, D, u, ortFest) {
    for (const s of D.steine) {
      const ab = s.u - FLUG; if (u < s.u - 3.2 || u > s.u + 1.3) continue;
      const start = wurfStart(D, s), o = s.xy ? null : ortFest(s.ziel, Math.min(u, s.u - 0.05)), ziel = s.xy ? [s.xy[0], 0.4, s.xy[1]] : [o.x, o.y, o.z + 1.45];
      const f = s.schwer ? 2.1 : 1.6, im = stein1;
      let q = null, dreh = u * 9;
      if (u < ab) { const heb = sm((u - (s.u - 3.2)) / 0.5); q = [start[0], start[1], 13.2 + 1.25 * heb + Math.sin(u * 14) * 0.04]; dreh = 0; }
      else if (u < s.u) q = bahn(start, ziel, (u - ab) / FLUG);
      else { const r = u - s.u; q = [ziel[0] + r * (s.trifft ? 0.9 : 0.25), ziel[1] + r * 0.6, ziel[2] + (s.trifft ? 2.0 * r : -2.5 * r) - 8.5 * r * r]; if (q[2] < 0.2) q = null; }
      if (q && u >= ab && u < s.u) for (let j = 1; j <= 6; j++) { const r = (u - ab) / FLUG - j * 0.035; if (r < 0) break; const c = P(...bahn(start, ziel, r)); g.fillStyle = "rgba(255,226,180," + (0.55 - j * 0.08) + ")"; g.fillRect(c[0] - 3 + j * 0.3, c[1] - 3 + j * 0.3, 7 - j, 7 - j); }
      if (q) { const p = P(q[0], q[1], q[2]); g.save(); g.translate(Math.round(p[0]), Math.round(p[1])); g.rotate(Math.round(dreh * 2) / 2); g.drawImage(im, -im.width * f / 2, -im.height * f / 2, im.width * f, im.height * f); g.restore(); }
      if (s.trifft && u >= s.u && u < s.u + 0.6) { const r = (u - s.u) / 0.6, p = P(ziel[0], ziel[1], ziel[2]); for (let i = 0; i < 22; i++) { const w = i / 22 * 6.28, d = 6 + r * (20 + hash(i, 1, 93) * 16); g.fillStyle = "rgba(" + (i % 3 ? "214,196,170" : "255,236,180") + "," + (1 - r) + ")"; g.fillRect(p[0] + Math.cos(w) * d, p[1] + Math.sin(w) * d * 0.7, 4 - r * 2, 4 - r * 2); } }
    }
  }
  function warnung(g, D, u, ortFest, nurRing) {
    for (const s of D.steine) {
      if (u < s.u - 1.75 || u >= s.u) continue; const r = (u - (s.u - 1.75)) / 1.75, o = ortFest(s.ziel, Math.min(u, s.u - 0.05)), z = s.xy ? [s.xy[0], s.xy[1]] : [o.x, o.z + 1.0];
      const p = P(z[0], 0.02, z[1]);
      g.save(); g.translate(p[0], p[1]); g.transform(1, 0.5, 0, 1, 0, 0);   // liegt auf der Mauer
      if (!nurRing) { g.fillStyle = "rgba(6,2,10," + (0.3 + r * 0.45) + ")"; g.beginPath(); g.ellipse(0, 0, 10 + r * 16, 12 + r * 19, 0, 0, 7); g.fill(); }
      else { const k = 1.55 - r * 0.55; g.setLineDash([7, 4]); g.lineDashOffset = -u * 30; g.strokeStyle = "#1a0604"; g.lineWidth = 5; g.beginPath(); g.ellipse(0, 0, 25 * k, 31 * k, 0, 0, 7); g.stroke(); g.strokeStyle = Math.sin(u * 18) > 0 ? "#ff5a3c" : "#ffd25a"; g.lineWidth = 3; g.stroke(); g.setLineDash([]); }
      g.restore();
    }
  }
  function seil(g, a, b, farbe, straff) {
    const d = Math.hypot(a.x - b.x, a.z - b.z), haeng = straff ? 0 : klemm((3.1 - d) * 0.55, 0, 1.1), pts = [];
    for (let i = 0; i <= 14; i++) { const r = i / 14; pts.push(P(lerp(a.x, b.x, r), lerp(a.y, b.y, r) + Math.sin(r * Math.PI) * 0.1, Math.max(0.05, lerp(a.z, b.z, r) - Math.sin(r * Math.PI) * haeng))); }
    for (let i = 1; i < pts.length; i++) K.pxLinie(g, pts[i - 1], pts[i], "#1a1008", straff ? 4 : 3);
    for (let i = 1; i < pts.length; i++) K.pxLinie(g, pts[i - 1], pts[i], straff ? "#ffe9b0" : farbe, straff ? 2 : 1);
  }
  /* Griffsteine dort, wo gegriffen wird: abwechselnd links und rechts, eine Körperlänge über dem Standpunkt */
  const griffOrt = (x, n) => [x + (n % 2 ? 0.42 : -0.42), n * ZUG + 1.55];
  function griff(g, gx, gz, hell) { const p = P(gx, 0.1, gz), x = p[0] | 0, y = p[1] | 0; g.fillStyle = "rgba(10,6,16,.7)"; g.fillRect(x - 4, y + 1, 10, 4); g.fillStyle = "#2a1f22"; g.fillRect(x - 5, y - 3, 10, 6); g.fillStyle = hell ? "#f3e2b8" : "#c9b49a"; g.fillRect(x - 4, y - 2, 8, 4); g.fillStyle = hell ? "#fffbe6" : "#e6d4b0"; g.fillRect(x - 3, y - 2, 5, 1); }
  const huefte = (o) => ({ x: o.x + 0.02, y: o.y + 0.02, z: o.z + 0.85 });

  const HAKEN_X = [3.6, 6.0, 8.4, 10.0], HAKEN_Z = [3.2, 5.2, 7.2, 9.2];
  const TOPHAKEN = [3.76, 0.38, 11.8];
  function werferLage(D, L, i, u) {
    const w = D.wurf[i]; let x = kf(w.x, u, true), y = -0.72, z = 12, r = 0;
    if (w.lehnt && u >= w.lehnt[0] && u < w.lehnt[1]) { r = sm((u - w.lehnt[0]) / 0.6) * sm((w.lehnt[1] - u) / 0.4); x = lerp(x, TOPHAKEN[0] + 0.55, r); y = lerp(-0.72, 0.05, r); z = 12 - 0.3 * r; }
    return { x, y, z, lehnt: r };
  }
  function zeichne(g, t, wahl) {
    const D = lauf(wahl), L = lage(t), d = D[L.n], u = L.u, aktiv = L.phase === "lauf" || L.phase === "ende";
    g.drawImage(hinten, -OX, -OY);
    // sehr breite Schirme in der Totalen: Ränder gespiegelt fortsetzen
    for (const [kante, sx] of [[-OX, 0], [WB - OX, WB - 300]]) { g.save(); g.translate(kante, 0); g.scale(-1, 1); g.drawImage(hinten, sx, 0, 300, HB, sx ? -300 : 0, -OY, 300, HB); g.restore(); }
    const schilder = [];
    const nahSchiri = aktiv && L.n === 2 && u >= ROT_U - 0.1 && u < 14.8;
    // Turm: Schiri und Flagge
    kranz(g, 0);
    const pfiff = aktiv && L.n === 2 && u >= ROT_U - 0.1 && u < ROT_U + 0.9;
    { const p = P(-1.0, -0.9, 14.25); K.zeichneFigur(g, "__schiri", p[0], p[1], pfiff ? { anim: "pfiff", ansicht: "south", frame: Math.floor(t * 9) } : { ansicht: nahSchiri ? "south" : "south-east" }); }
    kranz(g, 1);
    { const a = P(-2.5, -1.6, 14.2); K.pxLinie(g, a, [a[0], a[1] - 62], "#241a1c", 3); for (let i = 0; i < 34; i += 2) { const w = Math.sin(t * 5 + i * 0.25) * 2.4 * i / 34; g.fillStyle = i % 8 < 4 ? "#b8404a" : "#d2545a"; g.fillRect(a[0] + 2 + i, a[1] - 62 + w, 2, 17 - i * 0.3); } }

    // wer ist gerade oben oder an der Wand
    const zeigen = L.phase !== "intro", amWerk = zeigen ? d.kl.map((f) => f.slug).concat(d.wurf.map((f) => f.slug)) : [];
    // ----- Werfer hinter den Zinnen
    let lehner = null;
    if (zeigen) {
      const komm = L.phase === "tausch" ? sm((L.seit - 0.9) / 1.6) : 1;
      d.wurf.forEach((w, i) => {
        const o = werferLage(d, L, i, u); let anim = null, frame = 0, ans = "south-east", spiegel = true, dreh = 0;
        const geht = Math.abs(kf(w.x, u + 0.1, true) - kf(w.x, u - 0.1, true)) > 0.02;
        if (geht) { anim = "walk"; frame = Math.floor(t * 10); spiegel = kf(w.x, u + 0.1) < kf(w.x, u); }
        for (const s of d.steine) if (s.w === i && u > s.u - 3.2 && u < s.u - 0.9) { anim = "angriff"; frame = Math.floor(klemm((u - (s.u - 2.4)) / 1.4, 0, 0.99) * 8); ans = "south"; }
        if (d.oel && d.oel.w === i && u > d.oel.u - 0.8 && u < d.oel.u + 1.8) { anim = "angriff"; frame = Math.min(5, Math.floor((u - d.oel.u + 0.8) * 5)); ans = "south"; }
        if (d.leiter && d.leiter.w === i && u > d.leiter.u - 0.9 && u < d.leiter.u + 0.8) { anim = "angriff"; frame = Math.floor((u - d.leiter.u + 0.9) * 5); ans = "south"; }
        if (o.lehnt > 0) { anim = "angriff"; frame = 2 + (u > d.schnitt.u - 0.4 ? Math.floor(klemm((u - d.schnitt.u + 0.4) * 6, 0, 3)) : 0); ans = "south"; dreh = -0.5 * o.lehnt; spiegel = false; }
        const p = P(o.x, o.y, o.z + (komm < 1 ? -1.2 * (1 - komm) : 0)), da = komm * (w.weg ? klemm((w.weg + 2.2 - u) / 1.0, 0, 1) : 1);
        w._p = [o.x, o.y, o.z];
        const male = () => { K.zeichneFigur(g, w.slug, p[0], p[1], { ansicht: ans, anim, frame, spiegel, alpha: da, dreh }); };
        if (o.lehnt > 0.05) lehner = { p, male }; else { K.glut(g, p[0], p[1], 15, 7, "14,8,22", 0.5 * da); male(); }
      });
    }
    g.drawImage(zinnen, -OX, -OY);
    if (aktiv) kessel(g, d, u);
    // Leiterstange
    if (aktiv && d.leiter && u > d.leiter.u - 0.9 && u < d.leiter.u + 0.5) K.pxLinie(g, P(d.wurf[d.leiter.w].x[0][1] - 0.2, -0.5, 13.3), P(d.leiter.x, 0.2 + klemm((u - d.leiter.u) * 1.6, 0, 1), 8.9), "#3a2414", 3);
    // Glocke am Ziel
    const laeutet = aktiv && d.kl.some((f, i) => hoehe(d, i, u) >= 11.99 && hoehe(d, i, u - 2.4) < 11.99);
    { const p = P(GLOCKE_X, 0.02, 12.98), im = K.bild("glocke"); g.save(); g.translate(p[0], p[1] - 46); if (laeutet) g.rotate(Math.sin(t * 17) * 0.28); g.drawImage(im, -23, 0); g.restore(); g.fillStyle = "#3a2416"; g.fillRect(p[0] - 22, p[1] - 44, 4, 44); g.fillRect(p[0] + 17, p[1] - 44, 4, 44);
      if (laeutet) for (let i = 0; i < 3; i++) { const r = (t * 1.6 + i / 3) % 1; g.strokeStyle = "rgba(255,226,130," + (1 - r) + ")"; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1] - 24, 22 + r * 46, 0, 7); g.stroke(); } }

    // ----- Wand: Geist, Öl, Warnschatten, Griffe, Figurenschatten, Vorsprünge, Kletterer
    const pos = aktiv ? d.kl.map((f, i) => ort(d, i, u)) : [];
    const ortFest = (i, v) => ort(d, i, v);
    // Geist: mittlere Höhe des Vergleichsseils zur selben Zeit
    if (L.phase === "lauf" && (L.n === 1 || L.n === 3) && seilSumme(D[L.n - 1], Math.min(u, DAUER_D[L.n - 1])) > 1.5) {
      const v = D[L.n - 1], h = seilSumme(v, Math.min(u, DAUER_D[v.nr])) / 3, f = FARBE[v.team];
      const a = P(2.45, 0.03, h), b = P(12.95, 0.03, h);
      g.save(); g.globalAlpha = 0.28; K.vieleck(g, [[2.45, 0.03, h + 0.16], [12.95, 0.03, h + 0.16], [12.95, 0.03, h - 0.16], [2.45, 0.03, h - 0.16]], f); g.restore();
      for (let i = 0; i < 44; i++) { const r0 = i / 44 + ((t * 0.04) % (1 / 44)), r1 = Math.min(1, r0 + 0.014); K.pxLinie(g, [lerp(a[0], b[0], r0), lerp(a[1], b[1], r0)], [lerp(a[0], b[0], r1), lerp(a[1], b[1], r1)], f, 3); }
      ding(g, L.n === 1 ? standH : standG, 12.9, 0.1, h - 0.9, 0.42);
      schilder.push({ x: b[0] + 30, y: b[1] - 4, text: "Geist " + (v.team ? "Gast " : "Heim ") + de(h) + " m", farbe: f });
    }
    if (aktiv) { oel(g, d, u); warnung(g, d, u, ortFest); }
    // Griffe entlang der Routen
    if (aktiv) d.kl.forEach((f, i) => { const oben = Math.floor(pos[i].z / ZUG + 0.02) + 1; for (let n = 1; n <= Math.min(oben, 20); n++) { const [gx, gz] = griffOrt(d.nr === 1 ? breit(d, i, u) : kf(f.x, u, true), n); griff(g, gx, gz, n >= oben - 1); } });
    // Schatten der Figuren auf der Mauer
    g.save(); K.vieleck(g, [[0, 0, 0], [14, 0, 0], [14, 0, 12], [0, 0, 12]], null); g.clip();
    pos.forEach((o, i) => { const p = P(o.x, o.y, o.z), w = 4 + o.y * 12; K.zeichneFigur(g, d.kl[i].slug, p[0] + w, p[1] + 2 + o.y * 3, { ansicht: "north-east", silhouette: "#0c0618", alpha: 0.45 }); });
    g.restore();

    const dinge = [];
    ABSATZ.forEach(([x0, x1, z]) => dinge.push({ rang: z, male: () => absatz(g, x0, x1, z) }));
    dinge.push({ rang: ERKER[2], male: () => erker(g) });
    dinge.push({ rang: -1, male: () => { if (aktiv) leiter(g, d, u); } });
    pos.forEach((o, i) => {
      const f = d.kl[i];
      dinge.push({ rang: o.y > 0.45 || o.rast ? 99 + o.z : o.z + 0.1, male: () => {
        const steigt = hoehe(d, i, u + 0.06) - hoehe(d, i, u - 0.06) > 0.015, oben = o.z >= 11.9, steht = o.z < 0.05 || o.rast || oben;
        const p = P(o.x, o.y, o.z);
        if (steht || o.verletzt) K.glut(g, p[0], p[1], 16, 7, "10,6,18", 0.6);
        // Zug: greifen (Streckung, Bein hoch) - hochziehen (Stauchung) - Pause
        const roh = kf(f.z, u), phase = roh / ZUG - Math.floor(roh / ZUG + 1e-6), seite = Math.floor(roh / ZUG + 1e-6) % 2;
        let opt = { ansicht: "north-east", frame: 0 };
        if (o.verletzt) opt = { ansicht: "south" };
        else if (o.fallend) opt = { ansicht: "north-east", anim: "treffer", frame: Math.floor(t * 8), dreh: Math.sin(t * 7) * 0.28 };
        else if (oben) opt = { ansicht: "south" };
        else if (!steht) { opt.dreh = 0.09 * (seite ? 1 : 0.6); if (steigt && phase < 0.62) { opt.anim = "walk"; opt.frame = seite ? 1 : 5; opt.streck = 1.04; } else if (steigt) opt.streck = 0.97; }
        if (o.verletzt) { g.save(); g.beginPath(); g.rect(p[0] - 60, p[1] - 120, 120, 121); g.clip(); K.zeichneFigur(g, f.slug, p[0], p[1] + 15, opt); g.restore(); for (let j = 0; j < 4; j++) { const w = t * 3 + j * 1.57; g.fillStyle = "#ffe07a"; g.fillRect(p[0] + Math.cos(w) * 13, p[1] - 46 + Math.sin(w) * 5, 3, 3); } }
        else { // heller Saum in Teamfarbe, damit sich die Figur von der Mauer abhebt
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) K.zeichneFigur(g, f.slug, p[0] + dx, p[1] + dy, Object.assign({}, opt, { silhouette: FARBE[d.team], alpha: 0.85 }));
          K.zeichneFigur(g, f.slug, p[0], p[1], opt);
          if (!steht && !o.fallend) { const [gx, gz] = griffOrt(o.x - o.pendel, Math.floor(roh / ZUG + 1e-6) + 1); if (gz - o.z < 1.95 && gz - o.z > 1.0) griff(g, gx, gz, true); } }
        f._p = p; f._o = o;
      } });
    });
    dinge.sort((a, b) => a.rang - b.rang).forEach((x) => x.male());
    // Seile über den Figuren (am Gürtel befestigt)
    if (aktiv) {
      const col = FARBE[d.team];
      const haelt = (i) => faellt(d.kl[i], u);
      for (let i = 0; i < 2; i++) { const a = pos[i], b = pos[i + 1]; if (u < i + 1.4 || a.los || b.los) continue; seil(g, huefte(a), huefte(b), col, haelt(i) || haelt(i + 1)); }
      // Sicherung des Vorsteigers am nächsten Haken darunter
      const a = pos[0], amTop = d.schnitt && u >= 8.8 && u < d.schnitt.u;
      if (amTop) seil(g, { x: TOPHAKEN[0], y: TOPHAKEN[1], z: TOPHAKEN[2] }, huefte(a), col, true);
      else if (a.z > 3.0 && a.z < 11.5 && !d.leiter) { const hz = HAKEN_Z.filter((z) => z < a.z + 0.6).pop(), hx = HAKEN_X.reduce((m, x) => Math.abs(x - a.x) < Math.abs(m - a.x) ? x : m, 3.6); seil(g, { x: hx, y: 0.05, z: hz }, huefte(a), col, haelt(0)); }
      // Nemenlirea beugt sich über die Zinne
      if (lehner) { g.save(); g.beginPath(); g.rect(lehner.p[0] - 90, lehner.p[1] - 140, 180, 140 - 9); g.clip(); lehner.male(); g.restore(); }
      if (d.schnitt && u >= 8.8 && u < 14.5) { // oberster Haken, Messer, gekapptes Ende
        const h = P(...TOPHAKEN); g.fillStyle = "#14121a"; g.fillRect(h[0] - 4, h[1] - 4, 9, 9); g.fillStyle = "#e8eef6"; g.fillRect(h[0] - 2, h[1] - 2, 5, 5);
        if (u >= d.schnitt.u) { const w = Math.sin(t * 7) * 3 * klemm(1 - (u - d.schnitt.u) / 2, 0, 1); K.pxLinie(g, h, [h[0] + w, h[1] + 14], "#1a1008", 4); K.pxLinie(g, h, [h[0] + w, h[1] + 14], "#ffe9b0", 2); }
        if (u > 10.6 && u < d.schnitt.u + 0.35) { const saeg = u < d.schnitt.u - 0.15 ? Math.sin(u * 20) * 3 : 6, x = h[0] + 3 + saeg, y = h[1] + 6;
          K.pxLinie(g, [x - 6, y + 4], [x + 8, y - 6], "#10131a", 6); K.pxLinie(g, [x - 6, y + 4], [x + 8, y - 6], "#f2f6ff", 3); K.pxLinie(g, [x + 8, y - 6], [x + 15, y - 11], "#6a3c1c", 5);
          if (Math.sin(u * 20) > 0.5) { g.fillStyle = "#fff6c0"; g.fillRect(x - 11, y + 5, 3, 3); g.fillRect(x - 4, y + 10, 2, 2); } }
        if (u >= d.schnitt.u && u < d.schnitt.u + 0.5) { const r = (u - d.schnitt.u) / 0.5; for (let i = 0; i < 10; i++) { const w = i / 10 * 6.28; g.fillStyle = "rgba(255,246,190," + (1 - r) + ")"; g.fillRect(h[0] + Math.cos(w) * (6 + r * 18), h[1] + Math.sin(w) * (6 + r * 18), 3, 3); } }
      }
      steine(g, d, u, ortFest);
      warnung(g, d, u, ortFest, true);
    }
    // Lager und Wartende
    const liste = L.phase === "tausch" && L.seit < 1.2 ? [] : amWerk;
    lagerZeug(g, t, L, liste);
    // rote Karte: groß neben dem Schiri, in der erhobenen Hand
    if (aktiv && L.n === 2 && u >= ROT_U && u < 14.6) { const p = P(-1.0, -0.9, 14.25), f = sm((u - ROT_U) * 4), bh = 40 * f, bw = bh * karte.width / karte.height; K.pxLinie(g, [p[0] + 9, p[1] - 32], [p[0] + 24, p[1] - 38], "#241a1c", 6); K.pxLinie(g, [p[0] + 9, p[1] - 32], [p[0] + 24, p[1] - 38], "#d9a888", 4); g.drawImage(karte, p[0] + 21, p[1] - 38 - bh, bw, bh); }
    // Höhenmarken
    for (const z of [4, 8, 12]) { const a = P(0.75, 0.04, z), b = P(1.4, 0.04, z); K.pxLinie(g, a, b, "#f4e6c4", 2); schilder.push({ x: a[0] - 4, y: a[1] - 9, text: z + " m", farbe: "rgba(244,230,196,.45)" }); }
    // Namensschilder nur für die Beteiligten: Kletterer unter den Füßen, Werfer über dem Kopf
    if (aktiv && L.phase !== "ende" && !K.zustand.ganz) {   // in der Totale würden Namen die Figuren verdecken
      const fk = d.fokus.find((f) => u >= f.u0 && u < f.u1);
      if (fk) {
        (fk.k || []).forEach((i) => { const o = pos[i], p = P(o.x, o.y, o.z); schilder.push({ x: p[0], y: p[1] + 12, text: NAME[d.kl[i].slug], farbe: FARBE[d.team], fett: true }); });
        (fk.w || []).forEach((i) => { const w = d.wurf[i]._p, p = P(w[0], w[1], w[2]); schilder.push({ x: p[0], y: p[1] - (fk.schnitt || fk.schiri ? 68 : 88), text: NAME[d.wurf[i].slug], farbe: FARBE[1 - d.team], fett: true }); });
        if (fk.schiri) { const p = P(-1.0, -0.9, 14.25); schilder.push({ x: p[0] - 34, y: p[1] - 44, text: "Schiri", farbe: "#f4e6c4" }); }
      }
    }
    return { schilder };
  }

  /* ================= Kamera ================= */
  function kasten(pts, rand, minW, minH) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    x0 -= rand; x1 += rand; y0 -= rand; y1 += rand;
    const w = Math.max(x1 - x0, minW), h = Math.max(y1 - y0, minH), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    return [mx - w / 2, my - h / 2, mx + w / 2, my + h / 2];
  }
  const GANZ = [-225, -470, 455, 285];
  function ziel(t, wahl) {
    const D = lauf(wahl), L = lage(t), d = D[L.n];
    if (L.phase === "intro" || L.phase === "tausch") return GANZ;
    if (L.phase === "ende") return GANZ;
    const fk = d.fokus.find((f) => L.u >= f.u0 - 0.2 && L.u < f.u1);
    // Ruhige Kamera: im Fokus steht der Ausschnitt still (Lage zur Mitte des Ereignisses), sonst wandert er nur in Stufen mit der Höhe des Letzten
    const u = fk ? (fk.u0 + fk.u1) / 2 : L.u, pos = d.kl.map((f, i) => ort(d, i, u));
    const figK = (i) => { const o = pos[i]; return [P(o.x, o.y, o.z - 0.3), P(o.x, o.y, o.z + 2.2)]; };
    const figW = (i) => { const w = werferLage(d, L, i, u); return [P(w.x, w.y, w.z + 0.2), P(w.x, w.y, w.z + 2.9)]; };
    if (fk) {
      let pts = []; (fk.k || []).forEach((i) => pts.push(...figK(i))); (fk.w || []).forEach((i) => pts.push(...figW(i)));
      if (fk.schnitt) return kasten([...figK(0), P(TOPHAKEN[0] + 0.6, 0, 13.4)], 12, 150, 130);
      if (fk.schiri) { pts = [...figK(0), ...figW(0), P(-1.0, -0.9, 19.6), P(0.4, -0.9, 14.25)]; return kasten(pts, 14, 170, 190); }
      if (fk.glocke) pts.push(P(GLOCKE_X, 0, 14.4));
      return kasten(pts, 18, 190, 170);
    }
    const tief = Math.min(...pos.map((o) => o.z)), stufe = tief < 2.6 ? 0 : tief < 5.2 ? 2 : 4;
    const pts = [P(0.5, 0, stufe), P(11.5, 0, stufe), P(0.5, 0, 14.6), P(11.5, 0, 14.6)];
    return kasten(pts, 14, 300, 300);
  }

  /* ================= HUD ================= */
  const teamName = ["Vigilante Wranglers", "Armageddon Aftermath"];
  function satzText(D, L, st) {
    if (L.phase === "intro") return "Es zählen nur Höhenmeter.";
    if (L.phase === "ende") return Math.abs(st.s[0] - st.s[1]) < 0.05 ? "Unentschieden." : (st.s[0] > st.s[1] ? "Heim" : "Gast") + " gewinnt mit " + de(Math.abs(st.s[0] - st.s[1])) + " m Vorsprung.";
    const gegen = (n, u) => { const d = (seilSumme(D[n], u) - seilSumme(D[n - 1], Math.min(u, DAUER_D[n - 1]))) / 3; return Math.abs(d) < 0.05 ? "Gast ist gleichauf mit dem Geist" : "Gast liegt " + de(Math.abs(d)) + " m " + (d > 0 ? "über" : "unter") + " dem Geist"; };
    const vorn = () => { const d = st.s[0] - st.s[1]; return Math.abs(d) < 0.05 ? "Gleichauf." : (d > 0 ? "Heim " : "Gast ") + "führt mit " + de(Math.abs(d)) + " m"; };
    if (L.phase === "tausch") return L.n === 0 ? "Heim beginnt." : vorn();
    if (L.n === 0) return "Heim legt vor";
    if (L.n === 2) return "Heim legt vor. Gast braucht danach " + de(Math.max(0, st.s[0] - st.s[1] + 0.1)) + " m";
    if (L.n === 3) { const f = st.s[0] - st.s[1] + 0.1; return f > 0.1 ? "Gast fehlen noch " + de(f) + " m zum Sieg" : "Gast ist vorbei und führt"; }
    return gegen(L.n, L.u);
  }
  function endTafel(D, st) {
    const alle = []; D.forEach((x) => x.kl.forEach((f, i) => alle.push({ slug: f.slug, h: hoehe(x, i, DAUER_D[x.nr]), t: x.team })));
    const spalte = (tm) => '<div style="border-top:.25rem solid ' + FARBE[tm] + ';padding-top:.4rem"><div style="font-size:1.05rem;color:' + FARBE[tm] + '">' + (tm ? "Gast" : "Heim") + " · beste Kletterer</div><div style=\"font-size:2.5rem;font-weight:700;color:#fff;line-height:1.15\">" + de(st.s[tm]) + " m</div>" +
      alle.filter((a) => a.t === tm).sort((a, b) => b.h - a.h).slice(0, 3).map((a, i) => '<div style="display:flex;align-items:center;gap:.5rem;margin-top:.3rem;font-size:' + (i ? 1.15 : 1.35) + 'rem"><img src="' + K.portrait(a.slug) + '" style="width:2.3rem;height:2.3rem;border-radius:.35rem;border:2px solid ' + FARBE[tm] + ';image-rendering:pixelated"><span style="flex:1;text-align:left;white-space:nowrap">' + NAME[a.slug] + '</span><b style="color:#f0c35a;white-space:nowrap">' + de(a.h) + " m</b></div>").join("") + "</div>";
    const diff = Math.abs(st.s[0] - st.s[1]);
    return '<h2>' + (diff < 0.05 ? "Unentschieden" : (st.s[0] > st.s[1] ? "Heim" : "Gast") + " gewinnt um " + de(diff) + " m") + "</h2>" +
      '<div style="display:grid;grid-template-columns:15rem 15rem;gap:1.4rem;margin:.3rem 0 .5rem">' + spalte(0) + spalte(1) + "</div>" +
      '<div style="display:flex;align-items:center;justify-content:center;gap:.6rem;font-size:1.15rem;color:#ff8a80;border-top:1px solid rgba(244,230,196,.3);padding-top:.45rem"><img src="' + BILDER.karte + '" style="height:2.2rem;image-rendering:pixelated"><span>Nemenlirea, Seil gekappt: 2 m Abzug für Gast</span></div>';
  }
  function hud(t, wahl) {
    const D = lauf(wahl), L = lage(t), d = D[L.n], u = L.u, st = stand(D, L), aktiv = L.phase === "lauf";
    const rest = aktiv ? Math.ceil(DAUER_D[L.n] - u) : L.phase === "ende" ? 0 : DAUER_D[L.n];
    const zeilenK = d.kl.map((f, i) => {
      const s = f.status.find((q) => u >= q[0] && u < q[1]), h = L.phase === "tausch" || L.phase === "intro" ? 0 : hoehe(d, i, u), o = L.phase === "lauf" ? ort(d, i, u) : null;
      return { slug: f.slug, name: NAME[f.slug], farbe: FARBE[d.team], wert: de(h) + " m", kraft: kf(f.kraft, u), aus: verletztAb(f, u), status: s ? s[2] : h >= 11.99 ? "am Ziel" : o && o.rast ? "rastet" : u > 0.5 ? "klettert" : "bereit" };
    });
    const zeilenW = d.wurf.map((w, i) => {
      let status = "wartet";
      for (const s of d.steine) if (s.w === i) { if (u > s.u - 3.2 && u < s.u - 1.45) status = s.schwer ? "hebt schweren Stein" : "zielt"; else if (u >= s.u - 1.45 && u < s.u + 0.3) status = "wirft"; else if (u >= s.u + 0.3 && u < s.u + 3) status = "lädt nach"; }
      if (d.oel && d.oel.w === i && u > d.oel.u - 0.8 && u < d.oel.u + 2.4) status = "gießt Öl";
      if (d.leiter && d.leiter.w === i && u > d.leiter.u - 1.6 && u < d.leiter.u + 1) status = "drückt die Leiter weg";
      if (w.lehnt && u >= w.lehnt[0] && u < w.rot) status = "kappt das Seil";
      const rot = w.rot && u >= w.rot; if (rot) status = "Rot, muss von der Mauer";
      return { slug: w.slug, name: NAME[w.slug], farbe: FARBE[1 - d.team], wert: "", kraft: kf(w.kraft, u), aus: rot, status };
    });
    let ereignis = "";
    if (aktiv) for (const e of d.ev) if (u >= e[0]) ereignis = e[1];
    let tafel = null;
    const zs = () => ({ text: "Heim " + de(st.s[0]) + " m   gegen   Gast " + de(st.s[1]) + " m" });
    if (L.phase === "intro") tafel = t < 3.4 ? { titel: "Mauersturm", zeilen: [{ text: "Vigilante Wranglers gegen Armageddon Aftermath" }, { text: "Drei klettern, drei werfen. Dann wird getauscht.", farbe: "#f0c35a" }] } : null;
    if (L.phase === "tausch") tafel = { titel: "Tausch", zeilen: [zs(), { text: "Jetzt klettert " + ["Heim, Seil 1", "Gast, Seil 1", "Heim, Seil 2", "Gast, Seil 2"][L.n], farbe: FARBE[d.team] }] };
    if (L.phase === "ende" && t > START[3] + DAUER_D[3] + 1.2) tafel = { html: endTafel(D, st) };
    return { teams: [{ name: "Heim", farbe: HEIM, wert: de(st.s[0]) + " m" }, { name: "Gast", farbe: GAST, wert: de(st.s[1]) + " m" }], mitte: ["Durchgang " + (L.n + 1) + " von 4", L.phase === "ende" ? "Schluss" : "noch " + rest + " s"], satz: satzText(D, L, st),
      links: L.phase === "ende" || L.phase === "intro" ? null : { titel: (d.team ? "Gast" : "Heim") + " klettert", zeilen: zeilenK },
      rechts: L.phase === "ende" || L.phase === "intro" ? null : { titel: (d.team ? "Heim" : "Gast") + " wirft", zeilen: zeilenW }, ereignis, tafel };
  }

  /* Prüfzugriff für das Testskript: gerechnete und gezeichnete Lage aller Kletterer */
  window.__mauer = {
    dauer: GESAMT, start: START, lage,
    pruef(t, wahl) {
      const D = lauf(wahl), L = lage(t), d = D[L.n], h = hud(t, wahl), st = stand(D, L);
      const kl = d.kl.map((f, i) => { const o = L.phase === "lauf" || L.phase === "ende" ? ort(d, i, L.u) : null; const bild = o && f._p ? ((o.x + o.y) * K.KX / 2 - f._p[1]) / K.PPM : null; return { slug: f.slug, o, bild, wert: h.links ? parseFloat(h.links.zeilen[i].wert.replace(",", ".")) : null }; });
      let nem = null; if (d.schnitt && L.phase === "lauf" && L.u >= 10.8 && L.u < d.schnitt.u) { const w = werferLage(d, L, 0, L.u), o = kl[0].o; nem = Math.hypot(w.x - o.x, w.y - o.y, (w.z + 0.2) - (o.z + 1.6)); }
      const geist = L.phase === "lauf" && L.n % 2 ? seilSumme(d, L.u) - seilSumme(D[L.n - 1], Math.min(L.u, DAUER_D[L.n - 1])) : null;
      return { phase: L.phase, n: L.n, u: L.u, kl, nem, geist, s: st.s };
    },
  };

  const knoepfe = [{ k: "warte", text: "Wartet!" }, { k: "zieh", text: "Zieh ihn mit!" }, { k: "alles", text: "Alles raus!" }];
  const stop = (id, n, u) => ({ id, t0: START[n] + u - 3.6, t1: START[n] + u, knoepfe });
  const ERGEBNIS = {
    s1: { warte: [true, "Zuruf hat gewirkt: Der Stein fällt vorbei."], zieh: [false, "Zuruf ging schief: Impulse ist zu müde, beide rutschen."], alles: [false, "Zuruf ging schief: viel zu früh, die Kraft ist weg."] },
    s2: { zieh: [true, "Zuruf hat gewirkt: Tollim KS gewinnt 2 m."], warte: [false, "Zuruf ging schief: Es flog nichts, 2 s verschenkt."], alles: [false, "Zuruf ging schief: viel zu früh, die Kraft läuft leer."] },
    s3: { alles: [true, "Zuruf hat gewirkt: Heim holt die letzten Meter."], zieh: [false, "Zuruf ging schief: Black Death ist müde, beide rutschen."], warte: [false, "Zuruf ging schief: Es flog nichts auf sie zu, 2 s verschenkt."] },
  };

  K.fassung({
    id: "1", titel: "Mauersturm", dauer: GESAMT, figuren: FIGUREN, bilder: BILDER, maxZoom: 3.3, ganz: GANZ,
    bereit, zeichne, ziel, hud,
    stops: [stop("s1", 0, 7.6), stop("s2", 2, 6.4), stop("s3", 2, 16)],
    ergebnis: (s, wahl) => { const e = ERGEBNIS[s.id][wahl[s.id]]; return e ? { gut: e[0], text: e[1] } : null; },
    momente: [[START[0] + 6.4, "Stein und Sturz ins Seil"], [START[0] + 9.8, "Partner hält"], [START[1] + 3.8, "Öl"], [START[1] + 8.2, "Leiter kippt"], [START[1] + 12.8, "Starker zieht Schwachen"], [START[2] + 3.6, "Zuruf im Vorstieg"],
      [START[2] + 10.2, "Seil kappen, Rot"], [START[2] + 16.2, "Schwerer Stein"], [START[3] + 8.0, "Halten bis zuletzt"], [START[3] + 18.4, "Glocke"]].map(([t, titel]) => ({ t, titel })),
    erklaer: {
      punkte: ["Drei am Seil klettern die Mauer hoch, drei Gegner werfen von oben. Danach wird getauscht.", "Es zählen nur Höhenmeter. Ein Treffer kostet Kraft und Zeit, er bringt keinen Punkt.",
        "Der Geist an der Mauer zeigt, wie hoch die Gegner zur selben Zeit waren. Wer darüber klettert, liegt vorn.", "Dreimal darfst du rufen. Der richtige Ruf zur richtigen Lage bringt Meter, der falsche kostet sie."],
      tabelle: [["Ausdauer", "26", "Kraft: greifen, halten, ziehen", "Würfe aus demselben Vorrat"], ["Entschlossenheit", "16", "klettert müde weiter", "wirft auch müde weiter"], ["Tempo", "12", "Griffe je Sekunde", "schneller nachladen"], ["Geschick", "12", "sicherer Griff, ausweichen", "genauer zielen"],
        ["Gesundheit", "10", "Treffer und Stürze wegstecken", "nur beim Klettern"], ["Kraft", "8", "Gestürzte halten, Partner ziehen", "schwere Steine"], ["Aufmerksamkeit", "8", "Steinschatten früh sehen", "den Moment wählen"], ["Wille", "8", "am Seil nicht loslassen", "nur beim Klettern"]],
    },
  });
})();
