/* Gemeinsamer Kern der Climbing-Mockups (30.12.): Iso-Projektion, Texturflächen, Figuren, Kamera, HUD, Zeitleiste, Zurufe.
   Eine Fassung meldet sich mit Kern.fassung(def) an (siehe unten „Fassungs-Vertrag“). Alles ist eine reine Funktion von (t, wahl).
   Fassungs-Vertrag:
     { id:"1", titel, dauer (s), figuren:[slugs], bilder:{key:pfad},
       bereit(),                         einmalig: statische Welt vorrendern
       zeichne(g, t, wahl, info),        g = Weltpuffer (Koordinaten in Weltpixeln, Kern.P(x,y,z)); Rückgabe {schilder:[{x,y,text,farbe}], blitz}
       ziel(t, wahl) -> [x0,y0,x1,y1],   Bildausschnitt in Weltpixeln, den die Kamera zeigen soll (Kern glättet selbst)
       ganz -> [x0,y0,x1,y1],            Ausschnitt „Ganze Mauer“
       hud(t, wahl) -> {teams:[{name,farbe,wert}], mitte:[zeile,zeile], satz, links:{titel,zeilen}, rechts:{titel,zeilen}, ereignis, tafel},
         zeile = {slug,name,farbe,wert,kraft(0..1),status}
       stops:[{id,t0,t1,knoepfe:[{k,text}]}], standard Zweig = keine Wahl
       ergebnis(stop, wahl) -> {text, gut} | null    (gezeigt ab stop.t1)
       momente:[{t,titel}], erklaer:{punkte:[..], tabelle:[[zelle,..]], kopf?:[spaltentitel]}, zurufTitel?, maxZoom? }
   Weltkoordinaten: P(x,y,z) in Metern (x nach rechts unten, y nach links unten, z hoch), 1 Weltpixel = 1 Figurenpixel. */
"use strict";
window.Kern = (function () {
  const PPM = 28, KX = 24;                       // Höhenpixel je Meter, waagrechte Iso-Weite je Meter
  const P = (x, y, z) => [(x - y) * KX, (x + y) * KX / 2 - (z || 0) * PPM];
  const klemm = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sm = (t) => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); };
  const hash = (x, y, s) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2246822519)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const de = (v, n) => Number(v).toFixed(n == null ? 1 : n).replace(".", ",");
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); const g = c.getContext("2d"); g.imageSmoothingEnabled = false; return c; };
  /* Stützstellen [[t,v],...]: linear, mit weich=true S-Kurve je Abschnitt */
  function kf(keys, t, weich) {
    const n = keys.length; if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 1; while (keys[i][0] < t) i++;
    const a = keys[i - 1], b = keys[i]; let u = (t - a[0]) / (b[0] - a[0] || 1); if (weich) u = sm(u); return lerp(a[1], b[1], u);
  }

  /* ---------- Bilder ---------- */
  const IMG = {}; const warten = [];
  function lade(key, pfad) {
    if (IMG[key]) return IMG[key].fertig;
    const im = new Image(); const e = { im, ok: false };
    e.fertig = new Promise((res) => { im.onload = () => { e.ok = true; res(); }; im.onerror = () => res(); });
    im.src = pfad; IMG[key] = e; warten.push(e.fertig); return e.fertig;
  }
  const bild = (k) => (IMG[k] && IMG[k].ok ? IMG[k].im : null);

  /* ---------- Flächen ---------- */
  /* Ebene Fläche mit Textur: Ursprung O (Meter), Achsen U und V (Weltvektor je Meter), Größe w x h Meter.
     tex = Canvas/Bild, s = Texturpixel je Meter. */
  function flaeche(g, tex, O, U, V, w, h, opt) {
    opt = opt || {}; const s = opt.s || 28;
    const o = P(O[0], O[1], O[2]), a = P(O[0] + U[0], O[1] + U[1], O[2] + U[2]), b = P(O[0] + V[0], O[1] + V[1], O[2] + V[2]);
    g.save();
    g.transform((a[0] - o[0]) / s, (a[1] - o[1]) / s, (b[0] - o[0]) / s, (b[1] - o[1]) / s, o[0], o[1]);
    if (tex) { const pat = g.createPattern(tex, "repeat"); const ox = opt.ox || 0, oy = opt.oy || 0; g.translate(-ox, -oy); g.fillStyle = pat; g.fillRect(ox, oy, w * s + 0.6, h * s + 0.6); g.translate(ox, oy); }
    if (opt.farbe) { g.fillStyle = opt.farbe; g.fillRect(0, 0, w * s + 0.6, h * s + 0.6); }
    if (opt.mal) opt.mal(g, w * s, h * s);
    g.restore();
  }
  function vieleck(g, pts, farbe, rand, breite) {
    g.beginPath(); pts.forEach((p, i) => { const q = p.length === 3 ? P(p[0], p[1], p[2]) : p; i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath();
    if (farbe) { g.fillStyle = farbe; g.fill(); } if (rand) { g.strokeStyle = rand; g.lineWidth = breite || 1; g.stroke(); }
  }
  /* Quader mit drei sichtbaren Seiten: +y (links, hell), +x (rechts, dunkel), oben (am hellsten) */
  function quader(g, x0, x1, y0, y1, z0, z1, tex, opt) {
    opt = opt || {}; const s = opt.s || 28, ox = opt.ox != null ? opt.ox : x0 * s;
    flaeche(g, tex, [x0, y1, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, { s, ox, farbe: opt.vorne || "rgba(255,190,120,.10)" });
    flaeche(g, tex, [x1, y1, z1], [0, -1, 0], [0, 0, -1], y1 - y0, z1 - z0, { s, ox: y1 * s, farbe: opt.seite || "rgba(14,12,40,.52)" });
    flaeche(g, tex, [x0, y0, z1], [1, 0, 0], [0, 1, 0], x1 - x0, y1 - y0, { s, ox, oy: 7, farbe: opt.oben || "rgba(255,224,170,.34)" });
    if (opt.kante !== false) {
      vieleck(g, [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], null, "rgba(255,226,170,.55)", 1);
      vieleck(g, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], null, "rgba(18,12,14,.6)", 1);
      vieleck(g, [[x1, y1, z0], [x1, y0, z0], [x1, y0, z1], [x1, y1, z1]], null, "rgba(18,12,14,.6)", 1);
    }
  }
  /* Rundturm: sichtbare Hälfte aus schmalen Streifen, Licht von vorn links */
  function zylinder(g, cx, cy, r, z0, z1, tex, opt) {
    opt = opt || {}; const s = opt.s || 28, c = P(cx, cy, 0), rx = r * KX * Math.SQRT2, ry = rx / 2;
    const h = (z1 - z0) * PPM, umfang = Math.PI * r * s;
    for (let px = -Math.floor(rx); px < rx; px += 2) {
      const nx = klemm((px + 1) / rx, -1, 1), w = Math.asin(nx), yb = c[1] + Math.cos(w) * ry - z0 * PPM;
      const u = ((w + Math.PI / 2) / Math.PI) * umfang;
      g.save(); g.beginPath(); g.rect(c[0] + px, yb - h, 2.2, h); g.clip();
      g.translate(c[0] + px - u, yb - h); g.fillStyle = g.createPattern(tex, "repeat"); g.fillRect(u - 1, 0, 4, h); g.restore();
      const licht = Math.cos(w + 0.62);                    // hellste Stelle links vorn
      g.fillStyle = licht > 0.72 ? "rgba(255,196,128," + (0.2 * (licht - 0.72) / 0.28).toFixed(3) + ")" : "rgba(14,12,40," + klemm((0.72 - licht) * 0.62, 0, 0.7).toFixed(3) + ")";
      g.fillRect(c[0] + px, yb - h, 2.2, h);
    }
    return { c, rx, ry };
  }
  /* Pixellinie (Bresenham), Dicke in Weltpixeln */
  function pxLinie(g, a, b, farbe, dicke) {
    let x0 = Math.round(a[0]), y0 = Math.round(a[1]); const x1 = Math.round(b[0]), y1 = Math.round(b[1]), d = dicke || 1;
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1; let err = dx + dy, n = 0; g.fillStyle = farbe;
    for (;;) { g.fillRect(x0 - (d >> 1), y0 - (d >> 1), d, d); if ((x0 === x1 && y0 === y1) || ++n > 3000) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  }
  /* Weiche Ellipse, für Schatten und Glut */
  function glut(g, x, y, rx, ry, rgb, a) {
    g.save(); g.translate(x, y); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, "rgba(" + rgb + "," + a + ")"); gr.addColorStop(1, "rgba(" + rgb + ",0)"); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore();
  }

  /* ---------- Figuren ---------- */
  const DIAG_ANGRIFF = ["black-death", "ser-camelot", "tollim-ks", "robotnik", "teravolt", "katniss"];
  const DIAG_TREFFER = ["black-death", "ser-camelot", "tollim-ks", "robotnik", "katniss"];
  const HOEHE = { "black-death": 66, impulse: 60, knoedelsohn: 60, robotnik: 60, teravolt: 60, nemenlirea: 56 };  // Zielhöhe in Pixeln (sonst ~54)
  const FIG = {};
  function figurLaden(slug) {
    if (FIG[slug]) return; FIG[slug] = { skala: 1, cache: {} };
    const dirs = ["south", "south-east", "north-east", "north", "east"];
    const namen = dirs.slice();
    if (slug === "__schiri") namen.push("pfiff-south", "walk-south-east");
    else {
      ["walk-north-east", "walk-south-east", "walk-east", "angriff-south", "treffer-north"].forEach((n) => namen.push(n));
      if (DIAG_ANGRIFF.includes(slug)) namen.push("angriff-south-east");
      if (DIAG_TREFFER.includes(slug)) namen.push("treffer-north-east");
    }
    namen.forEach((n) => lade("f:" + slug + ":" + n, "../sprites/figuren/" + slug + "/" + n + ".png"));
  }
  /* Streifen zerlegen: Fußzeile und Körpermitte per Pixelanalyse, verkleinern wenn nötig */
  function streifen(slug, name) {
    const F = FIG[slug]; if (!F) return null; if (name in F.cache) return F.cache[name];
    const im = bild("f:" + slug + ":" + name); if (!im) return (F.cache[name] = null);
    const einzel = !/^(walk|angriff|treffer|tod|pfiff)-/.test(name), fh = im.naturalHeight, fw = einzel ? im.naturalWidth : fh, n = einzel ? 1 : Math.round(im.naturalWidth / fh);
    const c = leinwand(im.naturalWidth, fh), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, fh).data, fuss = [], kopf = [];
    for (let f = 0; f < n; f++) {
      let unten = -1, oben = -1;
      for (let y = fh - 1; y >= 0 && unten < 0; y--) for (let x = f * fw; x < (f + 1) * fw; x++) if (d[(y * c.width + x) * 4 + 3] > 60) { unten = y; break; }
      for (let y = 0; y < fh && oben < 0; y++) for (let x = f * fw; x < (f + 1) * fw; x++) if (d[(y * c.width + x) * 4 + 3] > 60) { oben = y; break; }
      if (unten >= 0) { fuss.push(unten); kopf.push(oben); }
    }
    const med = (a, r) => { a.sort((p, q) => p - q); return a.length ? a[Math.floor(a.length / 2)] : r; };
    const e = { c, fw, fh, n, fuss: med(fuss, fh * 0.85) + 1, kopf: med(kopf, fh * 0.2) };
    return (F.cache[name] = e);
  }
  function skala(slug) {
    const F = FIG[slug]; if (F.fest) return F.skala;
    const s = streifen(slug, "south"); if (!s) return 1;
    const h = s.fuss - s.kopf, ziel = HOEHE[slug] || Math.min(h, 56); F.skala = Math.min(1, ziel / h); F.hoehe = h * F.skala; F.fest = true; return F.skala;
  }
  const figurHoehe = (slug) => { skala(slug); return FIG[slug].hoehe || 54; };
  /* Zeichnet eine Figur mit Fußpunkt (x,y) in Weltpixeln.
     o = {ansicht, anim, frame, spiegel, alpha, dreh, silhouette (CSS-Farbe), filter} */
  function zeichneFigur(g, slug, x, y, o) {
    o = o || {}; const ans = o.ansicht || "south";
    let s = null;
    if (o.anim) {
      s = streifen(slug, o.anim + "-" + ans);
      if (!s && ans.includes("-")) s = streifen(slug, o.anim + "-" + ans.split("-")[0]);
      if (!s && ans === "south-east") s = streifen(slug, o.anim + "-south");
    }
    if (!s) s = streifen(slug, ans) || streifen(slug, "south"); if (!s) return;
    const k = skala(slug), fr = s.n > 1 ? ((o.frame || 0) % s.n + s.n) % s.n : 0;
    let quelle = s.c, sx = fr * s.fw;
    if (o.silhouette) {
      const key = o.silhouette; s.sil = s.sil || {};
      if (!s.sil[key]) { const c = leinwand(s.c.width, s.c.height), q = c.getContext("2d"); q.drawImage(s.c, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = key; q.fillRect(0, 0, c.width, c.height); s.sil[key] = c; }
      quelle = s.sil[key];
    }
    g.save(); g.translate(Math.round(x), Math.round(y)); if (o.dreh) { g.translate(0, -26); g.rotate(o.dreh); g.translate(0, 26); }
    if (o.spiegel) g.scale(-1, 1); if (o.streck) g.scale(2 - o.streck, o.streck); if (o.alpha != null) g.globalAlpha *= o.alpha; if (o.filter) g.filter = o.filter;
    const w = Math.round(s.fw * k), h = Math.round(s.fh * k);
    g.drawImage(quelle, sx, 0, s.fw, s.fh, -Math.round(w / 2), -Math.round(s.fuss * k), w, h);
    g.restore();
  }
  /* Kopfausschnitt als Porträt (DataURL) */
  const PORTR = {};
  function portrait(slug) {
    if (PORTR[slug]) return PORTR[slug]; const s = streifen(slug, "south"); if (!s) return "";
    const d = s.c.getContext("2d").getImageData(0, 0, s.fw, s.fh).data; const hh = s.fuss - s.kopf, seite = Math.max(22, Math.round(hh * 0.52));
    let l = s.fw, r = 0; for (let y = s.kopf; y < s.kopf + seite * 0.7; y++) for (let x = 0; x < s.fw; x++) if (d[(y * s.fw + x) * 4 + 3] > 60) { if (x < l) l = x; if (x > r) r = x; }
    const mx = l <= r ? (l + r) / 2 : s.fw / 2, c = leinwand(seite * 3, seite * 3), g = c.getContext("2d"); g.imageSmoothingEnabled = false;
    g.drawImage(s.c, mx - seite / 2, s.kopf - 2, seite, seite, 0, 0, seite * 3, seite * 3);
    return (PORTR[slug] = c.toDataURL());
  }

  /* ---------- Spieler: Zeit, Kamera, HUD ---------- */
  const FASS = {};
  const Q = new URLSearchParams(location.search);
  const Z = { v: Q.get("v") || "1", t: +Q.get("t") || 0, lauf: Q.get("pause") !== "1", film: Q.get("film") === "1", ganz: false, wahl: {}, halt: null, haltRest: 0 };
  let F = null, puffer = null, pg = null, buehne = null, ctx = null, CW = 0, CH = 0, rem = 16, letzte = 0;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const HC = {}; const setze = (id, html) => { if (HC[id] !== html) { $(id).innerHTML = html; HC[id] = html; } };
  const fassung = (def) => { FASS[def.id] = def; };

  function groesse() {
    rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const r = buehne.parentNode.getBoundingClientRect(); CW = Math.round(r.width); CH = Math.round(r.height);
    buehne.width = CW; buehne.height = CH;
  }
  /* sichtbarer Bereich ohne HUD-Tafeln */
  const sicher = () => ({ x0: 15.8 * rem, x1: CW - 15.8 * rem, y0: 6.8 * rem, y1: CH - 4.4 * rem });
  function kamera(t) {
    const S = sicher(), wahl = Z.wahl;
    const rahmen = (b) => { const z = klemm(Math.min((S.x1 - S.x0) / (b[2] - b[0]), (S.y1 - S.y0) / (b[3] - b[1])), 0.4, (F.maxZoom || 2.6) * CH / 900); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.log(z)]; };
    let a = [0, 0, 0], sum = 0;
    if (Z.ganz) a = rahmen(F.ganz);
    else {
      for (let i = 0; i < 18; i++) { const w = 1 - Math.abs(i - 8.5) / 10, r = rahmen(F.ziel(klemm(t - 1.15 + i * 0.1, 0, F.dauer), wahl)); a[0] += r[0] * w; a[1] += r[1] * w; a[2] += r[2] * w; sum += w; }
      a = a.map((v) => v / sum);
    }
    const z = Math.exp(a[2]), mx = (S.x0 + S.x1) / 2, my = (S.y0 + S.y1) / 2;
    return { z, x: a[0] - mx / z, y: a[1] - my / z };       // Weltpixel der linken oberen Bildecke
  }
  function male() {
    if (!F) return;
    const t = klemm(Z.t, 0, F.dauer), k = kamera(t), vw = CW / k.z, vh = CH / k.z, ix = Math.floor(k.x), iy = Math.floor(k.y), bw = Math.ceil(vw) + 2, bh = Math.ceil(vh) + 2;
    if (puffer.width < bw || puffer.height < bh) { puffer.width = bw + 64; puffer.height = bh + 64; }
    pg.setTransform(1, 0, 0, 1, 0, 0); pg.imageSmoothingEnabled = false; pg.fillStyle = "#171a30"; pg.fillRect(0, 0, puffer.width, puffer.height); pg.setTransform(1, 0, 0, 1, -ix, -iy);
    const erg = F.zeichne(pg, t, Z.wahl, { x0: ix, y0: iy, w: bw, h: bh }) || {};
    ctx.imageSmoothingEnabled = false; ctx.drawImage(puffer, k.x - ix, k.y - iy, vw, vh, 0, 0, CW, CH);
    // Licht und Randabdunklung
    const vg = ctx.createRadialGradient(CW / 2, CH * 0.52, CH * 0.35, CW / 2, CH * 0.52, CW * 0.72); vg.addColorStop(0, "rgba(10,8,24,0)"); vg.addColorStop(1, "rgba(10,8,24,.55)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, CW, CH);
    // Schilder scharf
    const sch = (erg.schilder || []).map((s) => ({ text: s.text, farbe: s.farbe, x: (s.x - k.x) * k.z, y: (s.y - k.y) * k.z, fett: s.fett })).sort((a, b) => b.y - a.y);
    const gesetzt = [];
    for (const s of sch) {
      const px = (s.fett ? 1.15 : 0.98) * rem; ctx.font = "700 " + px + "px 'Barlow Condensed', sans-serif"; const w = ctx.measureText(s.text).width + px * 0.9, h = px * 1.45;
      let y = s.y, x = klemm(s.x, w / 2 + 4, CW - w / 2 - 4);
      for (let i = 0; i < 6; i++) { if (!gesetzt.some((g) => Math.abs(g.x - x) < (g.w + w) / 2 + 2 && Math.abs(g.y - y) < h + 2)) break; y -= h + 3; }
      gesetzt.push({ x, y, w });
      ctx.fillStyle = s.fett ? s.farbe : "rgba(10,12,20,.88)"; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h * 0.28); ctx.fill();
      ctx.lineWidth = Math.max(1, rem * 0.1); ctx.strokeStyle = s.farbe; ctx.stroke();
      ctx.fillStyle = s.fett ? "#140d05" : "#f6f1e4"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(s.text, x, y + px * 0.04);
    }
    hud(t);
  }
  function zeileHtml(z) {
    const kr = klemm(z.kraft, 0, 1), col = kr < 0.3 ? "#ff6058" : kr < 0.55 ? "#f3b54a" : "#62d394";
    return '<div class="kl' + (z.aus ? " aus" : "") + '" style="--tc:' + z.farbe + '"><img src="' + portrait(z.slug) + '" alt=""><div class="kt"><div class="kn"><b>' + esc(z.name) + "</b><em>" + esc(z.wert) + '</em></div><u><i style="width:' + (kr * 100).toFixed(1) + "%;background:" + col + '"></i></u><span>' + esc(z.status || "") + "</span></div></div>";
  }
  function hud(t) {
    const h = F.hud(t, Z.wahl);
    setze("tafel", '<div class="tm" style="--tc:' + h.teams[0].farbe + '"><span>' + esc(h.teams[0].name) + "</span><b>" + esc(h.teams[0].wert) + '</b></div><div class="mi"><b>' + esc(h.mitte[0]) + "</b><span>" + esc(h.mitte[1]) + '</span></div><div class="tm r" style="--tc:' + h.teams[1].farbe + '"><b>' + esc(h.teams[1].wert) + "</b><span>" + esc(h.teams[1].name) + "</span></div>");
    setze("satz", esc(h.satz));
    for (const [id, s] of [["lliste", h.links], ["rliste", h.rechts]]) setze(id, s ? "<h3>" + esc(s.titel) + "</h3>" + s.zeilen.map(zeileHtml).join("") : "");
    $("lliste").hidden = !h.links; $("rliste").hidden = !h.rechts;
    setze("ereignis", esc(h.ereignis || "")); $("ereignis").hidden = !h.ereignis;
    setze("karte", h.tafel ? h.tafel.html || "<h2>" + esc(h.tafel.titel) + "</h2>" + h.tafel.zeilen.map((z) => '<p style="' + (z.farbe ? "color:" + z.farbe : "") + '">' + esc(z.text) + "</p>").join("") : ""); $("karte").hidden = !h.tafel;
    // Zuruf-Leiste
    const stop = (F.stops || []).find((s) => t >= s.t0 && t < s.t1);
    let zr = "";
    if (stop) {
      const w = Z.wahl[stop.id];
      zr = '<div class="zt">' + esc(F.zurufTitel || "Zuruf an deine Seilschaft") + '<u><i style="width:' + (100 * (1 - (t - stop.t0) / (stop.t1 - stop.t0))).toFixed(1) + '%"></i></u></div><div class="zk">' + stop.knoepfe.map((k) => '<button data-stop="' + stop.id + '" data-k="' + k.k + '" class="' + (w === k.k ? "an" : "") + '">' + esc(k.text) + "</button>").join("") + "</div>";
    } else if (F.ergebnis) {
      const s = (F.stops || []).find((s) => t >= s.t1 && t < s.t1 + 3.6);
      if (s) { const e = F.ergebnis(s, Z.wahl); if (e) zr = '<div class="erg ' + (e.gut ? "gut" : "schlecht") + '">' + esc(e.text) + "</div>"; }
    }
    // nur neu schreiben, wenn sich mehr als der Restbalken ändert, sonst gehen Klicks verloren
    const marke = zr.replace(/width:[\d.]+%/, "");
    if (HC.zmarke !== marke) { HC.zmarke = marke; $("zuruf").innerHTML = zr; }
    else { const b = $("zuruf").querySelector(".zt i"), m = zr.match(/width:([\d.]+)%/); if (b && m) b.style.width = m[1] + "%"; }
    $("zuruf").hidden = !zr;
    const f = $("fuellung"); if (f) f.style.width = (100 * t / F.dauer) + "%";
    const zz = $("zeit"); if (zz) zz.textContent = Math.floor(t) + " / " + Math.round(F.dauer) + " s";
    const jetzt = (F.momente || []).reduce((a, m, i) => (t >= m.t - 0.5 ? i : a), -1);
    document.querySelectorAll("#sprung button").forEach((b, i) => b.classList.toggle("an", i === jetzt));
  }
  function schleife(ts) {
    const dt = Math.min(0.1, (ts - (letzte || ts)) / 1000); letzte = ts;
    if (Z.lauf && F) { Z.t += dt; if (Z.t >= F.dauer) { Z.t = F.dauer; Z.lauf = false; knoepfe(); } male(); }
    requestAnimationFrame(schleife);
  }
  function knoepfe() { if ($("pp")) $("pp").textContent = Z.lauf ? "Pause" : "Weiter"; if ($("ganz")) { $("ganz").classList.toggle("an", Z.ganz); } }
  function erklaerHtml() {
    const e = F.erklaer; if (!e) return "";
    setze("punkte", "<h3>So geht es</h3><ol>" + e.punkte.map((p) => "<li>" + esc(p) + "</li>").join("") + "</ol>");
    setze("tabelle", "<table><thead><tr>" + (e.kopf || ["Attribut", "Gewicht", "Klettern", "Werfen"]).map((c) => "<th>" + esc(c) + "</th>").join("") + "</tr></thead><tbody>" + e.tabelle.map((r) => "<tr>" + r.map((c) => "<td>" + esc(c) + "</td>").join("") + "</tr>").join("") + "</tbody></table>");
    setze("sprung", "<h3>Springe zu</h3><div>" + (F.momente || []).map((m) => '<button data-t="' + m.t + '">' + esc(m.titel) + "</button>").join("") + "</div>");
  }
  async function wechsle(v) {
    Z.v = v; Z.wahl = {}; document.querySelectorAll("#reiter button").forEach((b) => b.classList.toggle("an", b.dataset.v === v));
    const def = FASS[v]; F = null; window.__bereit = false; $("platzhalter").hidden = !!def; document.body.classList.toggle("leer", !def);
    if (!def) { $("laedt").hidden = true; window.__bereit = true; return; }
    $("laedt").hidden = false;
    (def.figuren || []).forEach(figurLaden); Object.entries(def.bilder || {}).forEach(([k, p]) => lade(k, p));
    await Promise.all(warten); await Promise.all(["600 16px 'Barlow Condensed'", "700 16px 'Barlow Condensed'", "16px RaniraSeason"].map((f) => document.fonts.load(f).catch(() => {})));
    if (!def.fertig) { def.bereit(); def.fertig = true; }
    F = def; Z.t = klemm(Z.t, 0, F.dauer); if ($("ganz")) $("ganz").textContent = def.ganzText || "Ganze Mauer"; erklaerHtml(); $("laedt").hidden = true; groesse(); male(); window.__bereit = true;
    const marken = $("marken"); if (marken) marken.innerHTML = (F.momente || []).map((m) => '<i style="left:' + (100 * m.t / F.dauer) + '%"></i>').join("");
  }
  function starte() {
    buehne = $("welt"); ctx = buehne.getContext("2d"); puffer = leinwand(16, 16); pg = puffer.getContext("2d");
    document.body.classList.toggle("film", Z.film); groesse();
    window.addEventListener("resize", () => { groesse(); male(); });
    document.querySelectorAll("#reiter button").forEach((b) => b.addEventListener("click", () => { Z.t = 0; Z.lauf = true; knoepfe(); wechsle(b.dataset.v); }));
    $("pp").addEventListener("click", () => { if (!Z.lauf && F && Z.t >= F.dauer) Z.t = 0; Z.lauf = !Z.lauf; knoepfe(); });
    $("neu").addEventListener("click", () => { Z.t = 0; Z.wahl = {}; Z.lauf = true; knoepfe(); male(); });
    $("ganz").addEventListener("click", () => { Z.ganz = !Z.ganz; knoepfe(); male(); });
    $("klapp").addEventListener("click", () => { document.body.classList.toggle("zu"); $("klapp").textContent = document.body.classList.contains("zu") ? "Erklärung zeigen" : "Erklärung einklappen"; groesse(); male(); });
    const ziehe = (e) => { if (!F) return; const r = $("leiste").getBoundingClientRect(); Z.t = klemm((e.clientX - r.left) / r.width, 0, 1) * F.dauer; male(); };
    $("leiste").addEventListener("pointerdown", (e) => { ziehe(e); $("leiste").setPointerCapture(e.pointerId); $("leiste").onpointermove = ziehe; });
    $("leiste").addEventListener("pointerup", () => { $("leiste").onpointermove = null; });
    $("sprung").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; Z.t = +b.dataset.t; Z.lauf = true; knoepfe(); male(); });
    $("zuruf").addEventListener("pointerdown", (e) => { const b = e.target.closest("button"); if (!b) return; Z.wahl = Object.assign({}, Z.wahl, { [b.dataset.stop]: b.dataset.k }); male(); });
    window.__setze = (t, wahl) => { Z.lauf = false; Z.t = t; if (wahl) Z.wahl = wahl; knoepfe(); male(); };
    if (Q.get("wahl")) Q.get("wahl").split(",").forEach((p) => { const [a, b] = p.split(":"); Z.wahl[a] = b; });
    const vorwahl = Z.wahl; knoepfe(); wechsle(Z.v).then(() => { Z.wahl = vorwahl; male(); }); requestAnimationFrame(schleife);
  }
  return { PPM, KX, P, klemm, lerp, sm, hash, de, kf, leinwand, lade, bild, flaeche, vieleck, quader, zylinder, pxLinie, glut, figurLaden, zeichneFigur, figurHoehe, streifen, portrait, fassung, starte, zustand: Z };
})();
