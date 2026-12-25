/**
 * Abgleich des lokalen Spiels mit dem Server (von `start.mjs` gestartet, mit `OLY_APP_SQLITE_PATH` auf die PC-Kopie).
 *
 *   tsx scripts/lokal/abgleich.ts vorbereiten --ordner <daten> --server <adresse> [--spiel <id>]
 *   tsx scripts/lokal/abgleich.ts begleiten   --ordner <daten> --server <adresse>
 */
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { Writable } from "node:stream";

import { Absage, leseZustand, NetzFehler, pcAgent, ServerFehler, speichereZustand, type Spiel } from "@/lib/pc-abgleich/pc-agent";
import { frageMitCountdown, vorschlagFuer } from "@/lib/pc-abgleich/spielwahl";

const args = process.argv.slice(2);
const wert = (name: string) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined);
const ordner = path.resolve(wert("ordner") ?? "daten");
const server = (wert("server") ?? "https://olympiade.duckdns.org").replace(/\/$/, "");
const zustandsDatei = path.join(ordner, "abgleich.json");
const zustand = leseZustand(zustandsDatei, server, os.hostname().slice(0, 60));
const agent = pcAgent(zustand, { zustandsDatei, melde: (text) => console.log(`[Abgleich] ${text}`) });
const amBildschirm = Boolean(process.stdin.isTTY);

/** Frage in der Konsole; `verdeckt` zeigt die Eingabe nicht an (Passwort). */
function frage(text: string, verdeckt = false): Promise<string> {
  let stumm = false;
  const ausgabe = new Writable({
    write(stueck, _kodierung, fertig) {
      if (!stumm) process.stdout.write(stueck);
      fertig();
    },
  });
  const zeile = readline.createInterface({ input: process.stdin, output: ausgabe, terminal: true });
  return new Promise((fertig) => {
    zeile.question(text, (antwort) => {
      zeile.close();
      if (verdeckt) process.stdout.write("\n");
      fertig(antwort.trim());
    });
    stumm = verdeckt;
  });
}

async function anmelden() {
  if (process.env.OLY_PC_BENUTZER) return agent.anmelden(process.env.OLY_PC_BENUTZER, process.env.OLY_PC_PASSWORT ?? "");
  if (!amBildschirm) throw new Error("Dieser PC ist noch nicht angemeldet. Bitte das Fenster von Hand öffnen.");
  console.log("\nEinmal anmelden, mit denselben Daten wie auf der Website. Das Passwort wird nicht gespeichert.");
  for (;;) {
    try {
      await agent.anmelden(await frage("  Benutzername: "), await frage("  Passwort:     ", true));
      console.log("  Angemeldet.");
      return;
    } catch (fehler) {
      if (!(fehler instanceof Absage)) throw fehler;
      console.log(`  ${fehler.message}`);
    }
  }
}

async function waehle(spiele: Spiel[]): Promise<Spiel> {
  const vorschlag = vorschlagFuer(spiele, { gewuenscht: wert("spiel"), amPc: zustand.spiel?.saveId });
  if (!vorschlag) throw new Error("Auf dem Server gibt es keinen Spielstand von dir.");
  if (spiele.length === 1 || !amBildschirm || wert("spiel") || process.env.OLY_LOKAL_AUTO) return vorschlag;
  console.log("\nWelches Spiel?");
  spiele.forEach((s, i) => console.log(`  ${i + 1}  ${s.name}  (${s.saison}, ${s.spieltag})${s === vorschlag ? "   <- Enter" : ""}`));
  const wahl = Number(await frageMitCountdown({ frage: "Nummer oder Enter", sekunden: 5 }));
  return spiele[wahl - 1] ?? vorschlag;
}

async function vorbereiten() {
  try {
    if (!zustand.schluessel) await anmelden();
    let spiele: Spiel[];
    try {
      spiele = await agent.spiele();
    } catch (fehler) {
      // Schluessel verfallen oder gesperrt: einmal neu anmelden.
      if (!(fehler instanceof Absage) || fehler.code !== "nicht_angemeldet") throw fehler;
      delete zustand.schluessel;
      await anmelden();
      spiele = await agent.spiele();
    }
    const commit = process.env.OLY_LOKAL_COMMIT ?? "";
    // Erst das Vorhandene: unübertragene Änderungen gehen nie durch ein Herunterladen verloren.
    const lage = await agent.wiederAufnehmen(commit);
    const gewaehlt = await waehle(spiele);
    if (lage === "weiter" && zustand.spiel?.saveId === gewaehlt.saveId) {
      console.log(`Weiter mit „${zustand.spiel.name}“ (schon auf diesem PC).`);
      return;
    }
    if (lage === "weiter") await agent.beende();
    console.log(`„${gewaehlt.name}“ vom Server holen …`);
    const { geladen } = await agent.leiheAus(gewaehlt.saveId, commit);
    console.log(geladen ? "Spielstand geholt." : "Der Stand auf dem PC ist aktuell.");
  } catch (fehler) {
    if (fehler instanceof NetzFehler && agent.hatKopie()) {
      agent.ohneNetz();
      if (fehler instanceof ServerFehler) console.log(`\n${fehler.message}`);
      console.log(`\nKeine Verbindung zum Server. Du spielst mit dem Stand auf dem PC weiter („${zustand.spiel!.name}“).`);
      console.log("Die Änderungen werden nachgereicht. Wurde inzwischen auf der Website weitergespielt, liegen danach beide Stände dort.\n");
      return;
    }
    throw fehler;
  } finally {
    speichereZustand(zustandsDatei, zustand);
  }
}

async function begleiten() {
  const tick = agent.begleiter({ commit: process.env.OLY_LOKAL_COMMIT ?? "" });
  // Eigener Takt: auch waehrend einer langen Uebertragung zeigt das Spiel, dass der Abgleich laeuft.
  agent.lebenszeichen();
  setInterval(() => agent.lebenszeichen(), 10_000).unref();
  let ende = false;
  const beenden = async () => {
    if (ende) return;
    ende = true;
    // Windows gibt beim Schliessen des Fensters nur wenige Sekunden.
    const notausgang = setTimeout(() => process.exit(0), 8_000);
    try {
      await agent.beende();
      console.log("[Abgleich] Alles übertragen, die Website ist wieder frei.");
    } catch (fehler) {
      console.log(`[Abgleich] Noch nicht übertragen (${fehler instanceof Error ? fehler.message : fehler}). Das passiert beim nächsten Start.`);
    }
    clearTimeout(notausgang);
    process.exit(0);
  };
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"] as const) process.on(signal, () => void beenden());
  // Unter Windows gibt es kein Beenden-Signal vom Elternprozess: `start.mjs` schreibt dafuer "ende" in die Eingabe.
  process.on("message", (nachricht) => nachricht === "ende" && void beenden());
  while (!ende) {
    await tick();
    await new Promise((weiter) => setTimeout(weiter, 1_000));
  }
}

const befehl = args[0] === "begleiten" ? begleiten : vorbereiten;
befehl().catch((fehler) => {
  console.error(`\nFEHLER: ${fehler instanceof Error ? fehler.message : String(fehler)}`);
  process.exitCode = 1;
});
