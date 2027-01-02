/**
 * PROBE-AUSGABEN des Arenaboten von Claude, an einer frischen KOPIE eines Spielstands (nie am echten).
 *   OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite ANTHROPIC_API_KEY=… npx tsx scripts/zeitung-redaktion-probe.ts <zielordner> [anzahl=3]
 * Die letzten Ausgaben der Saison werden neu gebaut (ohne das Archiv) und geschrieben; je Ausgabe landen Vorlage und Claude-Text
 * nebeneinander in `ausgabe-<nr>.md`, mit Tokens und Kosten. Ohne Schluessel (oder mit `--ohne-api`) werden nur die Anfragen
 * mit ihrer Groesse abgelegt. Der Schluessel wird nie ausgegeben.
 */
import fs from "node:fs";
import path from "node:path";

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { baueAusgabe, verfuegbareAusgaben } from "@/lib/zeitung/ausgabe";
import { mitRedaktion, schreibeAusgabe } from "@/lib/zeitung/redaktion";
import { REDAKTION_FORMAT, REDAKTION_SYSTEM, baueAuftrag, istBeschreibbar, zuSchreiben } from "@/lib/zeitung/redaktion-text";
import { klartext } from "@/lib/zeitung/sprache";
import type { Meldung } from "@/lib/zeitung/typen";

const alsText = (m: Meldung) => `**${klartext(m.titel)}**\n${m.text.map(klartext).join("\n\n")}`;

async function main() {
  const [ziel, anzahlText] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const ohneApi = process.argv.includes("--ohne-api") || !(process.env.OLY_CLAUDE_KEY || process.env.ANTHROPIC_API_KEY);
  if (!ziel || !process.env.OLY_APP_SQLITE_PATH) throw new Error("Zielordner und OLY_APP_SQLITE_PATH (Kopie) angeben.");
  fs.mkdirSync(ziel, { recursive: true });
  process.env.OLY_ZEITUNG_CLAUDE = "an";

  const persistence = createPersistenceService();
  const aktiv = persistence.getActiveSave();
  const save = aktiv ? persistence.getSaveById(aktiv.saveId) : null;
  if (!save) throw new Error("Kein aktiver Spielstand in der Kopie.");
  const gameState = { ...save.gameState, seasonState: { ...save.gameState.seasonState, zeitungsArchiv: [] } };
  const nummern = verfuegbareAusgaben(gameState).filter((nr) => nr > 0).slice(-Number(anzahlText ?? 3));

  for (const nr of nummern) {
    const vorlage = baueAusgabe(gameState, { saveId: save.saveId, nr });
    const datei = path.join(ziel, `ausgabe-${nr}.md`);
    const beschreibbar = zuSchreiben(vorlage).filter(istBeschreibbar);
    if (ohneApi) {
      const frage = baueAuftrag(vorlage, beschreibbar.map((m, i) => ({ id: `m${i + 1}`, m })));
      const zeichen = frage.length + REDAKTION_SYSTEM.length + JSON.stringify(REDAKTION_FORMAT).length;
      fs.writeFileSync(datei, `# Anfrage Spieltag ${nr} (ohne API)\n\n${beschreibbar.length} Meldungen, ${zeichen} Zeichen Eingabe\n\n${REDAKTION_SYSTEM}\n\n${frage}\n`);
      console.log(`Spieltag ${nr}: ${beschreibbar.length} Meldungen, ${zeichen} Zeichen`);
      continue;
    }
    const e = await schreibeAusgabe(gameState, save.saveId, vorlage);
    if (!e) throw new Error("Nichts geschrieben (schon in dieser Kopie, Deckel erreicht oder Pause nach Fehler).");
    const neu = mitRedaktion(gameState, save.saveId, vorlage);
    fs.writeFileSync(
      datei,
      [
        `# Spieltag ${nr}`,
        `${e.uebernommen} von ${e.gefragt} Meldungen übernommen · ${e.tokensEin} Token Eingabe, ${e.tokensAus} Ausgabe · ${e.usd.toFixed(4)} $ · ${(e.ms / 1000).toFixed(1)} s`,
        ...(e.fehler ? [`Fehler: ${e.fehler}`] : []),
        ...e.verworfen.map((v) => `- verworfen: ${v}`),
        ...zuSchreiben(vorlage).map((m, i) => `## ${m.rubrik}\n\nVorlage:\n\n${alsText(m)}\n\nGedruckt:\n\n${alsText(zuSchreiben(neu)[i]!)}`),
      ].join("\n\n"),
    );
    console.log(`Spieltag ${nr}: ${e.uebernommen}/${e.gefragt}, ${e.tokensEin}+${e.tokensAus} Token, ${e.usd.toFixed(4)} $${e.fehler ? `, Fehler: ${e.fehler}` : ""}`);
  }
}

void main();
