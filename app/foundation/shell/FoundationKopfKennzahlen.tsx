"use client";

import { useMemo, type ReactNode } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { ListenKarte, type KennzahlKarte } from "@/app/foundation/team-modern/TeamKennzahlen";
import { de } from "@/app/foundation/transfermarkt-modern/tm-format";
import { baueKopfKennzahlen } from "@/lib/foundation/kopf-kennzahlen";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import type { GameState } from "@/lib/data/olyDataTypes";
import "./foundation-kopf-kennzahlen.css";

/**
 * ALLGEMEINE KENNZAHLEN der ersten Kopfzeile (Chris 21.12.): Kaderstärke (Rang), Kaderwert MW, Gehälter je Saison und Cash des eigenen
 * Teams stehen in JEDEM Reiter, außer in der Arena (die Shell blendet den Baustein dort mit dem ganzen Band aus). Dazu klein, was im
 * Transfer- und im Gehaltstopf noch offen ist. Ersetzt die drei Kopfkacheln der Team-Seite und den Kassen-Chip.
 * Hover zeigt die Spieler mit Wert; die Gehaltsbalken sind nach Gehalt im Verhältnis zur Leistung eingefärbt (`lib/foundation/kopf-kennzahlen.ts`).
 */
export type FoundationKopfKennzahlenProps = {
  gameState: GameState;
  /** Das Team des angemeldeten Managers (`eigenesKopfzeilenTeamId`). */
  teamId: string;
  playerRatingsById?: ReadonlyMap<string, { ovrNormalized?: number | null; marketValue?: number | null }> | null;
  /** Cash fertig formatiert („55,3 C“); die Shell kennt die Zahl schon (`kopfzeilenKasse`). */
  kasseLabel: string | null;
  onOpenRanks?: () => void;
  /** Sprung zu „Alle Teams“ der Team-Seite, passend sortiert (günstigstes bzw. wertvollstes zuerst). */
  onOpenAlleTeams?: (key: "kaderwert" | "gehalt", richtung: "auf" | "ab") => void;
};

/** Eine Kachel beider Kopfzeilen (Zeile 1 allgemein, Zeile 2 je Seite): gleiche Form, gleiche Hover-Karte. */
export function KennzahlKachel({
  label,
  gross,
  klein,
  titel,
  karte,
  onKlick,
  testId,
  warnt = false,
  hover,
  tipp,
}: {
  label: string;
  gross: ReactNode;
  klein: ReactNode;
  /** Erklärung: mit Hover-Karte nur für Screenreader, ohne Karte als Hover-Text. */
  titel: string;
  karte: KennzahlKarte | null;
  onKlick?: () => void;
  testId: string;
  /** Orange Oberkante: hier ist etwas zu tun. */
  warnt?: boolean;
  /** Eigene Hover-Karte statt der Listen-Karte (z. B. Vorstand mit Verlauf und Stufen). */
  hover?: ReactNode;
  /** Kurze Erklärung im App-Tooltip (`data-bc-tip`) statt im Browser-Titel. */
  tipp?: string;
}) {
  return (
    <HoverKarte<HTMLButtonElement> inhalt={hover ?? (karte ? <ListenKarte karte={karte} /> : null)} ausrichtung="mitte">
      {(p) => (
        <button type="button" className={`fb-kz-kachel${warnt ? " is-warn" : ""}${onKlick ? "" : " ohne-klick"}`} {...p} onClick={onKlick} aria-label={titel} title={karte || hover || tipp ? undefined : titel} data-bc-tip={tipp} data-testid={testId}>
          <small>{label}</small>
          <strong className="bc-t">{gross}</strong>
          <span className="bc-t">{klein}</span>
        </button>
      )}
    </HoverKarte>
  );
}

export default function FoundationKopfKennzahlen({ gameState, teamId, playerRatingsById, kasseLabel, onOpenRanks, onOpenAlleTeams }: FoundationKopfKennzahlenProps) {
  const k = useMemo(
    () =>
      baueKopfKennzahlen({
        gameState,
        teamId,
        ovrVon: (id) => playerRatingsById?.get(id)?.ovrNormalized,
        mwVon: (id) => playerRatingsById?.get(id)?.marketValue,
      }),
    [gameState, teamId, playerRatingsById],
  );
  const feldName = k.ligaName ?? "Liga";
  const anzahl = k.ovrZeilen.length;

  const staerkeKarte: KennzahlKarte = {
    titel: "Kaderstärke · Gesamtwert (OVR)",
    summe: k.rangLiga != null ? `Rang ${k.rangLiga}.` : undefined,
    feld: k.feldOvr,
    feldName,
    zeilen: k.ovrZeilen.map((z) => ({ ...z, text: z.wert != null ? de(z.wert, 0) : "?" })),
    fuss: "Die Kaderstärke selbst ist das Mittel der besten 6 je Disziplin; hier der Gesamtwert je Spieler.",
  };
  const mwKarte: KennzahlKarte = {
    titel: "Marktwert je Spieler",
    summe: de(k.mwSumme),
    feld: k.feldMw,
    feldName,
    zeilen: k.mwZeilen.map((z) => ({ ...z, text: z.wert != null ? de(z.wert) : "?" })),
  };
  const gehaltKarte: KennzahlKarte = {
    titel: "Gehalt je Spieler und Saison",
    summe: de(k.gehaltSumme),
    feld: k.feldGehaltJeOvr,
    feldName,
    wenigerIstBesser: true,
    zeilen: k.gehaltZeilen.map((z) => ({ ...z, text: z.wert != null ? de(z.wert) : "?" })),
    fuss: `Balken = Gehalt, Farbe = Gehalt im Verhältnis zur Leistung (C je OVR-Punkt) gegenüber allen Spielern in ${feldName}. Blau und Grün: günstig für die Leistung, Gelb: üblich, Orange und Rot: teuer.`,
  };

  const offen = k.transferFrei != null || k.gehaltFrei != null;
  return (
    <div className="bc fb-kz" data-testid="foundation-kopf-kennzahlen">
      <KennzahlKachel
        label="Kaderstärke"
        gross={k.rangLiga != null ? `${k.rangLiga}.` : "—"}
        klein={`${k.ligaName ?? "Liga"} · ${k.rangAlle != null ? `${k.rangAlle}./${k.alleGroesse}` : "—"}`}
        titel="Kaderstärke = Mittel der besten 6 je Disziplin, Rang in der eigenen Liga, klein gegen alle Teams (Rang 1 ist der beste). Klick öffnet die Spieler-Ranks."
        karte={staerkeKarte}
        onKlick={onOpenRanks}
        testId="kopf-kachel-staerke"
      />
      <KennzahlKachel
        label="Kaderwert MW"
        gross={de(k.mwSumme)}
        klein={anzahl > 0 ? `Ø ${de(k.mwSumme / anzahl)} je Spieler` : "kein Kader"}
        titel="Kaderwert: Summe der Marktwerte. Klick öffnet die Kaderwerte aller Teams."
        karte={mwKarte}
        onKlick={onOpenAlleTeams ? () => onOpenAlleTeams("kaderwert", "ab") : undefined}
        testId="kopf-kachel-kaderwert"
      />
      <KennzahlKachel
        label="Gehälter / Saison"
        gross={de(k.gehaltSumme)}
        klein={`${de(gehaltJeSpieltag(k.gehaltSumme) ?? 0, 2)} je ST`}
        titel="Gehälter des Kaders: groß je Saison, klein je Spieltag. Klick öffnet die Gehälter aller Teams (günstigstes zuerst, Rang 1 ist das günstigste)."
        karte={gehaltKarte}
        onKlick={onOpenAlleTeams ? () => onOpenAlleTeams("gehalt", "auf") : undefined}
        testId="kopf-kachel-gehalt"
      />
      {kasseLabel ? (
        <div className="fb-kz-kachel fb-kz-cash" data-testid="foundation-band-kasse" title="Cash des eigenen Teams. Darunter, was im Transfer- und im Gehaltstopf des Vorstands noch offen ist.">
          <small>Cash</small>
          <strong className="bc-t">{kasseLabel}</strong>
          {offen ? (
            <span className="bc-t fb-kz-toepfe">
              {k.transferFrei != null ? <em title="Im Transfertopf (Ablöse) noch offen">Transfer {de(Math.max(0, k.transferFrei))}</em> : null}
              {k.gehaltUeber != null ? (
                <em className="is-ueber" title={k.gehaltHinweis ?? "Die Jahresgehälter liegen um so viel über dem Gehaltsbudget (Finanzen)"}>
                  Gehalt {de(k.gehaltUeber)} darüber
                </em>
              ) : k.gehaltFrei != null ? (
                <em title={k.gehaltHinweis ?? "Im Gehaltstopf (Jahresgehälter) noch offen"}>Gehalt {de(Math.max(0, k.gehaltFrei))}</em>
              ) : null}
            </span>
          ) : (
            <span className="bc-t">kein Deckel</span>
          )}
        </div>
      ) : null}
    </div>
  );
}
