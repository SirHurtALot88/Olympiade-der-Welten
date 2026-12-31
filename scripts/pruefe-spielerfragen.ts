/**
 * SPIELERFRAGEN (31.12., docs/regeln/spielerfragen.md): beantwortet die festen Fragen an einem Stand mit mehreren Saisons.
 * „Steht es da?“ und „Ergibt es Sinn?“, direkt am Datenmodell, ohne Browser. Ein leeres Feld oder 0,0, wo etwas stehen muss, ist ein Fehler.
 *
 *   npx tsx scripts/pruefe-spielerfragen.ts <stand.sqlite | stand.sqlite.gz> [--bericht datei.md]
 *
 * Arbeitet immer auf einer Kopie unter /tmp. Liegt neben dem Stand eine `s<N>-spieltag.sqlite(.gz)` (laufende Saison mit allen Zeilen),
 * prüft F01 damit zusätzlich, ob der HEUTIGE Code beim Speichern Einsätze wegwirft (der Stand selbst kann älter sein als der Fix).
 * Exit 0 = nur bekannte Fehler, 1 = neuer Fehler oder ein Bekannt-Eintrag ist überholt, 2 = falscher Aufruf.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";

/** Bekannte Fehler mit Grund und zuständigem Thread. Wer behebt, streicht den Eintrag. */
export const BEKANNT: Record<string, string> = {
  F19: "Zuwachs hing nicht an der Leistung; Thread „Schlechte Leistung weniger Zuwachs“ (dieser Stand ist vor dem Fix gerechnet)",
  F02: "Neu 31.12., offen: MVS leer, z. B. bei Spielern, die mitten in der Saison ins Ausland gingen",
  F04: "Neu 31.12., offen: Spieler mit Einsätzen ohne Zugang in der Transferliste",
  F08: "Neu 31.12., offen: Auslands-Zeilen im Saison-Archiv sind in jeder Saison leer",
  F12: "Neu 31.12., offen: Saison 1 führt 0 Käufe und Verkäufe je Klub; ab Saison 2 weichen Summen ab (Ratenzahlung möglich, ungeklärt)",
};

type Befund = { ok: boolean; text: string };
type Frage = { id: string; frage: string; pruefe: (k: Kontext) => Befund };
/* eslint-disable @typescript-eslint/no-explicit-any */
type Kontext = { g: any; s: any[]; spieltag: any | null; zeilen: (art: "auftritte" | "ergebnisse", saison: any) => any[]; archiviere: (stand: any, saison: string) => number; bestenliste: (g: any) => any; schnappschuss: (g: any) => any };

const nr = (id: string | null | undefined) => Number(/season-(\d+)/.exec(id ?? "")?.[1] ?? 0);
const spieltagNr = (id: string) => Number(/matchday-(\d+)$/.exec(id)?.[1] ?? 0);
const da = (x: unknown) => typeof x === "number" && Number.isFinite(x) && x !== 0;
const mittel = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const z = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "–");
const proSaison = (s: any[], f: (x: any) => number | string) => s.map((x) => `S${nr(x.seasonId)}: ${f(x)}`).join(", ");
const art = (t: any): string => t.transferType ?? t.type ?? "";
const geld = (t: any): number | undefined => t.fee ?? t.amount;

/** Jede Saison muss `zaehle(saison) >= mindest` liefern. */
const jeSaison = (mindest: number, zaehle: (x: any, k: Kontext) => number, was: string) => (k: Kontext): Befund => ({
  ok: k.s.length > 0 && k.s.every((x) => zaehle(x, k) >= mindest),
  text: `${was}: ${proSaison(k.s, (x) => zaehle(x, k))}`,
});

/** Liste fehlerhafter Fälle: ok, wenn leer. */
const keine = (faelle: string[], was: string, geprueft: number): Befund => ({
  ok: geprueft > 0 && faelle.length === 0,
  text: `${faelle.length} von ${geprueft} ${was}${faelle.length ? `, z. B. ${faelle.slice(0, 3).join("; ")}` : ""}`,
});

/** Zuwachs der Attributsumme je Spieler und Saison (ab Saison 2), mit Alter und Leistung. */
function zuwaechse(k: Kontext) {
  const leben = new Map<string, any>((k.g.playerLifecycle ?? []).map((r: any) => [r.playerId, r]));
  const zeilen: Array<{ alter: number; delta: number; mvs: number; e: number }> = [];
  const summe = (a?: number[]) => (a ? a.reduce((s, x) => s + x, 0) : null);
  for (let i = 1; i < k.s.length; i++) {
    const n = nr(k.s[i].seasonId);
    for (const p of k.s[i].playerPerformances ?? []) {
      const vor = summe(k.s[i - 1].attributStaende?.ende?.[p.playerId]);
      const nach = summe(k.s[i].attributStaende?.ende?.[p.playerId]);
      const r = leben.get(p.playerId);
      if (vor == null || nach == null || !r || r.fruehere?.length) continue;
      zeilen.push({ alter: r.alterBasis + (n - r.basisSaison), delta: nach - vor, mvs: p.mvs ?? 0, e: p.appearances ?? 0 });
    }
  }
  return zeilen;
}

/** Oberes gegen unteres Drittel nach `nach`, je Altersband, gewichtet gemittelt. */
function drittelVergleich(k: Kontext, baender: Array<[number, number]>, nach: "mvs" | "e", minE: number): Befund {
  const alle = zuwaechse(k).filter((x) => x.e >= minE);
  const teile = baender.map(([von, bis]) => {
    const g = alle.filter((x) => x.alter >= von && x.alter <= bis).sort((a, b) => a[nach] - b[nach]);
    const t = Math.floor(g.length / 3);
    return { von, bis, n: t, unten: mittel(g.slice(0, t).map((x) => x.delta)), oben: mittel(g.slice(-t).map((x) => x.delta)) };
  });
  return {
    ok: teile.every((t) => t.n > 10 && t.oben - t.unten >= 3),
    text: teile.map((t) => `${t.von}–${t.bis} J.: unteres Drittel ${z(t.unten)}, oberes ${z(t.oben)} (je ${t.n})`).join("; ") + " (verlangt: oben mindestens 3 mehr)",
  };
}

function rangKorrelation(a: number[], b: number[]) {
  const rang = (v: number[]) => {
    const o = v.map((x, i) => [x, i] as const).sort((p, q) => p[0] - q[0]);
    const r: number[] = [];
    o.forEach(([, i], p) => (r[i] = p));
    return r;
  };
  const x = rang(a), y = rang(b), mx = mittel(x), my = mittel(y);
  const cov = x.reduce((s, v, i) => s + (v - mx) * (y[i]! - my), 0);
  return cov / Math.sqrt(x.reduce((s, v) => s + (v - mx) ** 2, 0) * y.reduce((s, v) => s + (v - my) ** 2, 0));
}

export const FRAGEN: Frage[] = [
  {
    id: "F01",
    frage: "Jeder Einsatz jeder Saison (Spieltag, Disziplin, Wertung, PP)?",
    pruefe: (k) => {
      const gespeichert = jeSaison(1, (x) => k.zeilen("auftritte", x).length, "Einsatz-Zeilen in Chronik oder Rückblick")(k);
      if (!k.spieltag) return gespeichert;
      // Die laufende Saison als Schnappschuss bauen und wie beim Saisonwechsel in die Chronik legen.
      const probe = { ...k.schnappschuss(k.spieltag), seasonId: "season-99", status: "completed" };
      const voll = probe.playerDisciplinePerformances ?? [];
      const rest = k.archiviere({ ...k.spieltag, seasonState: { ...k.spieltag.seasonState, seasonSnapshots: [probe] } }, "season-99");
      return { ok: gespeichert.ok && voll.length > 0 && rest === voll.length, text: `${gespeichert.text}. Heutiger Code beim Saisonwechsel: ${rest} von ${voll.length} Zeilen im Archiv` };
    },
  },
  {
    id: "F02",
    frage: "Je Saison Team, Einsätze, PP, MVS, Marktwert, Gehalt?",
    pruefe: (k) => {
      const alle = k.s.flatMap((x) => (x.playerPerformances ?? []).map((p: any) => [x, p] as const));
      const leer = alle.filter(([, p]) => !(p.teamId && da(p.appearances) && Number.isFinite(p.totalPoints) && da(p.mvs) && da(p.marketValue) && da(p.salary)));
      return keine(leer.map(([x, p]) => `${p.playerName} S${nr(x.seasonId)}`), "Saisonzeilen mit leerem Feld oder 0", alle.length);
    },
  },
  {
    id: "F03",
    frage: "Je Disziplin Starts, Siege, Podien, bester Platz?",
    pruefe: (k) => {
      const alle = k.s.flatMap((x) => (x.playerPerformances ?? []).map((p: any) => [x, p] as const));
      const leer = alle.filter(([, p]) => !p.disciplineBreakdown?.length || p.disciplineBreakdown.some((d: any) => !da(d.laufbahn?.starts) || !da(d.laufbahn?.bestRang)));
      return keine(leer.map(([x, p]) => `${p.playerName} S${nr(x.seasonId)}`), "Saisonzeilen ohne Disziplin-Bilanz", alle.length);
    },
  },
  {
    id: "F04",
    frage: "Wann wohin gewechselt und für wie viel?",
    pruefe: (k) => {
      const zugaenge = new Map<string, any[]>();
      for (const t of k.g.transferHistory) if (t.toTeamId) zugaenge.set(t.playerId, [...(zugaenge.get(t.playerId) ?? []), t]);
      const faelle: string[] = [];
      let n = 0;
      let vorher = new Map<string, string>();
      for (const x of k.s) {
        const jetzt = new Map<string, string>();
        for (const p of x.playerPerformances ?? []) {
          n++;
          jetzt.set(p.playerId, p.teamId);
          // Zu jedem Klub, bei dem er steht, muss es einen Zugang geben; bei Klubwechsel einen neuen seit der Vorsaison.
          const alt = vorher.get(p.playerId);
          const zu = (zugaenge.get(p.playerId) ?? []).some((t) => t.toTeamId === p.teamId && nr(t.seasonId) <= nr(x.seasonId) && (!alt || alt === p.teamId || nr(t.seasonId) >= nr(x.seasonId) - 1));
          if (!zu) faelle.push(`${p.playerName} S${nr(x.seasonId)} bei ${p.teamId}`);
        }
        vorher = jetzt;
      }
      for (const t of k.g.transferHistory) if ((art(t) === "buy" || art(t) === "sell") && !Number.isFinite(geld(t))) faelle.push(`${t.playerName}: Wechsel ohne Betrag`);
      return keine(faelle, "Saisonzeilen ohne Eintrag, wie er zu dem Klub kam", n);
    },
  },
  {
    id: "F05",
    frage: "Zwölf Werte am Ende jeder Saison?",
    pruefe: (k) => {
      const alle = k.s.flatMap((x) => (x.playerPerformances ?? []).map((p: any) => [x, p] as const));
      const leer = alle.filter(([x, p]) => x.attributStaende?.ende?.[p.playerId]?.length !== 12);
      return keine(leer.map(([x, p]) => `${p.playerName} S${nr(x.seasonId)}`), "Saisonzeilen ohne Werte-Stand", alle.length);
    },
  },
  { id: "F06", frage: "Verletzungen jeder Saison?", pruefe: jeSaison(1, (x, k) => (k.g.seasonState.injuryEvents ?? []).filter((e: any) => e.seasonId === x.seasonId && e.result === "injured").length, "Verletzungen") },
  {
    id: "F07",
    frage: "Medaillen und Auszeichnungen mit Saison und Disziplin?",
    pruefe: jeSaison(1, (x) => Math.min(x.karriereArchiv?.podeste?.length ?? 0, x.awardsVergabe?.spieler?.length ?? 0), "Podeste bzw. Auszeichnungen"),
  },
  { id: "F08", frage: "Was hat er im Ausland gemacht?", pruefe: jeSaison(1, (x) => x.karriereArchiv?.ausland?.length ?? 0, "Auslands-Zeilen") },
  {
    id: "F09",
    frage: "Jede Saison eines Klubs (Platz, Punkte, Kasse, Kaderwert, Gehalt)?",
    pruefe: (k) => {
      const leer = k.s.flatMap((x) => (x.finalStandings ?? []).filter((t: any) => !(da(t.rank) && da(t.points) && Number.isFinite(t.cashEnd) && da(t.marketValueEnd) && da(t.salaryEnd))).map((t: any) => `${t.teamCode} S${nr(x.seasonId)}`));
      return keine(leer, "Klub-Saisons mit Lücke", k.s.reduce((s, x) => s + (x.finalStandings?.length ?? 0), 0));
    },
  },
  {
    id: "F10",
    frage: "Wer stand in welcher Saison im Kader?",
    pruefe: (k) => {
      const faelle: string[] = [];
      let n = 0;
      for (const x of k.s)
        for (const t of x.finalStandings ?? []) {
          n++;
          const leute = (x.playerPerformances ?? []).filter((p: any) => p.teamId === t.teamId).length + (x.karriereArchiv?.bank ?? []).filter((b: any) => b[1] === t.teamId).length;
          if (leute < Math.min(12, t.rosterCountEnd ?? 12)) faelle.push(`${t.teamCode} S${nr(x.seasonId)}: ${leute} von ${t.rosterCountEnd}`);
        }
      return keine(faelle, "Klub-Saisons mit unvollständigem Kader", n);
    },
  },
  {
    id: "F11",
    frage: "Bilanz je Disziplin und Saison?",
    pruefe: jeSaison(40 * 20, (x) => Object.values<any>(x.teamDisziplinBilanz ?? {}).reduce((s, d) => s + Object.keys(d).length, 0), "Klub-Disziplin-Bilanzen (soll 800)"),
  },
  {
    id: "F12",
    frage: "Passen Transfer-Summen zu den einzelnen Transfers?",
    pruefe: (k) => {
      const faelle: string[] = [];
      let n = 0;
      for (const x of k.s)
        for (const t of x.finalStandings ?? []) {
          const summe = (was: "buy" | "sell", seite: "toTeamId" | "fromTeamId") =>
            k.g.transferHistory.filter((e: any) => e.seasonId === x.seasonId && art(e) === was && e[seite] === t.teamId).reduce((s: number, e: any) => s + (geld(e) ?? 0), 0);
          for (const [was, ist, soll] of [["Käufe", summe("buy", "toTeamId"), t.transferBuyTotal], ["Verkäufe", summe("sell", "fromTeamId"), t.transferSellTotal]] as const) {
            n++;
            if (Math.abs(ist - (soll ?? 0)) > 1) faelle.push(`${t.teamCode} S${nr(x.seasonId)} ${was}: Liste ${z(ist)}, Saison ${z(soll)}`);
          }
        }
      return keine(faelle, "Klub-Summen weichen ab", n);
    },
  },
  {
    id: "F13",
    frage: "Die Besten aller Zeiten je Disziplin?",
    pruefe: (k) => {
      const m = k.bestenliste(k.g);
      const saisons = m.saisons.liste.filter((x: any) => !x.laufend).length;
      const duenn = m.disziplinen.filter((d: any) => m.spieler.filter((p: any) => (p.disz.get(d.id)?.pp ?? 0) > 0 && (p.disz.get(d.id)?.e ?? 0) > 0).length < 10);
      return { ok: saisons === k.s.length && m.disziplinen.length === 20 && duenn.length === 0, text: `${saisons} von ${k.s.length} Saisons, ${m.disziplinen.length} Disziplinen, ${duenn.length} ohne Zehnerliste` };
    },
  },
  {
    id: "F14",
    frage: "Meister, Auf- und Absteiger jeder Saison?",
    pruefe: jeSaison(2, (x) => new Set((x.finalStandings ?? []).filter((t: any) => t.rank === 1).map((t: any) => t.leagueTier)).size, "Ligen mit Meister"),
  },
  {
    id: "F15",
    frage: "Medaillen je Saison und Disziplin?",
    pruefe: jeSaison(40, (x) => new Set((x.medaillenVergabe?.medaillen ?? []).map((m: any) => `${m.disziplinId}|${m.liga}`)).size, "Disziplin×Liga mit Medaillen (soll 40)"),
  },
  { id: "F16", frage: "Auszeichnungen je Saison?", pruefe: jeSaison(1, (x) => x.seasonAwards?.length ?? 0, "Saison-Auszeichnungen") },
  {
    id: "F17",
    frage: "Wie ging ein altes Spiel aus (Gegner, Ergebnis)?",
    pruefe: (k) => jeSaison(1, (x) => k.zeilen("ergebnisse", x).filter((r: any) => r.opponentTeamId || r.miniDmPod).length, "Ergebnis-Zeilen mit Gegner")(k),
  },
  {
    id: "F18",
    frage: "Alle Transfers der Liga, mit Geld?",
    pruefe: (k) => {
      const ids = new Set(k.g.transferHistory.map((t: any) => `${t.seasonId}|${t.playerId}|${art(t)}`));
      const fehlt = k.s.flatMap((x) => (x.transferSnapshots ?? []).filter((t: any) => !ids.has(`${t.seasonId}|${t.playerId}|${art(t)}`)).map((t: any) => `${t.playerName} S${nr(x.seasonId)}`));
      return keine(fehlt, "Transfers fehlen in der Historie", k.s.reduce((s, x) => s + (x.transferSnapshots?.length ?? 0), 0));
    },
  },
  { id: "F19", frage: "Schlechte Saison, weniger Zuwachs?", pruefe: (k) => drittelVergleich(k, [[16, 20], [21, 23], [24, 29]], "mvs", 8) },
  { id: "F20", frage: "Mehr Einsätze, mehr Zuwachs bei Jungen?", pruefe: (k) => drittelVergleich(k, [[16, 23]], "e", 1) },
  {
    id: "F21",
    frage: "Zieht der Abbau Alte nach unten?",
    pruefe: (k) => {
      const d = zuwaechse(k).filter((x) => x.alter >= 34).map((x) => x.delta);
      return { ok: d.length > 10 && mittel(d) < 0, text: `ab 34 im Schnitt ${z(mittel(d))} (${d.length} Fälle)` };
    },
  },
  {
    id: "F22",
    frage: "Wachsen Junge stärker als Alte?",
    pruefe: (k) => {
      const a = zuwaechse(k);
      const jung = mittel(a.filter((x) => x.alter <= 20).map((x) => x.delta)), alt = mittel(a.filter((x) => x.alter >= 28 && x.alter <= 33).map((x) => x.delta));
      return { ok: jung > alt, text: `bis 20: ${z(jung)}, 28–33: ${z(alt)}` };
    },
  },
  {
    id: "F23",
    frage: "Spielt ein Verletzter wirklich nicht?",
    pruefe: (k) => {
      const faelle: string[] = [];
      let n = 0;
      for (const x of k.s)
        for (const e of (k.g.seasonState.injuryEvents ?? []).filter((e: any) => e.seasonId === x.seasonId && e.result === "injured")) {
          n++;
          const ab = spieltagNr(e.matchdayId);
          if (!ab) continue; // Playoff: keine Spieltags-Nummer.
          const bis = ab + (e.unavailableForMatchdays ?? 1);
          const trotzdem = (x.einsatzSpieltage?.[e.playerId] ?? []).filter((m: string) => spieltagNr(m) > ab && spieltagNr(m) <= bis);
          if (trotzdem.length) faelle.push(`${e.playerId} S${nr(x.seasonId)} verletzt an ${ab}, Einsatz an ${trotzdem.map(spieltagNr).join("/")}`);
        }
      return keine(faelle, "Verletzungen mit Einsatz trotz Ausfall", n);
    },
  },
  {
    id: "F25",
    frage: "Holen stärkere Spieler mehr PP?",
    pruefe: (k) => {
      const r = k.s.map((x) => {
        const p = (x.playerPerformances ?? []).filter((p: any) => p.appearances >= 8 && da(p.ovr));
        return rangKorrelation(p.map((p: any) => p.ovr), p.map((p: any) => p.totalPoints));
      });
      return { ok: r.length > 0 && r.every((v) => v >= 0.3), text: `Rangzusammenhang Stärke zu PP je Saison: ${r.map((v) => v.toFixed(2)).join(", ")} (mind. 0,30)` };
    },
  },
  {
    id: "F26",
    frage: "Steht ein teurer Kader weiter oben?",
    pruefe: (k) => {
      const r = k.s.map((x) => mittel(["liga1", "liga2"].map((l) => {
        const t = (x.finalStandings ?? []).filter((t: any) => t.leagueTier === l);
        return rangKorrelation(t.map((t: any) => t.salaryEnd), t.map((t: any) => -t.rank));
      })));
      return { ok: r.length > 0 && mittel(r) >= 0.2, text: `Zusammenhang Gehalt zu Platz je Saison: ${r.map((v) => v.toFixed(2)).join(", ")} (Schnitt mind. 0,20)` };
    },
  },
  {
    id: "F27",
    frage: "Bringt ein besserer Platz mehr Geld?",
    pruefe: (k) => {
      const d = k.s.flatMap((x) => ["liga1", "liga2"].map((l) => {
        const t = (x.finalStandings ?? []).filter((t: any) => t.leagueTier === l);
        return mittel(t.filter((t: any) => t.rank <= 10).map((t: any) => t.sponsorTotal)) - mittel(t.filter((t: any) => t.rank > 10).map((t: any) => t.sponsorTotal));
      }));
      return { ok: d.length > 0 && d.every((v) => v > 0), text: `Sponsorgeld obere minus untere Hälfte je Saison und Liga: ${d.map(z).join(", ")}` };
    },
  },
  {
    id: "F28",
    frage: "Jeder nur bei einem Klub, jeder Klub mindestens 12?",
    pruefe: (k) => {
      const ids = k.g.rosters.map((r: any) => r.playerId);
      const doppelt = ids.length - new Set(ids).size;
      const klein = k.g.teams.filter((t: any) => k.g.rosters.filter((r: any) => r.teamId === t.teamId).length < 12).map((t: any) => t.teamId);
      return { ok: ids.length > 0 && doppelt === 0 && klein.length === 0, text: `${doppelt} doppelt, ${klein.length} Klubs unter 12${klein.length ? ` (${klein.join(", ")})` : ""}` };
    },
  },
  {
    id: "F29",
    frage: "Marktwert oder Gehalt von 0?",
    pruefe: (k) => {
      const spieler = new Map(k.g.players.map((p: any) => [p.id, p] as const));
      const gehalt = new Map(k.g.contracts.map((c: any) => [c.playerId, c.salary] as const));
      const null_ = k.g.rosters.filter((r: any) => !(da((spieler.get(r.playerId) as any)?.marketValue) && da(gehalt.get(r.playerId) ?? r.salary))).map((r: any) => r.playerId);
      return keine(null_, "Kaderspieler mit 0 oder leer", k.g.rosters.length);
    },
  },
  {
    id: "F30",
    frage: "Passen Preise zum Marktwert?",
    pruefe: (k) => {
      // Ablösefrei (0) ist erlaubt und zählt nicht.
      const t = k.g.transferHistory.filter((t: any) => (art(t) === "buy" || art(t) === "sell") && da(t.marketValue) && da(geld(t)));
      const schief = t.filter((e: any) => (geld(e) ?? 0) / e.marketValue < 0.5 || (geld(e) ?? 0) / e.marketValue > 3);
      return { ok: t.length > 0 && schief.length / t.length < 0.05, text: `${schief.length} von ${t.length} unter halbem oder über dreifachem Marktwert (erlaubt unter 5 %)` };
    },
  },
];

async function main() {
  const [datei, schalter, bericht] = process.argv.slice(2);
  if (!datei || !fs.existsSync(datei)) {
    console.error("Aufruf: pruefe-spielerfragen.ts <stand.sqlite | stand.sqlite.gz> [--bericht datei.md]");
    process.exit(2);
  }
  const arbeit = fs.mkdtempSync(path.join(os.tmpdir(), "spielerfragen-"));
  const kopie = (quelle: string, name: string) => {
    const ziel = path.join(arbeit, name);
    const roh = fs.readFileSync(quelle);
    fs.writeFileSync(ziel, quelle.endsWith(".gz") ? zlib.gunzipSync(roh) : roh);
    return ziel;
  };
  // Vor dem ersten Laden der Persistenz: sie liest den Pfad beim Import.
  process.env.OLY_AUTO_EXPORT_SAVES = "0";
  process.env.OLY_AUTO_EXPORT_PUSH = "0";

  const lade = async (quelle: string, name: string) => {
    process.env.OLY_APP_SQLITE_PATH = kopie(quelle, name);
    const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
    const p = createPersistenceService();
    const liste = p.listSaves() as Array<{ saveId: string }>;
    const staende = liste.map((s) => p.getSaveById(s.saveId)!).sort((a, b) => (b.gameState.seasonState.seasonSnapshots?.length ?? 0) - (a.gameState.seasonState.seasonSnapshots?.length ?? 0));
    return { g: staende[0]!.gameState, saveId: staende[0]!.saveId };
  };
  const { g, saveId }: { g: any; saveId: string } = await lade(datei, "stand.sqlite");
  const s: any[] = g.seasonState.seasonSnapshots ?? [];
  if (s.length < 2) throw new Error(`Der Stand hat nur ${s.length} abgeschlossene Saison(en); gebraucht werden mindestens zwei.`);

  // Chronik des geprüften Stands VOR dem Laden weiterer Stände lesen (eine Datenbank zur Zeit).
  const { archiviereSaison, leseSaisonChronik } = await import("@/lib/persistence/saison-chronik");
  const { getDatabase } = await import("@/lib/persistence/sqlite");
  const gemerkt = new Map<string, any[]>();
  for (const art of ["auftritte", "ergebnisse"] as const) {
    for (const x of s) {
      const chronik = leseSaisonChronik(getDatabase(), saveId, { art, seasonId: x.seasonId }).saisons.flatMap((y) => y.zeilen);
      const rueckblick = (art === "auftritte" ? x.playerDisciplinePerformances : x.disciplineResults) ?? [];
      // Unverdichtete Rückblick-Zeilen zählen mit; die vollständigere Quelle gewinnt.
      gemerkt.set(`${art}|${x.seasonId}`, chronik.length >= rueckblick.length ? chronik : rueckblick);
    }
  }
  // Probe in die gerade offene Kopie (der Spieltags-Stand), unter seiner eigenen Kennung und einer Saison, die es nicht gibt.
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const archiviere = (stand: any, saison: string) => {
    const id = (createPersistenceService().listSaves() as Array<{ saveId: string }>)[0]!.saveId;
    archiviereSaison(getDatabase(), id, stand, saison);
    return leseSaisonChronik(getDatabase(), id, { art: "auftritte", seasonId: saison }).saisons.flatMap((y) => y.zeilen).length;
  };

  // Der Spieltags-Stand der höchsten Saison (laufende Saison mit allen Zeilen), für die Probe in F01.
  const nachbar = fs.readdirSync(path.dirname(datei)).filter((f) => /^s\d+-spieltag\.sqlite(\.gz)?$/.test(f)).sort().pop();
  let spieltag: any = null;
  if (nachbar) {
    const { closeDatabaseForMaintenance } = await import("@/lib/persistence/sqlite");
    closeDatabaseForMaintenance();
    spieltag = (await lade(path.join(path.dirname(datei), nachbar), "spieltag.sqlite")).g;
  }
  const { baueSpielerBestenliste } = await import("@/lib/foundation/bestenlisten/spieler-modell");
  const { buildSeasonSnapshot } = await import("@/lib/season/season-snapshot-service");
  const schnappschuss = (x: any) => buildSeasonSnapshot(x, x.season.id, x.seasonState.matchdayResults?.[0]?.saveId);
  const k: Kontext = { g, s, spieltag, zeilen: (art, x) => gemerkt.get(`${art}|${x.seasonId}`) ?? [], archiviere, bestenliste: baueSpielerBestenliste, schnappschuss };

  let neu = 0;
  const zeilen = FRAGEN.map((f) => {
    let b: Befund;
    try {
      b = f.pruefe(k);
    } catch (e) {
      b = { ok: false, text: `Prüfung abgebrochen: ${(e as Error).message}` };
    }
    const bekannt = BEKANNT[f.id];
    const stand = b.ok ? (bekannt ? "ÜBERHOLT" : "OK") : bekannt ? "BEKANNT" : "FEHLER";
    if (stand === "FEHLER" || stand === "ÜBERHOLT") neu++;
    return `| ${f.id} | ${stand} | ${f.frage} | ${b.text}${!b.ok && bekannt ? ` — ${bekannt}` : ""} |`;
  });
  const text = [`# Spielerfragen: ${path.basename(datei)}, ${s.length} Saisons`, "", "| Nr | Stand | Frage | Befund |", "|---|---|---|---|", ...zeilen, ""].join("\n");
  console.log(text);
  if (schalter === "--bericht" && bericht) fs.writeFileSync(bericht, text);
  fs.rmSync(arbeit, { recursive: true, force: true });
  process.exit(neu > 0 ? 1 : 0);
}

if (process.argv[1]?.endsWith("pruefe-spielerfragen.ts")) void main();
