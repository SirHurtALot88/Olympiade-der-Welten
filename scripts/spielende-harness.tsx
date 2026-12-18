/**
 * HARNESS FÜR DIE SICHTPRÜFUNG DES SPIELENDES (13.12.): rendert die ECHTE Komponente `ArenaSpielende` samt `SpielendeWeiterKnopf` in einer
 * Nachbildung der Bühne, mit den echten Teams, Kadern, Eignungen und der Liga-Tabelle einer Spielstand-KOPIE (`spielende-daten-extrahieren.ts`).
 * Beispielwerte (kein Motor, kein Spiel): Impact, Kennzahlen, Protokoll, Szene. Aufruf nur über `aufnahme-spielende-13-12.mjs`.
 *   ?v=duell | pod | mehr   (mehr = Duell mit Mehrspieler-Bereitschaft)   &e=1 (Tafeln aus)   &bereit=0|1
 */
import { createRoot } from "react-dom/client";

import "@/app/foundation/battle-arena/arena-hud-erlebnis.css";
import { BlattLeistungLive } from "@/app/foundation/battle-arena/ArenaOverlayBlaetter";
import ArenaSpielende, { SpielendeWeiterKnopf, type SpielendeSpieler } from "@/app/foundation/battle-arena/ArenaSpielende";
import type { GrundRoh } from "@/lib/foundation/battle-arena/arena-spielende-gruende";
import type { LiveGruppe, LiveSpieltag, LiveZeile } from "@/lib/foundation/battle-arena/arena-overlay-live";

type Daten = {
  heimTeamId: string;
  gastTeamId: string;
  ownTeamId: string;
  ligaName: string;
  teams: Array<{ teamId: string; name: string; kurz: string; ki: boolean; spieler: Array<{ id: string; n: string; klasse: string | null; portrait: string | null; rating: Record<string, number> }> }>;
  tabelle: Array<{ teamId: string; name: string; kurz: string; rang: number; punkte: number }>;
};

const q = new URLSearchParams(location.search);
const variante = q.get("v") ?? "duell";
const daten: Daten = await (await fetch("/daten.json")).json();
const ligaName = "Liga 2";

let zufall = 7;
const rnd = () => {
  zufall = (zufall * 16807) % 2147483647;
  return zufall / 2147483647;
};

const istPod = variante === "pod";
const istKlettern = variante === "klettern";
const disc = istPod ? "staffel" : istKlettern ? "climbing" : "tdm";
const teamsById = new Map(daten.teams.map((t) => [t.teamId, { teamId: t.teamId, name: t.name, shortCode: t.kurz }] as const));
for (const z of daten.tabelle) if (!teamsById.has(z.teamId)) teamsById.set(z.teamId, { teamId: z.teamId, name: z.name, shortCode: z.kurz });
const playersById = new Map<string, { id: string; name: string; className: string | null }>();
for (const t of daten.teams) for (const p of t.spieler) playersById.set(p.id, { id: p.id, name: p.n, className: p.klasse });

// Gegner/Heim wie in der Arena: Seite 0 = Heim, Seite 1 = Gast (hier die echte Paarung des Spieltags)
const heim = daten.teams.find((t) => t.teamId === daten.heimTeamId)!;
const gast = daten.teams.find((t) => t.teamId === daten.gastTeamId)!;
const sechs = (t: typeof heim) => [...t.spieler].sort((a, b) => (b.rating[disc] ?? 0) - (a.rating[disc] ?? 0)).slice(0, 6);
const spieler: SpielendeSpieler[] = [];
for (const [seite, t] of [[0, heim], [1, gast]] as const) {
  for (const p of sechs(t)) {
    const eig = p.rating[disc] ?? 40;
    const erw = Math.round(eig / 15 * 10) / 10;
    const imp = Math.round((erw + (rnd() - 0.45) * 2.6) * 10) / 10;
    spieler.push({
      key: `${seite}|${p.n}`,
      n: p.n,
      seite,
      playerId: p.id,
      portrait: p.portrait,
      klasse: p.klasse,
      impact: imp,
      erwartung: erw,
      erwartungSpanne: null,
      delta: Math.round((imp - erw) * 10) / 10,
      // gegnerische Spieler mit Scouting-Nebel (Spanne), eigene exakt
      nebel: t.teamId === daten.ownTeamId ? { von: Math.floor(eig), bis: Math.ceil(eig), mitte: eig, exakt: true } : { von: Math.floor(eig / 5) * 5, bis: Math.floor(eig / 5) * 5 + 5, mitte: eig, exakt: false },
      gebucht: true,
    });
  }
}
// Teamhilfe (Climbing): Beispielwerte im Mass des Motors (Hochziehen kostet etwa eine Sekunde Stillstand)
const teamBeispiel = [[3, 1, 2, 1, 2.1], [1, 0, 0, 1, 0], [0, 2, 0, 0, 0], [2, 1, 1, 1, 0.7], [0, 0, 0, 0, 0], [1, 1, 1, 0, 0.7]] as const;
if (istKlettern) {
  spieler.forEach((x, i) => {
    const [g, b, z, sch, o] = teamBeispiel[i % 6]!;
    x.team = g || b ? { gegeben: g, bekommen: b, gezogen: z, geschoben: sch, opferSek: o, gespartSek: g * 0.4 } : null;
  });
}
if (variante === "gruende") {
  // ?v=gruende (18.12.): alle exakt sichtbar, Beispiel-Gruende je Spieler (Verletzung, Form, Kapitaen, Rolle) und Duelle mit echten Namen
  spieler.forEach((x, i) => {
    if (x.nebel) x.nebel = { ...x.nebel, exakt: true, von: x.nebel.mitte, bis: x.nebel.mitte };
    const m: GrundRoh[] = [
      { verletzt: true, kapitaen: null, formPct: null, rollePct: null },
      { verletzt: false, kapitaen: 2.4, formPct: -7.6, rollePct: null },
      { verletzt: false, kapitaen: null, formPct: 6, rollePct: -4 },
      { verletzt: true, kapitaen: 1.8, formPct: -9, rollePct: 3 },
    ];
    x.gruende = i % 3 === 2 ? null : m[i % 4]!;
  });
}
if (variante === "erwartung") {
  // ?v=erwartung: das GEBUCHTE Spiel der Kopie mit echter Erwartung und Erklär-Satz (scripts/spielende-erwartung-daten.ts)
  spieler.length = 0;
  spieler.push(...((await (await fetch("/erwartung.json")).json()) as SpielendeSpieler[]));
}
for (const x of spieler) if (variante !== "erwartung" && x.nebel && !x.nebel.exakt) x.erwartungSpanne = [Math.max(0, x.erwartung - 0.7), x.erwartung + 0.7];

// ---- Motor-Lesesonden (nachgebaut)
const kennzahl = istKlettern ? ["Grif", "Saub", "ÖGrif", "Support", "Weit", "Zeit", "Stand"] : ["TD", "Lf", "Yd", "Bl", "St", "Güte"];
const zeilenMotor = spieler.map((x) => ({
  n: x.n,
  seite: x.seite,
  raus: false,
  zellen: istKlettern
    ? ["10/10", String(8 + Math.round(rnd() * 2)), `${(rnd() * 0.6).toFixed(1).replace(".", ",")} s`, x.team?.gegeben ? String(x.team.gegeben) : "—", "100%", `${2 + Math.floor(rnd() * 2)}:${String(Math.round(rnd() * 59)).padStart(2, "0")},${Math.round(rnd() * 9)} min`, `Ziel ${1 + Math.floor(rnd() * 6)}`]
    : istPod
    ? [`${(25 + rnd() * 3).toFixed(1).replace(".", ",")}`, `${(rnd() * 1.2).toFixed(1).replace(".", ",")}`]
    : [String(Math.round(rnd() * 2)), String(Math.round(rnd() * 5)), (rnd() * 3).toFixed(1).replace(".", ","), `${Math.round(rnd() * 12)}/${12 + Math.round(rnd() * 8)}`, "–", (25 + rnd() * 10).toFixed(1).replace(".", ",")],
}));
(window as unknown as { __arena: unknown }).__arena = {
  hudErlebnisTabelle: () => ({ namen: "Spieler", spalten: (istPod ? ["Etappe", "Verl"] : kennzahl).map((k, i) => ({ id: `k${i}`, kopf: k, titel: istKlettern ? ({ Support: "Support gegeben: am Seil hochgezogen oder angeschoben (der Helfer zahlt mit Stillstand und Puste)" } as Record<string, string>)[k] ?? k : istPod ? (k === "Etappe" ? "Zeit für den eigenen Abschnitt" : "Verlorene Zeit bei Übergaben") : ["Touchdowns", "Läufe", "Yards", "Blocks gewonnen/alle", "Stände am letzten Versuch", "Erwartete Leistung aus den Duellen"][i]! })), zeilen: zeilenMotor }),
  hudDetails: () => ({ disc, mutatoren: [{ name: "Diligent", neg: false }, { name: "Healthy", neg: false }], spieler: [] }),
};

// ---- Protokoll und Szene (nachgebaut im DOM des Motors)
const wurzel = document.createElement("div");
wurzel.className = "oly-battle-arena";
wurzel.innerHTML = `<div id="protokoll"></div><div id="eszene"></div>`;
const texte: Array<[string, string, string]> = [
  ["0:24", "h", "Goal-Line-Stand! Seraphene hält die Linie."],
  ["0:47", "a big", "Amber taucht durch die Mitte — Touchdown!"],
  ["1:11", "h big", "Neyrissa sprintet außen herum — Touchdown!"],
  ["1:36", "a big", "Vision läuft unberührt ein — Touchdown!"],
  ["2:00", "h", "Waechterbot walzt über die Linie."],
  ["2:23", "a big", "Camille streckt den Ball über die Linie — Touchdown!"],
  ["2:48", "a", "Goal-Line-Stand! Flimmera stoppt Neyrissa."],
  ["3:12", "a big", "Vision bricht durch — Touchdown!"],
  ["3:37", "h big", "Neyrissa zum Dritten — Touchdown!"],
  ["4:01", "a big", "Amber macht den Deckel drauf — Touchdown!"],
];
const prot = wurzel.querySelector("#protokoll")!;
for (let i = 0; i < 4; i += 1) for (const [z, k, t] of texte) prot.insertAdjacentHTML("beforeend", `<div><span class="tk">${z}</span><span class="${k}">${t}</span></div>`);
wurzel.querySelector("#eszene")!.innerHTML = `<div class="ehzeile a"><span class="eht ehkick">Touchdown</span><span>Vision bricht durch — Touchdown!</span></div>`;

// ---- Live-Spieltag und Tabelle (aus der echten Liga-Tabelle)
const gruppenTeams = [daten.ownTeamId, ...daten.teams.map((t) => t.teamId).filter((id) => id !== daten.ownTeamId)].slice(0, 4);
const gruppeReihe: LiveGruppe["reihe"] = gruppenTeams.map((teamId, i) => {
  const platz = [2, 1, 3, 4][i]!;
  return { teamId, platz, anzeige: `2:${38 + platz},${platz}`, punkte: [2, 1, 0, 0][platz - 1]! };
});
const duellPunkte: [number, number] = [0, 2];
const liveSpieltag: LiveSpieltag = istPod
  ? { duelle: [], gruppen: [{ art: "gruppe", podId: "pod-1", eigenes: true, status: "fertig", anteil: 1, reihe: [...gruppeReihe].sort((a, b) => a.platz! - b.platz!) }] }
  : {
      duelle: [
        {
          art: "duell",
          heimTeamId: daten.heimTeamId,
          gastTeamId: daten.gastTeamId,
          eigenes: true,
          status: "fertig",
          anteil: 1,
          stand: [3, 5],
          punkte: duellPunkte,
          paarung: { heimTeamId: daten.heimTeamId, gastTeamId: daten.gastTeamId, eigenes: true, ergebnis: [3, 5], teamPunkte: duellPunkte },
        },
      ],
      gruppen: null,
    };
const plus = new Map<string, number>();
if (istPod) for (const r of gruppeReihe) plus.set(r.teamId, r.punkte!);
else {
  plus.set(daten.heimTeamId, 0);
  plus.set(daten.gastTeamId, 2);
}
const roh = daten.tabelle.map((z) => ({ ...z, plus: plus.get(z.teamId) ?? Math.round(rnd() * 2) }));
const sortiert = [...roh].sort((a, b) => b.punkte + b.plus - (a.punkte + a.plus) || a.rang - b.rang);
const liveTabelle: LiveZeile[] = sortiert.map((z, i) => ({ teamId: z.teamId, name: z.name, kurz: z.kurz, rang: z.rang, punkte: z.punkte, plus: z.plus, jetzt: z.punkte + z.plus, status: "fertig", platz: i + 1 }));

const kontext = {
  matchdayNummer: 6,
  disziplinNr: 1,
  disziplinAnzahl: 2,
  danachName: "Climbing",
  davor: null,
  ligaName,
  bereitsGewertet: false,
  paarungen: [],
  gruppen: null,
  tabelle: [],
  gebuchtePp: {},
};

const duelle = variante === "gruende"
  ? [0, 1, 2, 3, 4, 5].map((n) => ({ brett: n + 1, a: [spieler.filter((x) => x.seite === 0)[n]!.n], b: [spieler.filter((x) => x.seite === 1)[n]!.n], status: "fertig" as const, dran: false, stand: [1, 2] as [number, number], punkte: 0 }))
  : istPod
  ? null
  : [1, 2, 3].map((n) => ({ brett: n, a: ["A"], b: ["B"], status: "fertig" as const, dran: false, stand: [n % 2 ? 2 : 1, n % 2 ? 1 : 2] as [number, number], punkte: n % 2 ? 1 : 0 }));

// ---- Bühne nachbauen: Kopfleiste mit Hauptknopf, darunter die Fläche der Arena
const bsp = q.get("bereit") === "1";
const mitspieler = variante === "mehr"
  ? [
      { id: "c", name: "Chris", bereit: bsp, selbst: true },
      { id: "f", name: "Franky", bereit: true, selbst: false },
      { id: "r", name: "Ramona", bereit: false, selbst: false },
    ]
  : null;
const weiter = variante === "letzte" ? null : { label: "Disziplin 2 · Climbing", gesperrt: false, onWeiter: () => undefined, mitspieler, onBereit: mitspieler ? () => undefined : null };

const tafeln = q.get("e") !== "1";
const podTeams = istPod
  ? [...gruppeReihe].sort((a, b) => a.platz! - b.platz!).map((r, i) => ({ seite: i, name: teamsById.get(r.teamId)!.name, platz: r.platz, anzeige: r.anzeige!, farbe: ["#F2A03D", "#45B0C9", "#b48cff", "#7fd08a"][i], liga: r.punkte }))
  : null;

function Seite() {
  return (
    <div className="oly-arena-buehne" style={{ position: "absolute", inset: 0, background: "#0a0e14" }}>
      <div className="oly-arena-buehne-leiste" style={{ height: 56, display: "flex", alignItems: "center", gap: 12, padding: "0 12px", background: "#06080c", borderBottom: "1px solid rgba(244,230,196,.13)", color: "#eef2f8", fontFamily: "var(--schrift-zahl)" }}>
        <span style={{ font: "400 24px var(--schrift-haus)", color: "#fff" }}>Arena</span>
        <span style={{ color: "#9aa7ba" }}>Saison 1 · Spieltag 6/20 · {ligaName}</span>
        <span style={{ flex: 1 }} />
        <SpielendeWeiterKnopf weiter={weiter} onZurSeite={() => undefined} />
      </div>
      <div style={{ position: "absolute", top: 56, left: 0, right: 0, bottom: 0, background: "radial-gradient(ellipse at 50% 55%, #2d6a35 0%, #153a1c 70%)" }}>
        <div style={{ position: "absolute", inset: 0 }} ref={(el) => { if (el && !el.contains(wurzel)) { wurzel.style.display = "none"; el.appendChild(wurzel); } }} />
        <div style={{ position: "absolute", inset: 0 }}>
          <ArenaSpielende
            tafeln={tafeln}
            onTafeln={() => undefined}
            ownTeamId={daten.ownTeamId}
            heimTeamId={istPod ? daten.ownTeamId : daten.heimTeamId}
            gastTeamId={istPod ? gruppenTeams[1]! : daten.gastTeamId}
            teamsById={teamsById as never}
            playersById={playersById as never}
            istKi={(id) => daten.teams.find((t) => t.teamId === id)?.ki ?? id !== daten.ownTeamId}
            istPod={istPod}
            podTeams={podTeams}
            zahlen={istPod ? null : [3, 5]}
            zahlText={istPod ? ["", ""] : ["3", "5"]}
            discName={istPod ? "Staffel" : istKlettern ? "Climbing" : "Football"}
            disc={istPod ? "staffel" : istKlettern ? "climbing" : "football"}
            formatText={istPod ? "Bahn · Vierergruppe · 6 Läufer je Team" : istKlettern ? "Climbing · 1v1 Solo-Duelle" : "Goal-Line-Stand · 6 gegen 6"}
            massMarke={istPod ? { zeichen: "Σ", marke: "Team-Zeit · Zielreihenfolge" } : { zeichen: "Σ", marke: "Team-Summe · Touchdowns" }}
            dauer={istPod ? "2:46" : "4:01"}
            spieler={istPod ? [] : spieler}
            duelle={duelle as never}
            liveSpieltag={liveSpieltag}
            liveTabelle={liveTabelle}
            kontext={kontext as never}
            wurzel={wurzel}
            leistungSlot={
              <div className="oly-hud-erlebnis ohe-slot">
                <div className="bb">
                  <BlattLeistungLive
                    disc="staffel"
                    chassis="bahn"
                    istPod={istPod}
                    podArt="bahn"
                    podTeams={podTeams}
                    podPaarungen={null}
                    spieler={[]}
                    fertig
                    done
                    teamName={() => ""}
                    teamKurz={() => ""}
                    gameState={{ rosters: daten.teams.flatMap((t) => t.spieler.map((p) => ({ teamId: t.teamId, playerId: p.id }))), players: [...playersById.values()], teams: [...teamsById.values()], seasonState: {} } as never}
                    playersById={playersById as never}
                    teamsById={teamsById as never}
                    kontext={kontext as never}
                    playerCount={6}
                    gebuchtZeigen
                    ownTeamId={daten.ownTeamId}
                  />
                </div>
              </div>
            }
            gebuchtZeigen
          />
        </div>
      </div>
    </div>
  );
}
createRoot(document.getElementById("wurzel")!).render(<Seite />);
document.title = "harness-bereit";
