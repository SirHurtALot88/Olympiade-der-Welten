"use client";

/**
 * DIE BESTEN (26.12., Gesamtkonzept P10, Mockup saison-26-12 Ansicht 1): die Seite nach dem Spieltag in Spielen mit
 * Saisonkalender. Eigenes Ergebnis in einer Zeile, je Disziplin die drei Besten der gewählten Liga, die größte Überraschung
 * und die eigenen Leute. Alle Zahlen kommen aus `lib/foundation/nach-dem-spieltag/besten-modell.ts`.
 * Spielerbilder in den Listen sind immer gleich groß und stehen in einer Linie (Chris 26.12.).
 */
import { useEffect, useRef, type CSSProperties } from "react";

import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { getPlayerPortraitInitials, getPlayerPortraitMediaModel, getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { setBestenKopf } from "@/lib/foundation/nach-dem-spieltag/besten-kopf-store";
import { baueBesten, type BestenDisziplin, type BestenLiga, type BestenUeberraschung } from "@/lib/foundation/nach-dem-spieltag/besten-modell";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { formatPunkte } from "@/lib/standings/punkte-format";
import "./die-besten.css";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

export type DieBestenProps = {
  gameState: GameState;
  teamId: string;
  matchdayId: string;
  /** „Weiter zur Startseite“ in der Kopfzeile. */
  onWeiter: () => void;
  onForm: () => void;
  onTageswertung: () => void;
  onSpieler?: (playerId: string) => void;
  onTeam?: (teamId: string) => void;
  istBeobachtet?: (playerId: string) => boolean;
  /** Fehlt, wenn das Team nicht vom Zuschauer verwaltet wird. */
  onBeobachten?: (playerId: string) => void;
};

const LIGA_NAME: Record<BestenLiga, string> = { liga1: "Liga 1", liga2: "Liga 2" };
const MEDAILLE = ["#f0c35a", "#cfd6df", "#d08d55"];

function Wappen({ teamId, className }: { teamId: string; className: string }) {
  return <OptimizedMediaImage src={getStaticTeamLogoUrl(teamId) ?? undefined} alt="" className={className} fallback={<span className={`${className} db-ohne`}>{teamId}</span>} />;
}

function Zeichen({ id, name }: { id: string; name: string }) {
  const src = getDisciplineIconSrc(id, name);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="db-zeichen" src={src} alt="" /> : null;
}

export default function DieBesten(p: DieBestenProps) {
  const [ligaWahl, setLiga] = useSeitenStand<BestenLiga | null>("nachSpieltag:liga", null);
  const daten = baueBesten(p.gameState, p.teamId, p.matchdayId, ligaWahl);
  const spieler = new Map(p.gameState.players.map((s) => [s.id, s] as const));

  // Titel, Woche und „Weiter zur Startseite“ stehen in der einen Kopfzeile der App (Leertaste inklusive).
  const weiterRef = useRef(p.onWeiter);
  weiterRef.current = p.onWeiter;
  const spieltagNr = daten?.spieltag ?? null;
  const wocheNr = daten?.kalender.woche.nr ?? null;
  const wochenArten = daten?.kalender.wochen.map((w) => (w.art === "spieltag" ? "s" : "p")).join("") ?? "";
  const saisonNr = parseSeasonNumber(p.gameState.season.id);
  useEffect(() => {
    if (wocheNr == null) return;
    setBestenKopf({
      spieltag: spieltagNr,
      saisonNr: Number.isFinite(saisonNr) ? saisonNr! : 1,
      woche: wocheNr,
      wochen: Array.from(wochenArten, (art, i) => ({ nr: i + 1, pause: art === "p" })),
      onWeiter: () => weiterRef.current(),
    });
    return () => setBestenKopf(null);
  }, [spieltagNr, wocheNr, wochenArten, saisonNr]);

  if (!daten) return null;
  const bild = (playerId: string, klasse: string, gross: boolean) => {
    const s = spieler.get(playerId);
    const medien = s ? getPlayerPortraitMediaModel(s) : null;
    const src = medien ? (gross ? medien.src ?? medien.thumbSrc : medien.thumbSrc ?? medien.src) : null;
    return <OptimizedMediaImage src={src ?? undefined} alt="" className={klasse} fallback={<span className={`${klasse} db-ohne`}>{getPlayerPortraitInitials(s?.name ?? playerId)}</span>} />;
  };

  const bester = daten.leute.reduce<number | null>((min, l) => (min == null || l.platz < min ? l.platz : min), null);
  const besterIndex = daten.leute.findIndex((l) => l.platz === bester);
  const erg = daten.ergebnis;

  const pod = (d: BestenDisziplin) => (
    <section className="db-t db-pod" key={d.disciplineId} data-testid="db-disziplin">
      <header>
        <Zeichen id={d.disciplineId} name={d.name} />
        <h2>{d.name}</h2>
        <small>{daten.liga ? `die Besten aus ${LIGA_NAME[daten.liga]}` : "die Besten"}</small>
      </header>
      <div className="db-beste">
        {d.beste.map((x, i) => (
          <div className="db-bz" key={x.playerId} style={{ "--f": MEDAILLE[i] } as CSSProperties} data-testid="db-bester">
            <button type="button" className="db-bz__bild" onClick={() => p.onSpieler?.(x.playerId)} aria-label={`${x.name} ansehen`}>
              {bild(x.playerId, "db-pt", true)}
            </button>
            <div className="db-bz__tx">
              <button type="button" className="db-name" onClick={() => p.onSpieler?.(x.playerId)}>{x.name}</button>
              <button type="button" className="db-team" onClick={() => p.onTeam?.(x.teamId)}>
                <Wappen teamId={x.teamId} className="db-wp" />
                <span>{x.teamName}</span>
              </button>
            </div>
            <strong className="db-nr">
              {x.platz}.<small>im Feld</small>
            </strong>
          </div>
        ))}
      </div>
    </section>
  );

  const ueberraschung = (u: BestenUeberraschung) => (
    <section className="db-t db-sens" data-testid="db-ueberraschung">
      {bild(u.playerId, "db-sens__bild", true)}
      <div>
        <span className="db-chip db-chip--gold">Überraschung des Spieltags</span>
        <h2>{u.titel}</h2>
        <div className="db-sprung">
          <div>
            <b className="db-nr">{u.papier.rang != null ? `${u.papier.rang}.` : u.papier.stufe}</b>
            <span>{u.papier.rang != null ? "nach Werten" : "auf dem Papier"}</span>
          </div>
          <svg viewBox="0 0 72 32" aria-hidden="true">
            <path d="M2 16h64M54 4l13 12-13 12" />
          </svg>
          <div>
            <b className="db-nr">{u.platz}.</b>
            <span>
              von {u.feld} im {u.disziplinName}
            </span>
          </div>
        </div>
        {!u.eigener && p.onBeobachten ? (
          <button type="button" className="db-kn" aria-pressed={p.istBeobachtet?.(u.playerId) ?? false} onClick={() => p.onBeobachten!(u.playerId)} data-testid="db-beobachten">
            {p.istBeobachtet?.(u.playerId) ? "Steht auf deiner Merkliste" : "Beobachten, bevor es andere tun"}
          </button>
        ) : (
          <button type="button" className="db-kn" onClick={() => p.onSpieler?.(u.playerId)}>
            {u.name} ansehen
          </button>
        )}
      </div>
    </section>
  );

  return (
    <div className="dbesten" id="foundation-nach-dem-spieltag" data-testid="nach-dem-spieltag-besten">
      <section className="db-t db-erg" data-testid="db-ergebnis">
        {erg ? (
          <>
            <Wappen teamId={p.teamId} className="db-erg__wp" />
            <h2>
              {formatPunkte(erg.punkte)} {erg.punkte === 1 ? "Punkt" : "Punkte"}
              {erg.gegner ? " gegen" : ""}
            </h2>
            {erg.gegner ? (
              <>
                <Wappen teamId={erg.gegner.teamId} className="db-erg__wp" />
                <h2 className="db-erg__gegner">{erg.gegner.name}</h2>
              </>
            ) : null}
            {erg.disziplinen.map((d) => (
              <div className="db-r" key={d.disciplineId} title={d.name}>
                <Zeichen id={d.disciplineId} name={d.name} />
                <b className={`db-ton-${d.ton}`}>{d.wort}</b>
                {d.punkte != null ? <span className="db-chip">{d.punkte > 0 ? "+" : ""}{formatPunkte(d.punkte)}</span> : null}
              </div>
            ))}
            {erg.platz ? (
              <div className="db-r db-r--platz">
                <span>
                  <b>Platz {erg.platz.platz}</b>
                  {erg.platz.rest ? `, ${erg.platz.rest}` : ""}
                </span>
              </div>
            ) : null}
          </>
        ) : null}
        <div className="db-erg__re">
          <button type="button" className="db-link" onClick={p.onForm} data-testid="db-form">Form und Moral</button>
          <button type="button" className="db-link" onClick={p.onTageswertung}>Tageswertung</button>
          {daten.ligen ? (
            <div className="db-umsch" role="group" aria-label="Liga wählen">
              {(["liga2", "liga1"] as const).map((l) => (
                <button key={l} type="button" aria-pressed={daten.liga === l} onClick={() => setLiga(l)}>
                  {LIGA_NAME[l]}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <div className={`db-held${daten.disziplinen.length === 1 ? " db-held--eins" : ""}`}>
        {daten.disziplinen.map(pod)}
        {daten.ueberraschung ? ueberraschung(daten.ueberraschung) : null}
      </div>

      <section className="db-t db-leute" data-testid="db-leute">
        <header>
          <h2>Deine Leute</h2>
          <small>Rang nach Werten, dann der Platz im ganzen Feld</small>
        </header>
        <ul style={{ "--n": Math.max(daten.leute.length, 6) } as CSSProperties}>
          {daten.leute.map((l, i) => (
            <li key={`${l.playerId}-${l.disciplineId}`} className={i === besterIndex ? "best" : undefined} title={`${l.name}, ${l.disziplinName}: Rang ${l.rang} nach Werten, Platz ${l.platz}`}>
              <button type="button" onClick={() => p.onSpieler?.(l.playerId)}>
                {bild(l.playerId, "db-ge", false)}
                <span>{l.name}</span>
                <em className="db-nr">
                  <small>{l.rang}.</small> <span className={l.rang - l.platz > 0 ? "db-ton-gut" : l.rang === l.platz ? "" : "db-ton-schlecht"}>{l.platz}.</span>
                </em>
              </button>
            </li>
          ))}
          {daten.leute.length === 0 ? <li className="db-leer">Von deinen Leuten war an diesem Spieltag niemand im Einsatz.</li> : null}
        </ul>
      </section>
    </div>
  );
}
