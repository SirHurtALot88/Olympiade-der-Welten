"use client";

import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { ligaGroesseFuerTeamAnzahl } from "@/lib/season/league-split";
import type { LeagueTier } from "@/lib/season/league-split";

import { WER_INFO, type KlubBesitz, type Wer } from "./start-modern-model";

export type KlubKachel = {
  teamId: string;
  name: string;
  /** Basis-Budget (Rang und Stufen rechnen damit). */
  budget: number;
  /** Startkasse inklusive Staffel und Kader-Zuschlag. */
  startkasse: number;
  /** Fehlt im Warteraum (dort kennt die Seite den Rang des neuen Spiels noch nicht). */
  startRank?: number;
  /** Ausrichtung des Klubs (Power, Speed, Mental, Social; Summe 20). Fehlt im Warteraum. */
  ausrichtung?: { pow: number; spe: number; men: number; soc: number };
  /** Kurzer Satz, was der Klub will (Hover der Ausrichtung). */
  schwerpunkt?: string;
};

export const ACHSEN = [
  { key: "pow", kuerzel: "POW", name: "Power" },
  { key: "spe", kuerzel: "SPE", name: "Speed" },
  { key: "men", kuerzel: "MEN", name: "Mental" },
  { key: "soc", kuerzel: "SOC", name: "Social" },
] as const;

export type KlubRasterProps = {
  klubs: KlubKachel[];
  besitz: KlubBesitz;
  /** Nur im Battle Mode: Zuordnung zu Liga 1 und 2. Ohne sie eine Tabelle mit allen Klubs. */
  liga: Record<string, LeagueTier> | null;
  /** Wer darf Klicks machen (Warteraum: nur der Host). */
  gesperrt?: boolean;
  onKlick: (teamId: string) => void;
  /** Maus oder Tastatur steht auf einem Klub (`null` = weg): der Steckbrief zeigt ihn, ohne die Zuordnung zu aendern. */
  onZeige?: (teamId: string | null) => void;
  onLiga?: (teamId: string) => void;
  /** Warteraum zeigt kein Startgeld. */
  ohneStartkasse?: boolean;
  /** Klubs, die nur lesbar sind (Raum: nur die Teams der Online-Liste). */
  nurLesen?: (teamId: string) => boolean;
  /** Alle Klubs der Teamwahl: Vergleichsfeld der Ausrichtungs-Kaestchen (Farbe = Stufe unter allen Klubs). */
  feld?: Record<(typeof ACHSEN)[number]["key"], number[]>;
  /** Anzeigenamen statt der festen Namen (Warteraum: die echten Namen der Mitspieler). */
  namen?: Partial<Record<Wer, string>>;
};

function Kachel({ k, wer, p }: { k: KlubKachel; wer: Wer; p: KlubRasterProps }) {
  const frei = !p.gesperrt && !(p.nurLesen?.(k.teamId) ?? false);
  const src = getTeamLogoBrowserUrl(k.teamId, null) ?? undefined;
  return (
    <div
      className={`sm-klub${wer === "ki" ? "" : ` sm-${WER_INFO[wer].kurz.toLowerCase()}`}`}
      role="button"
      tabIndex={frei ? 0 : -1}
      aria-pressed={wer !== "ki"}
      aria-disabled={!frei}
      data-testid="neues-spiel-klub"
      data-team-id={k.teamId}
      data-besitz={wer}
      title={wer === "ki" ? "Klick: an den gewählten Manager geben" : "Klick: wieder an die KI geben oder umhängen"}
      onMouseEnter={() => p.onZeige?.(k.teamId)}
      onMouseLeave={() => p.onZeige?.(null)}
      onFocus={() => p.onZeige?.(k.teamId)}
      onBlur={() => p.onZeige?.(null)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("[data-liga]")) return;
        if (frei) p.onKlick(k.teamId);
      }}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && frei) {
          e.preventDefault();
          p.onKlick(k.teamId);
        }
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" loading="lazy" />
      <div className="sm-tx">
        <strong>{k.name}</strong>
        <small>
          {k.startRank != null ? `${k.teamId} · Platz ${k.startRank}` : k.teamId}
          {p.ohneStartkasse ? null : (
            <>
              {" · "}
              <b className="sm-t">{k.startkasse} C</b>
            </>
          )}
        </small>
      </div>
      <div className="sm-re">
        <span className="sm-wem">{p.namen?.[wer] ?? WER_INFO[wer].name}</span>
        {p.liga && p.onLiga ? (
          <span className="sm-kn">
            <button type="button" data-liga={k.teamId} disabled={p.gesperrt} title="In die andere Liga verschieben" onClick={() => p.onLiga?.(k.teamId)}>
              ⇄
            </button>
          </span>
        ) : null}
      </div>
      {k.ausrichtung && p.feld ? (
        <div className="sm-ausr" data-testid="neues-spiel-ausrichtung" aria-label="Ausrichtung: Power, Speed, Mental, Social">
          {ACHSEN.map((a) => (
            <span key={a.key} className="sm-ausr-achse" data-achse={a.key}>
              <i>{a.kuerzel}</i>
              <WertKaestchen
                wert={k.ausrichtung![a.key]}
                skala="liga"
                feld={p.feld![a.key]}
                feldName="allen Klubs"
                tip={<>{a.name}-Anteil der Ausrichtung ({k.ausrichtung![a.key]} von 20){k.schwerpunkt ? <> · {k.schwerpunkt}</> : null}</>}
              />
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function KlubRaster(raw: KlubRasterProps) {
  const feld = {
    pow: raw.klubs.flatMap((k) => (k.ausrichtung ? [k.ausrichtung.pow] : [])),
    spe: raw.klubs.flatMap((k) => (k.ausrichtung ? [k.ausrichtung.spe] : [])),
    men: raw.klubs.flatMap((k) => (k.ausrichtung ? [k.ausrichtung.men] : [])),
    soc: raw.klubs.flatMap((k) => (k.ausrichtung ? [k.ausrichtung.soc] : [])),
  };
  const p: KlubRasterProps = { ...raw, feld };
  const sortiert = [...p.klubs].sort((a, b) => (a.startRank ?? 0) - (b.startRank ?? 0));
  if (!p.liga) {
    return (
      <div className="sm-ligen" data-testid="new-game-ownership-picker">
        <div className="sm-liga">
          <h3>
            Eine Tabelle <span>{sortiert.length} Klubs · sortiert nach Startbudget</span>
          </h3>
          <div className="sm-klubs" style={{ ["--sm-zeilen" as string]: Math.max(1, Math.ceil(sortiert.length / 4)) }}>
            {sortiert.map((k) => (
              <Kachel key={k.teamId} k={k} wer={p.besitz[k.teamId] ?? "ki"} p={p} />
            ))}
          </div>
        </div>
      </div>
    );
  }
  const liga = p.liga;
  // Jede Liga halb so gross wie die Klubliste (16 im bisherigen Spiel, 20 im Liga-Format 40).
  const ligaGroesse = ligaGroesseFuerTeamAnzahl(sortiert.length);
  return (
    <div className="sm-ligen sm-zwei-l" data-testid="new-game-ownership-picker">
      {(["liga1", "liga2"] as const).map((l, i) => {
        const liste = sortiert.filter((k) => (liga[k.teamId] ?? "liga1") === l);
        const schief = liste.length !== ligaGroesse;
        return (
          <div key={l} className="sm-liga">
            <h3>
              Liga {i + 1}{" "}
              <span className={`sm-t${schief ? " sm-schief" : ""}`}>
                {liste.length} / {ligaGroesse}
              </span>
            </h3>
            <div className="sm-klubs" style={{ ["--sm-zeilen" as string]: Math.max(1, Math.ceil(liste.length / 2)) }}>
              {liste.map((k) => (
                <Kachel key={k.teamId} k={k} wer={p.besitz[k.teamId] ?? "ki"} p={p} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Der Pinsel: wem die naechsten Klicks einen Klub geben. */
export function Pinsel({ aktuell, onWahl, wer, namen }: { aktuell: Wer; onWahl: (w: Wer) => void; wer: Wer[]; namen?: Partial<Record<Wer, string>> }) {
  return (
    <span className="sm-pinsel" data-testid="neues-spiel-pinsel">
      <span className="sm-gk sm-vor">Zuweisen an</span>
      {wer.map((w) => (
        <button
          key={w}
          type="button"
          className={aktuell === w ? "sm-an" : undefined}
          style={{ ["--fb" as string]: `var(${WER_INFO[w].farbe})` }}
          onClick={() => onWahl(w)}
          data-testid={`neues-spiel-pinsel-${w}`}
        >
          <i />
          {namen?.[w] ?? WER_INFO[w].name}
        </button>
      ))}
    </span>
  );
}
