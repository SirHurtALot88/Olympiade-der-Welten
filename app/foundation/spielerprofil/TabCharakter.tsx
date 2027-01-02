"use client";

import { useMemo } from "react";

import { baueCharakterSeite } from "@/lib/persoenlichkeit/charakter-seite-modell";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { begriffFuer, type CharakterAnzeige } from "@/lib/persoenlichkeit/persoenlichkeit-anzeige";
import { anzahlGebuchterSpieltage } from "@/lib/morale/kapitaens-binde";
import { klubSichtFuer } from "@/lib/klub/klub-sicht";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { EigenSeite } from "./charakter/EigenSeite";
import { FremdSeite, type MerkenKnopf } from "./charakter/FremdSeite";
import { Vorgeschichte, vorgeschichteSichtbar } from "./charakter/Vorgeschichte";
import type { BeziehungenAnzeige } from "@/lib/beziehungen/beziehungen-anzeige";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import "./charakter/charakter.css";

/**
 * REITER „CHARAKTER“ der Spielerakte (23.12., freigegebenes Mockup `public/mockups/profil-rest-22-12/charakter.html`, Doku
 * `docs/design/profil-rest-22-12.md`). Eigene Spieler: neun Werte, Wesenszuege mit Wirkung, Moral mit Gruenden, Vorlieben, Kabine.
 * Fremde Spieler: nur der Begriff (je nach Scout-Wissen), nie eine Zahl zum Charakter. Erklaerungen stehen nur im Hover.
 */

const STUFEN_HINWEIS: Record<number, string> = {
  0: "Noch nicht gesichtet. Ein Scout findet zuerst den Begriff heraus.",
  1: "Beobachtet: der Begriff ist bekannt. Das Beiwort zeigt erst ein voll gescouteter Spieler.",
  2: "Voll gescoutet: Begriff und Beiwort sind bekannt.",
};

/** Schild mit Begriff und Beiwort im Kopf der Akte, auf jedem Reiter („Hitzkopf, laut“). */
export function CharakterSchild({ anzeige, kompakt = false }: { anzeige: CharakterAnzeige; kompakt?: boolean }) {
  const begriff = anzeige.begriff ? begriffFuer(anzeige.begriff, anzeige.gender) : null;
  const beiwort = anzeige.beiwort ? begriffFuer(anzeige.beiwort, anzeige.gender) : null;
  const text = begriff ? (beiwort ? `${begriff}, ${beiwort}` : begriff) : "Charakter unbekannt";
  const hinweis = STUFEN_HINWEIS[anzeige.stufe] ?? "Charakter";
  // Kompakt (Kopfband, wenig Platz): nur der Begriff steht im Schild, das Beiwort kommt im Hover, nichts wird mehr abgeschnitten.
  const titel = kompakt && begriff && beiwort ? `${text}. ${hinweis}` : hinweis;
  return (
    <span className={`spr-schild${begriff ? "" : " is-unbekannt"}`} data-testid="spielerprofil-charakter-schild" title={titel}>
      {begriff ? (
        <>
          <b>{begriff}</b>
          {beiwort && !kompakt ? <i>{beiwort}</i> : null}
        </>
      ) : (
        text
      )}
    </span>
  );
}

/** Die Staerke, wie sie das Profil auch sonst zeigt: Scouting-Spanne, sonst der Kopfwert (im Nebel als grober Bereich). Nie mehr. */
function sichtbareStaerkeAus(data: PlayerDetailDrawerData, modell: SpielerprofilModell): { von: number; bis: number } | null {
  if (data.scoutSpannen) return data.scoutSpannen.staerke ? { von: data.scoutSpannen.staerke.von, bis: data.scoutSpannen.staerke.bis } : null;
  if (!modell.nebel) {
    const wert = modell.staerkePotenzial.staerke;
    return wert == null ? null : { von: Math.round(wert), bis: Math.round(wert) };
  }
  // Im Nebel steht im Kopf nur ein Bereich „60–69“; genau diesen uebernehmen.
  const zahlen = modell.potenzialReiter.staerke?.match(/\d+/g)?.map(Number) ?? [];
  return zahlen.length > 0 ? { von: zahlen[0]!, bis: zahlen[zahlen.length - 1]! } : null;
}

export function TabCharakter({
  data,
  modell,
  charakter,
  betrachterTeamId,
  merken = null,
  onOpenPlayer,
  geschichte = null,
  beziehungen = null,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  charakter: CharakterAnzeige;
  betrachterTeamId: string | null;
  merken?: MerkenKnopf | null;
  onOpenPlayer?: (id: string) => void;
  /** Geschichte (Lore) vom Server. */
  geschichte?: string | null;
  beziehungen?: BeziehungenAnzeige | null;
}) {
  const { gameState, ppReihe } = modell;
  const sichtbar = sichtbareStaerkeAus(data, modell);
  const moralWert = modell.form?.moral ?? data.morale?.morale ?? null;
  const sicht = useMemo(
    () => (gameState ? baueCharakterSeite({ gameState, data, charakter, betrachterTeamId, ppReihe, moralWert, sichtbareStaerke: sichtbar }) : null),
    [gameState, data, charakter, betrachterTeamId, ppReihe, moralWert, sichtbar?.von, sichtbar?.bis],
  );
  // KLUBS (23.12.): Verhaeltnis zu den Klubs, nach dem Scout-Wissen des Betrachters.
  const klubs = useMemo(
    () => (gameState && sicht ? klubSichtFuer({ gameState, playerId: data.playerId, betrachterTeamId, stufe: charakter.stufe }) : null),
    [gameState, sicht, data.playerId, betrachterTeamId, charakter.stufe],
  );
  const logos = useMemo(
    () => new Map((gameState?.teams ?? []).flatMap((t) => { const url = getTeamLogoBrowserUrl(t.teamId, t.logoPath ?? null); return url ? [[t.teamId, url] as const] : []; })),
    [gameState?.teams],
  );
  const gesicht = useMemo(() => {
    const spieler = new Map((gameState?.players ?? []).map((p) => [p.id, p] as const));
    return (id: string) => {
      const p = spieler.get(id);
      return p ? getPlayerPortraitBrowserUrl(p.id, p.portraitUrl ?? null, p.portraitPath ?? null) : null;
    };
  }, [gameState?.players]);
  // Scouting-Nebel: bei fremden Spielern zeigt das Band die Beziehungen erst, wenn er voll gescoutet ist (Stufe 2). Die Geschichte ist oeffentlich.
  const bandBeziehungen =
    beziehungen && sicht?.art === "fremd" && charakter.stufe < 2 ? { verdeckt: true, familie: [], freunde: [], rivalen: [], eingehend: [] } : beziehungen;
  const band =
    sicht && vorgeschichteSichtbar(geschichte, bandBeziehungen) ? (
      <Vorgeschichte name={data.name} gender={data.gender} geschichte={geschichte} beziehungen={bandBeziehungen} onOpenPlayer={onOpenPlayer} />
    ) : null;
  return (
    <div className={`spr-tab spr-t-chk is-${sicht?.art ?? "leer"}${band ? " hat-vorgeschichte" : ""}`} data-testid="spielerprofil-tab-charakter" data-stufe={charakter.stufe}>
      {sicht?.art === "eigen" ? (
        <EigenSeite data={data} sicht={sicht} gebucht={gameState ? anzahlGebuchterSpieltage(gameState) : 0} band={band} onOpenPlayer={onOpenPlayer} klubs={klubs} logos={logos} gesicht={gesicht} />
      ) : sicht ? (
        <FremdSeite data={data} sicht={sicht} band={band} merken={merken} onOpenPlayer={onOpenPlayer} klubs={klubs} logos={logos} gesicht={gesicht} />
      ) : null}
    </div>
  );
}
