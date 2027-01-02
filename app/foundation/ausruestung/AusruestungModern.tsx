"use client";

/**
 * AUSRUESTUNG im Broadcast-Stil (22.11., Phase 1a). Vorlage: public/mockups/zwischen-den-spieltagen-22-11.html
 * (?ansicht=ausruestung | familien | kiste) und public/mockups/kiste-demo-22-11.html. Neu gebaut, nicht in eine alte Seite
 * eingehaengt: eigener Kopf, Lager links, Kiste oder Familien in der Mitte, Truhen-Chancen und Verlauf rechts.
 *
 * Reiter (Phase 2, 06.12., Entscheidung 8): Ruhm & Truhen, Ausruesten (das Lager geht darin auf, `AusruestenAnsicht`), Familien.
 * Schmiede und Haendler folgen mit ihren Phasen; die Seite verspricht davon nichts.
 *
 * Alles kommt aus `gameState.ausruestung` des AKTIVEN Teams (`activeManagerTeamId`), nie aus einem festen Team. Fremde Lager kennt
 * der Browser nicht (`lib/ausruestung/ausruestung-sicht.ts`). Geschrieben wird nur ueber `onAktion` (POST /api/ausruestung).
 */

import {
  useCallback,
  useMemo,
  useState,
  type CSSProperties,
} from "react";

import FoundationSeitenKennzahlen from "@/app/foundation/shell/FoundationSeitenKennzahlen";
import { BcHero, BcIcon, BcReiter } from "@/components/foundation/broadcast";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { AusruestungAktion } from "@/lib/ausruestung/ausruestung-aktionen";
import {
  affixZeile,
  iconBildPfad,
  materialBildPfad,
} from "@/lib/ausruestung/ausruestung-anzeige";
import {
  ATTRIBUT_LABEL,
  FAMILIEN,
  LAGER_PLAETZE,
  MATERIAL_LABEL,
  MATERIAL_STAPEL_MAX,
  SELTENHEITEN,
  SELTENHEIT_LABEL,
  STUFEN,
  TRUHEN,
} from "@/lib/ausruestung/ausruestung-katalog";
import { leseTeam, freiePlaetze } from "@/lib/ausruestung/ausruestung-lager";
import { ausruestungWirkung } from "@/lib/ausruestung/ausruestung-wirkung";
import { deltaText, tagDisziplinen } from "@/lib/ausruestung/ausruestung-seite-modell";
import { baueRuhmSicht } from "@/lib/ausruestung/ausruestung-ruhm-sicht";
import { saisonNummerAusId } from "@/lib/ausruestung/ausruestung-ruhm";
import { ausruestungRegelFuer } from "@/lib/ausruestung/ausruestung-regel";
import type {
  Affix,
  Fund,
  MaterialId,
  Seltenheit,
  TruhenArt,
} from "@/lib/ausruestung/ausruestung-typen";

import AusruestenAnsicht from "./AusruestenAnsicht";
import { GLYPHE, SELTENHEIT_FARBE } from "./TeilIcon";
import RuhmTruhenAnsicht from "./RuhmTruhenAnsicht";
import { spieltagKurz, spieltagStand } from "@/lib/season/spieltag-stand";
import "./ausruestung-modern.css";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

export type AusruestungAktionFn = (
  input: AusruestungAktion,
) => Promise<{ ok: boolean; reason: string | null; meldung: string }>;

export type AusruestungModernProps = {
  gameState: GameState;
  /** Aktives Team des Managers (`activeManagerTeamId`); nie ein fremdes. */
  teamId: string | null;
  onAktion?: AusruestungAktionFn;
  /** Darf der aktive Manager dieses Team verwalten? Sonst ist die Seite nur lesbar. */
  kannVerwalten?: boolean;
  /** Ansicht, mit der die Seite aufgeht (Tests und Sprunglinks). */
  startAnsicht?: "ruhm" | "ausruesten" | "familien" | "lager" | "phase2";
};

const MATERIAL_KURZ: Record<MaterialId, string> = {
  seil: "Se",
  eisen: "Ei",
  feder: "Fe",
  linse: "Li",
  rauchkraut: "Ra",
  kristall: "Kr",
  banner: "Ba",
  leder: "Le",
};

function Icon({
  familie,
  seltenheit,
  klein = false,
}: {
  familie: string;
  seltenheit: Seltenheit;
  klein?: boolean;
}) {
  const bild = iconBildPfad(familie, seltenheit);
  return (
    <span
      className={`aus-ic${klein ? " is-klein" : ""} is-${seltenheit}`}
      style={{ "--sf": SELTENHEIT_FARBE[seltenheit] } as CSSProperties}
    >
      {bild ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bild} alt="" />
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          {GLYPHE[familie]}
        </svg>
      )}
    </span>
  );
}

function MaterialIcon({ material }: { material: MaterialId }) {
  const bild = materialBildPfad(material);
  return (
    <span className="aus-ic is-material" title={MATERIAL_LABEL[material]}>
      {bild ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bild} alt="" />
      ) : (
        MATERIAL_KURZ[material]
      )}
    </span>
  );
}

function AffixListe({ affixe }: { affixe: readonly Affix[] }) {
  return (
    <div className="aus-affixe">
      {affixe.map((a, i) => {
        const z = affixZeile(a);
        return (
          <div key={i} className={`aus-affix is-${z.art}`}>
            <b className={z.art === "plus" ? "is-plus" : ""}>{z.text}</b>
            {z.malus ? <span className="is-minus"> {z.malus}</span> : null}
            {z.nur ? <small>{z.nur}</small> : null}
          </div>
        );
      })}
    </div>
  );
}

function fundName(f: Fund): string {
  return f.art === "teil"
    ? f.teil.name
    : `${f.anzahl}× ${MATERIAL_LABEL[f.material]}`;
}

function fundFarbe(f: Fund): string {
  return f.art === "teil" ? SELTENHEIT_FARBE[f.teil.seltenheit] : "#e8dcc0";
}

type Ansicht = "ruhm" | "ausruesten" | "familien";

export default function AusruestungModern({
  gameState,
  teamId,
  onAktion,
  kannVerwalten = true,
  startAnsicht = "ruhm",
}: AusruestungModernProps) {
  // „lager“ und „phase2“ sind die alten Namen: das Lager ging im Reiter „Ausruesten“ auf (Entscheidung 8, 06.12.).
  const [ansicht, setAnsicht] = useSeitenStand<Ansicht>("ausruestung:ansicht", startAnsicht === "lager" || startAnsicht === "phase2" ? "ausruesten" : startAnsicht);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [waehlenIndex, setWaehlenIndex] = useState<number | null>(null);

  const team = useMemo(
    () => (teamId ? leseTeam(gameState, teamId) : null),
    [gameState, teamId],
  );
  const teamEintrag = useMemo(
    () => gameState.teams.find((t) => t.teamId === teamId) ?? null,
    [gameState.teams, teamId],
  );
  const regel = useMemo(() => {
    const ids = gameState.season.matchdayIds ?? [];
    const gebucht = new Set(
      (gameState.seasonState.matchdayResults ?? []).map((r) => r.matchdayId),
    );
    return ausruestungRegelFuer(
      gameState,
      ids.find((id) => !gebucht.has(id)) ?? null,
    );
  }, [gameState]);
  const sicht = useMemo(
    () => (teamId ? baueRuhmSicht(gameState, teamId, regel) : null),
    [gameState, teamId, regel],
  );
  const kiste = team?.offeneKiste ?? null;

  const sende = useCallback(
    async (eingabe: AusruestungAktion) => {
      if (!onAktion || busy) return;
      setBusy(true);
      try {
        const r = await onAktion(eingabe);
        setMeldung(r.meldung || null);
      } finally {
        setBusy(false);
      }
    },
    [onAktion, busy],
  );

  if (!teamId || !team || !teamEintrag || !sicht) {
    return (
      <div className="bc ausr-seite" data-testid="ausruestung-modern">
        <div className="aus-leer">
          Kein Team gewählt. Wähle zuerst ein eigenes Team.
        </div>
      </div>
    );
  }

  const tagStand = spieltagStand(gameState);
  const saisonNr = saisonNummerAusId(gameState.season.id);
  const wappen = getStaticTeamLogoUrl(teamId) ?? teamEintrag.logoPath ?? null;
  const belegt = team.lager.length;
  const bremse = gameState.ausruestung?.bremse === true;
  const darf = Boolean(onAktion && kannVerwalten && regel.besitz && !bremse);
  const erlaubt = {
    episch: regel.schmiede >= 3 || sicht.regel2,
    legendaer: regel.effekte !== "aus",
  };
  // Kopf-Kacheln des Reiters „Ausruesten“: Summe des Aufschlags ueber die Aufgestellten je Disziplin des Spieltags (dieselbe Wirkung wie die Buchung).
  const tagDisz = ansicht === "ausruesten" ? tagDisziplinen(gameState, teamId, null) : [];
  const kachelSummen = tagDisz.map((d) =>
    d.aufgestellt.reduce((summe, pid) => summe + ausruestungWirkung(gameState, teamId, pid, d.id).eignungDelta, 0),
  );
  const getragenAnzahl = Object.values(team.belegung ?? {}).reduce((n, b) => n + b.filter(Boolean).length, 0);

  const oeffne = (art: TruhenArt, aufwerten: boolean) => {
    setWaehlenIndex(null);
    void sende({
      aktion: "kiste_oeffnen",
      truhe: art,
      ...(aufwerten ? { aufwerten: true } : {}),
    });
  };
  const waehle = (index: number) => {
    setWaehlenIndex(index);
    void sende({ aktion: "fund_waehlen", index });
  };

  return (
    <div
      className="bc ausr-seite"
      data-testid="ausruestung-modern"
      data-ansicht={ansicht}
    >
      <FoundationSeitenKennzahlen
        testId="ausruestung-kennzahlen"
        kacheln={[
          { id: "ruhm", label: "Ruhm", gross: team.ruhm, klein: "Konto", titel: "Ruhm des Teams: die Währung für Truhen und Shop.", onKlick: () => setAnsicht("ruhm"), testId: "ausruestung-kachel-ruhm" },
          { id: "lager", label: "Lager", gross: belegt, klein: `von ${LAGER_PLAETZE} Plätzen`, titel: "Belegte Plätze im Lager.", warnt: belegt >= LAGER_PLAETZE, onKlick: () => setAnsicht("ausruesten"), testId: "ausruestung-kachel-lager" },
          { id: "teile", label: "Teile", gross: team.teile, klein: "Material", titel: "Teile aus zerlegter Ausrüstung.", testId: "ausruestung-kachel-teile" },
        ]}
      />
      <BcHero
        wappen={wappen}
        wappenAlt={teamEintrag.name}
        dachzeile={
          <>
            Kader · Ausrüstung ·{" "}
            {saisonNr != null ? `Saison ${saisonNr} · ` : ""}{spieltagKurz(tagStand)}
          </>
        }
        titel={teamEintrag.name}
        untertitel={
          <>
            Ausrüstung ·{" "}
            <b className="bc-t">
              {sicht.regel2 ? "Ruhm-Regel 2" : "Regel von heute"}
            </b>
          </>
        }
        mitte={
          <>
            <BcReiter
              aktiv={ansicht === "ruhm"}
              onClick={() => setAnsicht("ruhm")}
              eyebrow="Konto und Shop"
              titel="Ruhm & Truhen"
              symbol={<BcIcon name="karte" />}
            />
            <BcReiter
              aktiv={ansicht === "ausruesten"}
              onClick={() => setAnsicht("ausruesten")}
              eyebrow="Spieler und Lager"
              titel="Ausrüsten"
              symbol={<BcIcon name="karte" />}
              wert={`${getragenAnzahl}`}
              wertNote="getragen"
            />
            <BcReiter
              aktiv={ansicht === "familien"}
              onClick={() => setAnsicht("familien")}
              eyebrow="Katalog"
              titel="Familien"
              symbol={<BcIcon name="liste" />}
              wert={`${FAMILIEN.length} × ${SELTENHEITEN.length}`}
              wertNote="Stufen"
            />
          </>
        }
        rechts={
          ansicht === "ausruesten" ? (
            <div className="ausr2-kacheln" data-testid="ausruesten-kacheln">
              {tagDisz.map((d, i) => (
                <div key={d.id} className="ausr2-kachel" title={`Summe der Ausrüstung über die ${d.ausEinsatzliste ? "" : "voraussichtlich "}Aufgestellten in ${d.name}`}>
                  <strong className={(kachelSummen[i] ?? 0) > 0 ? "ausr2-gut" : ""}>{deltaText(kachelSummen[i] ?? 0)}</strong>
                  <span>{d.name}</span>
                </div>
              ))}
            </div>
          ) : null
        }
      />

      {!regel.besitz || bremse ? (
        <div className="aus-work is-einspaltig">
          <section className="aus-pan">
            <div className="aus-leer" data-testid={bremse ? "ausruestung-pausiert" : undefined}>
              {bremse ? "Ausrüstung pausiert: die Notbremse ist gezogen, bis auf Weiteres wird nichts angelegt, geöffnet oder gewertet." : "Die Ausrüstung ist in diesem Spielstand nicht aktiv."}
            </div>
          </section>
        </div>
      ) : (
        <div className="rr">
          {ansicht === "ruhm" ? (
            <RuhmTruhenAnsicht
              sicht={sicht}
              team={team}
              matchdayIds={gameState.season?.matchdayIds}
              darf={darf}
              busy={busy}
              onOeffne={oeffne}
              onZumLager={() => setAnsicht("ausruesten")}
              meldung={meldung}
            />
          ) : null}
          {ansicht === "ausruesten" ? (
            <AusruestenAnsicht gameState={gameState} teamId={teamId} onAktion={onAktion} kannVerwalten={kannVerwalten} />
          ) : null}
          {ansicht === "familien" ? (
            <div className="rr-work familien">
              <section className="aus-pan" aria-label="Familien">
                <div className="aus-pk">
                  <h2>Die Familien</h2>
                  <span className="aus-hin">
                    Stufe sichtbar an Farbe, Rand und Leuchten
                  </span>
                </div>
                <div className="aus-kb">
                  <div className="aus-fam is-kopf">
                    <span>Familie · bevorzugt</span>
                    {SELTENHEITEN.map((s) => (
                      <span key={s} style={{ color: SELTENHEIT_FARBE[s] }}>
                        {SELTENHEIT_LABEL[s]} · {STUFEN[s].affixe} Affix
                        {STUFEN[s].affixe === 1 ? "" : "e"}
                      </span>
                    ))}
                  </div>
                  {FAMILIEN.map((f) => (
                    <div
                      key={f.id}
                      className="aus-fam"
                      data-testid={`familie-${f.id}`}
                    >
                      <span className="aus-fam__name">
                        <b>{f.name}</b>
                        <small>
                          {ATTRIBUT_LABEL[f.bevorzugt[0]]},{" "}
                          {ATTRIBUT_LABEL[f.bevorzugt[1]]} · Material{" "}
                          {MATERIAL_LABEL[f.material]}
                        </small>
                      </span>
                      {SELTENHEITEN.map((s) => (
                        <span
                          key={s}
                          className={`aus-fam__stufe is-${s}`}
                          style={
                            { "--sf": SELTENHEIT_FARBE[s] } as CSSProperties
                          }
                        >
                          <Icon familie={f.id} seltenheit={s} klein />
                          <span>
                            <b>{f.stufenwort[s]}</b>
                            <small>
                              {s === "legendaer" && !erlaubt.legendaer
                                ? "noch nicht in Truhen"
                                : s === "episch" && !erlaubt.episch
                                  ? "noch nicht in Truhen"
                                  : `+${STUFEN[s].wertMin} bis +${STUFEN[s].wertMax} je Affix`}
                            </small>
                          </span>
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="aus-kf">
                  Bevorzugt heißt: 60 % der Affixe fallen auf diese zwei
                  Attribute, 40 % auf die übrigen zehn.
                </div>
              </section>
            </div>
          ) : null}
          {kiste ? (
            <div
              className="rr-schleier"
              role="dialog"
              aria-label="Offene Truhe"
              data-testid="kiste-blatt"
            >
              <div className="blatt">
                <div className="pk">
                  <h2>
                    {TRUHEN[kiste.truhe].name}
                    {kiste.aufgewertetVon
                      ? ` · aufgewertet aus ${TRUHEN[kiste.aufgewertetVon].name}`
                      : ""}
                  </h2>
                  <span className="hin" data-testid="kiste-anlass">
                    {kiste.anlass ? `${kiste.anlass} · ` : ""}Einen Fund wählen, die anderen zerfallen zu Teilen
                  </span>
                </div>
                <div className="funde" role="list" aria-label="Funde der Kiste">
                  {kiste.funde.map((f, i) => (
                    <button
                      key={i}
                      type="button"
                      role="listitem"
                      className={`fund${waehlenIndex === i ? " is-gew" : ""}`}
                      style={{ "--sf": fundFarbe(f) } as CSSProperties}
                      disabled={!darf || busy}
                      onClick={() => waehle(i)}
                      data-testid={`fund-${i}`}
                    >
                      {f.art === "teil" ? (
                        <Icon
                          familie={f.teil.familie}
                          seltenheit={f.teil.seltenheit}
                        />
                      ) : (
                        <MaterialIcon material={f.material} />
                      )}
                      <em>
                        {f.art === "teil"
                          ? SELTENHEIT_LABEL[f.teil.seltenheit]
                          : "Material"}
                      </em>
                      <b>{fundName(f)}</b>
                      {f.art === "teil" ? (
                        <AffixListe affixe={f.teil.affixe} />
                      ) : (
                        <small>{MATERIAL_STAPEL_MAX} je Stapel</small>
                      )}
                      <span className="nimm">
                        Nimm <strong>diesen</strong>
                      </span>
                    </button>
                  ))}
                </div>
                <div className="kf">
                  <span role="status">
                    {meldung ??
                      (freiePlaetze(team) === 0
                        ? "Das Lager ist voll: erst ein Teil zerlegen oder alle drei zu Teilen machen."
                        : "Die zwei anderen werden zu Teilen.")}
                  </span>
                  <span className="sp" />
                  {darf ? (
                    <button
                      type="button"
                      className="btn"
                      disabled={busy}
                      onClick={() => void sende({ aktion: "kiste_verwerfen" })}
                    >
                      Alle drei zu Teilen
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
