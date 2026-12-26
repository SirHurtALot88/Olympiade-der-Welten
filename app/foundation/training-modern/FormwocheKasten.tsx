"use client";

import { useMemo, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { formwochePunkte } from "@/lib/morale/form-lenken";
import {
  FORMWOCHE_MAX_JE_TEAM,
  formwocheFaktor,
  formwocheVerletzte,
  formwochenVon,
  offenerFormwochenSpieltag,
} from "@/lib/morale/formwoche";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

/** Die Formwoche, wie die Trainingsseite sie braucht: Auswahl (gespeichert plus noch nicht übernommen) und was je Spieler gilt. */
export type FormwochePlan = {
  auswahl: ReadonlySet<string>;
  /** Spieler, bei denen die Auswahl vom Gespeicherten abweicht (Punkt in der Kaderliste, Zahl im Knopf). */
  offen: ReadonlySet<string>;
  /** Nummer des offenen Spieltags; `hatNaechsten` = es folgt noch einer in dieser Saison. */
  spieltag: number;
  hatNaechsten: boolean;
  formVon: (playerId: string) => number;
  faktorVon: (playerId: string) => number;
  nameVon: (playerId: string) => string;
  umschalten: (playerId: string) => void;
  verwerfen: () => void;
};

/**
 * `null` = kein Kasten: Spielstand ohne die Regel, kein offener Spieltag, fremdes Team oder kein Speicherweg.
 * Liest dieselben Funktionen wie die Buchung (`lib/morale/formwoche.ts`).
 */
export function useFormwochePlan(gameState: GameState, teamId: string, gesperrt: boolean) {
  const [entwurf, setEntwurf] = useState<{ teamId: string; matchdayId: string; ids: string[] } | null>(null);
  const matchdayId = offenerFormwochenSpieltag(gameState);
  const aktiv = !gesperrt && matchdayId != null && menschenTeilAktiv(gameState, "form", matchdayId);
  const lage = useMemo(() => {
    if (!aktiv || !matchdayId) return null;
    const kader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
    const verletzt = formwocheVerletzte(gameState, matchdayId);
    const gueltig = (id: string) => kader.has(id) && !verletzt.has(id);
    return { gueltig, gespeichert: formwochenVon(gameState, teamId, matchdayId).filter(gueltig) };
  }, [aktiv, gameState, teamId, matchdayId]);
  if (!lage || !matchdayId) return { plan: null, auswahlZumSpeichern: null as string[] | null };

  const passt = entwurf?.teamId === teamId && entwurf.matchdayId === matchdayId;
  const ids = passt ? entwurf.ids.filter(lage.gueltig) : lage.gespeichert;
  const auswahl = new Set(ids);
  const offen = new Set([...ids.filter((id) => !lage.gespeichert.includes(id)), ...lage.gespeichert.filter((id) => !auswahl.has(id))]);
  const spieltage = gameState.season.matchdayIds ?? [];
  const nummer = spieltage.indexOf(matchdayId) + 1;
  const plan: FormwochePlan = {
    auswahl,
    offen,
    spieltag: nummer,
    hatNaechsten: nummer < spieltage.length,
    formVon: (playerId) => gameState.playerFormState?.find((z) => z.playerId === playerId)?.form ?? 50,
    faktorVon: (playerId) => formwocheFaktor(gameState, playerId, matchdayId),
    nameVon: (playerId) => gameState.players.find((p) => p.id === playerId)?.name ?? playerId,
    umschalten: (playerId) =>
      setEntwurf({
        teamId,
        matchdayId,
        ids: auswahl.has(playerId) ? ids.filter((id) => id !== playerId) : [...ids, playerId].slice(0, FORMWOCHE_MAX_JE_TEAM),
      }),
    verwerfen: () => setEntwurf(null),
  };
  return { plan, auswahlZumSpeichern: offen.size > 0 ? ids : null };
}

const zahl = (wert: number) => wert.toLocaleString("de-DE", { maximumFractionDigits: 0 });

/** Der erste Kasten der Vorschau, direkt unter Leicht/Mittel/Hart. Gilt erst mit „Plan übernehmen“. */
export function FormwocheKasten({ plan, playerId, verletzt }: { plan: FormwochePlan; playerId: string; verletzt: boolean }) {
  const angesetzt = plan.auswahl.has(playerId);
  const voll = !angesetzt && plan.auswahl.size >= FORMWOCHE_MAX_JE_TEAM;
  const faktor = plan.faktorVon(playerId);
  const form = plan.formVon(playerId);
  const punkte = formwochePunkte(form) * faktor;
  const gesperrt = !angesetzt && (verletzt || voll);
  const kopf = angesetzt
    ? `angesetzt · ${plan.auswahl.size} von ${FORMWOCHE_MAX_JE_TEAM}`
    : verletzt
      ? "geht verletzt nicht"
      : voll
        ? "beide Plätze sind vergeben"
        : faktor <= 0.25
          ? "wirkt diesmal nur zu einem Viertel"
          : faktor < 1
            ? "wirkt diesmal nur halb"
            : form < 50
              ? "holt aus dem Tief"
              : form < 75
                ? "bringt etwas Form"
                : "bringt wenig, die Form ist schon gut";
  const satz = voll
    ? `${[...plan.auswahl].map(plan.nameVon).join(" und ")}.`
    : `Bringt Form ${plan.hatNaechsten ? `ab Spieltag ${plan.spieltag + 1}` : `nach Spieltag ${plan.spieltag}`}, kostet am Spieltag ${plan.spieltag} den halben Trainingszuwachs.`;
  const hover = verletzt
    ? "Verletzt: kein Training, also auch keine Formwoche."
    : `Bringt hier bis zu ${zahl(punkte)} Punkte Form. Höchstens ${FORMWOCHE_MAX_JE_TEAM} Spieler je Spieltag. Kurz hintereinander wirkt sie nur halb, dann ein Viertel. Gilt erst mit „Plan übernehmen“.`;
  return (
    <div className={`kasten tr2-formwoche${angesetzt ? " an" : ""}`} data-testid="training-formwoche" title={hover}>
      <div>
        <p className="tr2-formwoche-kopf">
          <b>Formwoche</b> {kopf}
        </p>
        <p className="tr2-formwoche-satz">{satz}</p>
      </div>
      <button type="button" disabled={gesperrt} onClick={() => plan.umschalten(playerId)} data-testid="training-formwoche-knopf">
        {angesetzt ? "Zurücknehmen" : "Ansetzen"}
      </button>
    </div>
  );
}
