"use client";

/**
 * AUSRUESTUNG im Broadcast-Stil (22.11., Phase 1a). Vorlage: public/mockups/zwischen-den-spieltagen-22-11.html
 * (?ansicht=ausruestung | familien | kiste) und public/mockups/kiste-demo-22-11.html. Neu gebaut, nicht in eine alte Seite
 * eingehaengt: eigener Kopf, Lager links, Kiste oder Familien in der Mitte, Truhen-Chancen und Verlauf rechts.
 *
 * Phase 1a zeigt BESITZ: Lager (16 Plaetze, Materialien als Stapel), Teile, Ruhm, drei Truhen mit Funden, Familien und Stufen.
 * Ausruesten am Spieler, Schmiede, Haendler und Wirkung auf die Eignung folgen mit ihren Phasen; die Seite verspricht davon nichts.
 *
 * Alles kommt aus `gameState.ausruestung` des AKTIVEN Teams (`activeManagerTeamId`), nie aus einem festen Team. Fremde Lager kennt
 * der Browser nicht (`lib/ausruestung/ausruestung-sicht.ts`). Geschrieben wird nur ueber `onAktion` (POST /api/ausruestung).
 */

import {
  useCallback,
  useMemo,
  useState,
  type CSSProperties,
  type ReactElement,
} from "react";

import { BcHero, BcIcon, BcReiter } from "@/components/foundation/broadcast";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { AusruestungAktion } from "@/lib/ausruestung/ausruestung-aktionen";
import {
  affixZeile,
  iconBildPfad,
  teilUnterzeile,
  teilKurzzeile,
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
import { baueRuhmSicht } from "@/lib/ausruestung/ausruestung-ruhm-sicht";
import { saisonNummerAusId } from "@/lib/ausruestung/ausruestung-ruhm";
import { ausruestungRegelFuer } from "@/lib/ausruestung/ausruestung-regel";
import type {
  Affix,
  Fund,
  MaterialId,
  Seltenheit,
  Teil,
  TruhenArt,
} from "@/lib/ausruestung/ausruestung-typen";

import AusblickAusruesten from "./AusblickAusruesten";
import RuhmTruhenAnsicht from "./RuhmTruhenAnsicht";
import "./ausruestung-modern.css";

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
  startAnsicht?: "ruhm" | "lager" | "familien" | "phase2";
};

const SELTENHEIT_FARBE: Record<Seltenheit, string> = {
  standard: "#9aa7ba",
  selten: "#5aa2f0",
  episch: "#ac8af2",
  legendaer: "#f0c35a",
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

/** Linien-Glyphen je Familie (24er-Raster, wie die Icon-Skizzen des Mockups). */
const GLYPHE: Record<string, ReactElement> = {
  lederruestung: (
    <path d="M8 4l-5 3 2 4 3-1v10h8V10l3 1 2-4-5-3c-1 2-2 3-4 3S9 6 8 4z" />
  ),
  plattenpanzer: (
    <>
      <path d="M6 4h12l2 5-3 2v9H7v-9L4 9z" />
      <path d="M12 6v14M8 11h8" />
    </>
  ),
  robe: <path d="M9 3h6l2 6-1 12H8L7 9zM9 9h6" />,
  handschuhe: <path d="M8 21v-6L5 12V8l2 1V5l2 1V4l2 1V4l2 1v6l2-1v4l-3 5z" />,
  schuhe: <path d="M4 17c0-3 1-5 3-6l2-4h5l1 4c3 0 5 2 5 6v2H4z" />,
  helm: <path d="M4 15a8 8 0 0116 0v3H4zM4 15h16M12 7v5" />,
  umhang: <path d="M8 3h8l3 7-3 11-4-3-4 3-3-11z" />,
  amulett: (
    <>
      <path d="M6 3l6 8 6-8" />
      <circle cx="12" cy="16" r="4" />
    </>
  ),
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
  return <span className="aus-ic is-material">{MATERIAL_KURZ[material]}</span>;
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

type Ansicht = "ruhm" | "lager" | "familien" | "phase2";

export default function AusruestungModern({
  gameState,
  teamId,
  onAktion,
  kannVerwalten = true,
  startAnsicht = "ruhm",
}: AusruestungModernProps) {
  const [ansicht, setAnsicht] = useState<Ansicht>(startAnsicht);
  const [filter, setFilter] = useState<"alle" | "teile" | "material">("alle");
  const [gewaehltId, setGewaehltId] = useState<string | null>(null);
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

  const gewaehlt = useMemo(() => {
    const teile = (team?.lager ?? []).flatMap((p) =>
      p.art === "teil" ? [p.teil] : [],
    );
    return teile.find((t) => t.id === gewaehltId) ?? teile[0] ?? null;
  }, [team, gewaehltId]);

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
      <div className="bc aus" data-testid="ausruestung-modern">
        <div className="aus-leer">
          Kein Team gewählt. Wähle zuerst ein eigenes Team.
        </div>
      </div>
    );
  }

  const spieltagGebucht = (gameState.seasonState.matchdayResults ?? []).filter(
    (r) => r.seasonId === gameState.season.id,
  ).length;
  const spieltageGesamt = gameState.season.matchdayIds?.length ?? 0;
  const saisonNr = saisonNummerAusId(gameState.season.id);
  const wappen = getStaticTeamLogoUrl(teamId) ?? teamEintrag.logoPath ?? null;
  const belegt = team.lager.length;
  const teile = team.lager.flatMap((p) => (p.art === "teil" ? [p.teil] : []));
  const materialien = team.lager.flatMap((p) =>
    p.art === "material" ? [p.stapel] : [],
  );
  const darf = Boolean(onAktion && kannVerwalten && regel.besitz);
  const erlaubt = {
    episch: regel.schmiede >= 3 || sicht.regel2,
    legendaer: regel.effekte !== "aus",
  };
  const kader = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .map((r) => gameState.players.find((p) => p.id === r.playerId)?.name ?? "")
    .filter(Boolean);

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
      className="bc aus"
      data-testid="ausruestung-modern"
      data-ansicht={ansicht}
    >
      <BcHero
        wappen={wappen}
        wappenAlt={teamEintrag.name}
        dachzeile={
          <>
            Kader · Ausrüstung ·{" "}
            {saisonNr != null ? `Saison ${saisonNr} · ` : ""}Spieltag{" "}
            {Math.min(spieltagGebucht + 1, Math.max(1, spieltageGesamt))} von{" "}
            {spieltageGesamt}
          </>
        }
        titel="Ausrüstung"
        untertitel={
          <>
            {teamEintrag.name} ·{" "}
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
              titel="Ruhm und Truhen"
              symbol={<BcIcon name="karte" />}
              wert={`${team.ruhm}`}
              wertNote="Ruhm"
            />
            <BcReiter
              aktiv={ansicht === "lager"}
              onClick={() => setAnsicht("lager")}
              eyebrow="Besitz"
              titel="Lager"
              symbol={<BcIcon name="karte" />}
              wert={`${belegt}`}
              wertNote={`von ${LAGER_PLAETZE} · ${team.teile} Teile`}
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
            <BcReiter
              aktiv={ansicht === "phase2"}
              onClick={() => setAnsicht("phase2")}
              eyebrow="Phase 2"
              titel="Ausrüsten"
              symbol={<BcIcon name="liste" />}
              wert="On-top"
              wertNote="Ausblick"
            />
          </>
        }
      />

      {!regel.besitz ? (
        <div className="aus-work is-einspaltig">
          <section className="aus-pan">
            <div className="aus-leer">
              Die Ausrüstung ist in diesem Spielstand nicht aktiv.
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
              onZumLager={() => setAnsicht("lager")}
              meldung={meldung}
            />
          ) : null}
          {ansicht === "lager" ? (
            <div className="rr-work lager">
              {/* ---------- Lager ---------- */}
              <section className="aus-pan" aria-label="Lager">
                <div className="aus-pk">
                  <h2>
                    Lager · {belegt} von {LAGER_PLAETZE}
                  </h2>
                  <span className="aus-sp" />
                  <span className="aus-hin">{freiePlaetze(team)} frei</span>
                </div>
                <div className="aus-chips" role="tablist">
                  {(
                    [
                      ["alle", "Alle"],
                      ["teile", "Ausrüstung"],
                      ["material", "Material"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={filter === id}
                      className={filter === id ? "is-an" : ""}
                      onClick={() => setFilter(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="aus-kb">
                  {belegt === 0 ? (
                    <div className="aus-leer is-klein">
                      Das Lager ist leer. Truhen füllen es: Ruhm kommt aus
                      Punkten.
                    </div>
                  ) : null}
                  {filter !== "material"
                    ? teile.map((t) => (
                        <div
                          key={t.id}
                          className={`aus-zeile is-${t.seltenheit}${gewaehlt?.id === t.id ? " is-gew" : ""}`}
                          style={
                            {
                              "--sf": SELTENHEIT_FARBE[t.seltenheit],
                            } as CSSProperties
                          }
                        >
                          <button
                            type="button"
                            className="aus-zeile__haupt"
                            onClick={() => setGewaehltId(t.id)}
                            aria-pressed={gewaehlt?.id === t.id}
                          >
                            <Icon
                              familie={t.familie}
                              seltenheit={t.seltenheit}
                            />
                            <span className="aus-zeile__text">
                              <b className="aus-name">{t.name}</b>
                              <small>{teilKurzzeile(t)}</small>
                            </span>
                          </button>
                          <span className="aus-zeile__aktion">
                            <span className="aus-tag">
                              {SELTENHEIT_LABEL[t.seltenheit]}
                            </span>
                            {darf ? (
                              <button
                                type="button"
                                className="aus-btn is-klein"
                                disabled={busy}
                                onClick={() =>
                                  void sende({
                                    aktion: "zerlegen",
                                    teilId: t.id,
                                  })
                                }
                                title={`Zerlegen: ${STUFEN[t.seltenheit].zerlegenTeile} Teile`}
                              >
                                Zerlegen
                              </button>
                            ) : null}
                          </span>
                        </div>
                      ))
                    : null}
                  {filter !== "teile"
                    ? materialien.map((m) => (
                        <div key={m.material} className="aus-zeile is-material">
                          <div className="aus-zeile__haupt is-still">
                            <MaterialIcon material={m.material} />
                            <span className="aus-zeile__text">
                              <b className="aus-name">
                                {MATERIAL_LABEL[m.material]}
                              </b>
                              <small>
                                Stapel {m.anzahl} von {MATERIAL_STAPEL_MAX} ·
                                ein Lagerplatz
                              </small>
                            </span>
                          </div>
                          <span className="aus-zeile__aktion">
                            <span className="aus-tag">×{m.anzahl}</span>
                          </span>
                        </div>
                      ))
                    : null}
                </div>
                <div className="aus-kf">
                  Ein Lager für alles: Materialien stapeln bis{" "}
                  {MATERIAL_STAPEL_MAX}, der elfte Fund wird zu einem Teil.
                  Teile zählen nicht als Platz.
                </div>
              </section>

              <aside className="aus-pan" aria-label="Gegenstand">
                <div className="aus-pk">
                  <h2>Gegenstand</h2>
                  <span className="aus-sp" />
                  <span className="aus-hin">
                    gewürfelt aus der Saat des Spielstands
                  </span>
                </div>
                <div className="aus-detail" data-testid="gegenstand">
                  {gewaehlt ? (
                    <Gegenstand teil={gewaehlt} />
                  ) : (
                    <div className="aus-leer is-klein">
                      Noch kein Teil im Lager. Truhen füllen es: Ruhm kommt aus
                      Punkten und Antritt.
                    </div>
                  )}
                </div>
              </aside>
            </div>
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
          {ansicht === "phase2" ? (
            <AusblickAusruesten kader={kader} teamName={teamEintrag.name} />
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
                  <span className="hin">
                    Einen Fund wählen, die anderen zerfallen zu Teilen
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

function stufe(f: Fund): number {
  return f.art === "teil" ? SELTENHEITEN.indexOf(f.teil.seltenheit) + 1 : 0;
}

function Gegenstand({ teil }: { teil: Teil }) {
  const farbe = SELTENHEIT_FARBE[teil.seltenheit];
  return (
    <div
      className={`aus-gegenstand is-${teil.seltenheit}`}
      style={{ "--sf": farbe } as CSSProperties}
    >
      <header>
        <Icon familie={teil.familie} seltenheit={teil.seltenheit} />
        <div>
          <h3>{teil.name}</h3>
          <small>{teilUnterzeile(teil)}</small>
        </div>
      </header>
      <AffixListe affixe={teil.affixe} />
      <div className="aus-gegenstand__fuss">
        Zerlegt: {STUFEN[teil.seltenheit].zerlegenTeile} Teil
        {STUFEN[teil.seltenheit].zerlegenTeile === 1 ? "" : "e"} ·{" "}
        {teil.affixe.length} von {STUFEN[teil.seltenheit].affixe} Affixen
        {teil.affixe.length < STUFEN[teil.seltenheit].affixe
          ? " (ein Platz frei)"
          : ""}
      </div>
    </div>
  );
}
