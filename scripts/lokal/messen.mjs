/**
 * Stoppuhr fuer das lokale Spiel: dieselben Server-Anfragen wie die Oberflaeche, auf einer eigenen Kopie
 * (`<ordner>/messung/mess.sqlite`). Gemessen wird die Rechenzeit ohne das Zeichnen im Browser.
 */
import { spawn } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/** So lange „ueberlegt“ der Mensch vor jedem Pick; in der Zeit rechnet der Server die KI-Picks vor (wie im Spiel). */
const UEBERLEGEN_MS = Number(process.env.OLY_MESS_UEBERLEGEN_MS ?? 20_000);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const sek = (ms) => (ms / 1000).toFixed(1).replace(".", ",");
const mitte = (werte) => [...werte].sort((a, b) => a - b)[Math.floor(werte.length / 2)];

export async function messen({ port, ordner, saveId, commit, oeffnen }) {
  if (!saveId) throw new Error("Kein aktiver Spielstand in der Kopie");
  const basis = `http://127.0.0.1:${port}`;
  const zeilen = [];
  const merke = (name, werte, zusatz = "") => {
    if (!werte.length) return;
    const zeile = `${name.padEnd(44)} ${sek(mitte(werte)).padStart(7)} s${werte.length > 1 ? `   (${werte.length}x, ${sek(Math.min(...werte))} bis ${sek(Math.max(...werte))} s)` : ""}${zusatz}`;
    zeilen.push(zeile);
    console.log(zeile);
  };

  async function ruf(pfad, body) {
    const beginn = performance.now();
    const antwort = await fetch(`${basis}${pfad}`, {
      method: body ? "POST" : "GET",
      cache: "no-store",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await antwort.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* keine JSON-Antwort */
    }
    return { status: antwort.status, json, text, ms: performance.now() - beginn };
  }

  const stand = () => ruf(`/api/singleplayer-state?${new URLSearchParams({ saveId, compact: "foundation-initial" })}`);
  console.log("\n=== Messung laeuft, bitte nichts anklicken ===");
  const erstes = await stand();
  if (!erstes.json?.save) throw new Error(`Stand nicht ladbar: ${erstes.status} ${erstes.text.slice(0, 200)}`);
  merke("Spielstand oeffnen (erstes Mal)", [erstes.ms]);
  merke("Spielstand erneut laden", [(await stand()).ms]);

  // Einmal wirklich im Browser: was rechnet der Server, was braucht die Anzeige?
  try {
    const { seiteImBrowser } = await import("./messfenster.mjs");
    for (const z of await seiteImBrowser({ basis, ordner })) {
      zeilen.push(z);
      console.log(z);
    }
  } catch (fehler) {
    zeilen.push(`Browser-Messung: nicht gemessen (${fehler.message.split("\n")[0]})`);
  }

  const einstellungen = erstes.json.save.gameState.seasonState.teamControlSettings ?? {};
  const teamId = Object.keys(einstellungen).find((id) => einstellungen[id]?.controlMode === "manual");
  await draftMessen({ ruf, saveId, teamId, spiel: erstes.json.save.gameState, merke });

  const ablaufDatei = path.join(ordner, "messung", "spieltag.json");
  rmSync(ablaufDatei, { force: true });
  console.log("\n--- Ein Spieltag mit Quick-Sim ---");
  await new Promise((fertig) => {
    spawn(process.execPath, ["scripts/miss-spieltag-ablauf.mjs", "--base", basis, "--save", saveId, "--spieltage", "1", "--d2Quick", "1", "--out", ablaufDatei], {
      stdio: "inherit",
    }).once("exit", fertig);
  });
  let ablauf = [];
  try {
    ablauf = JSON.parse(readFileSync(ablaufDatei, "utf8"));
  } catch {
    zeilen.push("Spieltag: nicht gemessen (Fehler siehe Fenster)");
  }
  for (const [name, schritt] of [
    ["Aufstellung abgeben", "Aufstellung abgeben"],
    ["Quick-Sim erste Disziplin", "D1 sofort Quick-Sim buchen"],
    ["Quick-Sim zweite Disziplin", "D2 nach dem Zuschauen buchen"],
    ["Spieltag abschliessen", "Spieltag abschließen (Klick)"],
  ]) {
    const treffer = ablauf.find((z) => z.name === schritt);
    if (treffer) merke(name, [treffer.ms], treffer.notiz?.startsWith("BLOCKIERT") ? `   ${treffer.notiz}` : "");
  }

  const kopf = [
    "Olympiade: Messung",
    `Datum: ${new Date().toLocaleString("de-DE")}   Spielversion: ${commit ?? "?"}`,
    `Rechner: ${os.cpus()[0]?.model.trim()}, ${os.cpus().length} Kerne, ${Math.round(os.totalmem() / 1024 ** 3)} GB RAM, ${os.platform()}`,
    "Zeiten ohne Zusatz: der Spielserver rechnet (ohne Anzeige im Browser).",
    "",
  ];
  const datei = path.join(ordner, "messung", "ergebnis.txt");
  writeFileSync(datei, `${[...kopf, ...zeilen].join("\r\n")}\r\n`);
  console.log(`\n${kopf.join("\n")}${zeilen.join("\n")}\n\nGespeichert in ${datei}`);
  if (oeffnen && process.platform === "win32") spawn("notepad.exe", [datei], { detached: true, stdio: "ignore" }).unref();
}

/** Guenstige freie Spieler als Ersatz, wenn der Vorschlag des GM leer oder nicht kaufbar ist. */
function guenstigeFreie(spiel) {
  const vergeben = new Set((spiel.rosters ?? []).map((r) => r.playerId));
  return (spiel.players ?? [])
    .filter((p) => !vergeben.has(p.id) && p.marketValue > 0)
    .sort((a, b) => a.marketValue - b.marketValue)
    .map((p) => p.id);
}

async function draftMessen({ ruf, saveId, teamId, spiel, merke }) {
  if (!teamId) return;
  const seasonId = spiel.season.id;
  const ersatz = guenstigeFreie(spiel);
  const sicht = async () => (await ruf(`/api/draft?${new URLSearchParams({ saveId, teamId })}`)).json;
  const tu = async (aktion, ansicht, extra = {}) => {
    const r = await ruf("/api/draft", { saveId, teamId, aktion, erwarteteNr: ansicht.stand, ...extra });
    if (r.status !== 200) throw new Error(`Draft ${aktion}: ${r.status} ${r.text.slice(0, 200)}`);
    return r;
  };
  let antwort = await sicht();
  if (!antwort?.ansicht || antwort.ansicht.status === "fertig") {
    console.log("Kein laufender Draft in diesem Spielstand, Draft-Messung entfaellt.");
    return;
  }
  console.log("\n--- Draft zu Ende spielen (auf der Mess-Kopie) ---");
  const picks = [];
  const vorspulen = [];
  const zusammen = [];
  let letzterPick = null;

  // Wie die Seite: erst der Verhandlungstisch (Vorschau, dann Abschluss), ohne Tisch direkt ueber den Draft.
  async function buche(ansicht, kandidaten) {
    for (const playerId of kandidaten) {
      await tu("vorrechnen", ansicht, { playerId });
      await pause(UEBERLEGEN_MS);
      const kauf = { saveId, seasonId, teamId, playerId, source: "sqlite" };
      const vorschau = await ruf("/api/transfermarkt/buy", { ...kauf, dryRun: true });
      const forderung = vorschau.json?.summary?.expectedSalary ?? vorschau.json?.summary?.salary ?? null;
      const beginn = performance.now();
      let r = await ruf("/api/transfermarkt/buy", { ...kauf, dryRun: false });
      if (r.status !== 200 && forderung) r = await ruf("/api/transfermarkt/buy", { ...kauf, dryRun: false, offeredSalary: forderung });
      // Aeltere Spielstaende ohne Verhandlungstisch picken direkt; mit Tisch lehnt der Draft das ab.
      if (r.status !== 200) {
        const direkt = await ruf("/api/draft", { saveId, teamId, aktion: "pick", erwarteteNr: ansicht.stand, playerId });
        if (direkt.status === 200) r = direkt;
      }
      // Nicht bezahlbar oder sagt ab: der naechste Kandidat.
      if (r.status === 200) return { beginn };
    }
    return null;
  }

  for (let runde = 0; runde < 600; runde += 1) {
    const ansicht = antwort?.ansicht;
    if (!ansicht || ansicht.status === "fertig") break;
    const mein = ansicht.mein;
    const kandidaten = [...(mein?.vorschlag ?? []), ...ersatz.splice(0, 3)];
    const gebucht = mein?.darfPicken && kandidaten.length ? await buche(ansicht, kandidaten) : null;
    if (gebucht) {
      antwort = await sicht();
      letzterPick = performance.now() - gebucht.beginn;
      picks.push(letzterPick);
      console.log(`Pick ${picks.length}: ${sek(letzterPick)} s`);
    } else if (mein?.amZug && mein.status !== "fertig" && mein.darfAuslassen) {
      await tu("auslassen", ansicht);
      antwort = await sicht();
    } else if (mein?.darfFertig && (mein.amZug || ansicht.status === "nachzug")) {
      await tu("fertig", ansicht);
      antwort = await sicht();
    } else {
      // „Vor zu meinem Pick“. Laeuft die KI schon von selbst, lehnt der Server ab; dann nur warten.
      const beginn = performance.now();
      const r = await ruf("/api/draft", { saveId, teamId, aktion: "ki_hintergrund", erwarteteNr: ansicht.stand, schnell: true });
      for (let i = 0; i < 2400; i += 1) {
        await pause(250);
        antwort = await sicht();
        const a = antwort?.ansicht;
        if (!a || a.status === "fertig" || (!antwort.hintergrundLaeuft && (a.mein?.amZug || a.status !== "laeuft" || r.status !== 200))) break;
        if (!antwort.hintergrundLaeuft && i % 40 === 39) break;
      }
      const dauer = performance.now() - beginn;
      // Nur gewertet, wenn danach wirklich der Mensch dran ist (sonst ist es der Rest des Drafts).
      if (r.status === 200 && antwort?.ansicht?.mein?.amZug && antwort.ansicht.status === "laeuft") {
        vorspulen.push(dauer);
        console.log(`Vor zu meinem Pick: ${sek(dauer)} s`);
        if (letzterPick !== null) zusammen.push(letzterPick + dauer);
      }
      letzterPick = null;
      if (r.status !== 200) await pause(2000);
    }
  }
  if (antwort?.ansicht && antwort.ansicht.status !== "fertig") console.log(`Draft nicht zu Ende (Status ${antwort.ansicht.status}).`);
  merke("Eigener Pick (bis gebucht)", picks);
  merke("Vor zu meinem Pick", vorspulen);
  merke("Eigener Pick bis „Du bist dran“", zusammen);
}
