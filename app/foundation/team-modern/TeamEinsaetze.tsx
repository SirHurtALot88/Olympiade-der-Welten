"use client";

/**
 * REITER „EINSÄTZE“ = EINSATZ-TEPPICH (Chris 20.12., Mockup `grafiken-20-12.html`, Bild 4). Spieler × Disziplin-Termine der Saison:
 * wer wann gespielt hat und wie gut. Jedes Kästchen ist nach der Leistungsstufe gefärbt (Farbkonzept, 7 Stufen, Skala „Liga“:
 * Platz in dieser Disziplin an diesem Tag unter allen Spielern der Liga), die Zahl darin sind die PP. Leer = nicht eingesetzt.
 * Reine Anzeige: alles aus `baueEinsatzTeppich` (`lib/foundation/einsatz-teppich-modell.ts`, Punkte-Ledger), nichts wird neu gewertet.
 */
import { useMemo, type CSSProperties } from "react";
import type { SeitenKopfZeile } from "@/app/foundation/shell/FoundationSeitenKennzahlen";

import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { BcPanel, NamenLink, useZeilenWahl } from "@/components/foundation/broadcast";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { SkalaSchild } from "@/components/foundation/broadcast/WertKaestchen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { PassendText } from "@/components/foundation/PassendText";
import { baueEinsatzTeppich, type TeppichSpalte, type TeppichZeile, type TeppichZelle } from "@/lib/foundation/einsatz-teppich-modell";
import { kaestchenKlasse, kaestchenKlasseFuerStufe, STUFEN_7 } from "@/lib/foundation/stufen-farbe";
import { de } from "../transfermarkt-modern/tm-format";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";
import { kurz } from "./TeamDepthChart";
import "./team-einsaetze.css";
import { verletztHinweis } from "@/lib/verletzung/verletzungs-anzeige";

export type TeppichSpieler = { id: string; name: string; className: string | null; verletzt: boolean };

/** Gemeinsame Kästchen-Klasse aus `app/globals.css` (WertKaestchen); als Konstante, weil sie bewusst nicht Teil der Team-Klassen ist. */
const WK_KLASSE = "wk";

const LEGENDE_TEXT = ["beste 10 %", "sehr stark", "stark", "Mittelfeld", "schwächer", "schwach", "schwächste 10 %"];

function Zelle({ zelle, spalte, spieler }: { zelle: TeppichZelle; spalte: TeppichSpalte; spieler: string }) {
  if (zelle.art === "noch") return <span className="tte-z noch" aria-hidden="true" />;
  const wo = `${spalte.name} · Spieltag ${spalte.tag}`;
  if (zelle.art === "bank") {
    return (
      <HoverKarte<HTMLSpanElement>
        ausrichtung="mitte"
        inhalt={
          <>
            <div className="bc-hk__kopf">
              <b>{spieler}</b>
              <span>{wo}</span>
            </div>
            <div>Gespielt, aber nicht eingesetzt</div>
          </>
        }
      >
        {(p) => <span {...p} className="tte-z tte-bank" />}
      </HoverKarte>
    );
  }
  return (
    <HoverKarte<HTMLSpanElement>
      ausrichtung="mitte"
      inhalt={
        <>
          <div className="bc-hk__kopf">
            <b>{spieler}</b>
            <span>{wo}</span>
          </div>
          <div>
            {de(zelle.pp)} PP
            {zelle.rang != null && zelle.von != null ? ` · Platz ${zelle.rang} von ${zelle.von} in dieser Disziplin` : ""}
          </div>
          {zelle.stufe ? <div className="bc-hk__klein">{zelle.stufe.name} in der Liga</div> : null}
        </>
      }
    >
      {(p) => (
        <span {...p} className={`tte-z ${WK_KLASSE} ${kaestchenKlasse(zelle.stufe)}`} data-stufe={zelle.stufe?.stufe ?? undefined}>
          {de(zelle.pp)}
        </span>
      )}
    </HoverKarte>
  );
}

export default function TeamEinsaetze({
  gameState,
  teamId,
  spieler,
  ligaName,
  onOpenSpieler,
  kopfZeile,
}: {
  gameState: GameState;
  teamId: string;
  spieler: readonly TeppichSpieler[];
  ligaName: string | null;
  onOpenSpieler: (playerId: string) => void;
  /** Kennzahlen der Seite in der zweiten Kopfzeile; ohne sie stehen die Zahlen auf der Seite. */
  kopfZeile?: SeitenKopfZeile;
}) {
  const wahl = useZeilenWahl();
  const teppich = useMemo(() => baueEinsatzTeppich(gameState, teamId, spieler.map((s) => s.id)), [gameState, teamId, spieler]);
  const spielerVon = useMemo(() => new Map(spieler.map((s) => [s.id, s] as const)), [spieler]);

  // Alle Tabellen sortierbar: Standard PP absteigend (wer trägt, steht oben), dazu Einsätze und Name.
  const sortSpalten = useMemo(
    () => ({
      name: { wert: (z: TeppichZeile) => spielerVon.get(z.playerId)?.name ?? "", standard: "auf" as const },
      einsaetze: { wert: (z: TeppichZeile) => z.einsaetze },
      pp: { wert: (z: TeppichZeile) => z.pp },
    }),
    [spielerVon],
  );
  const { sortiert: zeilen, kopf } = useTabellenSortierung(teppich.zeilen, sortSpalten, { key: "pp", richtung: "ab" });
  const kopfKnopf = (key: keyof typeof sortSpalten, text: string, klasse: string, titel: string) => {
    const k = kopf(key);
    return (
      <button type="button" className={`${klasse}${k.aktiv ? " an" : ""}`} title={titel} onClick={k.onKlick}>
        {text}
        {k.pfeil}
      </button>
    );
  };

  // Tage mit ihren zwei Spalten (Kopfzeile und Zellen laufen in denselben Tagesgruppen).
  const tage = useMemo(() => {
    const m = new Map<string, TeppichSpalte[]>();
    for (const s of teppich.spalten) m.set(s.matchdayId, [...(m.get(s.matchdayId) ?? []), s]);
    return [...m.values()];
  }, [teppich.spalten]);
  const indexVon = useMemo(() => new Map(teppich.spalten.map((s, i) => [s.key, i] as const)), [teppich.spalten]);

  const ohneEinsatz = teppich.zeilen.filter((z) => z.einsaetze === 0);
  const beste = [...teppich.zeilen].sort((a, b) => b.pp - a.pp || b.einsaetze - a.einsaetze)[0];
  const kommtNoch = teppich.tageGesamt - teppich.gespielteTage;

  if (teppich.spalten.length === 0) {
    return (
      <BcPanel className="tte" titel="Einsätze der Saison">
        {kopfZeile?.([])}
        <p className="tte-leer" data-testid="team-einsaetze-leer">Noch kein Spielplan für diese Saison.</p>
      </BcPanel>
    );
  }

  return (
    <BcPanel
      className="tte"
      titel="Einsätze der Saison"
      data-testid="team-einsaetze"
      kopfInhalt={
        <>
          <SkalaSchild skala="liga" name={ligaName ?? undefined} />
          {kopfZeile ? null : (
            <span className="tsm-tag">
              {teppich.gespielteTage} von {teppich.tageGesamt} Spieltagen gewertet
            </span>
          )}
        </>
      }
    >
      {kopfZeile?.([
        {
          id: "spieltage",
          label: "Spieltage gewertet",
          gross: teppich.gespielteTage,
          klein: `von ${teppich.tageGesamt}`,
          titel: "Gewertete Spieltage dieser Saison.",
          testId: "team-kachel-spieltage",
        },
        {
          id: "ohne",
          label: "Ohne Einsatz",
          gross: teppich.gespielteSpalten === 0 ? "—" : ohneEinsatz.length,
          klein: "Spieler",
          titel: ohneEinsatz.length > 0 && teppich.gespielteSpalten > 0 ? `Noch ohne Einsatz: ${ohneEinsatz.map((z) => spielerVon.get(z.playerId)?.name).join(", ")}` : "Spieler ohne Einsatz in dieser Saison.",
          warnt: teppich.gespielteSpalten > 0 && ohneEinsatz.length > 0,
          testId: "team-kachel-ohne-einsatz",
        },
        {
          id: "meiste",
          label: "Meiste PP",
          gross: <PassendText as="span" className="fb-sk-name" mindest={0.6}>{beste && beste.einsaetze > 0 ? (spielerVon.get(beste.playerId)?.name ?? "—") : "—"}</PassendText>,
          klein: beste && beste.einsaetze > 0 ? `${de(beste.pp)} PP` : "noch offen",
          titel: beste && beste.einsaetze > 0 ? `${de(beste.pp)} PP in ${beste.einsaetze} von ${teppich.gespielteSpalten} gewerteten Disziplinen.` : "Sobald der erste Spieltag gewertet ist.",
          onKlick: beste && beste.einsaetze > 0 ? () => onOpenSpieler(beste.playerId) : undefined,
          testId: "team-kachel-meiste-pp",
        },
      ])}

      <div className="tte-legende" aria-label="Legende">
        {STUFEN_7.map((stufe) => (
          <span key={stufe} className="tte-leg">
            <i className={`tte-z ${WK_KLASSE} ${kaestchenKlasseFuerStufe(stufe)}`} data-stufe={stufe} />
            {LEGENDE_TEXT[stufe - 1]}
          </span>
        ))}
        <span className="tte-leg">
          <i className="tte-z tte-bank" />
          gespielt, nicht eingesetzt
        </span>
        <span className="tte-leg">
          <i className="tte-z noch" />
          noch offen
        </span>
        <span className="tte-leg stumm">Zahl im Kästchen = PP</span>
      </div>

      <div className="tte-tafel" role="table" aria-label="Einsatz-Teppich" style={{ "--tte-tage": tage.length } as CSSProperties}>
        <div className="tte-reihe tte-kopf" role="row">
          <span className="tte-name tte-kl">
            <b className="h-tag">Spieltag</b>
            <b className="h-dz">Disziplin</b>
            <b className="h-pl">Plätze</b>
            {kopfKnopf("name", "Spieler", "tte-th", "Nach Name sortieren")}
          </span>
          <div className="tte-tage">
            {tage.map((paar) => (
              <div key={paar[0]!.matchdayId} className={`tte-tag${paar[0]!.zuletzt ? " zuletzt" : ""}`}>
                <span className="tte-tag__nr">{paar[0]!.tag}</span>
                {paar.map((s) => (
                  <span key={s.key} className="tte-dz" style={{ "--c": `var(--bereich-${s.achse})` } as CSSProperties} title={`${s.name}${s.plaetze ? ` · ${s.plaetze} Plätze` : ""}`}>
                    <b>{kurz(s.disziplinId, s.name)}</b>
                    <i className={s.plaetze != null && s.plaetze >= 5 ? "drei" : ""}>{s.plaetze ?? "–"}</i>
                  </span>
                ))}
              </div>
            ))}
          </div>
          <span className="tte-sum tte-kl">{kopfKnopf("einsaetze", "Eins.", "tte-th", "Zahl der Einsätze")}</span>
          <span className="tte-sum tte-kl">{kopfKnopf("pp", "PP", "tte-th", "PP der Saison")}</span>
        </div>

        {zeilen.map((z) => {
          const sp = spielerVon.get(z.playerId);
          if (!sp) return null;
          const farbe = klassenKartenfarbe(sp.className);
          return (
            <div key={z.playerId} {...wahl.zeile(z.playerId, "tte-reihe")} role="row" data-testid="team-einsaetze-zeile">
              <div className="tte-name" style={farbe ? ({ "--kf": farbe.farbe } as CSSProperties) : undefined} title={sp.className ?? undefined}>
                <span className="tte-name__text">
                  <NamenLink onOpen={() => onOpenSpieler(z.playerId)} titel={`${sp.name} · Spielerprofil öffnen`} testId="team-einsaetze-name">
                    {sp.name}
                  </NamenLink>
                </span>
                {sp.verletzt ? <em className="tte-verl" title={verletztHinweis(gameState, sp.id, "verletzt")}>+</em> : null}
              </div>
              <div className="tte-tage">
                {tage.map((paar) => (
                  <div key={paar[0]!.matchdayId} className={`tte-tag${paar[0]!.zuletzt ? " zuletzt" : ""}`}>
                    {paar.map((s) => (
                      <Zelle key={s.key} zelle={z.zellen[indexVon.get(s.key)!]!} spalte={s} spieler={sp.name} />
                    ))}
                  </div>
                ))}
              </div>
              <span className={`tte-sum${z.einsaetze === 0 ? " null" : ""}`}>{z.einsaetze}</span>
              <span className="tte-sum">{de(z.pp)}</span>
            </div>
          );
        })}
        {kommtNoch > 0 ? <div className="tte-fuss">Noch offen · {kommtNoch} Spieltage</div> : null}
      </div>

      {kopfZeile ? null : (
        <p className="tte-fazit" data-testid="team-einsaetze-fazit">
          {beste && beste.einsaetze > 0 ? (
            <>
              <b>{spielerVon.get(beste.playerId)?.name}</b>
              {` liefert am meisten: ${de(beste.pp)} PP in ${beste.einsaetze} von ${teppich.gespielteSpalten} gewerteten Disziplinen. `}
            </>
          ) : null}
          {teppich.gespielteSpalten === 0
            ? "Sobald der erste Spieltag gewertet ist, füllt sich der Teppich."
            : ohneEinsatz.length > 0
              ? `Noch ganz ohne Einsatz: ${ohneEinsatz.map((z) => spielerVon.get(z.playerId)?.name).join(", ")}.`
              : "Jeder war schon dran."}
        </p>
      )}
    </BcPanel>
  );
}
