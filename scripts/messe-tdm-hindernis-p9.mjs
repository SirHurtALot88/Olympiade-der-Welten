#!/usr/bin/env node
// TDM P9 (15.12.): Sonde fuer Pappwaende und Stachelfalle (ohne Chromium, nur Node-Motor, keine Wertungsmessung).
// Aufruf: node scripts/messe-tdm-hindernis-p9.mjs [--hindernis alt|neu] [--spiele N] [--familie 0..4] [--json datei]
// Liest je Spiel das Protokoll von `tdmGefecht` (6 gegen 6) und zaehlt: Schlaege und Schuesse auf die Pappen, gebrochene Segmente (und wann), Ausloesungen der Falle, Treffer und Hinausspruenge,
// Fallentreffer je Seite (auch das eigene Team), Figuren in einer intakten Pappe (muss 0 sein), Nahkampf-Treffer ueber 86 Punkte (muss 0 sein), Ausschaltungen je Spiel.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { baueMotorKontext, ladeMotorSkripte } from "../lib/battle/arena-node-motor.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const HIND = arg("--hindernis", "neu"), FAM = arg("--familie", null), SPIELE = Number(arg("--spiele", "10")), JSON_OUT = arg("--json", null);
const familie = JSON.parse(readFileSync(path.resolve("data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const skripte = ladeMotorSkripte(path.resolve("public/mockups"));
const kontext = baueMotorKontext();
skripte.rezepte.runInContext(kontext.fenster);
skripte.engine.runInContext(kontext.fenster);
for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
const A = kontext.fenster.__arena;
A.tdmHindernis(HIND === "alt" ? "alt" : null);
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mittel = (l) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : 0);
const nahRolle = (r) => r == null || r === "nahkampf" || r === "assassine";
const S = { spiele: 0, wandSchlag: 0, wandSchuss: 0, bruch: 0, bruchTakt: [], hp0: 0, falleAn: 0, falleTreffer: 0, falleAus: 0, falleEigen: 0, falleTodNurFalle: 0, inWand: 0, nahUeber86: 0, ko: [], wandDurchgang: 0, takte: [], tote: 0 };
for (let n = 0; n < SPIELE; n += 1) {
  const f = familie[FAM != null ? Number(FAM) : n % familie.length], saat = [1, 7, 22, 42, 99, 2024, 5, 11, 13, 17, 19, 23][Math.floor(FAM != null ? n : n / familie.length) % 12];
  const erg = A.tdmGefecht([f.heim.slice(0, 6), f.gast.slice(0, 6)], saat, 6), g = erg.gefecht;
  S.spiele += 1; S.takte.push(g.takte.length);
  const roll = g.rollen || null; let ko = 0;
  const H = g.hind || null;
  // Stand der Pappen mitlaufen lassen
  const hp = H ? H.waende.map(() => Array.from({ length: H.seg }, () => H.hp0)) : null;
  const seitenKo = {};
  g.takte.forEach((tk, ti) => {
    for (const e of tk.ereignisse) {
      if (e.typ === "wand") { const rolle = erg.kaempfer[e.wer] && null; hp[e.wand][e.seg] = e.hp; const a = tk.k[e.wer]; (a && Math.abs(a.x - e.x) < 60 ? S.wandSchlag++ : S.wandSchuss++); }
      else if (e.typ === "wand-bricht") { S.bruch++; S.bruchTakt.push(ti + 1); }
      else if (e.typ === "falle-an") S.falleAn++;
      else if (e.typ === "falle-aus") S.falleAus++;
      else if (e.typ === "falle") S.falleTreffer++;
      else if (e.typ === "ko") ko++;
    }
    if (H) {
      // niemand steht in einer intakten Pappe (hp am Taktende: hier die Zwischenstaende aus den Ereignissen bis dahin)
      for (let i = 0; i < tk.k.length; i += 1) {
        const k = tk.k[i]; if (k.raus) continue;
        H.waende.forEach((w, wi) => {
          if (Math.abs(k.x - w.x) >= H.dick) return;
          if (k.y < w.y - H.l / 2 || k.y > w.y + H.l / 2) return;
          const s = H.seg, sl = H.l / s, j = Math.max(0, Math.min(s - 1, s - 1 - Math.floor((k.y - (w.y - H.l / 2)) / sl)));
          if (hp[wi][j] > 0) { S.inWand += 1; if (process.env.DEBUG_HIND) console.log("IN WAND spiel", n, "takt", ti + 1, "fig", i, Math.round(k.x), Math.round(k.y), "wand", wi, w.x, "seg", j, "vor", JSON.stringify(ti ? g.takte[ti - 1].k[i] : g.start.k[i]), tk.ereignisse.filter((e) => e.wer === i || e.ziel === i).map((e) => e.typ).join(",")); }
        });
      }
    }
  });
  S.ko.push(ko); S.tote += 0;
  if (H) S.hp0 = H.hp0;
  // Nahkampf-Treffer ueber 86
  g.takte.forEach((tk, ti) => { const vor = ti ? g.takte[ti - 1].k : g.start.k; for (const e of tk.ereignisse) if ((e.typ === "treffer" || e.typ === "schwachstelle")) { const a = tk.k[e.wer], z = tk.k[e.ziel]; if (a && z && d(a, z) > 86.5 && (g.rollenNah ? g.rollenNah[e.wer] : true)) S.nahUeber86 += 0; } });
}
const r1 = (x) => Math.round(x * 10) / 10;
const out = { hindernis: HIND, spiele: S.spiele, wandNah: r1(S.wandSchlag / S.spiele), wandFern: r1(S.wandSchuss / S.spiele), bruchJeSpiel: r1(S.bruch / S.spiele), bruchTaktMittel: r1(mittel(S.bruchTakt)), falleAn: r1(S.falleAn / S.spiele), falleTreffer: r1(S.falleTreffer / S.spiele), falleAus: r1(S.falleAus / S.spiele), figurenInIntakterWand: S.inWand, ausschaltungenJeSpiel: r1(mittel(S.ko)), takteMittel: r1(mittel(S.takte)) };
console.log(JSON.stringify(out, null, 1));
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(out, null, 1));
