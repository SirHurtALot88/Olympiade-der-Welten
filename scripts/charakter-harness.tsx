/** HARNESS Sichtprüfung Reiter „Charakter“ (16.12.): der ECHTE `TabCharakter` und das ECHTE `CharakterSchild`, Charakter-Anzeige aus den echten Funktionen und echten Spielerdaten (Zeilen aus data/generated/oly-player-stats.json, vom Aufnahme-Skript nach _harness/spieler.json geschrieben). Aufruf über aufnahme-charakter.mjs. */
import { createRoot } from "react-dom/client";
import { TabCharakter, CharakterSchild } from "@/app/foundation/spielerprofil/TabCharakter";
import { charakterAnzeigeFuer } from "@/lib/persoenlichkeit/persoenlichkeit-anzeige";
import { beziehungenAnzeigeFuer } from "@/lib/beziehungen/beziehungen-anzeige";
import { bucheBeziehungPaar } from "@/lib/beziehungen/spieler-beziehungen";

const q = new URLSearchParams(location.search);
const wer = q.get("spieler") || "Lava Golem";
const pct = q.get("pct"); // fremd: Aufdeckung in Prozent; ohne pct = eigener Spieler
const hover = q.get("hover");
const beziehungen = q.get("bez") !== "0";

const roh = (await (await fetch("/_harness/spieler.json")).json()) as Array<Record<string, any>>;
const p = roh.find((x) => x.name === wer)!;
const slug = (n: string) => n.toLowerCase().replace(/\s+/g, "-");
const portrait = (n: string) => `/portraits/${slug(n)}.jpg`;
const team: Record<string, string> = { "Lava Golem": "T1", Krolach: "T1", "King Arlen Morgolor": "T1", Tidesprinter: "T2", Umbros: "T2" };
const id = (n: string) => roh.find((x) => x.name === n)!.id as string;

let stand = bucheBeziehungPaar(null, id("Lava Golem"), id("Krolach"), { laufend: 40 }, { laufend: 36 });
stand = bucheBeziehungPaar(stand, id("Lava Golem"), id("King Arlen Morgolor"), { laufend: 20 }, { laufend: 18 });
stand = bucheBeziehungPaar(stand, id("Lava Golem"), id("Tidesprinter"), { laufend: -45, narbe: -30 }, { laufend: -30 });
stand = bucheBeziehungPaar(stand, id("Lava Golem"), id("Umbros"), { laufend: -35 }, { laufend: -20 });
const gameState = {
  seasonState: { spielerBeziehungen: stand },
  teams: [
    { teamId: "T1", name: "Death Peaches" },
    { teamId: "T2", name: "Armageddon Aftermath" },
  ],
  players: Object.keys(team).map((n) => ({ id: id(n), name: n, portraitUrl: portrait(n) })),
  rosters: Object.keys(team).map((n) => ({ teamId: team[n], playerId: id(n) })),
} as never;

const charakter = charakterAnzeigeFuer(p as never, pct == null, pct == null ? 100 : Number(pct));
const bez = beziehungen ? beziehungenAnzeigeFuer(gameState, p.id, pct == null ? {} : { nebel: true }) : null;
const data = {
  playerId: p.id,
  name: p.name,
  portraitUrl: portrait(p.name),
  traitsPositive: pct != null && Number(pct) < 100 ? p.traitsPositive.slice(0, 1) : p.traitsPositive,
  traitsNegative: pct != null && Number(pct) < 100 ? [] : p.traitsNegative,
  hiddenPositiveTraitCount: pct != null && Number(pct) < 100 ? p.traitsPositive.length - 1 : 0,
  hiddenNegativeTraitCount: pct != null && Number(pct) < 100 ? p.traitsNegative.length : 0,
  subclasses: p.subclasses,
} as never;

const tabs = ["Überblick", "Disziplinen", "Leistung", "Entwicklung", "Vertrag", "Karriere", "Awards", "Charakter"];
createRoot(document.getElementById("wurzel")!).render(
  <div className="bc spr" style={{ height: "100vh", padding: "1.2vh 1.2vw", display: "flex", flexDirection: "column", fontSize: "calc(100vw / 120)" }}>
    <div className="bc spr-slot" style={{ display: "flex", alignItems: "center", gap: "1.2em", marginBottom: "0.8em", flex: "none", height: "auto" }}>
      <h2 className="spr-kopf__name" style={{ display: "flex", alignItems: "center", gap: "0.3em" }}>
        <span>{p.name}</span>
        <CharakterSchild anzeige={charakter} />
      </h2>
      <nav style={{ display: "flex", gap: "1.2em", fontSize: "0.8em", textTransform: "uppercase", letterSpacing: "0.1em" }}>
        {tabs.map((t) => (
          <span key={t} style={t === "Charakter" ? { color: "var(--bc-gold)", fontWeight: 700 } : { color: "var(--bc-leise)" }}>{t}</span>
        ))}
      </nav>
    </div>
    <TabCharakter data={data} charakter={charakter} beziehungen={bez} onOpenPlayer={() => undefined} />
  </div>,
);
document.title = "harness-bereit";
void hover;
