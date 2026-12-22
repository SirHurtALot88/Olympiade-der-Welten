"use client";

import { useMemo } from "react";

import { Delta } from "@/components/foundation/broadcast/Delta";
import { KennzahlHover } from "@/components/foundation/broadcast/Kennzahl";
import { de } from "@/app/foundation/transfermarkt-modern/tm-format";
import { baueCashGuv } from "@/lib/foundation/kopf-cash-guv";
import type { GameState } from "@/lib/data/olyDataTypes";

/**
 * HOVER DER CASH-KACHEL (Chris 22.12.): Mini-GuV der Saison. Wird erst beim Öffnen gerechnet (die Karte wird erst dann gebaut),
 * aus demselben Modell wie die Finanzseite.
 */
export default function CashGuvKarte({ gameState, teamId, toepfe }: { gameState: GameState; teamId: string; toepfe: string }) {
  const g = useMemo(() => baueCashGuv(gameState, teamId), [gameState, teamId]);
  const max = Math.max(1, ...g.zeilen.map((z) => Math.abs(z.bisher + z.noch)));
  const zelle = (wert: number) => (Math.abs(wert) < 0.05 ? <span className="kz-guv__null">–</span> : <Delta wert={wert} />);
  return (
    <KennzahlHover
      titel="Cash · Mini-GuV"
      zusatz={`Saison ${g.saisonNummer} · nach Spieltag ${g.spieltag}/${g.spieltageGesamt}`}
      zahl={`${de(g.kasse)} C`}
      fuss={`${toepfe} Alle Zahlen wie auf der Finanzseite, in C.`}
    >
      <div className="kz-guv">
        <span className="kz-guv__kopf">Posten</span>
        <span />
        <span className="kz-guv__kopf kz-guv__zahl">bisher</span>
        <span className="kz-guv__kopf kz-guv__zahl">{g.saisonendeGebucht ? "" : "noch bis Ende"}</span>
        <span className="kz-guv__summe">Start der Saison</span>
        <span />
        <span className="kz-guv__summe kz-guv__zahl bc-t">{de(g.start)}</span>
        <span />
        {g.zeilen.map((z) => {
          const saison = z.bisher + z.noch;
          return (
            <div key={z.gruppe} className="kz-guv__zeile">
              <span>{z.name}</span>
              <span className={`kz-guv__balken${saison < 0 ? " is-aus" : ""}`}>
                <i style={{ width: `${Math.max(3, (Math.abs(saison) / max) * 100)}%` }} />
              </span>
              <span className="kz-guv__zahl bc-t">{zelle(z.bisher)}</span>
              <span className="kz-guv__zahl bc-t">{g.saisonendeGebucht ? null : zelle(z.noch)}</span>
            </div>
          );
        })}
        <span className="kz-guv__summe">Summe</span>
        <span className="kz-guv__linie" />
        <span className="kz-guv__summe kz-guv__zahl bc-t">{zelle(g.summeBisher)}</span>
        <span className="kz-guv__summe kz-guv__zahl bc-t">{g.saisonendeGebucht ? null : zelle(g.summeNoch)}</span>
      </div>
      <div className="kz-guv__ende">
        <span>Kasse heute</span>
        <b className="bc-t">{de(g.kasse)} C</b>
        <span>{g.saisonendeGebucht ? "Saison abgerechnet" : "Prognose Saisonende"}</span>
        <b className={`bc-t${g.prognoseEnde < 0 ? " bc-minus" : ""}`}>{de(g.prognoseEnde)} C</b>
      </div>
    </KennzahlHover>
  );
}
