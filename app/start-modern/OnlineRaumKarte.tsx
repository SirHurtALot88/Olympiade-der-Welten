"use client";

import { ROOM_OWNERSHIP_PRESET_IDS } from "@/lib/room/online-room-model";
import type { RoomOwnershipPreset } from "@/types/events";

// PAKET 2 (docs/MULTIPLAYER_MODI_1V1_2V2_PLAN.md, E3): die MENGE der Presets kommt aus `ROOM_OWNERSHIP_PRESET_IDS`
// (lib/room/online-room-model.ts) -- derselben Quelle, aus der die Raum-Seite ihre Auswahl baut. `Record<RoomOwnershipPreset, string>`
// zwingt bei einem kuenftigen Preset zu einer Beschriftung HIER (TS-Fehler sonst).
export const ROOM_PRESET_LABELS: Record<RoomOwnershipPreset, string> = {
  chris_1_rest_ai: "1 Team für mich, Rest KI",
  chris_2_rest_ai: "2 Teams für mich, Rest KI",
  chris_4_rest_ai: "4 Teams für mich, Rest KI",
  chris_4_franky_4_rest_ai: "4 Teams für mich + 4 Teams für Franky, Rest KI",
  chris_1_franky_1_rest_ai: "1 Team für mich + 1 Team für Franky, Rest KI",
  chris_2_franky_2_rest_ai: "2 Teams für mich + 2 Teams für Franky, Rest KI",
};

/** „stand“ (31.12.): kein Preset schicken, der Raum übernimmt die Klubverteilung des aktiven Spielstands. */
export type RaumVerteilung = RoomOwnershipPreset | "stand";

export const ROOM_PRESET_OPTIONS: Array<{ value: RoomOwnershipPreset; label: string }> = ROOM_OWNERSHIP_PRESET_IDS.map((value) => ({
  value,
  label: ROOM_PRESET_LABELS[value],
}));

export type OnlineRaumProps = {
  verbindung: "connecting" | "connected" | "offline";
  busy: boolean;
  anzeigename: string;
  anzeigenameFest: boolean;
  onAnzeigename: (name: string) => void;
  preset: RaumVerteilung;
  onPreset: (p: RaumVerteilung) => void;
  /** Gibt es einen aktiven Spielstand, dessen Verteilung übernommen werden kann? */
  mitStand: boolean;
  code: string;
  onCode: (c: string) => void;
  onErstellen: () => void;
  onBeitreten: () => void;
  /** Grosse Fassung fuer den Reiter "Online-Raum". */
  gross?: boolean;
};

const VERBINDUNG = {
  connecting: { text: "Verbindet …", art: "a" },
  connected: { text: "Server verbunden", art: "g" },
  offline: { text: "Server nicht erreichbar", art: "w" },
} as const;

export function OnlineRaumKarte(p: OnlineRaumProps) {
  const v = VERBINDUNG[p.verbindung];
  const frei = p.busy || p.verbindung !== "connected" || !p.anzeigename.trim();
  return (
    <section className={`sm-pan${p.gross ? " sm-gross" : ""}`} data-testid="start-online-raum">
      <header>
        <h2>Online-Raum</h2>
        <small>
          <span className={`sm-tag sm-${v.art}`}>{v.text}</span>
        </small>
      </header>
      <div className="sm-in">
        {/* Mit Login kommt der Name aus dem Konto (Mockup: "Name aus dem Login"); ohne Login bleibt das Feld frei. */}
        {p.anzeigenameFest ? null : (
          <label className="sm-f">
            <span>Dein Anzeigename</span>
            <input className="sm-fd" value={p.anzeigename} onChange={(e) => p.onAnzeigename(e.target.value)} data-testid="room-create-display-name" />
          </label>
        )}
        <div className="sm-zwei">
          <div>
            <label className="sm-f">
              <span>Team-Verteilung</span>
              <select className="sm-fd" value={p.preset} onChange={(e) => p.onPreset(e.target.value as RaumVerteilung)}>
                {p.mitStand ? <option value="stand">Wie im Spielstand (Klubs bleiben)</option> : null}
                {ROOM_PRESET_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="sm-btn sm-voll" disabled={frei} onClick={p.onErstellen} data-testid="room-create">
              Raum erstellen
            </button>
          </div>
          <div>
            <label className="sm-f">
              <span>Raum-Code</span>
              <input
                className="sm-fd sm-t sm-gross-buchstaben"
                placeholder="z. B. ABCD-1234"
                maxLength={9}
                value={p.code}
                onChange={(e) => p.onCode(e.target.value.toUpperCase())}
                data-testid="room-join-code"
              />
            </label>
            <button type="button" className="sm-btn sm-voll" disabled={frei || p.code.trim().length < 4} onClick={p.onBeitreten} data-testid="room-join">
              Raum beitreten
            </button>
          </div>
        </div>
        <p className="sm-leise sm-hinweis">{p.anzeigenameFest ? `Name aus dem Login (${p.anzeigename})` : "Ohne Login gilt der Name oben"} · der Raum nimmt den aktiven Spielstand mit.</p>
      </div>
    </section>
  );
}
