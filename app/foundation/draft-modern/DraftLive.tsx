"use client";

/**
 * DRAFT, ANSICHT LIVE (18.11.). Vorlage: public/mockups/draft-modern-18-11.html (`#s-live`).
 * Teile: Kopfleiste (Runde, Kette, Sitze, Tempo), Am Zug, Danach am Zug, Draft-Brett, Mein Draft, Live-Ticker.
 * Gezeigt = gebucht: Picks, Top 3, Preise und Grenzen kommen aus `/api/draft`; das Brett aus dem Markt-Feed mit
 * Scouting-Nebel (`baueSpielerSicht`). Sortiert und gefiltert wird nur über die Sicht.
 */
import type { DraftScoutNote } from "@/app/foundation/draft-modern/draft-scout-noten";
import { VertragsEnden, type DraftLaufzeitSicht } from "@/app/foundation/draft-modern/DraftVertrag";
import type { DraftLaufzeitAngebot } from "@/lib/draft/draft-laufzeit";
import { scoutNoteFarbe, scoutNoteHinweis } from "@/lib/scouting/scout-plan-note";
import KlassenFarbTag from "../KlassenFarbTag";
import OptimizedMediaImage from "../OptimizedMediaImage";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";

import type { LigaDraftPickGrund } from "@/lib/draft/liga-draft-ki";
import type { LigaDraftSpielerKarte, LigaDraftZugAnsicht } from "@/lib/draft/liga-draft-ansicht";
import { ACHSEN_FARBE_HEX, ACHSEN_REIHENFOLGE, DISZIPLIN_NACH_ACHSE, DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { erfuelltFilter, LEERE_FILTER, mindestAchsenZahlLabel, naechsteMindestNote, zaehleAktiveFilter, type WeitereFilter } from "@/lib/market/transfermarkt-weitere-filter";
import WeitereFilterPanel from "@/app/foundation/transfermarkt-modern/WeitereFilterPanel";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";
import { achseAusSpanne, erfuelltAchsenMinimum, MARKT_ACHSEN, sortiereNachSicht, type MarktAchse } from "@/lib/market/transfermarkt-sicht";
import { officialDisciplineWeightLabels } from "@/lib/player-generator/official-discipline-weights";
import { DISZIPLIN_KURZ, gehaltSpanneText, mwSortWert, mwSpanneText, mwVerschleiert } from "@/app/foundation/transfermarkt-modern/tm-format";
import type { DraftTempo, DraftZeig } from "./draft-daten";
import type { DraftKontext, DraftZeile } from "./draft-kontext";
import { DraftWunschliste } from "./DraftWunschliste";
import { filterSchluessel, useGemerkterFilter } from "@/app/foundation/shared/filter-gedaechtnis";
import { erfuelltFitSchwelle, FIT_AUS, fitSortWert, istFitSichtbar, naechsteFitSchwelle, zaehleFitAusgeblendet } from "@/lib/market/transfermarkt-fit";
import { FitZelle } from "@/app/foundation/shared/FitMarke";
import { useListenTasten } from "@/app/foundation/shared/klickregel";
import { usePortraetVorschau, type VorschauDaten } from "@/app/foundation/shared/PortraetVorschau";
import { anzeigeText } from "@/lib/foundation/potenzial-anzeige";
import { potenzialMitte, POTENZIAL_SPALTE } from "./draft-potenzial";
import SpaltenGriff from "@/app/foundation/shared/SpaltenGriff";
import { useSpaltenLayout, type SpaltenDef } from "@/app/foundation/shared/spalten-layout";
import { KasseBlock, MeinKaderListe, WirkungAufKader } from "@/app/foundation/shared/MeinKaderPanel";
import { OVR_SPALTE, ovrAusSicht } from "./draft-ovr";
import { KartenfarbenLeiste, GehaltsBudgetBlock, NachPickZeile } from "./DraftMeinKopf";
import { baueKasseDraft, kandidatSpanne, type EigenerSpieler, type KandidatEintrag } from "@/app/foundation/shared/mein-kader-daten";
import { hebtInDisziplinen, wirkungMitKandidat, type RangWirkung } from "@/lib/market/transfermarkt-kaderstaerke";
import { spalteDisziplin, stufenKlasse, stufenKlasseFuer, stufenKlasseFuerSichtWert } from "@/lib/foundation/stufen-farbe";
import { preisStufe, preisPool, gezeigterGehaltWert } from "./draft-preis-farbe";
import { auslassenSperrGrund, betragC, de, draftSperre, fertigGrundText, fertigSperrGrund, GRUND_TAG, GRUND_TEXT, MASKOTTCHEN_ERKLAERUNG, pickHerkunft, picksMitSonder, rundePick, naechsterPickText, sitzBuchstabe, sitzKlasse, sitzName } from "./draft-format";
import { BEKANNT_FILTER_TEXT, BekanntZeichen } from "@/app/foundation/shared/KaderBekannte";
import { TeamLink } from "@/components/foundation/broadcast";
import { NamenLink } from "@/components/foundation/broadcast";

const ACHSEN_LABEL: Record<MarktAchse, string> = { pow: "POW", spe: "SPE", men: "MEN", soc: "SOC" };
const DISZIPLINEN = DISZIPLINEN_GEORDNET;
const ZEILEN_JE_BLATT = 13;
/** So viele Zeilen rechnet die Liste zuerst; beim Scrollen kommen so viele dazu. */
const ZEILEN_JE_SCHUB = 60;

export type DraftAktionen = {
  /** `laufzeit`: gewählte Vertragslänge (Regel `draftLaufzeit`); ohne Angabe die Wunschlänge. */
  pick: (playerId: string, name: string, laufzeit?: number | null) => Promise<boolean>;
  /** Die Vertragslängen mit ihrem Preis (liest nur); `null` ohne die Regel. */
  laufzeitFragen: (playerId: string) => Promise<DraftLaufzeitAngebot | null>;
  startWahl: (wahl: "spielen" | "selbst") => Promise<boolean>;
  kiHintergrund: (leise?: boolean) => Promise<boolean>;
  wunsch: (playerId: string, an: boolean, eintrag: Record<string, unknown>) => Promise<boolean>;
  wunschReihenfolge: (reihenfolge: string[]) => Promise<boolean>;
  wunschStart: () => Promise<boolean>;
  wunschStopp: () => Promise<boolean>;
  auslassen: () => Promise<void>;
  fertig: () => Promise<boolean>;
  autoPick: (an: boolean, zielTeamId?: string) => Promise<void>;
};

/** Im Nachzug gibt es keinen Zug: dort füllt der Schalter die Pflichtplätze sofort (23.12.) und ist aus, wenn keiner fehlt. */
function AutoPickZeile({ mein, minKader, imNachzug, onSchalte }: { mein: NonNullable<DraftKontext["ansicht"]["mein"]>; minKader: number; imNachzug: boolean; onSchalte: (an: boolean) => void }) {
  const fehlt = Math.max(0, minKader - mein.kader);
  const gesperrt = imNachzug && !mein.autoPick && fehlt === 0;
  const titel = !imNachzug
    ? "An: bist du dran, pickt dein GM für dich."
    : fehlt > 0
      ? `An: dein GM füllt die ${fehlt} fehlenden Pflichtplätze.`
      : "Alle Pflichtplätze sind voll.";
  const rest = mein.autoDraftRest;
  return (
    <div className="autopick-zeile">
      <span title={titel}>{imNachzug && fehlt > 0 ? "Auto-Pick: Pflichtplätze füllen" : "Auto-Pick"}</span>
      <button type="button" className={`schalter${mein.autoPick ? " an" : ""}`} disabled={gesperrt} onClick={() => onSchalte(!mein.autoPick)} title={titel} data-testid="draft-autopick">
        <i />
      </button>
      {rest != null ? (
        <small data-testid="draft-autopick-rest" title="Dein GM plant mit 90 % deines Transferbudgets, damit du nach dem Draft noch bei anderen Klubs kaufen kannst. Der Pflichtkader geht vor.">
          {rest > 0 ? `Lässt mindestens ${rest.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C Transferbudget für später frei` : "Für später bleibt kein Transferbudget: der Pflichtkader braucht alles"}
        </small>
      ) : null}
    </div>
  );
}

/**
 * „Nicht picken?“ (UX 19.11., Mockup `ux-draft-markt-19-11.html`): drei beschriftete Wege unter dem Pick-Knopf, jeder mit einer
 * Zeile Folge. Gesperrt wird STRIKT nach `darfAuslassen`/`darfFertig`/`darfUeberspringen` der Sicht (die Route rechnet; die Seite
 * rechnet nichts nach); der Sperrgrund steht sichtbar unter dem Knopf, nicht nur im Tooltip. Auslassen und Fertig öffnen eine
 * Rückfrage (Dialoge in `DraftAnsichten`), Überspringen den vorhandenen Dialog.
 */
export function NichtPicken({
  mein,
  minKader,
  onAuslassen,
  onFertig,
  onSkip,
  nachzug = false,
  onAbbrechen,
}: {
  mein: NonNullable<DraftKontext["ansicht"]["mein"]>;
  minKader: number;
  /** Im Nachzug: sind alle drei Wege gesperrt, reicht eine Zeile (23.12., die Spalte braucht den Platz fürs Budget). */
  nachzug?: boolean;
  onAuslassen: () => void;
  onFertig: () => void;
  onAbbrechen?: (() => void) | null;
  onSkip: () => void;
}) {
  if (mein.art !== "mensch" || mein.status === "fertig") return null;
  const auslassenGrund = auslassenSperrGrund(mein);
  const fertigGrund = fertigSperrGrund(mein, minKader);
  const fehlend = Math.max(0, minKader - mein.kader);
  if (nachzug && !mein.darfAuslassen && !mein.darfFertig && !mein.darfUeberspringen) {
    return (
      <div className="np-zu" data-testid="draft-nicht-picken" title={fertigGrund ?? auslassenGrund ?? undefined}>
        <b>Nicht picken?</b>
        <span>{fehlend > 0 ? `„Ich bin fertig“ ab ${minKader} Spielern · noch ${fehlend} Pflichtplätze` : "gerade nicht möglich"}</span>
      </div>
    );
  }
  return (
    <>
      <h4 data-testid="draft-nicht-picken-kopf">
        Nicht picken? <span>drei Wege</span>
        {onAbbrechen ? <button type="button" className="drf-abbr" onClick={onAbbrechen} title="Nur der Gastgeber: beendet den Draft für alle" data-testid="draft-abbrechen">Draft abbrechen</button> : null}
      </h4>
      <div className="np" data-testid="draft-nicht-picken">
        <button type="button" className={mein.darfAuslassen ? "" : "zu"} disabled={!mein.darfAuslassen} title={auslassenGrund ?? "Dieser Pick entfällt, in der nächsten Runde bist du wieder dran."} onClick={onAuslassen} data-testid="draft-auslassen">
          <b>Pick auslassen</b>
          <small>{mein.darfAuslassen ? "nur diese Runde · nächste Runde wieder dran" : auslassenGrund}</small>
        </button>
        <button type="button" className={mein.darfFertig ? "" : "zu"} disabled={!mein.darfFertig} title={fertigGrund ?? "Nimmt dich aus der Reihenfolge — du pickst nicht mehr."} onClick={onFertig} data-testid="draft-fertig">
          <b>Ich bin fertig</b>
          <small>{mein.darfFertig ? `Draft für mich beenden · Kader ${mein.kader}` : fehlend > 0 ? `ab ${minKader} Spielern · noch ${fehlend} Pflichtplätze` : fertigGrund}</small>
        </button>
        <button type="button" className={mein.darfUeberspringen ? "" : "zu"} disabled={!mein.darfUeberspringen} title="KI fertig picken lassen oder Auto-Draft" onClick={onSkip} data-testid="draft-ueberspringen">
          <b>Überspringen …</b>
          <small>{mein.darfUeberspringen ? "KI picken lassen oder Auto-Draft" : "gerade nicht möglich"}</small>
        </button>
      </div>
    </>
  );
}

function Wappen({ url, kuerzel }: { url: string | null; kuerzel: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={kuerzel} /> : <span className="drf-leer">{kuerzel}</span>;
}

function kartenInfo(k: DraftKontext, playerId: string): LigaDraftSpielerKarte | null {
  return k.ansicht.spieler[playerId] ?? null;
}

function spielerName(k: DraftKontext, playerId: string): string {
  return k.zeilenById.get(playerId)?.item.name ?? kartenInfo(k, playerId)?.name ?? "—";
}

function eignungText(z: DraftZeile | undefined, disziplin: string): string {
  const wert = z?.sicht.disziplinen[disziplin];
  return wert ? wert.text : "?";
}

/** Scouting-Spannen statt Stufen (neue Spiele): dann tragen die Zeilen eine OVR-Spanne. */
function mitSpannen(k: DraftKontext): boolean {
  return Boolean(k.zeilen[0]?.sicht.ovr);
}

function scouteKlasse(z: DraftZeile): string {
  return z.sicht.stufe >= 5 ? "s2" : z.sicht.stufe >= 1 ? "s1" : "s0";
}

// ---------------------------------------------------------------------------------------------------------------------
// Kopfleiste
// ---------------------------------------------------------------------------------------------------------------------

export function Kopfleiste({
  k,
  tempo,
  setTempo,
  onPause,
  immerVor,
  setImmerVor,
  onSkip,
  onVor,
  onFertig,
  zeig,
  ticker,
  mitSkip,
  onAbbrechen,
}: {
  k: DraftKontext;
  /** Live-Ansicht: der Ticker ersetzt die Team-Kette, sobald es Picks gibt (Chris, 02.01.: „sonst ist das doppelt“). */
  ticker?: React.ReactNode;
  /** Ohne rechte Spalte (Pick-Tafel, Liga): „Überspringen“ steht in der Leiste. In der Live-Ansicht nur bei „Nicht picken?“ (nie doppelt). */
  mitSkip?: boolean;
  onAbbrechen?: (() => void) | null;
  tempo: DraftTempo;
  setTempo: (t: DraftTempo) => void;
  onPause: () => void;
  /** Nach jedem eigenen Pick ohne Klick bis zum nächsten menschlichen Zug. */
  immerVor: boolean;
  setImmerVor: (an: boolean) => void;
  onSkip: () => void;
  /** KI-Picks bis zum nächsten menschlichen Zug in einem Rutsch fahren (19.11.). */
  onVor: () => void;
  /** Nachzug: „Draft abschließen“ (fragt nach). Bewusst nicht auf der Leertaste. */
  onFertig: () => void;
  zeig: DraftZeig | null;
}) {
  const a = k.ansicht;
  const teamZeile = new Map(a.teams.map((t) => [t.teamId, t]));
  const vorbei = a.status === "fertig";
  const wartetStart = a.wartetAufStart && !vorbei;
  const dran = zeig ? zeig.zug.teamId : wartetStart ? null : a.amZug?.teamId ?? null;
  const n = a.mein?.picksBisZug ?? null;
  const rest = a.status === "nachzug" || (a.mein?.status === "nachzug");
  const meinNachzug = a.status === "nachzug" && a.mein?.status === "nachzug";
  // 24.12. (Zwei-Spieler-Test): wer im Nachzug schon fertig ist, pickt nicht; vor der Startwahl ist niemand dran.
  const wann = vorbei
    ? "Fertig"
    : wartetStart
      ? "Noch nicht"
      : meinNachzug
        ? "Du pickst"
        : a.status === "nachzug"
          ? "Du wartest"
          : a.mein?.status === "nachzug"
            ? "Du pickst später"
            : a.mein?.amZug
              ? "Du bist dran"
              : n != null && n > 0
                ? `in ${n} Picks`
                : a.mein
                  ? "nicht in der Reihenfolge"
                  : "";
  const wannDazu = vorbei || meinNachzug ? "ohne Reihenfolge" : wartetStart ? "Startwahl offen" : a.status === "nachzug" ? "Mitspieler kauft noch" : dran && dran !== a.mein?.teamId ? `am Zug: ${k.teamKuerzel(dran)}` : "";
  const sitze = a.teams.filter((t) => t.art === "mensch");
  const zustand = (t: (typeof sitze)[number]) =>
    t.teamId === a.mein?.teamId ? (t.status === "nachzug" ? "pickst später" : t.autoPick ? "Auto-Draft" : t.status === "fertig" ? "fertig" : "") : t.status === "nachzug" ? "pickt später" : t.autoPick ? "Auto-Draft" : t.status === "fertig" ? (t.fertigGrund === "abgebrochen" ? "abgebrochen" : "fertig") : "spielt mit";
  return (
    <>
      {ticker && a.picks > 0 && !vorbei ? ticker : (
      <div className="kette" data-testid="draft-kette" style={{ ["--kette-n" as string]: Math.max(1, a.kette.length) }}>
        {a.kette.map((c) => {
          const t = teamZeile.get(c.teamId);
          const mensch = t?.art === "mensch";
          const sk = mensch ? sitzKlasse(t?.ownerId) : "";
          const ich = c.teamId === a.mein?.teamId;
          const klasse = [
            mensch ? sk : "",
            ich ? "ich" : "",
            t?.status === "fertig" ? "fertig" : c.erledigt && c.teamId !== dran ? "durch" : "",
            c.teamId === dran && !vorbei ? "dran" : "",
            k.schau === c.teamId ? "schau" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <div className="kg" key={c.teamId}>
              {mensch ? <em className={`sitz ${sk}`}>{ich ? "Du" : sitzName(t?.ownerId)}</em> : null}
              <button
                type="button"
                className={klasse}
                title={`${c.platz}. ${k.teamName(c.teamId)} · Kader ${t?.kader ?? 0}${t?.status === "fertig" ? ` · ${fertigGrundText(t.fertigGrund) ?? "fertig"}` : ""}`}
                onClick={() => k.setSchau(k.schau === c.teamId || mensch ? null : c.teamId)}
              >
                <Wappen url={k.wappen(c.teamId)} kuerzel={k.teamKuerzel(c.teamId)} />
              </button>
            </div>
          );
        })}
      </div>
      )}
      <div className="dst">
        {/* „Du am Zug“ sagt allein schon „Du bist dran“: die Sitze stehen nur mit Mitspielern. */}
        {sitze.length > 1 ? <div className="sitze">
          {sitze.map((t) => (
            <span key={t.teamId} className={`${sitzKlasse(t.ownerId)}${t.teamId === dran && !t.autoPick ? " dran" : ""}`}>
              <i />
              <b>{t.teamId === a.mein?.teamId ? "Du" : sitzName(t.ownerId)}</b> {zustand(t)}
            </span>
          ))}
        </div> : null}
        {!vorbei && a.mein?.art === "mensch" ? (
          <>
            {/* 23.12.: im Nachzug läuft kein KI-Takt mehr, es gibt nichts abzuspielen */}
            {a.status === "nachzug" && a.mein.status === "nachzug" && a.mein.darfFertig ? (
              <button type="button" className="knopf" onClick={onFertig} title={`Kader ${a.mein.kader} · beendet deinen Kaderaufbau an der Draft-Tafel (fragt nach)`} data-testid="draft-abschliessen">Draft abschließen</button>
            ) : null}
            {a.status === "nachzug" ? null : (
            <div className="seg" title="Tempo der KI-Picks. Für deinen Pick gibt es kein Zeitlimit.">
              <button type="button" className={tempo === 0 ? "an" : ""} onClick={onPause} title="Pause" aria-label="Pause">❚❚</button>
              <button type="button" className={tempo === 1 ? "an" : ""} onClick={() => setTempo(1)} data-testid="draft-tempo-1">1×</button>
              <button type="button" className={tempo === 3 ? "an" : ""} onClick={() => setTempo(3)} data-testid="draft-tempo-3">3×</button>
            </div>
            )}
            {a.status === "laeuft" && !a.wartetAufStart && !a.mein.amZug && a.amZug?.automatisch ? (
              <button type="button" className="knopf" onClick={onVor} disabled={k.hintergrund} title="Die KI-Picks laufen in einem Rutsch bis zum nächsten menschlichen Zug. Sie bleiben im Ticker und unter „Alle Picks“ sichtbar." data-testid="draft-vor-zu-meinem-pick">
                {k.hintergrund ? "KI pickt …" : "Vor zu meinem Pick"}
              </button>
            ) : null}
            {a.status === "laeuft" && !a.wartetAufStart ? (
              <button type="button" className={`knopf${immerVor ? " an" : ""}`} aria-pressed={immerVor} onClick={() => setImmerVor(!immerVor)} title="An: nach jedem deiner Picks läuft die KI ohne weiteren Klick bis zu deinem nächsten Zug. Pause oder Ausschalten hält nach dem laufenden Schub an." data-testid="draft-immer-vorspulen">
                Immer vorspulen
              </button>
            ) : null}
            {a.mein.darfUeberspringen && (mitSkip || a.mein.status === "fertig") ? (
              <button type="button" className="knopf" onClick={onSkip} title="Den ganzen Draft überspringen: KI fertig picken lassen oder Auto-Draft" data-testid="draft-ueberspringen">Draft überspringen …</button>
            ) : null}
          </>
        ) : null}
        {onAbbrechen && (mitSkip || a.mein?.status === "fertig" || a.mein?.art !== "mensch") ? (
          <button type="button" className="drf-abbr" onClick={onAbbrechen} title="Nur der Gastgeber: beendet den Draft für alle" data-testid="draft-abbrechen">Draft abbrechen</button>
        ) : null}
        <div className={`wann${a.mein?.amZug || meinNachzug ? " jetzt" : ""}`}>
          <b className="t">{wann}</b>
          <small>{wannDazu}</small>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Am Zug
// ---------------------------------------------------------------------------------------------------------------------

function TeamKopf({ k, teamId, extra }: { k: DraftKontext; teamId: string; extra?: React.ReactNode }) {
  const t = k.ansicht.teams.find((x) => x.teamId === teamId);
  const sk = t?.art === "mensch" ? sitzKlasse(t.ownerId) : "";
  return (
    <div className={`zt ${sk}${teamId === k.ansicht.mein?.teamId ? " ich" : ""}`}>
      <span className="lg"><TeamLink id={teamId} als="span" className="durch-link"><Wappen url={k.wappen(teamId)} kuerzel={k.teamKuerzel(teamId)} /></TeamLink></span>
      <div className="mi">
        <h3><TeamLink id={teamId} als="span">{k.teamName(teamId)}</TeamLink></h3>
        <small>{t?.art === "mensch" ? `${sitzName(t.ownerId)} · pickt selbst` : "KI-Team"} · Kader {t?.kader ?? 0} · {t?.picks ?? 0} Picks</small>
      </div>
      <div className="tp">Kasse<br /><b className="t">{betragC(t?.kasse ?? 0)}</b>{extra}</div>
    </div>
  );
}

function FavKarte({
  k,
  playerId,
  rang,
  grund,
  zustand,
  pickNr,
  konflikt,
  aktiv,
  onClick,
}: {
  k: DraftKontext;
  playerId: string;
  rang: number;
  grund?: LigaDraftPickGrund;
  zustand?: "pick" | "raus";
  pickNr?: string | null;
  konflikt?: boolean;
  aktiv?: boolean;
  onClick?: () => void;
}) {
  const z = k.zeilenById.get(playerId);
  const info = kartenInfo(k, playerId);
  const bild = k.portrait(playerId);
  return (
    <button
      type="button"
      className={`fk e${rang}${zustand ? ` ${zustand}` : ""}${konflikt ? " konf" : ""}${aktiv ? " an" : ""}`}
      data-st={zustand === "pick" && pickNr ? pickNr : undefined}
      onClick={onClick}
      title={aktiv ? `${k.wahlIstVorschlag ? "Vorschlag" : "Ausgewählt"} · der Name öffnet das Profil` : "Klick wählt aus"}
      aria-pressed={aktiv ? true : undefined}
      data-testid="draft-top3-karte"
      data-player-id={playerId}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {bild ? <img className="bg" src={bild} alt="" /> : null}
      <span className="rk t">{rang}.</span>
      {aktiv && zustand !== "pick" ? <span className="tag go fk-schild">{k.wahlIstVorschlag ? "Vorschlag" : "ausgewählt"}</span> : null}
      {zustand === "pick" ? null : <span className="hv">{aktiv ? "Name · Profil" : "Klick wählt aus"}</span>}
      {grund && !(aktiv && zustand !== "pick") ? (
        <span className={`tag gd ${GRUND_TAG[grund.art] ?? ""}`}>
          {grund.art === "bedarf" ? `Bedarf ${DISZIPLIN_KURZ[grund.disziplinId] ?? ""}`.trim() : GRUND_TEXT[grund.art]}
        </span>
      ) : null}
      <span className="un">
        <BekanntZeichen kandidatId={playerId} kandidatName={z?.item.name ?? info?.name ?? "—"} bekannte={k.bekannte?.get(playerId)} fokussierbar={false} />
        <b className="drf-pl" role="link" title="Name: wählt aus und öffnet das Profil" onClick={(e) => { e.stopPropagation(); k.nameKlick(playerId); }} data-testid="draft-profil-link">{z?.item.name ?? info?.name ?? "—"}</b>
        <small><KlassenFarbTag className={z?.item.className ?? info?.className} mitAchse={false} /> · {z?.item.race ?? info?.race ?? ""}</small>
        <span className="zw">
          <span>{DISZIPLIN_KURZ[k.disziplin] ?? ""} <b className={`t${z && z.sicht.stufe < 5 ? " nb" : ""}`}>{eignungText(z, k.disziplin)}</b></span>
          {/* Ohne Brettzeile (Feed lädt noch) ist die Verschleierung unbekannt: dann keine Zahl, nur bei gemachtem Pick die gebuchte. */}
          <strong className="t">{mwVerschleiert(z?.item.marktwertSpanne) ? mwSpanneText(null, z?.item.marktwertSpanne) : z || zustand === "pick" ? de(info?.marktwert ?? z?.item.marketValue ?? 0) : "…"} C</strong>
        </span>
      </span>
    </button>
  );
}

export function AmZug({ k, zeig }: { k: DraftKontext; zeig: DraftZeig | null }) {
  const a = k.ansicht;
  const mein = a.mein;
  // Vorschau eines anderen Teams aus „Danach am Zug“.
  const vorschau = k.schau ? a.naechste.find((z) => z.teamId === k.schau) ?? null : null;
  const zug: LigaDraftZugAnsicht | null = zeig && !vorschau ? zeig.zug : vorschau ?? a.amZug;

  if (a.status === "fertig") {
    return (
      <section className="pan" id="l-zug">
        <div className="pk"><h2>Draft beendet</h2></div>
      </section>
    );
  }
  if (!zug) {
    return (
      <section className="pan" id="l-zug">
        <div className="pk"><h2>Am Zug</h2></div>
        <div className="wart"><p>Gerade ist kein Team am Zug.</p></div>
      </section>
    );
  }
  const teamArt = a.teams.find((t) => t.teamId === zug.teamId);
  const meinZug = mein?.teamId === zug.teamId;

  // Vor dem ersten Pick wartet der Draft auf die Startwahl, nicht auf einen Pick (B1, 23.12.).
  if (a.wartetAufStart && !zeig && !vorschau) {
    const offen = a.teams.filter((t) => t.art === "mensch" && t.startWahl === "offen");
    const wer = [...new Set(offen.map((t) => t.ownerId))].map(
      (ownerId) => `${sitzName(ownerId)} (${offen.filter((t) => t.ownerId === ownerId).map((t) => k.teamName(t.teamId)).join(", ")})`,
    );
    return (
      <section className="pan" id="l-zug" data-testid="draft-wartet-startwahl">
        <div className="pk">
          <h2>Vor dem Draft</h2>
          <span className="sp" />
          <span className="tag go">Draft wartet</span>
        </div>
        <div className={`wart ${sitzKlasse(offen[0]?.ownerId)}`}>
          <h3>Startwahl offen</h3>
          <p>
            Gerade <b>pickt niemand</b>. Der Draft geht weiter, sobald alle gewählt haben, ob sie selbst draften. Offen: {wer.join(" · ")}.
          </p>
        </div>
      </section>
    );
  }

  // Mensch am Zug (nicht ich): der Draft wartet, keine Uhr.
  if (zug.art === "mensch" && !zug.automatisch && !meinZug && !zeig) {
    const sk = sitzKlasse(zug.ownerId);
    return (
      <section className="pan" id="l-zug" data-testid="draft-wartet">
        <div className="pk">
          <h2>{vorschau ? "Vorschau" : "Am Zug"}</h2>
          <span className="sp" />
          <span className="tag go">Draft wartet</span>
        </div>
        <TeamKopf k={k} teamId={zug.teamId} />
        <div className={`wart ${sk}`}>
          <span className="rund">{sitzBuchstabe(zug.ownerId)}</span>
          <h3>{sitzName(zug.ownerId)} wählt</h3>
          <p>
            Der Draft <b>wartet</b>, bis {sitzName(zug.ownerId)} gepickt hat. Es gibt <b>keine Uhr</b>. Du kannst solange aussuchen, filtern und
            beobachten.
          </p>
        </div>
      </section>
    );
  }

  // Eigener Zug: der Vorschlag des eigenen GM.
  let top: string[] = zug.top3 ?? [];
  let gruende = zug.top3Gruende ?? [];
  if (meinZug && !zeig) {
    top = mein?.vorschlag ?? [];
    gruende = [];
  }
  const gewaehlt = zeig && !vorschau ? zeig.eintrag.playerId : null;
  const konflikte = new Set<string>();
  if (mein && !meinZug) {
    for (const id of mein.vorschlag.slice(0, 1)) if (top.includes(id)) konflikte.add(id);
  }
  return (
    <section className="pan" id="l-zug" data-testid="draft-am-zug">
      <div className="pk">
        <h2>{vorschau ? "Vorschau" : "Am Zug"}</h2>
        <span className="sp" />
        {vorschau ? (
          <button type="button" onClick={() => k.setSchau(null)}>zurück zu „Am Zug“</button>
        ) : meinZug ? (
          <span className="tag go">Du bist dran · kein Zeitlimit</span>
        ) : zeig ? (
          <span className="tag g">Pick {rundePick(zeig.eintrag, a.anzeigeVersatz)}</span>
        ) : teamArt?.autoPick ? (
          <span className="tag go">Auto-Draft</span>
        ) : (
          <span className="tag go">KI überlegt</span>
        )}
      </div>
      <TeamKopf k={k} teamId={zug.teamId} />
      <div className="f3k">
        <span className="gk">{meinZug ? "Vorschlag deines GM" : `Top 3 für ${vorschau ? "den nächsten" : "diesen"} Pick`}</span>
        <small>{gewaehlt ? "" : "1. Klick wählt aus · 2. Klick Profil"}</small>
      </div>
      {top.length ? (
        <div className="fav3">
          {top.slice(0, 3).map((id, i) => (
            <FavKarte
              key={id}
              k={k}
              playerId={id}
              rang={i + 1}
              grund={gruende[i]}
              zustand={gewaehlt ? (gewaehlt === id ? "pick" : "raus") : undefined}
              pickNr={zeig ? rundePick(zeig.eintrag, a.anzeigeVersatz) : null}
              konflikt={konflikte.has(id)}
              aktiv={k.wahl === id}
              onClick={() => k.klick(id)}
            />
          ))}
        </div>
      ) : (
        <div className="wart"><p>{meinZug && !zeig ? "Dein GM hat gerade keinen Vorschlag. Wähle selbst im Brett oder lass den Pick aus." : a.vorschauOffen && !meinZug && !zug.absicht ? "Die Top 3 werden berechnet …" : "Dieses Team pickt nicht mehr."}</p></div>
      )}
      <div className="zfuss">
        {meinZug && k.verhandlung ? (
          <>Bei deinem Pick verhandelst du mit dem Spieler: <b>Gehalt, Laufzeit und Vertragsform.</b> Die Ablöse ist fest. Er kann ein Gegenangebot machen oder absagen.</>
        ) : meinZug && k.laufzeitWahl ? (
          <>Bei deinem Pick wählst du Spieler und Vertragslänge. <b>Der Wunsch des Spielers ist vorgewählt, ein Klick pickt.</b> Es gibt keine Absage: gegen seinen Wunsch kostet es nur mehr Gehalt.</>
        ) : meinZug
          ? "Dieselbe Regel gilt, wenn die KI am Zug ist: ihre Top 3 lassen sich auswählen, der Name öffnet das Profil."
          : zug.absicht === "aufhoeren"
            ? "Dieses Team würde jetzt aufhören — sein Kader steht."
            : "Die KI nimmt Rang 1."}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Danach am Zug
// ---------------------------------------------------------------------------------------------------------------------

export function DanachAmZug({ k }: { k: DraftKontext }) {
  const a = k.ansicht;
  const folge = a.naechste.slice(1);
  return (
    <section className="pan" id="l-next" data-testid="draft-danach">
      <div className="pk"><h2>Danach am Zug</h2><span className="sp" /><span className="gk">Portrait anklicken wählt aus · Liste scrollt</span></div>
      <div className="nxl" tabIndex={0} aria-label="Folgende Züge, scrollbar" data-testid="draft-danach-liste">
        {folge.length === 0 ? <div className="wart"><p>Keine weiteren Züge in Sicht.</p></div> : null}
        {folge.map((z, i) => {
          const sk = z.art === "mensch" ? sitzKlasse(z.ownerId) : "";
          const ich = z.teamId === a.mein?.teamId;
          const nr = rundePick(z, a.anzeigeVersatz);
          if (z.art === "mensch" && !z.automatisch) {
            const vorgemerkt = ich && k.wahl ? spielerName(k, k.wahl) : null;
            return (
              <div key={`${z.teamId}-${i}`} className={`nx ${ich ? "ich" : sk}`}>
                <span className="nr t">{nr}</span>
                <span className="lg"><TeamLink id={z.teamId} als="span" className="durch-link"><Wappen url={k.wappen(z.teamId)} kuerzel={k.teamKuerzel(z.teamId)} /></TeamLink></span>
                <span className="tx">
                  <b>{ich ? "Du" : sitzName(z.ownerId)} · <TeamLink id={z.teamId} als="span">{k.teamName(z.teamId)}</TeamLink></b>
                  <small>{ich ? (vorgemerkt ? <>{k.wahlIstVorschlag ? "Vorschlag" : "ausgewählt"}: <u>{vorgemerkt}</u></> : "noch nichts ausgewählt") : "pickt selbst · der Draft wartet"}</small>
                </span>
                <span className="tag">Mensch</span>
              </div>
            );
          }
          const top = z.top3 ?? [];
          return (
            <button type="button" key={`${z.teamId}-${i}`} className={`nx${k.schau === z.teamId ? " an" : ""}`} onClick={() => k.setSchau(k.schau === z.teamId ? null : z.teamId)}>
              <span className="nr t">{nr}</span>
              <span className="lg"><Wappen url={k.wappen(z.teamId)} kuerzel={k.teamKuerzel(z.teamId)} /></span>
              <span className="tx">
                <b>{k.teamName(z.teamId)}</b>
                <small>
                  {z.absicht === "aufhoeren"
                    ? "hört auf"
                    : top.length === 0 && a.vorschauOffen
                    ? "Top 3 folgen …"
                    : top.map((id, j) => {
                        const wunsch = k.wunsch.has(id) || k.wahl === id;
                        return (
                          <span key={id}>
                            {j ? " · " : ""}
                            {j + 1}. {wunsch ? <u>★ {spielerName(k, id)}</u> : spielerName(k, id)}
                          </span>
                        );
                      })}
                </small>
              </span>
              <span className="pp">
                {top.map((id) => {
                  const bild = k.portrait(id);
                  const gewaehlt = k.wahl === id;
                  // eslint-disable-next-line @next/next/no-img-element
                  return bild ? <img key={id} className={`${k.wunsch.has(id) || gewaehlt ? "k" : ""}${gewaehlt ? " an" : ""}`} src={bild} title={`${spielerName(k, id)} · ${gewaehlt ? (k.wahlIstVorschlag ? "Vorschlag" : "ausgewählt") : "Klick wählt aus"}`} alt="" data-testid="draft-danach-portrait" data-player-id={id} onClick={(e) => { e.stopPropagation(); k.klick(id); }} /> : null;
                })}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Live-Ticker
// ---------------------------------------------------------------------------------------------------------------------

export function LiveTicker({ k, zeig }: { k: DraftKontext; zeig: DraftZeig | null }) {
  const picks = picksMitSonder(k.ansicht).slice(-7).reverse();
  return (
    <div className="ltick" id="l-tick" data-testid="draft-ticker">
      <span className="lab">Live-Ticker</span>
      {picks.map((e, i) => {
        const t = k.ansicht.teams.find((x) => x.teamId === e.teamId);
        const sk = t?.art === "mensch" ? sitzKlasse(t.ownerId) : "";
        return (
          <span key={e.nr} className={`tc ${sk}${i === 0 && zeig ? " neu" : ""}`}>
            <span className="nr t">{rundePick(e, k.ansicht.anzeigeVersatz)}</span>
            <TeamLink id={e.teamId} als="span" className="durch-link"><Wappen url={k.wappen(e.teamId)} kuerzel={k.teamKuerzel(e.teamId)} /></TeamLink>
            <b className="drf-pl" role="link" title="Vergeben · Klick öffnet das Profil" onClick={() => { if (e.playerId) k.profil(e.playerId); }}>{e.playerId ? spielerName(k, e.playerId) : "—"}</b>
            <small>{k.teamKuerzel(e.teamId)}</small>
            {e.quelle === "sonderregel" ? <small title={MASKOTTCHEN_ERKLAERUNG}>Maskottchen von Project Suicide</small> : null}
            {e.top3 && e.playerId && e.top3.indexOf(e.playerId) > 0 ? <small title="Die KI wählt unter ihren Top 3 (gewichtet nach Bewertungsabstand)">nahm Platz {e.top3.indexOf(e.playerId) + 1}</small> : null}
            <em className="t">{de(e.abloese ?? 0)}</em>
          </span>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Draft-Brett
// ---------------------------------------------------------------------------------------------------------------------

/** Sortierbarer Spaltenkopf der Pick-Liste: Klick sortiert, nochmal klicken dreht die Richtung. */
function PickKopf({ k, re, children }: { k: { aktiv: boolean; pfeil: string; ariaSort: "ascending" | "descending" | "none"; onKlick: () => void }; re?: boolean; children: string }) {
  return (
    <span
      className={`${re ? "re " : ""}${k.aktiv ? "so" : ""}`.trim() || undefined}
      style={{ cursor: "pointer" }}
      role="button"
      tabIndex={0}
      aria-sort={k.ariaSort}
      title="Klick sortiert · nochmal klicken dreht die Richtung"
      onClick={k.onKlick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          k.onKlick();
        }
      }}
    >
      {children}
      {k.pfeil}
    </span>
  );
}

type SortKey = "alter" | "potenzial" | "eignung" | "note" | "abloese" | "guenstig" | "gefragt" | "fit" | "name" | "gehalt" | "marketability" | MarktAchse;

/** Spalten des Draft-Bretts (Breiten in u); per Ziehen anpassbar und je Benutzer gespeichert, getrennt vom Transfermarkt. */
export const DRAFT_SPALTEN: SpaltenDef[] = [
  { id: "stern", standard: 1.3, min: 1.3, max: 1.3, fest: true },
  { id: "por", standard: 2.3, min: 1.6, max: 9 },
  { id: "nm", standard: 7, min: 5, max: 24, flex: true },
  // Alter vor der Eignung (Chris, 24.12.: „jetzt wo das so wichtig ist“).
  { id: "alt", standard: 2.2, min: 2, max: 6 },
  { id: "eg", standard: 8.6, min: 5, max: 14 },
  // Potenzial gleich neben der Eignung (Chris, 24.12.).
  { id: "pot", standard: 4.4, min: 3.6, max: 10 },
  { id: "ax", standard: 9, min: 7, max: 18 },
  { id: "fit", standard: 3.6, min: 3, max: 8 },
  { id: "mk", standard: 3.8, min: 3, max: 8 },
  { id: "abl", standard: 4.4, min: 3, max: 9 },
  { id: "geh", standard: 4.4, min: 3, max: 9 },
  { id: "gef", standard: 3.3, min: 2.6, max: 8 },
  // „Verstärkt“: in wie vielen Disziplinen dein Team mit ihm besser stünde (24.12.). Die Zeilen tragen keine Knöpfe mehr.
  { id: "vs", standard: 4.8, min: 3.6, max: 9 },
];
/**
 * Mit Scout-Kraft steht hinter der Eignung die Scout-Note. Eignung, Fit und Mkt geben dafür Breite ab, sonst schneidet das Brett
 * bei 1920 die Namen ab und läuft quer. Spielstände ohne Scout-Kraft behalten `DRAFT_SPALTEN`.
 */
const DRAFT_ENGER: Record<string, number> = { eg: 6.4, pot: 3.8, fit: 3.2, mk: 3.2 };
export const DRAFT_SPALTEN_MIT_NOTE: SpaltenDef[] = DRAFT_SPALTEN.flatMap((d) => {
  const eng = { ...d, standard: DRAFT_ENGER[d.id] ?? d.standard };
  return d.id === "pot" ? [eng, { id: "note", standard: 2.8, min: 2.6, max: 6 }] : [eng];
});

function vorschauDaten(it: DraftZeile["item"], sicht: DraftZeile["sicht"], bild: string | null, schwellen: DraftKontext["stufenSchwellen"]): VorschauDaten {
  return {
    bild,
    name: it.name,
    klasse: it.className,
    rasse: it.race,
    achsen: MARKT_ACHSEN.map((x) => {
      const s = sicht.achsen[x];
      return { label: ACHSEN_LABEL[x], anzeige: s.anzeige, exakt: s.exakt, stufe: s.exakt ? stufenKlasseFuer(s.summe, x, schwellen) : "" };
    }),
  };
}

/**
 * „Negativer Fit ausgeblendet“ ist der Standard des Bretts, gilt aber nicht für die Merkliste: wer jemanden selbst auswählt,
 * findet ihn dort wieder (Chris 23.12.; sonst sagte der Knopf in der Mappe 6 Favoriten und das Brett zeigte 5).
 */
export function brettFitPasst(item: Parameters<typeof istFitSichtbar>[0], nurWunsch: boolean, negativeZeigen: boolean): boolean {
  return nurWunsch || istFitSichtbar(item, negativeZeigen);
}

/** Potenzial-Zahl bzw. -Spanne in unseren Stufenfarben (Farbe nach der Mitte), verdeckt wie die Eignung umrandet. */
function PotenzialZahl({ z, schwellen }: { z: DraftZeile; schwellen: DraftKontext["stufenSchwellen"] }) {
  const p = z.potenzial;
  if (!p) return <b className="t nb">?</b>;
  return <b className={`t${p.exakt ? "" : " nb sf-kante"} ${stufenKlasseFuer(potenzialMitte(p), POTENZIAL_SPALTE, schwellen)}`}>{anzeigeText(p)}</b>;
}

function ScoutNoteZelle({ eintrag }: { eintrag: DraftScoutNote | undefined }) {
  const note = eintrag?.note;
  return (
    <span className="sn" data-testid="draft-scout-note">
      <span className={`dsn n${note?.stufe ?? 0}${note ? ` wk-${scoutNoteFarbe(note.stufe)}` : ""}`} title={note ? scoutNoteHinweis(note) : "Zu wenig gesehen für eine Note."}>{note?.text ?? "?"}</span>
    </span>
  );
}

// „Verstärkt“ je Spieler nur einmal je Kaderstand rechnen.
const STAERKT = new WeakMap<object, Map<string, number>>();
function verstaerktIn(vorbereitung: NonNullable<DraftKontext["vorbereitung"]>, z: DraftZeile): number {
  let je = STAERKT.get(vorbereitung);
  if (!je) STAERKT.set(vorbereitung, (je = new Map()));
  let n = je.get(z.item.playerId);
  if (n == null) {
    n = hebtInDisziplinen(DISZIPLINEN.map((d) => wirkungMitKandidat(vorbereitung, d, kandidatSpanne(z.sicht, d))));
    je.set(z.item.playerId, n);
  }
  return n;
}

export type DraftBrettReiter = "frei" | "wunsch" | "picks";

export function DraftBrett({
  k,
  aktionen,
  tastenAktiv = true,
  onVorauswahl,
  listenRef,
  tab,
}: {
  k: DraftKontext;
  aktionen: DraftAktionen;
  tastenAktiv?: boolean;
  /** 24.12.: es steht immer ein Spieler rechts, nie „Spieler wählen“. Bekommt die Wahl, die die Liste selbst trifft. */
  onVorauswahl?: (id: string) => void;
  /** Die noch freien Spieler in der Reihenfolge der Liste (für „Nächsten Spieler ansehen“). */
  listenRef?: MutableRefObject<string[]>;
  /** Welche Liste gezeigt wird; die Reiter dazu stehen oben in der Reiter-Zeile (Chris, 02.01.). */
  tab: DraftBrettReiter;
}) {
  const a = k.ansicht;
  const mein = a.mein;
  // Filter bleiben beim Reiterwechsel (Live / Pick-Tafel / Liga & Ränge) stehen (Chris 21.11.): `filter-gedaechtnis.ts`.
  // Seit 07.12. je Spielstand UND Manager-Team gespeichert (Mehrspieler), auch Reiter, Blatt und Sortierrichtung.
  const fk = (feld: string) => filterSchluessel("draft-brett", k.saveId, feld, mein?.teamId ?? null);
  const [suche, setSuche] = useGemerkterFilter(fk("suche"), "");
  const [sort, setSort] = useGemerkterFilter<SortKey>(fk("sort"), "eignung");
  // OVR statt Disziplin (Chris 19.12.): „auto“ = OVR, solange andere picken (man sucht dann nicht gezielt), die gewählte Disziplin,
  // sobald man selbst dran ist; ein Klick auf OVR oder eine Disziplin legt es fest.
  const [eignungWahl, setEignungWahl] = useGemerkterFilter<"auto" | "ovr" | "disz">(fk("eignungWahl"), "auto");
  // Name und Gehalt: zweiter Klick dreht die Richtung (Name zuerst A–Z, Gehalt zuerst teuer, dann günstig = besser).
  const [sortUm, setSortUm] = useGemerkterFilter(fk("sortUm"), false);
  const klickSort2 = (key: "name" | "gehalt" | "alter") => {
    if (sort === key) setSortUm((u) => !u);
    else {
      setSort(key);
      setSortUm(false);
    }
    setBlatt(0);
  };
  const [nurLeistbar, setNurLeistbar] = useGemerkterFilter(fk("leistbar"), true);
  const [filterOffen, setFilterOffen] = useState(false);
  const [grenze, setGrenze] = useState(ZEILEN_JE_SCHUB);
  const [nurWunsch, setNurWunsch] = useGemerkterFilter(fk("wunsch"), false);
  const [nurScouting, setNurScouting] = useGemerkterFilter(fk("scouting"), false);
  const [nurBekannteGemerkt, setNurBekannte] = useGemerkterFilter(fk("bekannte"), false);
  // Ohne Beziehungsstand gibt es den Filter nicht; ein gemerkter Haken darf das Brett dann nicht leeren.
  const nurBekannte = nurBekannteGemerkt && k.bekannte != null;
  const bekanntAnzahl = useMemo(() => (k.bekannte ? k.zeilen.filter((z) => k.bekannte!.has(z.item.playerId)).length : 0), [k.zeilen, k.bekannte]);
  // Team-Fit: dieselbe Marktregel wie im Transfermarkt (`istFitSichtbar`): negativer Fit ausgeblendet, Mercenaries bleiben.
  const [fitNegativ, setFitNegativ] = useGemerkterFilter(fk("fitNegativ"), false);
  // Fit-Schwelle „Fit > X“ (Chris 21.11.): kombinierbar mit dem Schalter; `FIT_AUS` (-1) = aus.
  const [fitMin, setFitMin] = useGemerkterFilter<number>(fk("fitMin"), FIT_AUS);
  const [achsenMin, setAchsenMin] = useGemerkterFilter<Partial<Record<MarktAchse, number>>>(fk("achsenMin"), {});
  // „Weitere Filter“ (Kartenfarbe, Marktwert, Gehalt/Saison, Value, Mindestnote je Attribut): dieselbe Komponente und Logik wie im
  // Transfermarkt (#1647, `transfermarkt-weitere-filter.ts`), hier nicht nachgebaut.
  const [weitere, setWeitere] = useGemerkterFilter<WeitereFilter>(fk("weitere"), LEERE_FILTER);
  const [weitereOffen, setWeitereOffen] = useState(false);
  const aktiveWeitere = zaehleAktiveFilter(weitere);
  const fitAusgeblendet = useMemo(() => zaehleFitAusgeblendet(k.zeilen.map((z) => z.item)), [k.zeilen]);
  const [blatt, setBlatt] = useGemerkterFilter<number>(fk("blatt"), 0);
  const mitNote = k.scoutNoten != null;
  const spaltenDefs = mitNote ? DRAFT_SPALTEN_MIT_NOTE : DRAFT_SPALTEN;
  const spalten = useSpaltenLayout("draft-brett", spaltenDefs);
  const vorschau = usePortraetVorschau();
  const griff = (id: string) => <SpaltenGriff layout={spalten} def={spaltenDefs.find((d) => d.id === id)!} />;
  const dran = Boolean(mein?.darfPicken);
  const ovrAn = eignungWahl === "ovr";
  const eignungVon = (z: DraftZeile) => (ovrAn ? ovrAusSicht(z.sicht) : z.sicht.disziplinen[k.disziplin]);
  const sperreVon = (z: DraftZeile) => (mein ? draftSperre(mein, z.item.marketValue ?? 0, z.gehaltEcht, k.verhandlung) : null);

  // GERADE GEZOGEN (24.12.): solange die anderen picken, bleiben ihre Spieler seit deinem letzten Pick durchgestrichen stehen,
  // die Liste springt nicht. Bist du wieder dran, fallen sie heraus.
  const geradeWeg = useMemo(() => {
    const weg = new Map<string, string>();
    if (dran || !mein) return weg;
    const picks = a.verlauf.filter((e) => e.art === "pick" && e.playerId);
    let seit = 0;
    picks.forEach((e, i) => {
      if (e.teamId === mein.teamId) seit = i;
    });
    for (const e of picks.slice(seit)) if (e.teamId !== mein.teamId) weg.set(e.playerId!, e.teamId);
    return weg;
  }, [a.verlauf, dran, mein]);

  // Preisfarben (Chris, 02.01.): nur aus dem GEZEIGTEN Wert (bei Spanne der untere Rand), günstig = blau.
  const abloesePool = useMemo(() => preisPool(k.zeilen.map((z) => mwSortWert(z.item.marketValue, z.item.marktwertSpanne))), [k.zeilen]);
  const gehaltPool = useMemo(() => preisPool(k.zeilen.map((z) => gezeigterGehaltWert(z.item.salary, z.item.gehaltSpanne))), [k.zeilen]);

  const gefiltert = useMemo(() => {
    const s = suche.trim().toLowerCase();
    const dazu = [...geradeWeg.keys()].flatMap((id) => k.zeilenById.get(id) ?? []);
    const liste = [...k.zeilen, ...dazu].filter((z) => {
      if (s && !z.item.name.toLowerCase().includes(s) && !z.item.className.toLowerCase().includes(s)) return false;
      if (nurLeistbar && mein && draftSperre(mein, z.item.marketValue ?? 0, z.gehaltEcht, k.verhandlung)) return false;
      if (nurWunsch && !k.wunsch.has(z.item.playerId)) return false;
      if (nurScouting && z.sicht.stufe < 1) return false;
      if (nurBekannte && !k.bekannte?.has(z.item.playerId)) return false;
      // Wie die Merkliste zeigt „kennt jemanden“ auch Spieler mit negativem Fit, sonst passt die Zahl am Knopf nicht zur Liste.
      if (!brettFitPasst(z.item, nurWunsch || nurBekannte, fitNegativ)) return false;
      if (!erfuelltFitSchwelle(z.item, fitMin)) return false;
      for (const [x, min] of Object.entries(achsenMin) as [MarktAchse, number][]) {
        if (!erfuelltAchsenMinimum(z.sicht, x, min)) return false;
      }
      if (aktiveWeitere > 0 && !erfuelltFilter(z.item, z.sicht, weitere, k.alterVon?.(z.item.playerId) ?? null)) return false;
      return true;
    });
    const schluessel = (z: DraftZeile): number | null => {
      switch (sort) {
        // Nur die Jahre: die stehen immer da, die Abbau-Phase Fremder verraten sie nicht.
        case "alter":
          return k.alterVon?.(z.item.playerId) ?? null;
        case "potenzial":
          return potenzialMitte(z.potenzial);
        case "eignung":
          return eignungVon(z)?.schaetzung ?? null;
        case "note":
          return k.scoutNoten?.get(z.item.playerId)?.note?.punkte ?? null;
        // MARKTWERT-NEBEL (Chris 21.12.): bei einer Spanne sortiert nur der untere Rand, nie der wahre Preis.
        case "abloese":
          return mwSortWert(z.item.marketValue, z.item.marktwertSpanne) ?? 0;
        case "guenstig":
          return mwSortWert(z.item.marketValue, z.item.marktwertSpanne) ?? 0;
        case "gefragt":
          return (a.gefragt[z.item.playerId] ?? 0) * 1000 + (mwSortWert(z.item.marketValue, z.item.marktwertSpanne) ?? 0);
        case "fit":
          return fitSortWert(z.item);
        case "name":
          return 0; // alphabetisch, siehe unten
        case "gehalt":
          return z.item.salary ?? 0;
        case "marketability":
          return z.item.marketability?.schluessel ?? null;
        case "pow":
        case "spe":
        case "men":
        case "soc":
          return z.sicht.achsen[sort].summe ?? z.sicht.achsen[sort].sortWert;
      }
    };
    if (sort === "name") {
      const alpha = [...liste].sort((x, y) => x.item.name.localeCompare(y.item.name, "de"));
      return sortUm ? alpha.reverse() : alpha;
    }
    if (sort === "gehalt") return sortiereNachSicht(liste, schluessel, sortUm ? 1 : -1);
    if (sort === "alter") return sortiereNachSicht(liste, schluessel, sortUm ? -1 : 1);
    return sortiereNachSicht(liste, schluessel, sort === "guenstig" ? 1 : -1);
  }, [geradeWeg, k.zeilenById, sortUm, ovrAn, k.zeilen, k.verhandlung, k.wunsch, k.scoutNoten, k.disziplin, suche, nurLeistbar, nurWunsch, nurScouting, nurBekannte, k.bekannte, fitNegativ, fitMin, achsenMin, weitere, aktiveWeitere, sort, mein, a.gefragt]);

  const vergeben = useMemo(() => new Set(picksMitSonder({ sonderPick: a.sonderPick, verlauf: a.verlauf }).map((e) => e.playerId)), [a.sonderPick, a.verlauf]);
  // Favoriten, die ein anderes Team gezogen hat (23.12.): sie fallen aus dem Brett und verschwanden sonst ohne Hinweis.
  const favoritenWeg = useMemo(
    () =>
      picksMitSonder({ sonderPick: a.sonderPick, verlauf: a.verlauf })
        .filter((e) => e.playerId && e.teamId !== mein?.teamId && k.wunsch.has(e.playerId))
        .reverse(),
    [a.sonderPick, a.verlauf, mein?.teamId, k.wunsch],
  );
  const wegSuche = suche.trim().toLowerCase();
  const wegListe = !nurWunsch
    ? []
    : favoritenWeg.filter((e) => !wegSuche || `${spielerName(k, e.playerId!)} ${kartenInfo(k, e.playerId!)?.className ?? ""}`.toLowerCase().includes(wegSuche));
  const freieIds = useMemo(() => gefiltert.map((z) => z.item.playerId).filter((id) => !geradeWeg.has(id)), [gefiltert, geradeWeg]);
  useEffect(() => {
    if (listenRef) listenRef.current = freieIds;
  }, [freieIds, listenRef]);
  // Die Auswahl steht immer in den gerechneten Zeilen, sonst zeigt die Liste sie nicht.
  const wahlPlatz = k.wahl ? gefiltert.findIndex((z) => z.item.playerId === k.wahl) : -1;
  const sichtbar = gefiltert.slice(0, Math.max(grenze, wahlPlatz + 10));
  const sichtbarWeg = sichtbar.length >= gefiltert.length ? wegListe : [];

  // VORAUSWAHL (24.12.): Merkliste zuerst, sonst der Vorschlag deines GM, sonst oben. Zieht jemand deinen Spieler, rückt der
  // nächste an dieselbe Stelle nach.
  const platzRef = useRef(0);
  const wahlFrei = Boolean(k.wahl && k.zeilenById.has(k.wahl) && !vergeben.has(k.wahl));
  /** Ein schon Vergebener, den du selbst angeklickt hast: er bleibt rechts stehen, statt dass die Vorauswahl ihn ersetzt. */
  const angesehenRef = useRef<string | null>(null);
  useEffect(() => {
    if (k.wahl && k.wahl === angesehenRef.current) return;
    if (wahlFrei) {
      if (wahlPlatz >= 0) platzRef.current = freieIds.indexOf(k.wahl!);
      return;
    }
    if (!onVorauswahl || tab !== "frei" || freieIds.length === 0) return;
    const gemerkt = freieIds.find((id) => k.wunsch.has(id));
    const vorschlag = mein?.vorschlag.find((id) => freieIds.includes(id));
    // Nach deinem eigenen Pick beginnt die Suche wieder oben, nach einem fremden an derselben Stelle.
    const selbst = a.verlauf.some((e) => e.art === "pick" && e.playerId === k.wahl && e.teamId === mein?.teamId);
    const neu = k.wahl && !selbst ? (gemerkt ?? freieIds[Math.min(Math.max(0, platzRef.current), freieIds.length - 1)]) : (gemerkt ?? vorschlag ?? freieIds[0]);
    if (neu && !k.feedBusy) onVorauswahl(neu);
  }, [wahlFrei, wahlPlatz, freieIds, tab, k.wahl, k.wunsch, k.feedBusy, mein?.vorschlag, mein?.teamId, a.verlauf, onVorauswahl]);

  // Die Liste springt nicht: die ausgewählte Zeile bleibt an ihrer Stelle, wenn sich darüber etwas ändert.
  const rollenRef = useRef<HTMLDivElement | null>(null);
  const ankerRef = useRef<{ id: string; abstand: number } | null>(null);
  const zeileVon = (id: string) => rollenRef.current?.querySelector<HTMLElement>(`[data-player-id="${CSS.escape(id)}"]`) ?? null;
  const merkeAnker = () => {
    const el = rollenRef.current;
    const zeile = k.wahl ? zeileVon(k.wahl) : null;
    ankerRef.current = el && zeile ? { id: k.wahl!, abstand: zeile.offsetTop - el.scrollTop } : null;
  };
  const listenStand = sichtbar.map((z) => z.item.playerId).join("|");
  useLayoutEffect(() => {
    const anker = ankerRef.current;
    const el = rollenRef.current;
    const zeile = anker && anker.id === k.wahl ? zeileVon(anker.id) : null;
    if (el && anker && zeile && anker.abstand >= 0 && anker.abstand < el.clientHeight) el.scrollTop = zeile.offsetTop - anker.abstand;
    merkeAnker();
  }, [listenStand, k.wahl]); // eslint-disable-line react-hooks/exhaustive-deps
  // Eine neue Auswahl, die außerhalb liegt (Merkliste weiter unten, „Nächsten Spieler ansehen“), wird in Sicht geholt.
  useEffect(() => {
    const el = rollenRef.current;
    const zeile = k.wahl ? zeileVon(k.wahl) : null;
    if (!el || !zeile) return;
    const oben = zeile.offsetTop - zeile.offsetHeight;
    if (oben < el.scrollTop || zeile.offsetTop + zeile.offsetHeight > el.scrollTop + el.clientHeight) el.scrollTop = Math.max(0, zeile.offsetTop - el.clientHeight / 2);
    merkeAnker();
  }, [k.wahl]); // eslint-disable-line react-hooks/exhaustive-deps
  const beimRollen = () => {
    merkeAnker();
    const el = rollenRef.current;
    if (el && el.scrollTop + el.clientHeight > el.scrollHeight - 200 && grenze < gefiltert.length) setGrenze((n) => n + ZEILEN_JE_SCHUB);
  };
  const verstaerkt = (z: DraftZeile): number | null => (k.vorbereitung ? verstaerktIn(k.vorbereitung, z) : null);
  // SACKGASSE IM NACHZUG (24.12., Zwei-Spieler-Test): waren alle noch Bezahlbaren nur weggefiltert, hieß es „niemand bezahlbar“,
  // „Draft abschließen“ fehlte aber (es geht ja noch etwas) — der Spieler kam ohne Filtersuche nicht weiter.
  const versteckteLeistbare = useMemo(
    () => (sichtbar.length === 0 && mein ? k.zeilen.filter((z) => !draftSperre(mein, z.item.marketValue ?? 0, z.gehaltEcht, k.verhandlung) && !mein.abgesagt?.includes(z.item.playerId)).length : 0),
    [sichtbar.length, mein, k.zeilen, k.verhandlung],
  );
  const zeigeAlleBezahlbaren = () => {
    setSuche("");
    setNurLeistbar(true);
    setNurWunsch(false);
    setNurScouting(false);
    setNurBekannte(false);
    setFitNegativ(true);
    setFitMin(FIT_AUS);
    setAchsenMin({});
    setWeitere(LEERE_FILTER);
  };
  const ausgeblendetTeuer = useMemo(
    () => (nurLeistbar && mein ? k.zeilen.filter((z) => draftSperre(mein, z.item.marketValue ?? 0, z.gehaltEcht, k.verhandlung)).length : 0),
    [k.zeilen, k.verhandlung, mein, nurLeistbar],
  );
  // Tastatur (UX 19.11.): ↑/↓ bewegt die Auswahl in der Liste, Enter wählt aus. Die Leertaste ist der goldene Knopf oben.
  const sichtbareIds = useMemo(() => (tab === "frei" ? sichtbar.map((z) => z.item.playerId) : []), [tab, sichtbar]);
  useListenTasten({ ids: sichtbareIds, gewaehlt: k.wahl, waehle: k.setWahl, aktiv: tastenAktiv && tab === "frei" });

  const picksRoh = useMemo(() => picksMitSonder({ sonderPick: a.sonderPick, verlauf: a.verlauf }).reverse(), [a.verlauf, a.sonderPick]);
  // „Alle Picks“ ist sortierbar (Designregel 21.11.): Standard neueste zuerst, Köpfe sortieren, zweiter Klick dreht.
  // Ein gemachter Pick zeigt, was gebucht wurde; die Zahl im Brett kann seitdem mit den Kadern gewandert sein.
  const gehaltVon = (e: (typeof picksRoh)[number]) => {
    if (!e.playerId) return null;
    return e.gehalt ?? k.zeilenById.get(e.playerId)?.item.salary ?? kartenInfo(k, e.playerId)?.gehalt ?? null;
  };
  const { sortiert: picks, kopf: pickKopf } = useTabellenSortierung(
    picksRoh,
    {
      pick: { wert: (e) => e.pickNr, standard: "auf" },
      team: { wert: (e) => k.teamName(e.teamId), standard: "auf" },
      spieler: { wert: (e) => (e.playerId ? spielerName(k, e.playerId) : null), standard: "auf" },
      abloese: { wert: (e) => e.abloese ?? null },
      gehalt: { wert: (e) => gehaltVon(e) },
    },
    { key: "pick", richtung: "ab" },
  );
  const seitenPicks = Math.max(1, Math.ceil(picks.length / 14));
  const seiteP = Math.min(blatt, seitenPicks - 1);

  const nebelSchalter = (
    <span className={`schalter${k.nebelAus ? "" : " an"}`} title={mitSpannen(k) ? "Scouting-Nebel: Werte Fremder als Spanne, je besser gescoutet desto enger; voll gescoutet genau, Ablöse und Gehalt bleiben eine enge Spanne. Eine Einstellung des Spielstands." : "Scouting-Nebel: unbekannt 10er-Stufe, beobachtet 5er-Stufe, gescoutet exakt, die Ablöse Fremder ggf. als Spanne. Eine Einstellung des Spielstands."}>
      Scouting-Nebel<i />{k.nebelAus ? "aus" : "an"}
    </span>
  );
  // Wunschliste und Picks haben keine Filterzeile: dort trägt eine schmale Zeile nur den Nebel-Schalter.
  const kopf = <div className="pk"><span className="sp" />{nebelSchalter}</div>;

  if (tab === "wunsch" && mein?.art === "mensch") {
    return (
      <section className="pan db" id="l-brett" data-testid="draft-brett">
        {kopf}
        <DraftWunschliste k={k} aktionen={aktionen} />
      </section>
    );
  }

  if (tab === "picks") {
    const zeilen = picks.slice(seiteP * 14, seiteP * 14 + 14);
    return (
      <section className="pan db" id="l-brett" data-testid="draft-brett">
        {kopf}
        <div className="mt" style={{ ["--zeilen" as string]: 14 }}>
          <div className="mz pz kopf"><PickKopf k={pickKopf("pick")}>Pick</PickKopf><span /><PickKopf k={pickKopf("team")}>Team</PickKopf><span /><PickKopf k={pickKopf("spieler")}>Spieler</PickKopf><span style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", textAlign: "center" }}>{MARKT_ACHSEN.map((x) => <i key={x} style={{ fontStyle: "normal" }}>{ACHSEN_LABEL[x]}</i>)}</span><PickKopf k={pickKopf("abloese")} re>Ablöse</PickKopf><PickKopf k={pickKopf("gehalt")} re>Gehalt</PickKopf></div>
          {zeilen.map((e) => {
            const info = e.playerId ? kartenInfo(k, e.playerId) : null;
            const z = e.playerId ? k.zeilenById.get(e.playerId) : undefined;
            const bild = e.playerId ? (k.portrait(e.playerId) ?? info?.portraitUrl ?? null) : null;
            const gehalt = gehaltVon(e) ?? 0;
            return (
              <div key={e.nr} className={`mz pz${e.teamId === mein?.teamId ? " an" : ""}${e.playerId && k.wahl === e.playerId ? " gew" : ""}`} onClick={() => { if (e.playerId) k.klick(e.playerId); }} title="Vergeben · Klick wählt aus, der Name öffnet das Profil" aria-selected={Boolean(e.playerId && k.wahl === e.playerId)} data-testid="draft-pick-zeile">
                <b className="t" style={{ color: "var(--stumm)" }}>{rundePick(e, a.anzeigeVersatz)}</b>
                <span className="lg"><TeamLink id={e.teamId} als="span" className="durch-link"><Wappen url={k.wappen(e.teamId)} kuerzel={k.teamKuerzel(e.teamId)} /></TeamLink></span>
                <span className="nm"><b><TeamLink id={e.teamId} als="span">{k.teamName(e.teamId)}</TeamLink></b><small title={e.quelle === "sonderregel" ? MASKOTTCHEN_ERKLAERUNG : undefined}>{pickHerkunft(e)}</small></span>
                <NamenLink als="span" className="durch-link" onOpen={() => { if (e.playerId) k.nameKlick(e.playerId); }} titel="Spielerprofil öffnen"><OptimizedMediaImage className="por" src={bild} alt={e.playerId ? spielerName(k, e.playerId) : ""} loading="lazy" /></NamenLink>
                <span className="nm"><b className={e.playerId ? "drf-pl" : undefined} role={e.playerId ? "link" : undefined} title={e.playerId ? "Name öffnet das Profil" : undefined} onClick={(ev) => { if (!e.playerId) return; ev.stopPropagation(); k.nameKlick(e.playerId); }}>{e.playerId ? spielerName(k, e.playerId) : "—"}</b><small>{e.playerId ? <><KlassenFarbTag className={z?.item.className ?? info?.className} /> · {z?.item.race ?? info?.race ?? ""}</> : ""}</small></span>
                <span className="ax t">
                  {MARKT_ACHSEN.map((x) => {
                    // Erst die Karte des Picks (Stand jetzt), sonst das Brett: gebuchte Spieler stehen nach dem Neuladen nicht mehr im Feed.
                    const sicht = info?.achsen ? achseAusSpanne(x, info.achsen[x]) : z?.sicht.achsen[x];
                    if (!sicht) return <i key={x} className="nb">?</i>;
                    return <i key={x} className={`${sicht.exakt ? (sicht.sortWert != null && sicht.sortWert >= 4.5 ? "h" : sicht.sortWert != null && sicht.sortWert >= 3.5 ? "m" : "") : "nb sf-kante"} ${stufenKlasseFuer(sicht.summe, x, k.stufenSchwellen)}`} title={k.bereichTip}>{sicht.anzeige ?? "?"}</i>;
                  })}
                </span>
                <span className="re"><b className="t">{de(e.abloese ?? 0)}</b></span>
                <span className="re"><b className="t">{e.gehaltSpanne ? gehaltSpanneText(gehalt, e.gehaltSpanne) : de(gehalt)}</b><small style={{ display: "block", color: "var(--stumm)" }}>je Saison</small></span>
              </div>
            );
          })}
        </div>
        <div className="mfuss">
          <span className="sp" />
          <span className="blat"><button type="button" onClick={() => setBlatt(Math.max(0, seiteP - 1))}>‹</button> Blatt {seiteP + 1} / {seitenPicks} <button type="button" onClick={() => setBlatt(Math.min(seitenPicks - 1, seiteP + 1))}>›</button></span>
        </div>
      </section>
    );
  }

  const weitereFilterAktiv =
    [nurScouting, nurBekannte, fitNegativ, fitMin >= 0].filter(Boolean).length + Object.keys(achsenMin).length + aktiveWeitere;
  const sk = (key: SortKey, text: string, cls = "") => (
    <button type="button" className={`${cls}${sort === key ? " so" : ""}`} onClick={() => { setSort(key); setBlatt(0); }}>
      {text}{sort === key ? (key === "guenstig" ? " ▴" : " ▾") : ""}
    </button>
  );
  return (
    <section className="pan db" id="l-brett" data-testid="draft-brett">
      <div className="fl">
        <input value={suche} placeholder="Name oder Klasse ( / )" style={{ width: "calc(11 * var(--u))" }} onChange={(e) => { setSuche(e.target.value); setGrenze(ZEILEN_JE_SCHUB); }} data-testid="draft-suche" />
        <button type="button" className={`fc${nurLeistbar ? " an" : ""}`} aria-pressed={nurLeistbar} title="Nur Spieler, die du dir gerade leisten kannst." onClick={() => setNurLeistbar(!nurLeistbar)} data-testid="draft-leistbar">
          Leistbar{ausgeblendetTeuer > 0 ? ` · ${ausgeblendetTeuer} ausgeblendet` : ""}
        </button>
        <button type="button" className={`fc${nurWunsch ? " an" : ""}`} onClick={() => setNurWunsch(!nurWunsch)} data-testid="draft-merkliste">★ Merkliste · {[...k.wunsch].filter((id) => !vergeben.has(id)).length}{favoritenWeg.length > 0 ? <b className="wegzahl">{favoritenWeg.length} weg</b> : null}</button>
        <button type="button" className={`fc${filterOffen || weitereFilterAktiv > 0 ? " an" : ""}`} aria-expanded={filterOffen} onClick={() => setFilterOffen((v) => !v)} data-testid="draft-filter-mehr">
          Filter{weitereFilterAktiv > 0 ? ` · ${weitereFilterAktiv}` : ""} {filterOffen ? "▾" : "▸"}
        </button>
        <span className="sp" />
        <button type="button" className={`fc${spalten.angepasst ? " an" : ""}`} onClick={spalten.zuruecksetzen} title="Spaltenbreiten und Porträtgröße auf Standard" data-testid="draft-spalten-zuruecksetzen">Spalten ↺</button>
        <button type="button" className="fc" onClick={() => { setSuche(""); setNurLeistbar(true); setNurWunsch(false); setNurScouting(false); setNurBekannte(false); setFitNegativ(false); setFitMin(FIT_AUS); setAchsenMin({}); setWeitere(LEERE_FILTER); }} data-testid="draft-filter-zuruecksetzen" title="Alle Filter zurücksetzen">Filter ↺</button>
        {nebelSchalter}
      </div>
      {filterOffen ? (
      <div className="fl">
        <button type="button" className={`fc${nurScouting ? " an" : ""}`} onClick={() => { setNurScouting(!nurScouting); setBlatt(0); }}>mit Scouting</button>
        {k.bekannte ? (
          <button type="button" className={`fc${nurBekannte ? " an" : ""}`} aria-pressed={nurBekannte} onClick={() => { setNurBekannte(!nurBekannte); setBlatt(0); }} title="Nur Spieler, die jemanden aus deinem Kader kennen (Freund oder Feind)." data-testid="draft-filter-bekannte">
            {BEKANNT_FILTER_TEXT} · {bekanntAnzahl}
          </button>
        ) : null}
        <button type="button" className={`fc${fitNegativ ? " an" : ""}`} onClick={() => { setFitNegativ((v) => !v); setBlatt(0); }} aria-pressed={fitNegativ} title="Standard: nur Spieler mit passendem Team-Fit (0 oder besser) und Mercenaries. Der Schalter blendet auch die mit negativem Fit ein." data-testid="draft-fit-negativ">
          Negativer Fit {fitNegativ ? "eingeblendet" : "ausgeblendet"}{!fitNegativ && fitAusgeblendet > 0 ? ` · ${fitAusgeblendet}` : ""}
        </button>
        <button type="button" className={`fc${fitMin >= 0 ? " an" : ""}`} onClick={() => { setFitMin((v) => naechsteFitSchwelle(v)); setBlatt(0); }} title="Klick: Fit größer als 0, 5, 10, 15, 20, dann aus. Mercenaries bleiben als Ausnahme sichtbar." data-testid="draft-fit-min">
          Fit{fitMin >= 0 ? ` > ${fitMin}` : " > X"}
        </button>
        <span className="gk" title="Klick auf eine Achse: Mindestwert für diese Achse festlegen.">Mindestwert je Achse</span>
        {MARKT_ACHSEN.map((x) => {
          const min = achsenMin[x];
          return (
            <button
              type="button"
              key={x}
              className={`fc${min != null ? " an" : ""}`}
              title="Klick: mindestens 58, 64, 70, 76, 82 Punkte, dann aus."
              data-testid={`draft-achse-${x}`}
              onClick={() => {
                setAchsenMin((alt) => {
                  const neu = { ...alt };
                  const next = naechsteMindestNote(neu[x]);
                  if (next == null) delete neu[x];
                  else neu[x] = next;
                  return neu;
                });
                setBlatt(0);
              }}
            >
              {ACHSEN_LABEL[x]}{min != null ? ` ≥ ${mindestAchsenZahlLabel(min)}` : ""}
            </button>
          );
        })}
        <button type="button" className={`fc${weitereOffen || aktiveWeitere > 0 ? " an" : ""}`} onClick={() => setWeitereOffen((v) => !v)} aria-expanded={weitereOffen} data-testid="draft-weitere-filter">
          Weitere Filter{aktiveWeitere > 0 ? ` · ${aktiveWeitere}` : ""} {weitereOffen ? "▾" : "▸"}
        </button>
      </div>
      ) : null}
      {filterOffen && weitereOffen ? <WeitereFilterPanel filter={weitere} rassen={[...new Set(k.zeilen.map((z) => z.item.race).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de"))} alsZahl={k.zeilen.some((z) => z.item.scoutSpannen != null)} onChange={(f) => { setWeitere(f); setBlatt(0); }} /> : null}
      <div className="fl">
        <span className="gk" style={{ marginLeft: 0 }}>Eignung in</span>
        <button type="button" className={`fc${ovrAn ? " an" : ""}`} style={{ marginRight: "calc(.55 * var(--u))" }} title="OVR = Gesamtstärke, Ø aller Eignungen (nach Scouting-Stufe). Für die Suche ohne bestimmte Disziplin." aria-pressed={ovrAn} onClick={() => { setEignungWahl("ovr"); setSort("eignung"); setBlatt(0); }} data-testid="draft-eignung-ovr">OVR</button>
        <span className="dk20">
          {ACHSEN_REIHENFOLGE.map((achse) => (
            <span key={achse} className="dg" data-achse={achse} style={{ display: "inline-flex", gap: "calc(.16 * var(--u))", marginRight: "calc(.55 * var(--u))", paddingLeft: "calc(.3 * var(--u))", borderLeft: `2px solid ${ACHSEN_FARBE_HEX[achse]}` }}>
              {DISZIPLIN_NACH_ACHSE[achse].map((d) => (
                <button type="button" key={d} className={!ovrAn && k.disziplin === d ? "an" : ""} style={!ovrAn && k.disziplin === d ? undefined : { borderColor: ACHSEN_FARBE_HEX[achse] }} title={`${officialDisciplineWeightLabels[d]} · ${ACHSEN_LABEL[achse]}`} onClick={() => { k.setDisziplin(d); setEignungWahl("disz"); setBlatt(0); }}>
                  {DISZIPLIN_KURZ[d] ?? d.slice(0, 3).toUpperCase()}
                </button>
              ))}
            </span>
          ))}
        </span>
      </div>
      <div ref={rollenRef} onScroll={beimRollen} className={`mt sl rollen${spalten.zeilenMin > 0 ? " pg" : ""}`} style={{ ["--spalten" as string]: spalten.vorlage, ["--minbreite" as string]: `calc(${spalten.minBreite} * var(--u))`, ["--zmin" as string]: spalten.zeilenMin > 0 ? `calc(${spalten.zeilenMin} * var(--u))` : "0px", ["--pw" as string]: spalten.breiten.por }} data-testid="draft-tabelle">
        <div className="mz kopf">
          <span />
          <span>{griff("por")}</span>
          <span><button type="button" className={sort === "name" ? "so" : ""} onClick={() => klickSort2("name")} title="Klick sortiert · nochmal klicken dreht die Richtung" data-testid="draft-kopf-name">Spieler{sort === "name" ? (sortUm ? " ▴" : " ▾") : ""}</button>{griff("nm")}</span>
          <span><button type="button" className={sort === "alter" ? "so" : ""} onClick={() => klickSort2("alter")} title="Alter in Jahren · Klick sortiert (jüngste zuerst), nochmal klicken dreht die Richtung" data-testid="draft-kopf-alter">Alter{sort === "alter" ? (sortUm ? " ▾" : " ▴") : ""}</button>{griff("alt")}</span>
          <span>{sk("eignung", `Eignung ${ovrAn ? "OVR" : (DISZIPLIN_KURZ[k.disziplin] ?? "")}`)}{griff("eg")}</span>
          <span title="Potenzial, dieselbe Zahl wie im Profil (Stärke-Skala, nicht die Skala des OVR) · Klick sortiert">{sk("potenzial", "Potenzial")}{griff("pot")}</span>
          {mitNote ? <span data-testid="draft-kopf-note" title="Scout-Note wie in der Scout-Mappe (1+ bis 6) · Klick sortiert, ungesehene stehen hinten">{sk("note", "Note")}{griff("note")}</span> : null}
          <span style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", textAlign: "center" }}>{MARKT_ACHSEN.map((x) => <i key={x} role="button" title="Achsen-Summe · Klick sortiert" className={sort === x ? "so" : ""} style={{ fontStyle: "normal", cursor: "pointer" }} onClick={() => { setSort(x); setBlatt(0); }} data-testid={`draft-kopf-${x}`}>{ACHSEN_LABEL[x]}{sort === x ? " ▾" : ""}</i>)}{griff("ax")}</span>
          <span>{sk("fit", "Fit")}{griff("fit")}</span>
          <span title={`Vermarktbarkeit für DEIN Team (Fanprofil) · ${mitSpannen(k) ? "Spanne nach Scouting, voll gescoutet genau" : "Stufe nach Scouting: 10er ungescoutet, 5er beobachtet, exakt gescoutet"} · dieselbe Rechnung wie im Transfermarkt`}>{sk("marketability", "Mkt")}{griff("mk")}</span>
          <span className="re">{sk(sort === "abloese" ? "guenstig" : "abloese", "Ablöse", "re")}{griff("abl")}</span>
          <span className="re" title="Jahresgehalt (je Saison) · Klick sortiert, nochmal klicken dreht die Richtung"><button type="button" className={`re${sort === "gehalt" ? " so" : ""}`} onClick={() => klickSort2("gehalt")} data-testid="draft-kopf-gehalt">Gehalt/Sais.{sort === "gehalt" ? (sortUm ? " ▴" : " ▾") : ""}</button>{griff("geh")}</span>
          <span>{sk("gefragt", "gefragt")}{griff("gef")}</span>
          <span title="In so vielen der 20 Disziplinen stünde dein Team mit ihm besser">Verstärkt{griff("vs")}</span>
        </div>
        {k.feedBusy && sichtbar.length === 0 ? <div className="drf-leerzeile">Draft-Brett wird geladen …</div> : null}
        {k.feedFehler ? <div className="drf-leerzeile w">{k.feedFehler}</div> : null}
        {sichtbar.map((z) => {
          const it = z.item;
          const wert = eignungVon(z);
          const sperre = sperreVon(z);
          const abgesagt = Boolean(mein?.abgesagt?.includes(it.playerId));
          const wegAn = geradeWeg.get(it.playerId) ?? null;
          const staerkt = verstaerkt(z);
          const sperrMarke = wegAn ? (
            <span className="tag w">weg · {k.teamKuerzel(wegAn)}</span>
          ) : abgesagt ? (
            <span className="tag w" title="Die Verhandlung ist geplatzt. Erst bei deinem nächsten Pick wieder ansprechbar.">abgesagt</span>
          ) : sperre === "gehalt" ? (
            <span className="tag w" title={it.gehaltSpanne ? `Das Gehalt übersteigt das freie Gehaltsbudget von ${betragC(mein?.freigabeGehalt)}` : `Gehalt ${betragC(z.item.salary ?? 0)} übersteigt das freie Gehaltsbudget von ${betragC(mein?.freigabeGehalt)}`}>Gehalt zu hoch</span>
          ) : sperre === "abloese" ? (
            <span className="tag w" title={mein?.abloeseGrenzeArt === "topf" ? `Ablöse übersteigt den freien Transfertopf von ${betragC(mein.transferFrei)}` : "sprengt die Kasse samt Reserve für die Pflichtplätze"}>zu teuer</span>
          ) : null;
          const g = a.gefragt[it.playerId] ?? 0;
          const bild = k.portrait(it.playerId);
          const wunsch = k.wunsch.has(it.playerId);
          const gewaehlt = k.wahl === it.playerId;
          const alter = k.alterVon?.(it.playerId) ?? null;
          return (
            <div key={it.playerId} className={`mz${gewaehlt ? " an" : ""}${wegAn ? " gerade-weg" : ""}${sperre ? " nicht-leistbar" : ""}`} onClick={() => k.klick(it.playerId)} title={gewaehlt ? `${k.wahlIstVorschlag ? "Vorschlag" : "Ausgewählt"} · der Name öffnet das Profil` : "Klick wählt aus"} aria-selected={gewaehlt} data-testid="draft-zeile" data-player-id={it.playerId}>
              <button type="button" className={`st${wunsch ? " an" : ""}`} title="Merkliste" aria-pressed={wunsch} onClick={(e) => { e.stopPropagation(); k.toggleWunsch(it); }}>{wunsch ? "★" : "☆"}</button>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {bild ? <NamenLink als="span" className="durch-link" onOpen={() => k.nameKlick(it.playerId)} titel="Spielerprofil öffnen"><img className="por" src={bild} alt="" loading="lazy" data-testid="draft-portrait" onMouseEnter={(e) => vorschau.zeige(e.currentTarget, vorschauDaten(it, z.sicht, bild, k.stufenSchwellen))} onMouseLeave={vorschau.verstecke} /></NamenLink> : <span className="por" />}
              <span className="nm">
                <b className="drf-pl" role="link" title="Name: wählt aus und öffnet das Profil" onClick={(e) => { e.stopPropagation(); k.nameKlick(it.playerId); }} data-testid="draft-profil-link">{it.name}</b>
                <small><span className={`scp ${scouteKlasse(z)}`}><i /><i /></span><KlassenFarbTag className={it.className} mitAchse={false} /> · {it.race}</small>
              </span>
              <BekanntZeichen ecke kandidatId={it.playerId} kandidatName={it.name} bekannte={k.bekannte?.get(it.playerId)} />
              <span className="alt" title={alter != null ? `${alter} Jahre alt` : "Alter noch nicht bekannt"} data-testid="draft-alter"><b className="t">{alter ?? "—"}</b></span>
              <span className="eg" title={wert ? (wert.exakt ? `${ovrAn ? "OVR" : "Eignung"} (gescoutet)` : `${ovrAn ? "OVR" : "Eignung"} als Stufe ${wert.text}`) : "unbekannt"}>
                <b className={`t${wert && !wert.exakt ? " nb sf-kante" : ""} ${stufenKlasseFuerSichtWert(wert, ovrAn ? OVR_SPALTE : spalteDisziplin(k.disziplin), k.stufenSchwellen)}`}>{wert ? wert.text : "?"}</b>
                <span className="bal">{wert && wert.von != null && wert.bis != null && !wert.exakt ? <u style={{ left: `${wert.von}%`, width: `${wert.bis - wert.von + 1}%` }} /> : <i style={{ width: `${wert?.schaetzung ?? 0}%` }} />}</span>
              </span>
              <span className="pot" title={z.potenzial ? (z.potenzial.exakt ? "Potenzial (gescoutet), Stärke-Skala wie im Profil" : "Potenzial als Spanne nach Scouting, Stärke-Skala wie im Profil") : "Potenzial unbekannt"} data-testid="draft-potenzial"><PotenzialZahl z={z} schwellen={k.stufenSchwellen} /></span>
              {mitNote ? <ScoutNoteZelle eintrag={k.scoutNoten?.get(it.playerId)} /> : null}
              <span className="ax t">
                {MARKT_ACHSEN.map((x) => {
                  const s = z.sicht.achsen[x];
                  return <i key={x} className={`${s.exakt ? (s.sortWert != null && s.sortWert >= 4.5 ? "h" : s.sortWert != null && s.sortWert >= 3.5 ? "m" : "") : "nb sf-kante"} ${stufenKlasseFuer(s.summe, x, k.stufenSchwellen)}`} title={[`${ACHSEN_LABEL[x]}-Summe`, k.bereichTip].filter(Boolean).join(" · ")}>{s.anzeige ?? "?"}</i>;
                })}
              </span>
              <FitZelle item={it} />
              <span className="re" title={it.marketability ? (it.marketability.exakt ? "Vermarktbarkeit für dein Team (gescoutet)" : `Vermarktbarkeit für dein Team: ${it.marketability.text}; Scouten schärft das Bild`) : "Marketing gilt in dieser Saison noch nicht"} data-testid="draft-marketability"><b className="t">{it.marketability ? it.marketability.text : "—"}</b></span>
              <span className={`re${sperre === "abloese" ? " nicht" : ""}`} title={mwVerschleiert(it.marktwertSpanne) ? "Marktwert verschleiert: je besser gescoutet, desto enger; der Preis des Picks wird genau erst beim Pick gebucht" : undefined}><b className={`t ${sperre === "abloese" ? "" : stufenKlasse(preisStufe(mwSortWert(it.marketValue, it.marktwertSpanne), abloesePool))}`}>{mwSpanneText(it.marketValue ?? 0, it.marktwertSpanne)}</b></span>
              <span className={`re${sperre === "gehalt" ? " nicht" : ""}`} title={it.gehaltSpanne ? "Gehalt als Spanne: genau steht es nach dem Pick fest" : undefined} data-testid="draft-gehalt"><b className={`t ${sperre === "gehalt" ? "" : stufenKlasse(preisStufe(gezeigterGehaltWert(it.salary, it.gehaltSpanne), gehaltPool))}`}>{it.gehaltSpanne ? gehaltSpanneText(it.salary, it.gehaltSpanne) : de(it.salary ?? 0)}</b></span>
              <span><span className={`gef g${Math.min(3, g)} t`}>{g ? `${g}×` : "–"}</span></span>
              <span className="vs">
                {sperrMarke ?? (
                  <>
                    {k.verhandlung ? (
                      <button type="button" className="vhd" disabled={!mein?.darfPicken} title={mein?.darfPicken ? "Vertragsfenster öffnen" : "Erst wenn du am Zug bist"} onClick={(e) => { e.stopPropagation(); k.verhandeln?.(it.playerId); }} data-testid="draft-zeile-verhandeln">Verhandeln</button>
                    ) : null}
                    {staerkt != null ? <span className="t vs-zahl"><b>{staerkt}</b> /{DISZIPLINEN.length}</span> : <span className="vs-zahl">—</span>}
                  </>
                )}
              </span>
            </div>
          );
        })}
        {sichtbarWeg.map((e) => {
          const id = e.playerId!;
          const info = kartenInfo(k, id);
          const bild = k.portrait(id);
          const name = spielerName(k, id);
          return (
            <div key={`weg-${id}`} className={`mz drf-weg${k.wahl === id ? " an" : ""}`} onClick={() => { angesehenRef.current = id; k.klick(id); }} title="Diesen Favoriten hat ein anderes Team gezogen · Klick wählt aus, der Name öffnet das Profil" aria-selected={k.wahl === id} data-testid="draft-weg-zeile" data-player-id={id}>
              <button type="button" className="st an" title="Von der Merkliste nehmen" aria-pressed onClick={(ev) => { ev.stopPropagation(); k.streicheWunsch(id); }}>★</button>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {bild ? <NamenLink als="span" className="durch-link" onOpen={() => k.nameKlick(id)} titel="Spielerprofil öffnen"><img className="por" src={bild} alt="" loading="lazy" /></NamenLink> : <span className="por" />}
              <span className="nm">
                <b className="drf-pl" role="link" title="Name öffnet das Profil" onClick={(ev) => { ev.stopPropagation(); k.nameKlick(id); }} data-testid="draft-profil-link">{name}</b>
                <small>{info?.className ? <KlassenFarbTag className={info.className} mitAchse={false} /> : null} · {info?.race}</small>
              </span>
              <span className="wegan">weg an <b><TeamLink id={e.teamId} als="span">{k.teamName(e.teamId)}</TeamLink></b> · {rundePick(e, a.anzeigeVersatz)}</span>
            </div>
          );
        })}
        {!k.feedBusy && !k.feedFehler && !k.feedNachladen && sichtbar.length === 0 && sichtbarWeg.length === 0 ? (
          <div className="drf-leerzeile">
            {versteckteLeistbare > 0 ? (
              <>
                Bezahlbar {versteckteLeistbare === 1 ? "ist noch 1 Spieler, deine Filter blenden ihn" : `sind noch ${versteckteLeistbare} Spieler, deine Filter blenden sie`} aus (zum Beispiel wegen negativem Team-Fit).{" "}
                <button type="button" className="fc" onClick={zeigeAlleBezahlbaren} data-testid="draft-bezahlbare-zeigen">Bezahlbare zeigen</button>
              </>
            ) : ausgeblendetTeuer > 0 ? (
              "Gerade ist hier niemand bezahlbar. Ein Klick auf „Leistbar“ zeigt alle."
            ) : (
              "Keine Spieler für diese Filter."
            )}
          </div>
        ) : null}
        {/* Erst 250, dann alle: ohne diese Zeile sähen die Favoriten aus der Mappe so lange aus, als fehlten sie. */}
        {!k.feedBusy && !k.feedFehler && k.feedNachladen && sichtbar.length < ZEILEN_JE_BLATT && (nurWunsch || sichtbar.length === 0) ? (
          <div className="drf-leerzeile" data-testid="draft-laedt-rest">Die restlichen Spieler werden noch geladen …</div>
        ) : null}
      </div>
      {vorschau.karte}
      <div className="mfuss">
        <span>
          {k.nebelAus ? (
            "Scouting-Nebel aus: alle Werte exakt"
          ) : (
            <>
              <span className="scp s0"><i /><i /></span> {mitSpannen(k) ? "wenig bekannt: breite Spanne" : "unbekannt 10er-Stufe"} · <span className="scp s1"><i /><i /></span> {mitSpannen(k) ? "beobachtet: engere Spanne" : "beobachtet 5er-Stufe"} · <span className="scp s2"><i /><i /></span> {mitSpannen(k) ? "gescoutet: genau, Ablöse und Gehalt eng" : "gescoutet exakt · Ablöse Fremder ggf. als Spanne"} ·{" "}
              <b style={{ color: "var(--nebel)" }}>im Nebel nach Stufe sortiert</b>
            </>
          )}
        </span>
        <span className="sp" />
        <span className="drf-tasten" title="↑ ↓ durch die Liste · Leertaste: der goldene Knopf oben · Enter: Profil · M: merken · V: vergleichen · ← →: Gehalt · 1 bis 5: Laufzeit · /: suchen">{gefiltert.length} Spieler · ⌨ Tasten</span>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Mein Draft
// ---------------------------------------------------------------------------------------------------------------------

export function MeinDraft({ k, aktionen, vertrag, onAuslassen, onFertig, onSkip, onAbbrechen }: { k: DraftKontext; aktionen: DraftAktionen; vertrag: DraftLaufzeitSicht; onAuslassen: () => void; onFertig: () => void; onSkip: () => void; onAbbrechen?: (() => void) | null }) {
  const a = k.ansicht;
  const mein = a.mein;
  if (!mein) {
    return (
      <div className="fb">
        <div className="hin">Dieses Team ist nicht im Draft. Du schaust zu.</div>
      </div>
    );
  }
  // Der ausgewählte Spieler rechnet in Kasse, Budget und Kader mit; sein Angebot selbst steht im Reiter „Spieler“.
  const z = k.wahl && !a.verlauf.some((e) => e.art === "pick" && e.playerId === k.wahl) ? k.zeilenById.get(k.wahl) : undefined;
  const bild = z ? k.portrait(z.item.playerId) : null;
  const preis = z?.item.marketValue ?? 0;
  // Gehalt der gewählten Länge: Zahl, Spanne und Sperre rechnen mit demselben Faktor wie die Buchung.
  const gehaltEcht = z ? z.gehaltEcht * vertrag.faktor : 0;
  const roheSpanne = z?.item.gehaltSpanne ?? null;
  const gehaltSpanne = roheSpanne ? { ...roheSpanne, von: roheSpanne.von * vertrag.faktor, bis: roheSpanne.bis * vertrag.faktor } : null;
  const meineEintraege = a.verlauf.filter((e) => e.art === "pick" && e.teamId === mein.teamId && e.playerId);
  const gepickt = meineEintraege.reduce((s, e) => s + (e.abloese ?? 0), 0);
  const disziplinNamen = officialDisciplineWeightLabels as Record<string, string>;
  // Mein Kader in der gewählten Disziplin: eigene Spieler exakt, der Ausgewählte (fremd) nach seiner Sicht (Nebel).
  const eigene: EigenerSpieler[] = k.meinKader.map((s) => ({ playerId: s.playerId, name: s.name, className: s.className, portraitUrl: k.portrait(s.playerId), wert: s.ratings?.[k.disziplin] ?? null, vertragText: s.vertragText }));
  const kandidatWert = z?.sicht.disziplinen[k.disziplin];
  const kandidat: KandidatEintrag | null =
    z && kandidatWert && kandidatWert.schaetzung != null
      ? { playerId: z.item.playerId, name: z.item.name, className: z.item.className, portraitUrl: bild, wert: kandidatWert.schaetzung, text: kandidatWert.text }
      : null;
  const wirkungen: RangWirkung[] = z && k.vorbereitung ? DISZIPLINEN.map((d) => wirkungMitKandidat(k.vorbereitung!, d, kandidatSpanne(z.sicht, d))) : [];
  // Verschleierter Preis: kein „frei nach Pick“, die Differenz nennte die genaue Zahl (sie steht erst beim Pick fest).
  const verschleiert = mwVerschleiert(z?.item.marktwertSpanne);
  const kasse = baueKasseDraft({ kasse: mein.kasse, ausgegeben: gepickt, reserve: mein.pflichtReserve, preis: z && !verschleiert ? preis : null, maxAbloese: mein.maxAbloese });
  const neu = z && !k.meinKader.some((s) => s.playerId === z.item.playerId) ? z : undefined;
  const gehaltsWunsch = mein.geld?.weicheGrenze ? mein.geld.empfohlen : null;
  return (
    <div className="fb" data-testid="draft-mein">
      {neu && vertrag.laufzeit != null ? (
        <NachPickZeile
          gehalt={{ topf: mein.gehaltTopf, budget: mein.budget, gehaltKandidat: gehaltEcht, kandidatSpanne: gehaltSpanne, gemeinsameKasse: mein.gemeinsameKasse ?? null, preisKandidat: preis, pflichtPick: mein.gehaltTopf.gedeckelt && mein.freigabeGehalt == null, wunsch: gehaltsWunsch, wunschGehalt: mein.geld?.gehalt ?? null }}
          transferFrei={mein.transferFrei}
          kasse={mein.kasse}
          preis={preis}
          ruecklage={mein.gemeinsameKasse?.ruecklage ?? 0}
          preisSpanne={mwVerschleiert(neu.item.marktwertSpanne) ? neu.item.marktwertSpanne : null}
        />
      ) : null}
      <NichtPicken mein={mein} minKader={a.regeln.minKader} onAuslassen={onAuslassen} onFertig={onFertig} onSkip={onSkip} onAbbrechen={onAbbrechen} nachzug={a.status === "nachzug" || mein.status === "nachzug"} />
      <AutoPickZeile mein={mein} minKader={a.regeln.minKader} imNachzug={a.status === "nachzug" || mein.status === "nachzug"} onSchalte={(an) => void aktionen.autoPick(an)} />
      <div className="kaderteil">
        {neu ? <WirkungAufKader wirkungen={wirkungen} namen={disziplinNamen} /> : null}
        <MeinKaderListe
          disziplinName={disziplinNamen[k.disziplin] ?? k.disziplin}
          eigene={eigene}
          kandidat={kandidat}
          kader={mein.kader}
          pflicht={a.regeln.minKader}
          wunsch={mein.kaderOpt ?? null}
          max={a.regeln.maxPicksJeTeam}
          entwicklungsPlaetze={a.entwicklungsPlaetze}
          onProfil={k.profil}
        />
        {k.laufzeitWahl && mein.art === "mensch" ? <VertragsEnden enden={k.meineVertragsEnden} neu={neu ? vertrag.laufzeit : null} ersteSaison={vertrag.angebot?.zeilen[0]?.endeSaison ?? k.saisonNummer} /> : null}
        <KartenfarbenLeiste klassen={k.meinKader.map((s) => s.className)} kandidatKlasse={neu ? neu.item.className : null} lage={k.kartenfarbenLage} />
      </div>
      <KasseBlock kasse={kasse} ruecklage={mein.gemeinsameKasse?.ruecklage ?? 0} hinweis="Reserve für Pflichtplätze eingerechnet" nachLabel="Pick" titelHinweis={mein.transferFrei == null ? "Der Draft prüft Kasse und Pflichtplätze; der Vorstand setzt keinen Deckel." : `Alles Geld auf dem Konto. Sobald du ${mein.pflichtKader} Spieler hast, begrenzt der Transfertopf darunter die Ablösen; bis dahin die Kasse samt Reserve.`} />
      <GehaltsBudgetBlock wunsch={gehaltsWunsch} wunschGehalt={mein.geld?.gehalt ?? null} gehaltPicks={mein.gehaltTopf.ausgegeben} topf={mein.gehaltTopf} nachDraft={mein.gehaltNachDraft ?? null} gehaltKandidat={neu ? gehaltEcht : null} kandidatSpanne={gehaltSpanne} budget={mein.budget} onUmschichten={k.umschichten} darfVerwalten={mein.art === "mensch"} pflichtPick={mein.gehaltTopf.gedeckelt && mein.freigabeGehalt == null} gemeinsameKasse={mein.gemeinsameKasse} preisKandidat={z?.item.marketValue ?? 0} gebundenBisSaison={vertrag.angebot?.zeilen.find((x) => x.laufzeit === vertrag.laufzeit)?.endeSaison ?? null} />
    </div>
  );
}
