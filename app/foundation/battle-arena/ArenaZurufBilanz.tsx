"use client";

import { useEffect, useState } from "react";

import "./arena-zuruf-bilanz.css";
import { hoererArt, tafelRufe, teamMarken, wirkungsMarken, type ZurufBilanzRuf, type ZurufBilanzStand } from "@/lib/foundation/battle-arena/zuruf-bilanz";

/**
 * DEINE ZURUFE (02.01., docs/regeln/eingriffe-zurufe.md): am Spielende je Ruf eine Zeile mit "wer folgte" und der Wirkung in Zahlen. Disziplin-unabhaengig:
 * alles kommt aus `window.__arena.zurufBilanz(seite)`. Jeder Aufruf rechnet hoechstens einen stummen Lauf, darum wird in Takten nachgefragt.
 */
const HINWEIS = "Verglichen mit demselben Rennen ohne diesen Zuruf.";
const START_MS = 1500;
const TAKT_MS = 150;
/** So oft wird bei `null` (Spiel laeuft noch bzw. Regel aus) nachgefragt, dann ist Ruhe. */
const NULL_VERSUCHE = 30;
const NULL_TAKT_MS = 500;

type Motor = { zurufBilanz?: (seite: number) => ZurufBilanzStand | null };

export function useZurufBilanz(seite: 0 | 1 | null): ZurufBilanzStand | null {
  const [stand, setStand] = useState<ZurufBilanzStand | null>(null);
  useEffect(() => {
    setStand(null);
    if (seite == null) return;
    let uhr = 0;
    let leer = 0;
    const frage = () => {
      let antwort: ZurufBilanzStand | null = null;
      try {
        antwort = (window as unknown as { __arena?: Motor }).__arena?.zurufBilanz?.(seite) ?? null;
      } catch {
        return;
      }
      if (antwort) {
        setStand(antwort);
        if (antwort.stand === "rechnet") uhr = window.setTimeout(frage, TAKT_MS);
      } else if (++leer < NULL_VERSUCHE) uhr = window.setTimeout(frage, NULL_TAKT_MS);
    };
    uhr = window.setTimeout(frage, START_MS);
    return () => window.clearTimeout(uhr);
  }, [seite]);
  return stand;
}

/** Steht die Tafel? Ohne eigenen Ruf gibt es sie nicht. */
export function zurufBilanzSichtbar(stand: ZurufBilanzStand | null): boolean {
  return stand?.stand === "rechnet" ? stand.von > 0 : tafelRufe(stand).length > 0;
}

function Zeile({ ruf }: { ruf: ZurufBilanzRuf }) {
  const haltung = ruf.art === "haltung";
  const marken = wirkungsMarken(ruf);
  const team = teamMarken(ruf);
  return (
    <li className="zb-zeile" data-testid="arena-zuruf-bilanz-zeile" title={HINWEIS}>
      <span className="zb-zeit">
        <b>{ruf.t ?? ""}</b>
        <small>{ruf.abschnitt ?? ""}</small>
      </span>
      <span className="zb-ruf">
        <b>{ruf.wort ?? ruf.befehl ?? ""}</b>
        <small>
          {haltung ? "ganzes Team" : ruf.n ?? ""}
          {ruf.wer === "cotrainer" ? " · Co-Trainer" : ""}
        </small>
      </span>
      <span className="zb-hoerer">
        {(ruf.hoerer ?? []).map((h) => (
          <em key={h.n} data-hoert={hoererArt(h).art}>
            <i aria-hidden="true">{hoererArt(h).zeichen}</i>
            {h.n}
            {hoererArt(h).grund ? <small> {hoererArt(h).grund}</small> : null}
          </em>
        ))}
      </span>
      <span className="zb-wirkung">
        {marken.map((m) => (
          <b key={m.art} data-ton={m.ton}>
            {m.text}
          </b>
        ))}
        {team.map((m) => (
          <b key={m.text} className="zb-team" data-ton={m.ton}>
            {m.text}
          </b>
        ))}
      </span>
    </li>
  );
}

export default function ArenaZurufBilanz({ stand }: { stand: ZurufBilanzStand | null }) {
  if (!zurufBilanzSichtbar(stand)) return null;
  const rufe = tafelRufe(stand);
  return (
    <section className="pan zurufbilanz" data-testid="arena-zuruf-bilanz" data-stand={stand!.stand}>
      <div className="pk">
        <h2 title={HINWEIS}>Deine Zurufe</h2>
        <span className="sp" />
        {stand!.stand === "rechnet" ? (
          <small data-testid="arena-zuruf-bilanz-rechnet">
            rechnet {stand!.fertig} von {stand!.von}
          </small>
        ) : null}
      </div>
      {rufe.length ? (
        <ul>
          {rufe.map((r, i) => (
            <Zeile key={`${r.abschnitt}|${r.t}|${r.befehl}|${r.n}|${i}`} ruf={r} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}
