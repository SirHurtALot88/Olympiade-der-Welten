/** HARNESS Sichtprüfung Alter A1 (19.12.): Profilkopf-Zeile mit den ECHTEN Funktionen `alterAnzeigeFuerSpieler` und `AlterWorteChips`, Spielstand aus dem Abbild (`/_daten/voll.json`, von `scout-auftraege-vorbereiten.ts`). Aufruf nur über aufnahme-alter-a1.mjs. */
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import "@/components/foundation/broadcast/broadcast.css";
import "@/app/foundation/spielerprofil/spielerprofil.css";
import { AlterWorteChips } from "@/app/foundation/spielerprofil/AlterWorte";
import { alterAnzeigeFuerSpieler, alterHinweis } from "@/lib/alter/alter-anzeige";
import type { GameState } from "@/lib/data/olyDataTypes";

const FAELLE: Array<{ titel: string; name: string; eigen: boolean; pct: number }> = [
  { titel: "Eigener Spieler (Scouting-Wissen egal)", name: "", eigen: true, pct: 0 },
  { titel: "Fremder Spieler, voll gescoutet (100 %)", name: "Delara", eigen: false, pct: 100 },
  { titel: "Fremder Spieler, beobachtet (60 %): nur das Alter", name: "Gram", eigen: false, pct: 60 },
];

function Zeile({ gs, id, name, teamName, klasse, rasse, eigen, pct, titel }: { gs: GameState; id: string; name: string; teamName: string; klasse: string; rasse: string; eigen: boolean; pct: number; titel: string }) {
  const { alter, worte } = alterAnzeigeFuerSpieler(gs, id, eigen, pct);
  return (
    <section style={{ marginBottom: "2.2em" }}>
      <div style={{ color: "var(--bc-leise)", fontSize: "0.55em", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: "0.5em" }}>{titel}</div>
      <h2 className="spr-kopf__name">{name}</h2>
      <div className="spr-kopf__sub">
        <b>{teamName}</b> · Liga 1
        {alter != null ? <span data-testid="spielerprofil-alter" title={alterHinweis(alter, worte)}> · {alter} J.</span> : null} · {klasse} · {rasse}
        <AlterWorteChips worte={worte} />
      </div>
    </section>
  );
}

function Wurzel() {
  const [gs, setGs] = useState<GameState | null>(null);
  const [teamId, setTeamId] = useState("D-P");
  useEffect(() => {
    fetch("/_daten/voll.json").then((r) => r.json()).then((d) => { setGs(d.gameState); setTeamId(d.teamId); document.title = "harness-bereit"; });
  }, []);
  if (!gs) return <div style={{ color: "#fff" }}>lädt …</div>;
  const eigene = gs.rosters.filter((r) => r.teamId === teamId).map((r) => gs.players.find((p) => p.id === r.playerId)!);
  // Beispiel eigener Spieler: der mit der groessten Abweichung vom Regel-Verlauf, damit ein Wort sichtbar wird
  const lebens = new Map((gs.playerLifecycle ?? []).map((e) => [e.playerId, e]));
  const wahl = eigene.find((p) => lebens.get(p.id)?.verlauf !== "regel") ?? eigene[0]!;
  return (
    <div className="bc spr" style={{ height: "100vh", padding: "2vh 2vw", fontSize: "calc(100vw / 80)", boxSizing: "border-box" }}>
      {FAELLE.map((f) => {
        const p = f.eigen ? wahl : gs.players.find((x) => x.name === f.name)!;
        const team = f.eigen ? "Death Peaches" : "Anderes Team";
        return <Zeile key={f.titel} gs={gs} id={p.id} name={p.name} teamName={team} klasse={p.className ?? ""} rasse={p.race ?? ""} eigen={f.eigen} pct={f.pct} titel={f.titel} />;
      })}
    </div>
  );
}
createRoot(document.getElementById("wurzel")!).render(<Wurzel />);
