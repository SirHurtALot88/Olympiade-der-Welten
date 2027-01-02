"use client";

import { JeSpieltag } from "@/components/ui/GameTerm";
import { useMemo } from "react";

import CashGuvKarte from "@/app/foundation/shell/CashGuvKarte";
import { de } from "@/app/foundation/transfermarkt-modern/tm-format";
import { KennzahlKachel } from "@/components/foundation/broadcast/Kennzahl";
import { useDraftKopfRang } from "@/lib/foundation/draft-kopf-rang";
import { baueKopfKennzahlen } from "@/lib/foundation/kopf-kennzahlen";
import { gehaltsKarte, kaderstaerkeKarte, marktwertKarte } from "@/lib/foundation/kennzahl-karte";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import type { GameState } from "@/lib/data/olyDataTypes";

/**
 * ALLGEMEINE KENNZAHLEN der ersten Kopfzeile (Chris 21.12.): Kaderstärke (Rang), Kaderwert MW, Gehälter je Saison und Cash des eigenen
 * Teams stehen in JEDEM Reiter, außer in der Arena (die Shell blendet den Baustein dort mit dem ganzen Band aus). Schmal in einer Zeile
 * (Mockup office-neu-22-12, 22.12.); was im Transfer- und Gehaltstopf offen ist, steht in der Cash-Karte, nur ein überzogenes
 * Gehaltsbudget bleibt sichtbar. Ersetzt die drei Kopfkacheln der Team-Seite und den Kassen-Chip.
 * Hover zeigt die Spieler mit Wert (Gehalt: Farbe nach Gehalt im Verhältnis zur Leistung), bei Cash die Mini-GuV der Saison.
 */
export type FoundationKopfKennzahlenProps = {
  gameState: GameState;
  /** Das Team des angemeldeten Managers (`eigenesKopfzeilenTeamId`). */
  teamId: string;
  /** Bewertungen vom Server (auf jedem Reiter dieselben, `kopfRatingsById`); ohne sie zeigt die Karte „wird geladen“ statt alter Werte. */
  playerRatingsById?: ReadonlyMap<string, { ovrNormalized?: number | null; marketValue?: number | null }> | null;
  /** Cash fertig formatiert („55,3 C“); die Shell kennt die Zahl schon (`kopfzeilenKasse`). */
  kasseLabel: string | null;
  onOpenRanks?: () => void;
  /** Sprung zu „Alle Teams“ der Team-Seite, passend sortiert (günstigstes bzw. wertvollstes zuerst). */
  onOpenAlleTeams?: (key: "kaderwert" | "gehalt", richtung: "auf" | "ab") => void;
  onOpenFinanzen?: () => void;
};

export default function FoundationKopfKennzahlen({ gameState, teamId, playerRatingsById, kasseLabel, onOpenRanks, onOpenAlleTeams, onOpenFinanzen }: FoundationKopfKennzahlenProps) {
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
  const draftRang = useDraftKopfRang(teamId);
  const rangLiga = draftRang ?? k.rangLiga;
  const feldName = k.ligaName ?? "Liga";
  const anzahl = k.ovrZeilen.length;
  const laedt = !playerRatingsById || playerRatingsById.size === 0;

  const offen = k.transferFrei != null || k.gehaltFrei != null;
  const toepfe = !offen
    ? "Der Vorstand setzt gerade keinen Deckel für Transfers und Gehälter."
    : [
        k.transferFrei != null ? `Transfer ${de(Math.max(0, k.transferFrei))}: so viel darfst du laut Vorstand noch an Ablöse ausgeben.` : null,
        k.transferNurBau > 0 ? `Weitere ${de(k.transferNurBau)} sind frei, aber fest für Arena und Gebäude.` : null,
        k.gehaltUeber != null
          ? `Gehalt ${de(k.gehaltUeber)} darüber: die Jahresgehälter liegen um so viel über dem Budget.`
          : k.gehaltAusKasse != null
            ? `Gehalt ${de(k.gehaltAusKasse)} frei, aus der Kasse.`
            : k.gehaltFrei != null
            ? `Gehalt ${de(Math.max(0, k.gehaltFrei))}: so viel Jahresgehalt ist noch frei.`
            : null,
        k.gehaltHinweis,
      ]
        .filter(Boolean)
        .join(" ");

  // Die schmale Zeile 1 zeigt nur die Zahl und ein kurzes Wort; was früher als zweite Zeile darunter stand, steht in der Hover-Karte.
  const staerke = kaderstaerkeKarte({ zeilen: k.ovrZeilen, rang: rangLiga, feld: k.feldOvr, feldName, laedt });
  const alleTeams = draftRang == null && k.rangAlle != null ? `Unter allen Teams: ${k.rangAlle}. von ${k.alleGroesse}. ` : "";
  const wert = marktwertKarte({ zeilen: k.mwZeilen, summe: k.mwSumme, feld: k.feldMw, feldName });
  const schnitt = anzahl > 0 ? `Im Schnitt ${de(k.mwSumme / anzahl)} je Spieler. ` : "";

  return (
    <div className="bc fb-kz fb-kz--kopf" data-testid="foundation-kopf-kennzahlen">
      <KennzahlKachel
        label="Kaderstärke"
        gross={rangLiga != null ? `${rangLiga}.` : "—"}
        // „10. in Liga 1“ statt „10. Liga 1“: die Zahl ist der Rang, nicht Teil des Liga-Namens (23.12.).
        klein={k.ligaName ? `in ${k.ligaName}` : feldName}
        titel="Kaderstärke = Mittel der besten 6 je Disziplin, Rang in der eigenen Liga, klein gegen alle Teams (Rang 1 ist der beste). Klick öffnet die Spieler-Ranks."
        karte={{ ...staerke, fuss: `${alleTeams}${staerke.fuss ?? ""}` }}
        onKlick={onOpenRanks}
        testId="kopf-kachel-staerke"
      />
      <KennzahlKachel
        label="Kaderwert"
        gross={de(k.mwSumme)}
        klein={anzahl > 0 ? null : "kein Kader"}
        titel="Kaderwert: Summe der Marktwerte. Klick öffnet die Kaderwerte aller Teams."
        karte={{ ...wert, fuss: `${schnitt}${wert.fuss ?? ""}` }}
        onKlick={onOpenAlleTeams ? () => onOpenAlleTeams("kaderwert", "ab") : undefined}
        testId="kopf-kachel-kaderwert"
      />
      <KennzahlKachel
        label="Gehälter"
        gross={de(k.gehaltSumme)}
        klein={<>{de(gehaltJeSpieltag(k.gehaltSumme) ?? 0, 2)} <JeSpieltag lang /></>}
        titel="Gehälter des Kaders: groß je Saison, klein je Spieltag. Klick öffnet die Gehälter aller Teams (günstigstes zuerst, Rang 1 ist das günstigste)."
        karte={gehaltsKarte({ zeilen: k.gehaltZeilen, summe: k.gehaltSumme, feld: k.feldGehaltJeOvr, feldName })}
        onKlick={onOpenAlleTeams ? () => onOpenAlleTeams("gehalt", "auf") : undefined}
        testId="kopf-kachel-gehalt"
      />
      {kasseLabel ? (
        <KennzahlKachel
          label="Cash"
          klasse="fb-kz-cash"
          gut
          gross={kasseLabel}
          klein={k.gehaltUeber != null ? <span className="fb-kz-ueber">Gehalt {de(k.gehaltUeber)} darüber</span> : k.gehaltAusKasse != null ? <span data-testid="kopf-gehalt-aus-kasse">Gehalt {de(k.gehaltAusKasse)} frei aus Kasse</span> : null}
          titel="Cash des eigenen Teams mit Mini-GuV der Saison. Klick öffnet die Finanzen."
          hover={<CashGuvKarte gameState={gameState} teamId={teamId} toepfe={toepfe} />}
          hoverKlasse="kz-hk-guv"
          onKlick={onOpenFinanzen}
          testId="foundation-band-kasse"
        />
      ) : null}
    </div>
  );
}
