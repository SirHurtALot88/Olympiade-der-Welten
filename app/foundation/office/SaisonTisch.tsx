"use client";

/**
 * DAS GESPRÄCH IN DER SAISON AM VERHANDLUNGSTISCH (24.12., Regeltext docs/regeln/verhandlungstisch.md). Ersetzt „Worum bittest du?“,
 * solange `verhandlungstisch` gilt (Rückweg `OLY_VERHANDLUNGSTISCH=alt`). Gerechnet wird in `lib/finance/verhandlungstisch-saison.ts`;
 * an den Server geht nur Punkt und Stufe (`tisch_saison_unterschreiben`).
 */

import { useMemo, useState } from "react";

import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { GameState, VorstandBitteArt } from "@/lib/data/olyDataTypes";
import { mitVertrauensVorschau } from "@/lib/board/vertrauen-vorschau";
import { berechneAnzeigeBudgetStand } from "@/lib/finance/draft-kassen-anzeige";
import type { OfficeModell } from "@/lib/finance/office-modell";
import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import { budgetTisch } from "@/lib/finance/vorstand-budget-gespraech";
import { CHARAKTER_TEXT_NEU, gespraecheFrei, gespraecheLimit } from "@/lib/finance/vorstand-gespraech";
import {
  bereinigeSaisonWahl,
  rechneSaisonTisch,
  saisonGesperrt,
  saisonTischLage,
  saisonWahlAusOffen,
  saisonWasBrauchstDu,
  saisonWasGibstDu,
  saisonZielNach,
  wendeSaisonTisch,
  type SaisonWahl,
} from "@/lib/finance/verhandlungstisch-saison";

import { C, prozent } from "./office-format";
import { Verhandlungstisch, type TischKachel, type TischWerk } from "./Verhandlungstisch";
import "./budget-gespraech.css";

const PORTRAET = { antreiber: "/portraits/vorstand/antreiber-orc.png", kaufmann: "/portraits/vorstand/kaufmann-dwarf.png", kassenwart: "/portraits/vorstand/kassenwart-construct.png" } as const;
const SATZ = { antreiber: "Er will Ergebnisse.", kaufmann: "Er rechnet.", kassenwart: "Er hütet die Kasse." } as const;
const EROEFFNUNG = {
  antreiber: "„Sie wollten mich sprechen. Was haben Sie anzubieten?“",
  kaufmann: "„Was wollen Sie, und was legen Sie dafür auf den Tisch?“",
  kassenwart: "„Fassen Sie sich kurz. Was soll mich das kosten?“",
} as const;

export function SaisonTisch({
  m,
  gameState,
  onAktion,
  kannSchreiben,
  startBitte,
  onFertig,
}: {
  m: OfficeModell;
  gameState: GameState;
  onAktion?: VorstandAktionFn;
  kannSchreiben: boolean;
  startBitte: VorstandBitteArt | null;
  /** Gespräch zu: zurück zum Vorstand. */
  onFertig: () => void;
}) {
  const teamId = m.teamId;
  const lage = useMemo(() => saisonTischLage(gameState, teamId), [gameState, teamId]);
  const offen = m.gespraech.offen;
  const [wahl, setWahl] = useState<SaisonWahl>(() =>
    offen ? saisonWahlAusOffen(lage, offen) : startBitte && startBitte !== "ziel" ? bereinigeSaisonWahl(lage, { [startBitte]: 0 }) : {},
  );
  const [busy, setBusy] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const darf = kannSchreiben && Boolean(onAktion) && !busy;

  const werk = useMemo<TischWerk>(
    () => ({
      charakter: lage.angebot.charakter,
      gib: lage.angebot.gib,
      nimm: lage.angebot.nimm,
      vertrauen: lage.vertrauen,
      sperre: lage.sperre,
      bereinige: (w) => bereinigeSaisonWahl(lage, w),
      gesperrt: (w) => saisonGesperrt(lage, w),
      rechne: (w) => rechneSaisonTisch(lage, w),
      brauche: (w) => saisonWasBrauchstDu(lage, w),
      gibst: (w) => saisonWasGibstDu(lage, w),
      brauchtBitte: true,
    }),
    [lage],
  );

  // Die Kacheln zeigen, was der Tisch bewirkt, auch solange die Waage noch nicht aufgeht (dieselbe Buchung wie beim Unterschreiben).
  const vorschau = useMemo(() => {
    const r = wendeSaisonTisch(gameState, teamId, lage, wahl);
    if (!r.ok || Object.keys(wahl).length === 0) return { r, stand: r.ok ? berechneAnzeigeBudgetStand(r.gameState, teamId) : m.stand };
    return { r, stand: berechneAnzeigeBudgetStand(mitVertrauensVorschau(gameState, r.gameState, teamId), teamId) };
  }, [gameState, teamId, lage, wahl, m.stand]);
  const waage = rechneSaisonTisch(lage, wahl);
  const v = m.stand;
  const s = vorschau.stand;
  const art = (x: number) => (x > 0.05 ? "plus" : x < -0.05 ? "minus" : "") as TischKachel["art"];
  const unter = (x: number) => (Math.abs(x) < 0.05 ? "unverändert" : `${x > 0 ? "+" : "−"}${C(Math.abs(x), 1)}`);
  const betrag = (name: string, jetzt: number, vorher: number): TischKachel => ({ name, wert: C(jetzt, 1), klein: unter(jetzt - vorher), art: art(jetzt - vorher) });
  const rang = saisonZielNach(gameState, vorschau.r.ok ? vorschau.r.gameState : gameState, teamId);
  const frei = gespraecheFrei(gameState, teamId);
  const limit = gespraecheLimit(gameState, teamId);
  const kostet = lage.angebot.nimm.some((p) => wahl[p.id] != null) ? 1 + (wahl.gespraech != null ? 1 : 0) : 0;
  const kacheln: TischKachel[] = [
    { name: "Freigabe", wert: prozent(s.wirksamerAnteil), klein: Math.abs(s.wirksamerAnteil - v.wirksamerAnteil) < 0.001 ? "unverändert" : `statt ${prozent(v.wirksamerAnteil)}`, art: art((s.wirksamerAnteil - v.wirksamerAnteil) * 100) },
    betrag("Für Ablösen", s.investition.frei, v.investition.frei),
    betrag("Frei fürs Gehalt", s.gehalt.frei, v.gehalt.frei),
    { name: "Saisonziel", wert: rang != null ? `Rang ${rang}` : "—", klein: rang !== lage.zielRang && lage.zielRang != null ? `statt Rang ${lage.zielRang}` : "unverändert" },
    { name: "Gespräche", wert: `${Math.max(0, frei - kostet)} frei`, klein: kostet ? `dieses kostet ${kostet}` : `von ${limit}` },
  ];

  const lassen = async () => {
    // Ein offener Gegenvorschlag fällt weg; kostet kein Gespräch und kein Vertrauen.
    if (offen && darf && onAktion) {
      setBusy(true);
      const r = await onAktion({ aktion: "gespraech_lassen" });
      setBusy(false);
      if (!r.ok) return setMeldung(r.meldung);
    }
    onFertig();
  };
  const abschliessen = async (w: SaisonWahl) => {
    if (!onAktion) return;
    setBusy(true);
    setMeldung(null);
    const r = await onAktion({ aktion: "tisch_saison_unterschreiben", punkte: w as Record<string, number> });
    setBusy(false);
    if (r.ok) setWahl({});
    setMeldung(r.meldung);
  };

  const team = gameState.teams.find((t) => t.teamId === teamId);
  const manager = budgetTisch(gameState).find((z) => z.teamId === teamId)?.ownerLabel ?? "Manager";

  return (
    <div className="bgs bgs--saison" data-testid="office-gespraech">
      <div className="work vt" data-testid="office-saison-tisch">
        <Verhandlungstisch
          werk={werk}
          wahl={wahl}
          onWahl={(w) => {
            setMeldung(null);
            setWahl(w);
          }}
          wappen={getStaticTeamLogoUrl(teamId) ?? team?.logoPath ?? null}
          teamId={teamId}
          teamName={team?.name ?? teamId}
          manager={manager}
          portraet={PORTRAET[m.charakter]}
          typName={CHARAKTER_TEXT_NEU[m.charakter].name}
          typSatz={SATZ[m.charakter]}
          eroeffnung={offen ? "„Mein Vorschlag liegt noch auf dem Tisch.“" : EROEFFNUNG[m.charakter]}
          leerWort="Noch nichts gefordert"
          kacheln={kacheln}
          vertrauenKachel={{ gut: waage.gut, schlecht: waage.schlecht }}
          onOhneAenderung={() => void lassen()}
          onAbschliessen={(w) => void abschliessen(w)}
          darf={darf}
          meldung={meldung}
        />
      </div>
    </div>
  );
}
