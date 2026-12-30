/* Fassung 2 „Drei Versuche“: Boulder-Halle bei Nacht, zwei gespiegelte Kletterblöcke, sechs Duelle. Alles gestellt, nichts gerechnet.
   Welt: Vorderkante bei (0,0). Linker Block (Heim) Fläche +y, rechter Block (Gast) Fläche +x. Fläche je (u = 0 außen .. W vorn, z hoch, d Vorsprung). */
"use strict";
(function () {
  const K = window.Kern, { P, sm, klemm, lerp, hash, kf, leinwand } = K;
  const HEIM = "#F2A03D", GAST = "#45B0C9", FARBE = [HEIM, GAST];
  const NAME = { impulse: "Impulse", knoedelsohn: "Knoedelsohn", cyra: "Cyra", "black-death": "Black Death", "ser-camelot": "Ser Camelot", "tollim-ks": "Tollim KS",
    nemenlirea: "Nemenlirea", robotnik: "Robotnik", ashanti: "Ashanti", teravolt: "Teravolt", katniss: "Katniss", vigil: "Vigil" };
  const TEAM = [["impulse", "knoedelsohn", "black-death", "ser-camelot", "cyra", "tollim-ks"], ["nemenlirea", "robotnik", "ashanti", "teravolt", "katniss", "vigil"]];
  const S = "../sprites/arena/", C = S + "climbing/";
  const BILDER = {
    pano: "../sprites/kulissen/climbing-halle/panorama.png", tribuene: C + "halle_tribuene.png", licht: C + "halle_scheinwerfer.png", buzzer: C + "halle_buzzer.png",
    griff0: C + "halle_griffe_gelb.png", griff1: C + "halle_griffe_blau.png", matte: S + "climbing_matte.png", bank: S + "takeshi-iso/bank.png",
    volk_a: S + "tdm/publikum_sitz_a.png", volk_b: S + "tdm/publikum_sitz_b.png", jubel: S + "tdm/publikum_jubel_a.png", jubel2: S + "tdm/publikum_jubel_b.png",
    kreide: C + "fx-climbing-kreide-lite.png", buzz: C + "fx-climbing-buzzer-lite.png", beutel: S + "climbing_kreidebeutel.png", sack: S + "climbing_seilsack.png",
    gelb: "../sprites/dirty-sport/karte-gelb.png",
  };
  const FIGUREN = Object.keys(NAME).concat("__schiri");

  /* ================= Block-Geometrie ================= */
  const W = 5, H = 5.7, HI = 2.3;   // HI: hintere Kante der Deckfläche
  const AUFGABE = ["Platte", "Überhang", "Kante"];
  const US = [0, 1.25, 2.5, 3.75, 5];
  /* Höhen und Vorsprung je Aufgabe: Platte lehnt zurück, Überhang springt 1,5 m vor, Kante hat eine Rippe */
  const PROFIL = [
    { zs: [0, 1.2, 2.3, 3.4, 4.5, 5.7], d: [0.42, 0.2, -0.02, -0.22, -0.4, -0.55], rippe: [0.1, -0.05, 0.05, 0.3, 0], jit: 0.11 },
    { zs: [0, 1.2, 2.3, 4.0, 4.8, 5.7], d: [0, -0.02, 0.1, 1.45, 1.5, 1.42], rippe: [0.1, 0, 0, 0.08, 0], jit: 0.08 },
    { zs: [0, 1.3, 2.4, 3.5, 4.6, 5.7], d: [0.28, 0.2, 0.05, 0.12, 0.4, 0.42], rippe: [0, 0.72, 0.18, -0.08, 0], jit: 0.12 },
  ];
  const KNOTEN = PROFIL.map((p, a) => p.zs.map((z, j) => US.map((u, i) => p.d[j] + p.rippe[i] * (j === 0 ? 0.4 : 1) + (i > 0 && i < 4 && j > 0 ? (hash(i, j, 300 + a) - 0.5) * 2 * p.jit : 0))));
  function tiefe(a, u, z) {
    const p = PROFIL[a], zs = p.zs; u = klemm(u, 0, W); z = klemm(z, 0, H);
    let i = 0; while (i < 3 && u > US[i + 1]) i++; let j = 0; while (j < zs.length - 2 && z > zs[j + 1]) j++;
    const fu = (u - US[i]) / (US[i + 1] - US[i]), fz = (z - zs[j]) / (zs[j + 1] - zs[j]), k = KNOTEN[a];
    return lerp(lerp(k[j][i], k[j][i + 1], fu), lerp(k[j + 1][i], k[j + 1][i + 1], fu), fz);
  }
  /* Fläche (u,z,d) -> Weltmeter; die Vorderkante ist auf Gehrung geschnitten */
  const welt = (s, u, z, d) => { const q = -W + u * (W + d) / W; return s === 0 ? [q, d, z] : [d, q, z]; };
  const PW = (s, u, z, d) => { const q = welt(s, u, z, d); return P(q[0], q[1], q[2]); };
  const auf = (a, s, u, z, raus) => PW(s, u, z, tiefe(a, u, z) + (raus || 0));

  const LICHT = (() => { const v = [0.42, 0.78, 0.5], n = Math.hypot(...v); return v.map((x) => x / n); })();
  const SICHT = [1, 1, 0.857];
  const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  function normale(p0, p1, p2) { let n = kreuz(minus(p1, p0), minus(p2, p0)); const l = Math.hypot(...n) || 1; n = n.map((x) => x / l); return n; }
  const FARBEN = { holz: [190, 149, 102], grau: [146, 148, 162], petrol: [60, 118, 130], dunkel: [86, 88, 108], creme: [200, 186, 158] };
  /* Feldfarben je Aufgabe, Zeile von unten */
  const FELDER = [
    [["dunkel", "grau", "grau", "dunkel"], ["grau", "creme", "grau", "holz"], ["creme", "creme", "holz", "grau"], ["grau", "holz", "creme", "creme"], ["petrol", "grau", "creme", "grau"]],
    [["dunkel", "dunkel", "grau", "dunkel"], ["grau", "petrol", "grau", "grau"], ["holz", "holz", "petrol", "holz"], ["petrol", "petrol", "grau", "petrol"], ["grau", "holz", "holz", "grau"]],
    [["dunkel", "grau", "dunkel", "dunkel"], ["dunkel", "holz", "petrol", "grau"], ["petrol", "holz", "creme", "creme"], ["grau", "holz", "creme", "creme"], ["grau", "petrol", "grau", "holz"]],
  ];
  const rgb = (c, f) => "rgb(" + c.map((v) => klemm(v * f, 0, 255) | 0).join(",") + ")";
  function dreieck(g, pts, farbe) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fillStyle = farbe; g.fill(); g.strokeStyle = farbe; g.lineWidth = 0.8; g.stroke(); }
  /* Verdeckung: wie weit springt darüber etwas vor */
  const schatten = (a, u, z) => { let m = 0; for (let h = 0.3; h <= 2.0; h += 0.3) if (z + h <= H) m = Math.max(m, tiefe(a, u, z + h) - tiefe(a, u, z)); return klemm((m - 0.25) / 0.9, 0, 1); };

  /* Volumen: {u, z, r, h, ecken, f} */
  const VOLUMEN = [
    [{ u: 0.8, z: 1.5, r: 0.5, h: 0.28, f: "petrol" }, { u: 1.0, z: 4.6, r: 0.62, h: 0.34, f: "holz" }, { u: 4.3, z: 1.2, r: 0.42, h: 0.22, f: "dunkel" }, { u: 4.2, z: 5.1, r: 0.3, h: 0.16, f: "petrol" }],
    [{ u: 0.8, z: 1.4, r: 0.55, h: 0.45, f: "holz" }, { u: 4.35, z: 1.15, r: 0.5, h: 0.4, f: "petrol" }, { u: 0.75, z: 4.85, r: 0.5, h: 0.3, f: "holz" }, { u: 4.45, z: 3.4, r: 0.42, h: 0.3, f: "dunkel" }],
    [{ u: 0.7, z: 1.3, r: 0.6, h: 0.45, f: "holz" }, { u: 1.35, z: 3.0, r: 0.72, h: 0.5, f: "petrol" }, { u: 0.95, z: 4.75, r: 0.5, h: 0.34, f: "holz" }, { u: 4.6, z: 1.0, r: 0.34, h: 0.24, f: "petrol" }],
  ];
  function volumen(g, a, s, v, nr) {
    const n = 3 + ((nr + a) % 2), basis = [];
    for (let i = 0; i < n; i++) { const w = i / n * 6.2832 + hash(nr, a, 7) * 6 + (s ? 0 : 0); const u = klemm(v.u + Math.cos(w) * v.r, 0.08, W - 0.08), z = klemm(v.z + Math.sin(w) * v.r * 0.9, 0.3, H - 0.1); basis.push([u, z, tiefe(a, u, z)]); }
    const spitze = welt(s, v.u, v.z, tiefe(a, v.u, v.z) + v.h);
    g.save(); g.globalAlpha = 0.38; dreieck(g, basis.map(([u, z, d]) => PW(s, u + 0.05, Math.max(0, z - 0.36), tiefe(a, u + 0.05, z - 0.36))), "#0c0818"); g.restore();
    for (let i = 0; i < n; i++) {
      const p0 = welt(s, ...basis[i]), p1 = welt(s, ...basis[(i + 1) % n]); let nv = normale(p0, p1, spitze);
      const mitte = welt(s, v.u, v.z, tiefe(a, v.u, v.z) - 0.4), m = [(p0[0] + p1[0] + spitze[0]) / 3, (p0[1] + p1[1] + spitze[1]) / 3, (p0[2] + p1[2] + spitze[2]) / 3];
      if (nv[0] * (m[0] - mitte[0]) + nv[1] * (m[1] - mitte[1]) + nv[2] * (m[2] - mitte[2]) < 0) nv = nv.map((x) => -x);
      if (nv[0] * SICHT[0] + nv[1] * SICHT[1] + nv[2] * SICHT[2] <= 0) continue;
      const hell = 0.46 + 0.78 * Math.max(0, nv[0] * LICHT[0] + nv[1] * LICHT[1] + nv[2] * LICHT[2]);
      const q = [p0, p1, spitze].map((x) => P(x[0], x[1], x[2])); dreieck(g, q, rgb(FARBEN[v.f], hell));
      K.pxLinie(g, q[0], q[2], "rgba(255,236,200,.28)", 1); K.pxLinie(g, q[0], q[1], "rgba(14,8,20,.55)", 1);
    }
  }
  function flaecheMalen(g, a, s) {
    const p = PROFIL[a];
    for (let j = 0; j < p.zs.length - 1; j++) for (let i = 0; i < 4; i++) {
      const ecke = (ii, jj) => [US[ii], p.zs[jj], KNOTEN[a][jj][ii]];
      const A = ecke(i, j), B = ecke(i + 1, j), Cc = ecke(i + 1, j + 1), D = ecke(i, j + 1);
      const tris = (i + j) % 2 ? [[A, B, D], [B, Cc, D]] : [[A, B, Cc], [A, Cc, D]];
      tris.forEach((tri, n) => {
        const w = tri.map((q) => welt(s, q[0], q[1], q[2])); let nv = normale(w[0], w[1], w[2]); if (s === 0 ? nv[1] < 0 : nv[0] < 0) nv = nv.map((x) => -x);
        const cu = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cz = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
        const hell = (0.44 + 0.76 * Math.max(0, nv[0] * LICHT[0] + nv[1] * LICHT[1] + nv[2] * LICHT[2])) * (1 - 0.34 * schatten(a, cu, cz)) * (0.9 + 0.16 * cz / H) * (n ? 0.97 : 1.03);
        dreieck(g, w.map((x) => P(x[0], x[1], x[2])), rgb(FARBEN[FELDER[a][j][i]], hell));
      });
    }
    // Körnung der Beschichtung und Bohrlöcher
    for (let n = 0; n < 1500; n++) { const u = hash(n, 1, 310 + a) * (W - 0.1) + 0.05, z = hash(n, 2, 310 + a) * (H - 0.1) + 0.05, q = auf(a, s, u, z); g.fillStyle = hash(n, 3, 310) > 0.5 ? "rgba(255,240,214,.16)" : "rgba(16,10,30,.2)"; g.fillRect(q[0] | 0, q[1] | 0, 1, 1); }
    for (let z = 0.45; z < H - 0.2; z += 0.42) for (let u = 0.35; u < W - 0.15; u += 0.46) { const q = auf(a, s, u + ((z / 0.42) % 2) * 0.1, z); g.fillStyle = "rgba(14,8,22,.55)"; g.fillRect(q[0] | 0, q[1] | 0, 2, 1); g.fillStyle = "rgba(255,238,206,.34)"; g.fillRect(q[0] | 0, (q[1] | 0) + 1, 2, 1); }
    // Fugen zwischen den Platten
    const linie = (pts, f, dk) => { for (let i = 1; i < pts.length; i++) K.pxLinie(g, auf(a, s, pts[i - 1][0], pts[i - 1][1]), auf(a, s, pts[i][0], pts[i][1]), f, dk || 1); };
    for (let j = 1; j < p.zs.length - 1; j++) linie([0, 1.25, 2.5, 3.75, 5].map((u) => [u, p.zs[j]]), a === 1 && (j === 2 || j === 3) ? "rgba(255,232,190,.75)" : "rgba(16,10,28,.34)", a === 1 && j === 3 ? 2 : 1);
    for (let i = 1; i < 4; i++) linie(p.zs.map((z) => [US[i], z]), a === 2 && i === 1 ? "rgba(255,232,190,.7)" : "rgba(16,10,28,.22)", a === 2 && i === 1 ? 2 : 1);
    VOLUMEN[a].forEach((v, n) => volumen(g, a, s, v, n));
    // Sockelleiste
    for (let i = 0; i < 20; i++) { const u0 = i * W / 20, u1 = u0 + W / 20; dreieck(g, [auf(a, s, u0, 0, 0.02), auf(a, s, u1, 0, 0.02), auf(a, s, u1, 0.24, 0.02), auf(a, s, u0, 0.24, 0.02)], s ? "#141726" : "#1e2236"); }
  }
  /* Deckfläche beider Blöcke mit Ausklinkung hinten */
  function deckel(g, a) {
    const d5 = KNOTEN[a][KNOTEN[a].length - 1];
    const vorn0 = US.map((u, i) => PW(0, u, H, d5[i])), vorn1 = US.map((u, i) => PW(1, u, H, d5[i]));
    const punkte = vorn0.concat(vorn1.slice().reverse(), [P(-HI, -W, H), P(-HI, -HI, H), P(-W, -HI, H)]);
    dreieck(g, punkte, "#3a3d58");
    g.save(); g.beginPath(); punkte.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.clip();
    for (let k = -14; k < 6; k++) K.pxLinie(g, P(k * 0.7, -6, H), P(k * 0.7, 3, H), "rgba(20,18,38,.35)", 1);
    K.glut(g, 0, P(-1.5, -1.5, H)[1], 90, 40, "170,190,255", 0.25); g.restore();
    const rand = (pts, f, dk) => { for (let i = 1; i < pts.length; i++) K.pxLinie(g, pts[i - 1], pts[i], f, dk); };
    rand([P(-W, -HI, H), P(-HI, -HI, H), P(-HI, -W, H), vorn1[0]], "#6a6f94", 2); rand([vorn0[0], P(-W, -HI, H)], "#6a6f94", 2);
    rand(vorn0, "#8a521c", 5); rand(vorn0, HEIM, 3); rand(vorn1, "#1f6070", 5); rand(vorn1, GAST, 3);
    rand([vorn0[4], P(-HI, -HI, H)], "rgba(14,10,28,.8)", 3);
  }
  function kanten(g, a) {
    const zs = PROFIL[a].zs, n = zs.length;
    for (let j = 1; j < n; j++) {
      for (const s of [0, 1]) K.pxLinie(g, PW(s, 0, zs[j - 1], KNOTEN[a][j - 1][0]), PW(s, 0, zs[j], KNOTEN[a][j][0]), "#171426", 3);
      const e0 = PW(0, W, zs[j - 1], KNOTEN[a][j - 1][4]), e1 = PW(0, W, zs[j], KNOTEN[a][j][4]);
      K.pxLinie(g, [e0[0] + 1, e0[1]], [e1[0] + 1, e1[1]], "#15101f", 3); K.pxLinie(g, [e0[0] - 1, e0[1]], [e1[0] - 1, e1[1]], "rgba(240,226,192,.6)", 1);
    }
  }
  const BLOCK = [], BW = 420, BH = 330, BOX = 210, BOY = 260;
  function blockBauen(a) {
    const c = leinwand(BW, BH), g = c.getContext("2d"); g.translate(BOX, BOY);
    deckel(g, a); flaecheMalen(g, a, 1); flaecheMalen(g, a, 0); kanten(g, a); return c;
  }

  /* ================= Halle ================= */
  const OX = 1100, OY = 760, WB = 2200, HB = 1300;
  let hinten, griffe = [[], []], karte;
  function pixel(c, f) { const g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) f(a, i); g.putImageData(d, 0, 0); return c; }
  function zuschnitt(img) {
    const k = leinwand(img.width, img.height); k.getContext("2d").drawImage(img, 0, 0); const d = k.getContext("2d").getImageData(0, 0, k.width, k.height).data;
    let x0 = k.width, y0 = k.height, x1 = 0, y1 = 0; for (let y = 0; y < k.height; y++) for (let x = 0; x < k.width; x++) if (d[(y * k.width + x) * 4 + 3] > 120) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const c = leinwand(x1 - x0 + 1, y1 - y0 + 1); c.getContext("2d").drawImage(k, -x0, -y0); return c;
  }
  const raute = (x0, x1, y0, y1, z) => [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)];
  function platte(g, x0, x1, y0, y1, z0, z1, oben, links, rechts, rand) {
    K.vieleck(g, [P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0)], links);
    K.vieleck(g, [P(x1, y1, z1), P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0)], rechts);
    K.vieleck(g, raute(x0, x1, y0, y1, z1), oben, rand, 1);
  }
  const MATTE_V = 1.9;   // so weit reicht die Matte vor die Flächen
  function halle() {
    hinten = leinwand(WB, HB); const g = hinten.getContext("2d"); g.translate(OX, OY); g.imageSmoothingEnabled = false;
    const gr = g.createLinearGradient(0, -OY, 0, 120); gr.addColorStop(0, "#070a16"); gr.addColorStop(0.55, "#141a33"); gr.addColorStop(1, "#1c2040"); g.fillStyle = gr; g.fillRect(-OX, -OY, WB, HB);
    const pano = K.bild("pano"); g.save(); g.globalAlpha = 0.5; g.filter = "brightness(.62) saturate(.7)"; for (const k of [-1, 0, 1]) { g.save(); g.translate(k * 1000, 0); if (k) g.scale(-1, 1); g.drawImage(pano, -500, -520, 1000, 495); g.restore(); } g.restore();
    // Traversen mit Fahnen an der Decke
    for (let y of [-372, -360]) { g.fillStyle = "#0a0d1a"; g.fillRect(-OX, y, WB, 4); }
    for (let x = -OX; x < WB - OX; x += 14) K.pxLinie(g, [x, -368], [x + 7, -356], "#0a0d1a", 2);
    // Tribüne: drei Ränge mit Publikum
    const trib = K.bild("tribuene");
    const rang = (yf, f, hell) => {
      const w = trib.width * f, h = trib.height * f;
      for (let i = -9; i <= 9; i++) { const x = i * (w - 6); g.filter = "brightness(" + hell + ") saturate(.75)"; g.drawImage(trib, x - w / 2, yf - h, w, h);
        for (let r = 0; r < 3; r++) { const im = K.bild(hash(i, r, 5) > 0.5 ? "volk_a" : "volk_b"), v = f * 0.56; g.filter = "brightness(" + (hell * 0.95) + ") saturate(.8)"; g.drawImage(im, x - im.width * v / 2 + (hash(i, r, 6) - 0.5) * 10, yf - h * 0.93 + r * h * 0.21, im.width * v, im.height * v); }
        g.filter = "none"; }
    };
    rang(-138, 1.15, 0.36); rang(-96, 1.3, 0.48);
    g.fillStyle = "#10142a"; g.fillRect(-OX, -98, WB, 10); for (let x = -OX; x < WB - OX; x += 96) { g.fillStyle = x % 192 ? "#2b7f8c" : "#b97a2c"; g.fillRect(x + 8, -96, 70, 5); }
    // Hallenboden
    const bo = g.createLinearGradient(0, -88, 0, 320); bo.addColorStop(0, "#161a2e"); bo.addColorStop(1, "#090b16"); g.fillStyle = bo; g.fillRect(-OX, -88, WB, HB);
    for (let i = 0; i < 260; i++) K.glut(g, hash(i, 1, 21) * WB - OX, -60 + hash(i, 2, 21) * 380, 20 + hash(i, 3, 21) * 60, 8 + hash(i, 4, 21) * 16, hash(i, 5, 21) > 0.6 ? "110,120,190" : "0,0,8", 0.14);
    for (const [x, c] of [[-330, "242,160,61"], [330, "69,176,201"]]) K.glut(g, x, 40, 210, 90, c, 0.2);
    // Bühne
    platte(g, -9.0, 4.6, -9.0, 4.6, -1.0, -0.4, "#2a2c42", "#1b1c2e", "#121321", "#565a7c");
    for (let i = -8; i <= 4; i += 1.3) { K.pxLinie(g, P(i, -9, -0.4), P(i, 4.6, -0.4), "rgba(8,8,20,.35)", 1); }
    K.vieleck(g, raute(-8.6, 4.2, -8.6, 4.2, -0.4), null, "rgba(240,195,90,.45)", 2);
    for (let i = 0; i < 14; i++) { const x = -8.6 + i * 0.95; for (const q of [P(x, 4.6, -0.68), P(4.6, x, -0.68)]) { g.fillStyle = "#ffe6a8"; g.fillRect(q[0] - 2, q[1] - 1, 4, 3); K.glut(g, q[0], q[1], 11, 7, "255,210,130", 0.5); } }
    // Matten: dicke blaue Kissen vor beiden Flächen
    const matte = K.bild("matte");
    const kissen = (x0, x1, y0, y1) => {
      platte(g, x0, x1, y0, y1, -0.4, 0, "#2b4c96", "#1d3166", "#142248", null);
      K.flaeche(g, matte, [x0, y0, 0], [1, 0, 0], [0, 1, 0], x1 - x0, y1 - y0, { s: 36, farbe: "rgba(36,66,148,.66)" });
      K.vieleck(g, raute(x0, x1, y0, y1, 0), null, "#0f1a3a", 2);
      K.pxLinie(g, P(x0, y1, 0), P(x1, y1, 0), "#6f93dd", 1); K.pxLinie(g, P(x1, y1, 0), P(x1, y0, 0), "#4c6db8", 1);
    };
    const xs = [-5.4, -3.6, -1.8, 0, MATTE_V];
    for (let i = 0; i < 4; i++) kissen(xs[i], xs[i + 1], -0.0, MATTE_V);
    for (let i = 0; i < 3; i++) kissen(0, MATTE_V, xs[i], xs[i + 1]);
    // Schatten der Blöcke auf der Matte
    for (const [a, b] of [[P(-W, 0, 0), P(0, 0, 0)], [P(0, 0, 0), P(0, -W, 0)]]) K.vieleck(g, [a, b, [b[0], b[1] + 15], [a[0], a[1] + 15]], "rgba(6,4,24,.38)");
    // Rand der Halle: Seilsäcke, Kreide
    const ding = (k, x, y, f) => { const im = K.bild(k), p = P(x, y, -0.4); K.glut(g, p[0], p[1], im.width * f * 0.5, im.width * f * 0.2, "4,4,14", 0.6); g.drawImage(im, Math.round(p[0] - im.width * f / 2), Math.round(p[1] - im.height * f + 3), im.width * f, im.height * f); };
    ding("sack", -6.6, 1.4, 1); ding("sack", 1.4, -6.6, 1); ding("beutel", -5.9, 2.2, 0.9); ding("beutel", 2.4, -5.9, 0.9);
  }

  function bereit() {
    halle();
    for (let a = 0; a < 3; a++) BLOCK[a] = blockBauen(a);
    for (const s of [0, 1]) { const im = K.bild("griff" + s); for (let i = 0; i < 8; i++) { const c = leinwand(32, 32); c.getContext("2d").drawImage(im, (i % 4) * 32, Math.floor(i / 4) * 32, 32, 32, 0, 0, 32, 32); griffe[s].push(zuschnitt(c)); } }
    karte = zuschnitt(K.bild("gelb"));
  }
  /* kleines Bild eines Griffs in passender Größe (weich verkleinert, dann harte Kante und dunkler Rand) */
  const KLEIN = {};
  function griffBild(s, nr, gr) {
    const key = s + "|" + nr + "|" + gr; if (KLEIN[key]) return KLEIN[key];
    const im = griffe[s][nr % 8], f = gr / Math.max(im.width, im.height), w = Math.max(3, Math.round(im.width * f)), h = Math.max(3, Math.round(im.height * f));
    const c = leinwand(w + 2, h + 2), g = c.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(im, 1, 1, w, h);
    pixel(c, (a, i) => { a[i + 3] = a[i + 3] > 100 ? 255 : 0; });
    const r = leinwand(w + 2, h + 2), q = r.getContext("2d");
    const sil = leinwand(w + 2, h + 2), x = sil.getContext("2d"); x.drawImage(c, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = "#140c18"; x.fillRect(0, 0, w + 2, h + 2);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 2]]) q.drawImage(sil, dx, dy);
    q.drawImage(c, 0, 0); return (KLEIN[key] = r);
  }

  /* ================= Aufgaben: Griffe ================= */
  const GZ = [2.1, 2.5, 2.95, 3.4, 3.85, 4.3, 4.75, 5.3];   // Höhe von Griff 1 bis 8, links wie rechts
  const WEG = [
    { gr: 10, haupt: [2.6, 3.2, 2.7, 3.5, 4.65, 4.3, 3.3, 2.7], extra: { w1: [1.7, 3.3, 3], w2: [1.1, 3.75, 3] } },
    { gr: 12, haupt: [1.6, 2.6, 1.7, 2.7, 3.9, 2.9, 3.8, 2.5], extra: { x: [1.2, 3.9, 4], s4: [3.8, 2.9, 3], s5: [4.5, 3.55, 4] } },
    { gr: 12, haupt: [3.6, 4.1, 3.5, 4.0, 4.5, 2.4, 3.0, 2.4], extra: { s5: [3.6, 4.05, 5] } },
  ];
  const griffOrt = (a, k) => { const w = WEG[a]; if (typeof k === "number") return { u: w.haupt[k - 1], z: GZ[k - 1], stufe: k }; const e = w.extra[k]; return { u: e[0], z: e[1], stufe: e[2] }; };

  /* ================= Drehbuch ================= */
  const INTRO = 3, DUELL = 14, ZWISCHEN = 1.5, N = 6;
  const START = (i) => INTRO + i * (DUELL + ZWISCHEN);
  const GESAMT = START(5) + DUELL + 6.5;
  const AUFG = [0, 1, 2, 0, 1, 2];
  const PAARE = [["cyra", "robotnik"], ["impulse", "teravolt"], ["black-death", "nemenlirea"], ["tollim-ks", "ashanti"], ["ser-camelot", "vigil"], ["knoedelsohn", "katniss"]];
  const FRAGE = ["Platte: wer liest die kleinen Griffe richtig?", "Überhang: wer hat noch Kraft?", "Kante mit Sprung: wer traut sich?"];

  /* Schritte je Kletterer: ["g",Ankunft,Griff] ziehen, ["j",Absprung,Griff] springen, ["m",Absprung,Griff] Sprung daneben und Sturz, ["F",Zeit,{matte daneben, liegen}] abrutschen */
  const g_ = (...l) => l.map(([t, k]) => ["g", t, k]);
  function duell(i, wahl) {
    const d = { i, a: AUFG[i], p: PAARE[i], status: [[], []], ev: [], fokus: [], wege: [], bann: [] };
    if (i === 0) {
      d.zug = [g_([1.1, 1], [1.9, 2], [2.7, 3], [4.3, 4], [5.1, 5], [5.9, 6], [6.7, 7], [7.7, 8]),
        [...g_([1.2, 1], [1.9, 2], [2.6, 3], [3.5, "w1"]), ["F", 4.0], ...g_([6.2, 1], [6.7, 2], [7.2, 3], [7.8, 4], [8.5, 5]), ["F", 9.1], ...g_([11.1, 1], [11.6, 2], [12.1, 3], [12.7, 4]), ["F", 13.1]]];
      d.kraft = [[[0, 1], [7.7, .66], [14, .72]], [[0, 1], [4, .7], [6, .82], [9, .42], [11, .55], [13, .2], [14, .24]]];
      d.status[0] = [[2.7, 3.9, "liest die Route"], [7.7, 99, "Buzzer"]]; d.status[1] = [[3.3, 4, "falscher Griff"]];
      d.ev = [[0.2, "Platte: winzige Griffe. Wer liest die Route richtig?"], [2.8, "Cyra bleibt stehen und liest. Robotnik greift nach links."], [4.0, "Falscher Weg. Robotnik rutscht auf die Matte."], [6.0, "Cyra hat den richtigen Weg gefunden."], [7.7, "Buzzer. Cyra ist im ersten Versuch oben."], [9.2, "Robotnik fällt auch beim zweiten Versuch."], [13.1, "Dritter Versuch: wieder kein Halt."]];
      d.fokus = [{ u0: 7.3, u1: 8.9, wer: [0], oben: 1 }];
    } else if (i === 1) {
      const w = wahl.s1;
      const basis = g_([0.9, 1], [1.6, 2], [2.3, 3], [3.1, 4]);
      let rest, kr;
      if (w === "schuettel") { rest = g_([9.0, 5], [10.2, 6], [11.6, 7]); kr = [[8, .08], [8.6, .55], [11.6, .18], [14, .14]]; d.status[0] = [[3.4, 8, "hängt, Kraft leer"], [8, 8.6, "schüttelt aus"], [11.6, 99, "hält"]]; }
      else if (w === "spring") { rest = [["m", 8.1, 5], ...g_([10.3, 1], [11.0, 2], [11.7, 3], [12.5, 4]), ["F", 13.2]]; kr = [[8, .05], [8.6, .02], [10, .3], [13.2, .05], [14, .12]]; d.status[0] = [[3.4, 8, "hängt, Kraft leer"]]; }
      else if (w === "lies") { rest = [["F", 8.9], ...g_([10.8, 1], [11.4, 2], [12.0, 3], [12.8, 4])]; kr = [[8, .05], [9, .02], [10.4, .28], [14, .08]]; d.status[0] = [[3.4, 8, "hängt, Kraft leer"], [8, 8.9, "zögert"]]; }
      else { rest = [["F", 8.2], ...g_([10.3, 1], [11.0, 2], [11.7, 3], [12.5, 4]), ["F", 13.2]]; kr = [[8, .05], [8.4, .02], [10, .28], [13.2, .05], [14, .12]]; d.status[0] = [[3.4, 8.2, "hängt, Kraft leer"]]; }
      d.zug = [basis.concat(rest), g_([1.3, 1], [2.3, 2], [3.3, 3], [4.6, 4], [6.6, 5], [9.6, 6])];
      d.kraft = [[[0, 1], [2.3, .4], [3.1, .12], ...kr], [[0, 1], [4.6, .72], [9.6, .36], [14, .22]]];
      d.status[1] = [[4.6, 9, "hält unter dem Dach"], [9.6, 99, "hält"]];
      d.ev = [[0.2, "Überhang. Das Dach springt anderthalb Meter vor."], [2.4, "Impulse ist schnell, aber der Arm wird dick."], [3.4, "Impulse hängt mit leerem Kraftbalken. Ruf etwas!"], [4.8, "Teravolt hält ruhig unter dem Dach."]].concat(
        w === "schuettel" ? [[8.1, "Impulse schüttelt die Arme aus und greift weiter."], [10.2, "Über die Dachkante!"], [11.6, "Griff 7. Impulse zieht an Teravolt vorbei."]]
        : w === "spring" ? [[8.1, "Impulse springt mit leeren Armen und fällt."], [10.3, "Zweiter Versuch, aber die Arme sind noch müde."]]
        : w === "lies" ? [[8.1, "Impulse schaut noch einmal hin. Die Finger gehen auf."], [10.8, "Zweiter Versuch, aber die Kraft fehlt."]]
        : [[8.2, "Impulse rutscht ab."], [10.3, "Zweiter Versuch mit halben Armen."], [13.2, "Wieder unter dem Dach Schluss."]]);
      d.fokus = [{ u0: 3.3, u1: 4.3, wer: [0] }, { u0: 9.6, u1: 12.2, wer: [0, 1] }];
      if (w !== "schuettel") d.fokus = [{ u0: 3.3, u1: 4.3, wer: [0] }, { u0: 8.1, u1: 9.4, wer: [0] }];
    } else if (i === 2) {
      d.zug = [[...g_([1.0, 1], [1.7, 2], [2.4, 3], [3.2, 4]), ["j", 6.0, 6], ...g_([7.8, 7], [9.2, 8])],
        [...g_([1.2, 1], [2.0, 2], [2.8, 3], [3.7, 4]), ["m", 7.3, 6, { daneben: true, liegen: true }]]];
      d.kraft = [[[0, 1], [3.2, .7], [6, .66], [6.7, .5], [9.2, .34], [14, .5]], [[0, 1], [3.7, .58], [7, .5], [7.8, .2], [14, .2]]];
      d.status = [[[4.2, 6, "liest die Route"], [6, 6.7, "springt"], [9.2, 99, "Buzzer"]], [[4.2, 7.3, "zögert"], [7.3, 8.3, "stürzt"], [8.3, 99, "verletzt, sitzt"]]];
      d.wege = [{ u0: 3.8, u1: 6.0, von: 4 }];
      d.ev = [[0.2, "Kante mit Sprung. Ein kurzer Weg, ein sicherer Umweg."], [3.9, "Zwei Wege leuchten auf. Welchen nimmt wer?"], [6.0, "Black Death springt."], [6.7, "Der Sprung sitzt. Ein ganzer Griff gespart."], [7.3, "Nemenlirea springt hinterher und greift vorbei."], [8.0, "Nemenlirea landet neben der Matte. Robotnik steht daneben und fängt nicht."], [9.2, "Buzzer für Black Death."], [10.6, "Nemenlirea bleibt sitzen. Der Knöchel ist verknackst."]];
      d.fokus = [{ u0: 5.6, u1: 6.9, wer: [0, 1] }, { u0: 7.2, u1: 11.0, wer: [1], partner: 1 }];
    } else if (i === 3) {
      d.zug = [[...g_([1.0, 1], [1.9, 2], [2.8, 3], [4.2, 4], [5.6, 5]), ["F", 8.2], ...g_([10.4, 1], [11.0, 2], [11.6, 3], [12.3, 4]), ["F", 13.3]],
        g_([1.1, 1], [2.0, 2], [2.9, 3], [3.7, 4], [4.7, 5], [5.9, 6])];
      d.kraft = [[[0, 1], [5.6, .6], [8.2, .42], [10, .5], [13.3, .06], [14, .15]], [[0, 1], [5.9, .5], [8, .4], [14, .24]]];
      d.status = [[[7.2, 8.2, "Griff wackelt"], [12.3, 13.3, "der Griff fehlt"]], [[6.7, 8.5, "dreht am Nachbargriff"], [8.5, 99, "Gelb, ein Versuch weg"]]];
      d.ev = [[0.2, "Platte. An der Kante kommen sich beide ganz nah."], [5.9, "Ashanti ist oben an der Kante, Tollim KS kommt nach."], [6.8, "Ashanti greift um die Ecke und dreht an Tollims Griff."], [8.2, "Der Griff fällt. Tollim KS stürzt."], [8.7, "Pfiff. Der Schiri hat es gesehen: Gelb für Ashanti, ein Versuch weg."], [10.4, "Tollim KS startet neu."], [12.4, "Ohne den Griff kommt niemand mehr vorbei."]];
      d.fokus = [{ u0: 5.6, u1: 8.2, wer: [0, 1], nah: 1 }, { u0: 8.2, u1: 10.3, wer: [0, 1], schiri: 1 }];
      d.los = 8.2; d.pfiff = 8.6; d.strafe = [0, 1];
    } else if (i === 4) {
      const w = wahl.s2;
      const vigil = [...g_([0.9, 1], [1.5, 2], [2.1, 3], [2.9, 4], [3.9, "x"]), ["F", 4.4], ...g_([6.0, 1], [6.5, 2], [7.0, 3], [7.6, 4], [8.5, "x"]), ["F", 9.0], ...g_([10.6, 1], [11.1, 2], [11.6, 3], [12.2, 4], [13.0, "x"]), ["F", 13.4]];
      const basis = g_([1.1, 1], [2.0, 2], [2.9, 3]);
      let rest, kr;
      if (w === "lies") { rest = g_([8.2, "s4"], [9.2, "s5"], [10.4, 6], [11.8, 7]); kr = [[7.4, .66], [11.8, .28], [14, .25]]; d.status[0] = [[3.4, 7.4, "schaut zum Publikum"], [7.4, 8.4, "liest nochmal"], [11.8, 99, "hält"]]; }
      else if (w === "spring") { rest = [["m", 7.5, 5], ...g_([9.8, 1], [10.4, 2], [11.0, 3]), ["m", 11.8, 5]]; kr = [[7.4, .7], [8, .35], [9.4, .55], [11.8, .34], [12.4, .14], [14, .2]]; d.status[0] = [[3.4, 7.4, "schaut zum Publikum"]]; }
      else if (w === "schuettel") { rest = [["m", 9.3, 5], ...g_([11.5, 1], [12.1, 2], [12.7, 3])]; kr = [[7.4, .7], [9.2, .9], [9.8, .5], [14, .4]]; d.status[0] = [[3.4, 7.4, "schaut zum Publikum"], [7.4, 9.3, "schüttelt aus"]]; }
      else { rest = [["m", 7.8, 5], ...g_([10.0, 1], [10.6, 2], [11.2, 3]), ["m", 12.0, 5]]; kr = [[7.4, .7], [8.4, .36], [10, .55], [12, .36], [12.6, .16], [14, .2]]; d.status[0] = [[3.4, 7.8, "spielt fürs Publikum"]]; }
      d.zug = [basis.concat(rest), vigil];
      d.kraft = [[[0, 1], [2.9, .66], ...kr], [[0, 1], [4, .66], [6, .7], [8.5, .44], [10.6, .5], [13.4, .2]]];
      d.status[1] = [[3.5, 4.4, "falscher Griff"], [8.1, 9, "derselbe Griff"], [12.6, 13.4, "schon wieder"]];
      d.wege = [{ u0: 3.3, u1: 7.4, von: 3 }];
      d.ev = [[0.2, "Überhang. Ein Angeber gegen einen Sturkopf."], [3.3, "Ser Camelot hört das Publikum und will springen."], [4.4, "Vigil fällt am selben Griff, an dem es nicht weitergeht."]].concat(
        w === "lies" ? [[7.5, "Ser Camelot liest nochmal und nimmt den sicheren Weg."], [9.2, "Vigil versucht es wieder links."], [10.4, "Über das Dach, ganz ohne Sprung."], [11.8, "Griff 7. Vigil bleibt bei 4."], [13.0, "Vigil greift zum dritten Mal nach links."]]
        : w === "schuettel" ? [[7.5, "Ser Camelot schüttelt die Arme aus. Die Uhr läuft."], [9.3, "Dann doch der Sprung. Daneben."], [13.0, "Vigil greift zum dritten Mal nach links."]]
        : [[w === "spring" ? 7.5 : 7.8, "Ser Camelot springt für die Ränge und fällt."], [9.0, "Vigil: derselbe Weg, derselbe Sturz."], [w === "spring" ? 11.8 : 12.0, "Noch ein Sprung, noch ein Sturz."], [13.0, "Vigil greift zum dritten Mal nach links."]]);
      d.fokus = [{ u0: 3.0, u1: 4.2, wer: [0], volk: 1 }, { u0: w === "lies" ? 10.4 : w === "schuettel" ? 9.3 : w === "spring" ? 7.5 : 7.8, u1: w === "lies" ? 12.4 : w === "schuettel" ? 10.6 : w === "spring" ? 8.9 : 9.2, wer: [0] }];
      d.jubel = [[3.2, 7.4]];
    } else {
      const w = wahl.s3;
      const katniss = g_([1.0, 1], [1.9, 2], [2.9, 3], [4.0, 4], [5.4, 5], [6.8, "s5"], [8.4, 6], [11.0, 7]);
      const basis = g_([1.2, 1], [2.4, 2], [3.6, 3], [5.0, 4]);
      let rest, kr;
      if (w === "spring") { rest = [["j", 10.3, 6], ...g_([11.9, 7], [13.6, 8])]; kr = [[10.2, .62], [11, .44], [13.6, .06]]; d.status[0] = [[5.2, 10.3, "wartet unter der Schlüsselstelle"], [10.3, 11, "springt"], [13.6, 99, "Buzzer"]]; }
      else if (w === "schuettel") { rest = g_([13.1, 5]); kr = [[10.2, .62], [12.4, .92], [14, .8]]; d.status[0] = [[5.2, 10.2, "wartet unter der Schlüsselstelle"], [10.2, 12.4, "schüttelt aus"]]; }
      else if (w === "lies") { rest = g_([12.6, 5]); kr = [[10.2, .62], [12.6, .5], [14, .46]]; d.status[0] = [[5.2, 10.2, "wartet unter der Schlüsselstelle"], [10.2, 12.2, "zweifelt"]]; }
      else { rest = g_([11.1, 5], [12.2, "s5"], [13.4, 6]); kr = [[10.2, .62], [13.4, .3], [14, .28]]; d.status[0] = [[5.2, 10.6, "wartet unter der Schlüsselstelle"], [10.6, 99, "nimmt den Umweg"]]; }
      d.zug = [basis.concat(rest), katniss];
      d.kraft = [[[0, 1], [5, .66], ...kr], [[0, 1], [5.4, .56], [8.4, .26], [11, .05], [14, .03]]];
      d.status[1] = [[6, 7, "sicherer Umweg"], [11.2, 99, "keine Kraft mehr"]];
      d.wege = [{ u0: 5.0, u1: 10.2, von: 4 }];
      d.ev = [[0.2, "Finale. Alles hängt an diesem Duell."], [5.2, "Katniss geht den Umweg. Knoedelsohn steht vor dem Sprung."], [8.4, "Katniss ist an Griff 6."]].concat(
        w === "spring" ? [[10.3, "Knoedelsohn springt."], [11.0, "Der Sprung sitzt. Katniss hängt ohne Kraft an Griff 7."], [13.0, "Noch eine Sekunde."], [13.6, "Buzzer in der letzten Sekunde!"]]
        : w === "schuettel" ? [[10.3, "Knoedelsohn schüttelt aus. Die Uhr läuft weg."], [11.0, "Katniss ist an Griff 7 und kann nicht mehr."], [13.1, "Zu spät. Die Zeit ist um."]]
        : w === "lies" ? [[10.3, "Knoedelsohn schaut noch einmal und zweifelt."], [11.0, "Katniss ist an Griff 7 und kann nicht mehr."], [12.6, "Zu spät für den Buzzer."]]
        : [[10.6, "Knoedelsohn nimmt den sicheren Umweg."], [11.0, "Katniss ist an Griff 7 und kann nicht mehr."], [13.4, "Griff 6, dann ist die Zeit um."]]);
      d.fokus = [{ u0: 10.2, u1: 11.4, wer: [0] }, { u0: w === "spring" ? 12.4 : 11.6, u1: 14.2, wer: [0, 1], oben: 1 }];
      d.jubel = w === "spring" ? [[13.6, 99]] : [];
    }
    return d;
  }

  /* ---------- Bewegung ---------- */
  const figD = (a, u, z) => Math.max(tiefe(a, u, z + 0.35), tiefe(a, u, z + 1.6) * 0.9) + 0.26;
  const fuss = (z) => Math.max(0, z - 2.05);
  const START_POSE = (a) => ({ u: WEG[a].haupt[0], z: 0, d: tiefe(a, WEG[a].haupt[0], 0.3) + 0.75 });
  function strecke(d, s) {
    const a = d.a, seg = []; let cur = START_POSE(a);
    const ziel = (k) => { const o = griffOrt(a, k); return { u: o.u, z: fuss(o.z), d: figD(a, o.u, fuss(o.z)) }; };
    const fall = (t, o) => {
      o = o || {}; const unten = { u: o.daneben ? 3.9 : klemm(cur.u + 0.15, 0.3, W - 0.3), z: 0, d: o.daneben ? MATTE_V + 0.8 : 1.3 };
      seg.push({ art: "fall", t0: t, t1: t + 0.55, a: cur, b: unten, daneben: o.daneben });
      seg.push({ art: "liegt", t0: t + 0.55, t1: o.liegen ? 99 : t + 1.05, a: unten, b: unten, daneben: o.daneben, verletzt: o.liegen });
      if (!o.liegen) { seg.push({ art: "geht", t0: t + 1.05, t1: t + 1.6, a: unten, b: START_POSE(a) }); cur = START_POSE(a); } else cur = unten;
    };
    for (const [art, t, k, o] of d.zug[s]) {
      if (art === "g") { const b = ziel(k), dauer = cur.z === 0 && seg.every((q) => q.t1 <= t - 0.5) ? 0.5 : 0.42; seg.push({ art: "zug", t0: t - dauer, t1: t, a: cur, b, k, boden: cur.z === 0 && (!seg.length || seg[seg.length - 1].art === "geht") }); cur = b; }
      else if (art === "j") { const b = ziel(k); seg.push({ art: "sprung", t0: t, t1: t + 0.6, a: cur, b, k }); cur = b; }
      else if (art === "m") { const z = ziel(k), b = { u: lerp(cur.u, z.u, 0.8), z: lerp(cur.z, z.z, 0.9), d: z.d + 0.45 }; seg.push({ art: "sprung", t0: t, t1: t + 0.42, a: cur, b, daneben: true }); cur = b; fall(t + 0.42, o); }
      else fall(t, k);
    }
    return seg;
  }
  function pose(seg, a, u) {
    let q = null; for (const s of seg) { if (s.t0 <= u) q = s; else break; }
    if (!q) return Object.assign({ art: "start" }, START_POSE(a));
    const r = klemm((u - q.t0) / (q.t1 - q.t0), 0, 1); let x, z, d;
    if (q.art === "zug") { const e = sm(r); x = lerp(q.a.u, q.b.u, e); z = lerp(q.a.z, q.b.z, sm(r * 1.15 - 0.05)); d = lerp(q.a.d, q.b.d, e); }
    else if (q.art === "sprung") { x = lerp(q.a.u, q.b.u, sm(r)); z = lerp(q.a.z, q.b.z, r) + Math.sin(r * Math.PI) * 0.55; d = lerp(q.a.d, q.b.d, r) + Math.sin(r * Math.PI) * 0.35; }
    else if (q.art === "fall") { x = lerp(q.a.u, q.b.u, r); z = q.a.z * (1 - r * r); d = lerp(q.a.d, q.b.d, sm(r * 1.3)); }
    else if (q.art === "geht") { x = lerp(q.a.u, q.b.u, r); z = 0; d = lerp(q.a.d, q.b.d, r); }
    else { x = q.b.u; z = q.b.z; d = q.b.d; }
    const fertig = u >= q.t1;
    return { art: fertig && (q.art === "zug" || q.art === "sprung") ? "hang" : fertig && q.art === "geht" ? "start" : q.art, u: x, z, d, r, q };
  }
  /* erreichter Griff, Zeitpunkt, Versuche */
  function stand(d, s, seg, u) {
    let max = 0, wann = 0, v = 0;
    for (const q of seg) {
      if (q.art === "zug" && q.boden && q.t0 <= u) v++;
      if ((q.art === "zug" || (q.art === "sprung" && !q.daneben)) && q.t1 <= u + 1e-6) { const st = griffOrt(d.a, q.k).stufe; if (st > max) { max = st; wann = q.t1; } }
    }
    const strafe = d.strafe && d.strafe[s] && u >= d.pfiff ? 1 : 0;
    return { max, wann, v: Math.max(1, v), strafe };
  }
  const SP = {};
  function lauf(wahl) {
    const key = (wahl.s1 || "") + "|" + (wahl.s2 || "") + "|" + (wahl.s3 || "");
    if (SP[key]) return SP[key];
    return (SP[key] = [0, 1, 2, 3, 4, 5].map((i) => {
      const d = duell(i, wahl); d.seg = [strecke(d, 0), strecke(d, 1)]; d.end = [0, 1].map((s) => stand(d, s, d.seg[s], DUELL));
      const [a, b] = d.end; d.sieger = a.max !== b.max ? (a.max > b.max ? 0 : 1) : a.v + a.strafe !== b.v + b.strafe ? (a.v + a.strafe < b.v + b.strafe ? 0 : 1) : a.wann <= b.wann ? 0 : 1;
      return d;
    }));
  }
  function lage(t) {
    if (t < INTRO) return { phase: "intro", i: 0, u: 0 };
    for (let i = 0; i < N; i++) {
      if (t < START(i) + DUELL) return { phase: "duell", i, u: t - START(i) };
      if (i < N - 1 && t < START(i + 1)) return { phase: "tafel", i, u: DUELL, seit: t - START(i) - DUELL };
    }
    return { phase: "ende", i: 5, u: DUELL, seit: t - START(5) - DUELL };
  }
  const punkte = (D, L) => { const s = [0, 0]; for (let i = 0; i < N; i++) if (i < L.i || (i === L.i && (L.phase === "tafel" || L.phase === "ende"))) s[D[i].sieger]++; return s; };

  /* ================= Zeichnen ================= */
  function sprite(g, im, x, y, f, sp) { const w = Math.round(im.width * f), h = Math.round(im.height * f); g.save(); g.translate(Math.round(x), Math.round(y)); if (sp) g.scale(-1, 1); g.drawImage(im, -Math.round(w / 2), -h, w, h); g.restore(); }
  function fx(g, key, fw, n, x, y, r, gr) { const im = K.bild(key); if (!im || r < 0 || r >= 1) return; const sp = Math.round(im.width / fw), f = Math.min(n - 1, Math.floor(r * n)); g.drawImage(im, (f % sp) * fw, Math.floor(f / sp) * fw, fw, fw, Math.round(x - gr / 2), Math.round(y - gr / 2), gr, gr); }
  const teamRand = (g, slug, x, y, o, farbe) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) K.zeichneFigur(g, slug, x + dx, y + dy, Object.assign({}, o, { silhouette: farbe, alpha: 0.9 })); K.zeichneFigur(g, slug, x, y, o); };

  /* Höhenleiter neben dem Block: acht Lampen, gleiche Höhe links und rechts */
  const LEITER = (s) => (s === 0 ? [-W - 0.75, 0.35] : [0.35, -W - 0.75]);
  function leiter(g, s, st, t, neu) {
    const [x, y] = LEITER(s), f = FARBE[s], fuss0 = P(x, y, 0);
    K.glut(g, fuss0[0], fuss0[1], 16, 7, "4,4,16", 0.6);
    g.fillStyle = "#0c0e1a"; g.fillRect(fuss0[0] - 9, fuss0[1] - 5.55 * K.PPM, 18, 5.55 * K.PPM);
    g.fillStyle = "#3b4166"; g.fillRect(fuss0[0] - 9, fuss0[1] - 5.55 * K.PPM, 2, 5.55 * K.PPM); g.fillRect(fuss0[0] + 7, fuss0[1] - 5.55 * K.PPM, 2, 5.55 * K.PPM);
    for (let k = 1; k <= 8; k++) {
      const q = P(x, y, GZ[k - 1]), an = k <= st.max, spitze = k === st.max;
      g.fillStyle = an ? f : "#232842"; g.fillRect(q[0] - 6, q[1] - 4, 12, 8);
      g.fillStyle = an ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.08)"; g.fillRect(q[0] - 6, q[1] - 4, 12, 2);
      if (spitze) { K.glut(g, q[0], q[1], 24, 14, s ? "110,215,240" : "255,185,90", 0.55 + Math.sin(t * 6) * 0.12); g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(q[0] - 9, q[1] - 6, 18, 12);
        const w = s ? -1 : 1; K.vieleck(g, [[q[0] + w * 11, q[1]], [q[0] + w * 19, q[1] - 6], [q[0] + w * 19, q[1] + 6]], f, "#0c0e1a", 1); }
    }
    for (let i = 0; i < 3; i++) { const q = [fuss0[0] - 10 + i * 10, fuss0[1] + 9]; const weg = i < st.v + st.strafe, gelb = st.strafe && i === st.v + st.strafe - 1;
      g.fillStyle = "#0c0e1a"; g.beginPath(); g.arc(q[0], q[1], 4.6, 0, 7); g.fill(); g.fillStyle = gelb ? "#ffd23a" : weg ? "#e8ecf6" : "#3d456c"; g.beginPath(); g.arc(q[0], q[1], 3, 0, 7); g.fill(); }
  }

  function griffeMalen(g, d, s, u, t, seg) {
    const a = d.a, w = WEG[a], alle = w.haupt.map((_, k) => k + 1).concat(Object.keys(w.extra));
    alle.forEach((k, n) => {
      if (s === 0 && a === 2 && k === "w1") return;
      const o = griffOrt(a, k), q = auf(a, s, o.u, o.z, 0.06);
      if (d.los != null && s === 0 && k === 5 && u >= d.los) {   // losgedrehter Griff fällt
        const r = u - d.los, x = q[0] - r * 14, y = Math.min(P(-0.5, 1.2, 0)[1], q[1] + r * r * 190); const im = griffBild(s, n, w.gr);
        g.save(); g.translate(x, y); g.rotate(Math.min(r * 9, 7)); g.drawImage(im, -im.width / 2, -im.height / 2); g.restore();
        g.fillStyle = "#120c18"; g.fillRect(q[0] - 2, q[1] - 2, 4, 4); return;
      }
      if (k === 8) { const im = K.bild("buzzer"), gr = 0.44, gedrueckt = stand(d, s, seg, u).max >= 8; K.glut(g, q[0], q[1], 22, 16, "255,80,90", 0.35 + Math.sin(t * 5) * 0.12 + (gedrueckt ? 0.4 : 0)); g.drawImage(im, Math.round(q[0] - im.width * gr / 2), Math.round(q[1] - im.height * gr / 2 + (gedrueckt ? 1 : 0)), Math.round(im.width * gr), Math.round(im.height * gr)); return; }
      const wackel = d.los != null && s === 0 && k === 5 && u > d.los - 1.2 ? Math.round(Math.sin(u * 45) * 2) : 0;
      const im = griffBild(s, typeof k === "number" ? n : n + 3, w.gr);
      g.drawImage(im, Math.round(q[0] - im.width / 2) + wackel, Math.round(q[1] - im.height / 2));
    });
  }
  /* Arme zum gehaltenen Griff: man sieht, woran der Kletterer hängt */
  function arme(g, d, s, u, p, x, y, slug) {
    if (!p.q || p.q.k == null || (p.art !== "hang" && !(p.art === "zug" && p.r > 0.75))) return;
    const o = griffOrt(d.a, p.q.k), q = auf(d.a, s, o.u, o.z, 0.3), h = K.figurHoehe(slug);
    const greift = d.i === 3 && s === 1 && u > 6.9 && u < d.los + 0.15;   // eine Hand ist um die Ecke
    for (const w of greift ? [1] : [-1, 1]) {
      const a = [x + w * 7, y - h * 0.6], e = [x + w * 11, y - h * 0.9], hand = [q[0] + w * 3, q[1] + 2];
      for (const [f, dk] of [["#140c18", 4], [s ? "#2f7f94" : "#b06a22", 2]]) { K.pxLinie(g, a, e, f, dk); K.pxLinie(g, e, hand, f, dk); }
      g.fillStyle = "#140c18"; g.fillRect(hand[0] - 2, hand[1] - 2, 5, 5); g.fillStyle = "#c99a72"; g.fillRect(hand[0] - 1, hand[1] - 1, 3, 3);
    }
    fx(g, "kreide", 32, 9, q[0], q[1] - 2, (u - p.q.t1) / 0.45, 30);
  }

  function wegLinien(g, d, s, von, t) {
    const a = d.a, strich = (keys, farbe, dk) => {
      const pts = keys.map((k) => { const o = griffOrt(a, k); return auf(a, s, o.u, o.z, 0.12); });
      for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        for (let x = (t * 18) % 10; x < l; x += 10) { const r0 = x / l, r1 = Math.min(1, (x + 5) / l); K.pxLinie(g, [lerp(pts[i - 1][0], pts[i][0], r0), lerp(pts[i - 1][1], pts[i][1], r0)], [lerp(pts[i - 1][0], pts[i][0], r1), lerp(pts[i - 1][1], pts[i][1], r1)], farbe, dk); } }
      return pts;
    };
    const kurz = a === 2 ? [4, 6] : [3, 5], lang = a === 2 ? [4, 5, "s5", 6] : [3, "s4", "s5", 6];
    const L = strich(lang, "#f4f7ff", 2), J = strich(kurz, "#ffd23a", 3);
    return { sprung: [(J[0][0] + J[1][0]) / 2, (J[0][1] + J[1][1]) / 2], sicher: L[L.length - 2] };
  }

  /* Robotnik steht daneben und kommt einen Schritt zu spät */
  const PARTNER = (u) => [lerp(3.5, 3.2, sm((u - 8.6) / 1.4)), lerp(-1.3, -0.6, sm((u - 8.6) / 1.4))];
  const BANK = (s, n) => { const q = -5.9 + n * 1.18; return s === 0 ? [q, 3.55] : [3.55, q]; };
  function zeichne(g, t, wahl) {
    const D = lauf(wahl), L = lage(t), tausch = L.phase === "tafel" && L.seit > 0.75;
    const d = D[tausch ? L.i + 1 : L.i], u = tausch || L.phase === "intro" ? 0 : L.u, a = d.a, schilder = [];
    g.drawImage(hinten, -OX, -OY);
    // Scheinwerfer und Lichtkegel
    for (const [x, sp] of [[-285, 0], [285, 1]]) { const im = K.bild("licht"); g.fillStyle = "#0d0f1d"; g.fillRect(x - 3, -150, 6, 150); sprite(g, im, x, -120, 1.15, sp); }
    g.save(); g.globalCompositeOperation = "lighter";
    for (const [x0, ziel, c] of [[-285, -70, "255,190,110"], [285, 70, "110,190,255"], [-40, -110, "255,235,200"], [40, 110, "255,235,200"]]) {
      const oben = Math.abs(x0) > 100 ? -160 : -330, w = Math.sin(t * 0.7 + x0) * 8, gr = g.createLinearGradient(x0, oben, ziel, 0); gr.addColorStop(0, "rgba(" + c + ",.13)"); gr.addColorStop(1, "rgba(" + c + ",0)");
      K.vieleck(g, [[x0 - 5, oben], [x0 + 5, oben], [ziel + 75 + w, 10], [ziel - 75 + w, 10]], gr);
    }
    g.restore();
    // Publikum jubelt: helle Punkte und hochgehende Gruppen
    const jubelt = (L.phase === "duell" && ((d.jubel || []).some(([x, y]) => u >= x && u < y) || d.seg.some((seg, s) => { const st = stand(d, s, seg, u); return st.max >= 8 && u - st.wann < 2.5; }))) || L.phase === "ende";
    if (jubelt) for (let i = 0; i < 14; i++) { const x = -520 + i * 80 + (hash(i, 1, 44) - 0.5) * 30, im = K.bild(i % 2 ? "jubel" : "jubel2"), y = -102 + Math.round(Math.sin(t * 11 + i * 2) * 3); g.filter = "brightness(.8)"; g.drawImage(im, x, y - im.height * 0.7, im.width * 0.7, im.height * 0.7); g.filter = "none"; if (Math.sin(t * 17 + i * 5) > 0.85) { g.fillStyle = "#fff6d0"; g.fillRect(x + 20, y - 30, 3, 3); } }

    g.drawImage(BLOCK[a], -BOX, -BOY);
    const aktiv = !tausch;
    const posen = [0, 1].map((s) => pose(d.seg[s], a, u));
    for (const s of [0, 1]) griffeMalen(g, d, s, u, t, d.seg[s]);
    // Wege an der Schlüsselstelle
    if (L.phase === "duell") for (const w of d.wege) if (u >= w.u0 && u < w.u1) { const z = wegLinien(g, d, 0, w.von, t); wegLinien(g, d, 1, w.von, t); schilder.push({ x: z.sprung[0] - 8, y: z.sprung[1] - 8, text: "Sprung", farbe: "#ffd23a" }, { x: z.sicher[0] + 6, y: z.sicher[1] - 20, text: "sicher", farbe: "#f4f7ff" }); }
    for (const s of [0, 1]) leiter(g, s, aktiv ? stand(d, s, d.seg[s], u) : { max: 0, v: 0, strafe: 0 }, t);

    // ---- Figuren am Boden und an der Wand, nach Tiefe sortiert
    const dinge = [];
    const amWerk = d.p;
    // Bänke und Wartende
    for (const s of [0, 1]) {
      const warten = TEAM[s].filter((x) => x !== amWerk[s] && !(L.i === 2 && s === 1 && x === "robotnik" && L.phase === "duell"));
      warten.slice(0, 5).forEach((slug, n) => {
        const [x, y] = BANK(s, n), q = P(x, y, -0.4), verl = slug === "nemenlirea" && (tausch ? L.i + 1 : L.i) > 2;
        dinge.push({ rang: x + y, male: () => { K.glut(g, q[0], q[1], 15, 7, "3,3,14", 0.65);
          const o = { ansicht: verl ? "south" : "north-east", spiegel: s === 1 && !verl };
          if (verl) { g.save(); g.beginPath(); g.rect(q[0] - 40, q[1] - 90, 80, 91); g.clip(); K.zeichneFigur(g, slug, q[0], q[1] + 15, o); g.restore(); }
          else teamRand(g, slug, q[0], q[1] - (jubelt ? Math.round(Math.abs(Math.sin(t * 9 + n)) * 4) : 0), o, "rgba(12,10,24,1)"); } });
      });
      for (const n of [0.7, 3.3]) { const x = s === 0 ? -5.9 + n * 1.18 : 4.05, y = s === 0 ? 4.05 : -5.9 + n * 1.18, q = P(x, y, -0.4); dinge.push({ rang: x + y, male: () => sprite(g, K.bild("bank"), q[0], q[1] + 8, 0.6, s === 0) }); }
    }
    // Teamkollege an der Sturzstelle (Duell 3)
    if (L.i === 2 && L.phase === "duell") {
      const w = PARTNER(u), q = P(w[0], w[1], -0.4);
      dinge.push({ rang: w[0] + w[1], male: () => { K.glut(g, q[0], q[1], 18, 8, "3,3,14", 0.6); teamRand(g, "robotnik", q[0], q[1], { ansicht: "north-east", spiegel: true }, GAST); } });
    }
    // Schiri vorn in der Mitte
    { const pfiff = L.phase === "duell" && d.pfiff && u >= d.pfiff - 0.15 && u < d.pfiff + 1.6, q = P(2.45, 2.45, -0.4);
      dinge.push({ rang: 4.9, male: () => { K.glut(g, q[0], q[1], 16, 7, "3,3,14", 0.65); K.zeichneFigur(g, "__schiri", q[0], q[1], pfiff ? { anim: "pfiff", ansicht: "north", frame: Math.floor(t * 9) } : { ansicht: "north" }); } }); }
    // Kletterer
    if (aktiv) posen.forEach((p, s) => {
      const slug = d.p[s], w = welt(s, p.u, p.z, p.d), q = P(w[0], w[1], w[2]), boden = P(w[0], w[1], p.q && p.q.daneben && p.art === "liegt" ? -0.4 : 0);
      const verl = p.art === "liegt" && p.q.verletzt, zurueck = s === 1;
      dinge.push({ rang: w[0] + w[1] + 0.4 + (d.i === 3 && s === 1 && u > 6.7 && u < 8.4 ? 0.8 : 0), male: () => {
        // Schatten an der Wand bzw. auf der Matte
        if (p.z > 0.05) { const wd = welt(s, p.u + 0.2, Math.max(0.1, p.z - 0.25), tiefe(a, p.u, p.z)), ss = P(wd[0], wd[1], wd[2]); if (p.art !== "fall" && p.art !== "sprung") K.zeichneFigur(g, slug, ss[0], ss[1], { ansicht: "north-east", spiegel: zurueck, silhouette: "#0c0618", alpha: 0.4 }); K.glut(g, boden[0], boden[1], 17, 8, "4,4,20", klemm(0.6 - p.z * 0.1, 0.2, 0.6)); }
        else K.glut(g, boden[0], boden[1], 18, 8, "4,4,20", 0.65);
        const st = stand(d, s, d.seg[s], u), leer = kf(d.kraft[s], u) < 0.16;
        let o = { ansicht: "north-east", spiegel: zurueck }, dx = 0, dy = 0;
        if (p.art === "hang") { const lr = st.max % 2 ? 1 : -1; o.dreh = 0.09 * lr * (zurueck ? -1 : 1); dy = Math.round(Math.sin(t * 2.6 + s * 2) * 1); if (leer && st.max < 8) dx = Math.round(Math.sin(t * 34) * 1.4); if (st.max >= 8) { o.dreh = 0; dy = -Math.round(Math.abs(Math.sin(t * 8)) * 3); }
          if (d.i === 3 && s === 1 && u > 6.7 && u < 8.4) { o.dreh = 0.3; dx = -4; } }
        else if (p.art === "zug") { const lr = griffOrt(a, p.q.k).stufe % 2 ? 1 : -1; o.dreh = 0.16 * lr * Math.sin(p.r * Math.PI) * (zurueck ? -1 : 1); dy = Math.round(Math.sin(p.r * Math.PI) * -2); }
        else if (p.art === "sprung") { o.dreh = (zurueck ? -1 : 1) * 0.22 * Math.sin(p.r * Math.PI); }
        else if (p.art === "fall") { o = { ansicht: "north-east", spiegel: zurueck, anim: "treffer", frame: Math.floor(t * 9), dreh: (zurueck ? -1 : 1) * -0.6 * p.r }; }
        else if (p.art === "liegt") { o = verl ? { ansicht: "south", anim: "treffer", frame: 3 } : { ansicht: "north-east", spiegel: zurueck, anim: "treffer", frame: 3, dreh: (zurueck ? -1 : 1) * -0.5 }; }
        else if (p.art === "geht") { o = { ansicht: "north-east", spiegel: zurueck, anim: "walk", frame: Math.floor(t * 10) }; }
        const x = q[0] + dx, y = q[1] + dy;
        if (verl) { const wackel = Math.round(Math.sin(t * 2) * 1); g.save(); g.beginPath(); g.rect(x - 60, y - 120, 120, 121); g.clip(); teamRand(g, slug, x + wackel, y + 17, { ansicht: "south" }, FARBE[s]); g.restore();
          for (let j = 0; j < 4; j++) { const r = t * 3 + j * 1.57; g.fillStyle = "#ffe07a"; g.fillRect(x + Math.cos(r) * 14, y - 46 + Math.sin(r) * 5, 3, 3); } }
        else teamRand(g, slug, x, y, o, FARBE[s]);
        arme(g, d, s, u, p, x, y, slug);
        if (p.art === "liegt" && u - p.q.t0 < 0.5) { const r = (u - p.q.t0) / 0.5; g.save(); g.globalAlpha = 1 - r; g.fillStyle = p.q.daneben ? "#8d8fa6" : "#a9c2f2"; for (let j = 0; j < 18; j++) { const h = j / 18 * 6.28, rr = 10 + r * (18 + hash(j, 1, 93) * 14); g.fillRect(x + Math.cos(h) * rr, y - 2 + Math.sin(h) * rr * 0.45 - r * 6, 4 - r * 2, 4 - r * 2); } g.restore(); }
      } });
    });
    dinge.sort((x, y) => x.rang - y.rang).forEach((x) => x.male());

    if (L.phase === "duell") {
      // Buzzer-Blitz
      [0, 1].forEach((s) => { const st = stand(d, s, d.seg[s], u); if (st.max >= 8) { const o = griffOrt(a, 8), q = auf(a, s, o.u, o.z, 0.3); fx(g, "buzz", 64, 9, q[0], q[1], (u - st.wann) / 0.8, 90);
        if (u - st.wann < 1.6) for (let k = 0; k < 3; k++) { const r = ((u - st.wann) * 1.4 + k / 3) % 1; g.strokeStyle = "rgba(255,225,130," + (1 - r) + ")"; g.lineWidth = 2; g.beginPath(); g.arc(q[0], q[1], 8 + r * 44, 0, 7); g.stroke(); } } });
      // Arm um die Ecke (Duell 4)
      if (d.i === 3 && u > 6.9 && u < d.los + 0.15) { const o = griffOrt(a, 5), gq = auf(a, 0, o.u, o.z, 0.2), p = posen[1], w = welt(1, p.u, p.z + 1.05, p.d), sq = P(w[0], w[1], w[2]), r = sm((u - 6.9) / 0.4), e = [lerp(sq[0], gq[0] + 5, r), lerp(sq[1], gq[1], r)];
        K.pxLinie(g, sq, e, "#140c18", 5); K.pxLinie(g, sq, e, "#2f7f94", 3); g.fillStyle = "#140c18"; g.fillRect(e[0] - 4, e[1] - 4, 8, 8); g.fillStyle = "#e8c49a"; g.fillRect(e[0] - 3, e[1] - 3, 6, 6);
        if (r >= 1) for (let j = 0; j < 3; j++) { const h = u * 14 + j * 2.1; g.fillStyle = "#fff0a0"; g.fillRect(gq[0] + Math.cos(h) * 9, gq[1] + Math.sin(h) * 9, 2, 2); } }
      if (d.pfiff && u >= d.pfiff && u < d.pfiff + 2.2) { const p = posen[1], w = welt(1, p.u, p.z + 2.0, p.d), q = P(w[0], w[1], w[2]), f = Math.min(1, (u - d.pfiff) * 6), bw = 15 * f, bh = 21 * f, x = q[0] + 26, y = q[1] - 6;
        g.fillStyle = "#1a1206"; g.fillRect(x - bw / 2 - 2, y - bh / 2 - 2, bw + 4, bh + 4); g.drawImage(karte, x - bw / 2, y - bh / 2, bw, bh); }
      // Schilder nur für die Beteiligten eines Ereignisses
      const fk = d.fokus.find((f) => u >= f.u0 && u < f.u1) || (u < 1.8 ? { wer: [0, 1] } : null);
      if (fk) { (fk.wer || []).forEach((s) => { const p = posen[s], w = welt(s, p.u, p.z, p.d), q = P(w[0], w[1], w[2]); schilder.push({ x: q[0] + (s ? 8 : -8), y: q[1] + 11, text: NAME[d.p[s]], farbe: FARBE[s], fett: true }); });
        if (fk.schiri) { const q = P(2.45, 2.45, -0.4); schilder.push({ x: q[0] + 34, y: q[1] - 30, text: "Schiri", farbe: "#f4e6c4" }); }
        if (fk.partner) { const w = PARTNER(u), q = P(w[0], w[1], -0.4); schilder.push({ x: q[0], y: q[1] + 11, text: "Robotnik", farbe: GAST }); } }
    }
    return { schilder };
  }

  /* ================= Kamera ================= */
  const GANZ = [-262, -248, 262, 78], NAH = [-178, -226, 178, 66];
  function kasten(pts, rand, minW, minH) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    x0 -= rand; x1 += rand; y0 -= rand; y1 += rand; const w = Math.max(x1 - x0, minW), h = Math.max(y1 - y0, minH), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    return [mx - w / 2, my - h / 2, mx + w / 2, my + h / 2];
  }
  function ziel(t, wahl) {
    const D = lauf(wahl), L = lage(t), d = D[L.i];
    if (L.phase !== "duell") return GANZ;
    const fk = d.fokus.find((f) => L.u >= f.u0 - 0.2 && L.u < f.u1);
    if (!fk) return NAH;
    const pts = [];
    (fk.wer || []).forEach((s) => { const p = pose(d.seg[s], d.a, L.u), w = welt(s, p.u, p.z, p.d), q = P(w[0], w[1], w[2]); pts.push([q[0], q[1] + 16], [q[0], q[1] - 74]); });
    if (fk.schiri) pts.push(P(2.45, 2.45, -0.4), [30, 0]);
    if (fk.partner) { const w = PARTNER(L.u), q = P(w[0], w[1], -0.4); pts.push([q[0] + 20, q[1] + 12], [q[0], q[1] - 60]); }
    if (fk.volk) pts.push([-60, -230]);
    if (fk.oben) pts.push(PW(0, 2.5, H, 0), PW(1, 2.5, H, 0));
    return kasten(pts, 26, fk.nah ? 210 : 270, fk.nah ? 180 : 215);
  }

  /* ================= HUD ================= */
  const teamName = ["Vigilante Wranglers", "Armageddon Aftermath"], SEITE = ["Heim", "Gast"];
  const standText = (s) => (s[0] === s[1] ? "Gleichstand " + s[0] + ":" + s[1] : (s[0] > s[1] ? "Heim" : "Gast") + " führt " + Math.max(...s) + ":" + Math.min(...s));
  const zeileErg = (d) => NAME[d.p[0]] + " Griff " + d.end[0].max + "   gegen   " + NAME[d.p[1]] + " Griff " + d.end[1].max;
  function hud(t, wahl) {
    const D = lauf(wahl), L = lage(t), d = D[L.i], u = L.u, s = punkte(D, L), aktiv = L.phase === "duell";
    const st = [0, 1].map((k) => stand(d, k, d.seg[k], u));
    const zeile = (k) => {
      const slug = d.p[k], p = pose(d.seg[k], d.a, u), f = d.status[k].find((q) => u >= q[0] && u < q[1]);
      const lauft = p.art === "fall" ? "stürzt" : p.art === "liegt" ? "auf der Matte" : p.art === "geht" ? "zurück zum Start" : p.art === "start" ? "am Start" : p.art === "sprung" ? "springt" : p.art === "zug" ? "zieht weiter" : "hält sich fest";
      return { slug, name: NAME[slug], farbe: FARBE[k], wert: "Griff " + st[k].max, kraft: kf(d.kraft[k], u), aus: p.art === "liegt" && p.q.verletzt, status: (p.art === "fall" || p.art === "liegt" && !(p.q && p.q.verletzt) || !f ? lauft : f[2]) };
    };
    const liste = (k) => ({ titel: SEITE[k] + ", Versuch " + Math.min(3, st[k].v + st[k].strafe) + " von 3", zeilen: [zeile(k)] });
    let satz = "Höchster Griff gewinnt das Duell.";
    if (aktiv && u > 0.9) satz = st[0].max === st[1].max ? "Gleichauf bei Griff " + st[0].max + "." : NAME[d.p[st[0].max > st[1].max ? 0 : 1]] + " liegt vorn: Griff " + Math.max(st[0].max, st[1].max) + " gegen " + Math.min(st[0].max, st[1].max) + ".";
    else if (aktiv) satz = L.i === 5 ? standText(s) + " vor dem letzten Duell." : L.i ? standText(s) + "." : satz;
    if (L.phase === "tafel") satz = standText(s) + ".";
    if (L.phase === "ende") satz = s[0] === s[1] ? "Unentschieden " + s[0] + ":" + s[1] + "." : (s[0] > s[1] ? "Heim" : "Gast") + " gewinnt " + Math.max(...s) + ":" + Math.min(...s) + ".";
    let ereignis = ""; if (aktiv) for (const e of d.ev) if (u >= e[0]) ereignis = e[1];
    let tafel = null;
    if (L.phase === "intro" && t < 2.7) tafel = { titel: "Drei Versuche", zeilen: [{ text: "Vigilante Wranglers gegen Armageddon Aftermath" }, { text: "Sechs Duelle. Höchster Griff gewinnt.", farbe: "#f0c35a" }, { text: FRAGE[0] }] };
    if (L.phase === "tafel") tafel = { titel: "Duell " + (L.i + 1) + ": " + SEITE[d.sieger] + " gewinnt", zeilen: [{ text: zeileErg(d), farbe: FARBE[d.sieger] }, { text: (L.i === 4 ? "Finale. " : "Als Nächstes: ") + FRAGE[D[L.i + 1].a], farbe: "#f0c35a" }] };
    if (L.phase === "ende" && L.seit > 1.2) tafel = { titel: s[0] === s[1] ? "Unentschieden " + s[0] + ":" + s[1] : SEITE[s[0] > s[1] ? 0 : 1] + " gewinnt " + Math.max(...s) + ":" + Math.min(...s), zeilen: D.map((x) => ({ text: AUFGABE[x.a] + ":  " + NAME[x.p[0]] + " " + x.end[0].max + "  zu  " + x.end[1].max + " " + NAME[x.p[1]], farbe: FARBE[x.sieger] })) };
    const zeigen = aktiv || L.phase === "tafel";
    return { teams: [{ name: "Heim", farbe: HEIM, wert: s[0] }, { name: "Gast", farbe: GAST, wert: s[1] }], mitte: [L.phase === "ende" ? "Schluss" : "Duell " + (L.i + 1) + " von 6", aktiv ? "noch " + Math.ceil(DUELL - u) + " s · " + AUFGABE[d.a] : AUFGABE[L.phase === "tafel" ? D[L.i + 1].a : d.a]],
      satz, links: zeigen ? liste(0) : null, rechts: zeigen ? liste(1) : null, ereignis, tafel };
  }

  /* ================= Zurufe ================= */
  const knoepfe = [{ k: "spring", text: "Spring!" }, { k: "schuettel", text: "Schüttel aus!" }, { k: "lies", text: "Lies nochmal!" }];
  const stop = (id, i, u) => ({ id, t0: START(i) + u - 4, t1: START(i) + u, knoepfe });
  const ERGEBNIS = {
    s1: { schuettel: [true, "Zuruf hat gewirkt: Die Kraft kommt zurück."], spring: [false, "Zuruf ging schief: Impulse ist leer und springt daneben."], lies: [false, "Zuruf ging schief: Der Weg stimmte schon. Zweifel kosten Kraft."] },
    s2: { lies: [true, "Zuruf hat gewirkt: Ser Camelot nimmt den sicheren Weg."], spring: [false, "Zuruf ging schief: Ser Camelot springt sofort daneben."], schuettel: [false, "Zuruf ging schief: Die Pause kostet Zeit, dann folgt der Sprung."] },
    s3: { spring: [true, "Zuruf hat gewirkt: Frisch und geschickt, der Sprung sitzt."], schuettel: [false, "Zuruf ging schief: Keine Zeit mehr zum Ausschütteln."], lies: [false, "Zuruf ging schief: Der Weg stimmte schon. Zweifel kosten Zeit."] },
  };
  const M = (i, u, titel) => ({ t: START(i) + u, titel });
  K.fassung({
    id: "2", titel: "Drei Versuche", ganzText: "Ganze Halle", dauer: GESAMT, figuren: FIGUREN, bilder: BILDER, maxZoom: 3.7, ganz: GANZ, zurufTitel: "Zuruf an deinen Kletterer",
    bereit, zeichne, ziel, hud,
    stops: [stop("s1", 1, 8.0), stop("s2", 4, 7.4), stop("s3", 5, 10.2)],
    ergebnis: (s, wahl) => { const e = ERGEBNIS[s.id][wahl[s.id]]; return e ? { gut: e[0], text: e[1] } : null; },
    momente: [M(0, 3.6, "Falscher Weg"), M(0, 7.4, "Erster Buzzer"), M(1, 4.2, "Leerer Kraftbalken"), M(2, 4.4, "Zwei Wege"), M(2, 7.4, "Sturz neben die Matte"), M(3, 6.8, "Griff losdrehen"), M(3, 8.4, "Pfiff und Gelb"), M(4, 3.6, "Angeber und Sturkopf"), M(5, 6.4, "Finale: Zuruf"), M(5, 12.4, "Letzte Sekunde")],
    erklaer: {
      punkte: ["Zwei gleiche Blöcke, immer ein Duell: einer Heim, einer Gast. Alle anderen warten auf der Bank.", "Jeder hat drei Versuche. Der höchste Griff gewinnt, bei Gleichstand zählen weniger Versuche, dann die Zeit.",
        "Die Lampen neben den Blöcken zeigen den höchsten Griff, links und rechts auf gleicher Höhe.", "Dreimal darfst du rufen. Der richtige Ruf zur richtigen Lage hilft, der falsche schadet."],
      kopf: ["Attribut", "Gewicht", "An der Wand"],
      tabelle: [["Ausdauer", "26", "Kraft je Griff, Erholung zwischen den Versuchen"], ["Entschlossenheit", "16", "Güte des zweiten und dritten Versuchs"], ["Tempo", "12", "Griffe in 15 Sekunden"], ["Geschick", "12", "kleine Griffe, Sprung treffen"],
        ["Gesundheit", "10", "Stürze wegstecken, Knöchel"], ["Kraft", "8", "Überhang"], ["Aufmerksamkeit", "8", "richtigen Weg lesen, lockeren Griff bemerken"], ["Wille", "8", "nicht loslassen, wenn die Kraft leer ist"]],
    },
  });
  window.__dv = { lauf, pose, welt, griffOrt, punkte, lage, START };
})();
