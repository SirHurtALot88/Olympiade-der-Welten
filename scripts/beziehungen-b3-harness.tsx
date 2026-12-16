/** HARNESS Sichtprüfung Beziehungen B3 (16.12.): der ECHTE Reiter `TabBeziehungen` und das ECHTE `ZusammenhaltPanel` mit Anzeige-Daten aus den echten Funktionen, aufgebaut aus dem echten Beziehungs-Kern. Aufruf über aufnahme-beziehungen-b3.mjs. */
import { createRoot } from "react-dom/client";
import { TabBeziehungen } from "@/app/foundation/spielerprofil/TabBeziehungen";
import { ZusammenhaltPanel } from "@/app/foundation/legacy-lineup-lab/ZusammenhaltPanel";
import { beziehungenAnzeigeFuer, zusammenhaltFuer } from "@/lib/beziehungen/beziehungen-anzeige";
import { bucheBeziehung, bucheBeziehungPaar } from "@/lib/beziehungen/spieler-beziehungen";

const q = new URLSearchParams(location.search);
const ansicht = q.get("ansicht") || "akte";
const modus = q.get("modus") || "voll";

const namen = ["camille", "alyssa", "rahel", "amber", "gearstrike", "aida", "bubblegrim", "lithara"];
const id = (n: string) => `player-${String(namen.indexOf(n) + 1).padStart(4, "0")}-${n}`;
const gross = (n: string) => n.charAt(0).toUpperCase() + n.slice(1);
const team: Record<string, string> = { camille: "T1", alyssa: "T1", rahel: "T1", amber: "T1", bubblegrim: "T1", lithara: "T1", gearstrike: "T2", aida: "T2" };

let stand = bucheBeziehungPaar(null, id("camille"), id("alyssa"), { laufend: 30, narbe: 40 }, { laufend: 30, narbe: 40 });
stand = bucheBeziehungPaar(stand, id("camille"), id("rahel"), { laufend: 40 }, { laufend: 36 });
stand = bucheBeziehung(stand, id("camille"), id("amber"), { laufend: 15 });
stand = bucheBeziehungPaar(stand, id("camille"), id("gearstrike"), { laufend: -35, narbe: -30 }, { laufend: -20 });
stand = bucheBeziehungPaar(stand, id("camille"), id("aida"), { laufend: -40 }, { laufend: -32 });
stand = bucheBeziehung(stand, id("camille"), id("bubblegrim"), { laufend: -18 });
stand = bucheBeziehung(stand, id("lithara"), id("camille"), { laufend: 34 });
stand = bucheBeziehungPaar(stand, id("rahel"), id("amber"), { laufend: 38 }, { laufend: 35 });

const gameState = {
  seasonState: { spielerBeziehungen: stand },
  teams: [
    { teamId: "T1", name: "Death Peaches" },
    { teamId: "T2", name: "Armageddon Aftermath" },
  ],
  players: namen.map((n) => ({ id: id(n), name: gross(n), portraitUrl: `/portraits/${n}.jpg` })),
  rosters: namen.map((n) => ({ teamId: team[n], playerId: id(n) })),
} as never;

function Akte() {
  const anzeige = modus === "leer" ? beziehungenAnzeigeFuer({ ...(gameState as object), seasonState: { spielerBeziehungen: { version: 1, von: {} } } } as never, id("camille")) : modus === "nebel" ? beziehungenAnzeigeFuer(gameState, id("camille"), { nebel: true }) : beziehungenAnzeigeFuer(gameState, id("camille"));
  return (
    <div className="bc spr" style={{ height: "100vh", padding: "1.2vh 1.2vw", display: "flex", flexDirection: "column", fontSize: "calc(100vw / 120)" }}>
      <TabBeziehungen name="Camille" anzeige={anzeige} onOpenPlayer={() => undefined} />
    </div>
  );
}

function Aufstellung() {
  const z = zusammenhaltFuer(gameState, ["camille", "alyssa", "rahel", "amber", "bubblegrim", "lithara"].map(id))!;
  return (
    <div className="bc" style={{ height: "100vh", display: "grid", gridTemplateColumns: "1fr 26vw", gap: 12, padding: 12 }}>
      <div style={{ border: "1px solid var(--bc-linie)", borderRadius: 6, background: "var(--bc-flaeche-1)", padding: 16, color: "var(--bc-leise)" }}>Aufstellung (Platzhalter für die echte Einsatzliste, hier nur der Reiter „Zusammenhalt“ im Kontext-Blatt)</div>
      <div style={{ border: "1px solid var(--bc-linie)", borderRadius: 6, background: "var(--bc-flaeche-1)", padding: 14, overflow: "hidden" }}>
        <div className="elm-ktabs" role="tablist" style={{ display: "flex", gap: 10, marginBottom: 12, fontSize: 13 }}>
          <span>Rolle</span><span>Gegner</span><span>Karten-Wirkung</span><span>Ausrüstung</span><span>Form &amp; Moral</span>
          <b style={{ color: "var(--bc-gold)" }}>Zusammenhalt <span className="pkt zh-pkt">{z.paare.length}</span></b><span>Prüfung</span>
        </div>
        <ZusammenhaltPanel anzeige={z} disziplin="Hockey" />
      </div>
    </div>
  );
}

createRoot(document.getElementById("wurzel")!).render(ansicht === "aufstellung" ? <Aufstellung /> : <Akte />);
document.title = "harness-bereit";
