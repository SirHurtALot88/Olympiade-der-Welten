"use client";

/**
 * RÜCKKAUFRECHT (Stempel `klauselRueckkauf`, Doku `docs/regeln/klausel-rueckkauf.md`): Karte in Postseason Woche 2, nur wenn sich das
 * Ziehen lohnt. Ohne Recht bleibt die Seite wie sie ist. Geschrieben wird über `/api/transfermarkt/angebote` (Raum-Angaben, Mehrspieler).
 */
import { useCallback, useEffect, useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { winterPost } from "@/app/foundation/saison-woche/winterpause-api";
import { spielerKopf, teamKopf } from "@/lib/foundation/saison-woche/postseason-modell";
import type { RueckkaufRecht } from "@/lib/market/rueckkauf-vertrag";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

const zahl = (wert: number) => new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(wert);

export default function RueckkaufKarten({ kontext }: { kontext: WochenSeitenProps }) {
  const { gameState, teamId, saveId, source, laden } = kontext;
  const [rechte, setRechte] = useState<RueckkaufRecht[]>([]);
  const [gezogen, setGezogen] = useState<RueckkaufRecht[]>([]);
  const [meldung, setMeldung] = useState("");
  const [laeuft, setLaeuft] = useState(false);

  const post = useCallback(
    (inhalt: Record<string, unknown>) => winterPost("/api/transfermarkt/angebote", { saveId, teamId, source }, inhalt),
    [saveId, teamId, source],
  );
  const lesen = useCallback(async () => {
    const antwort = await post({ aktion: "rueckkauf_lesen" });
    setRechte(antwort.ok && Array.isArray(antwort.daten.rechte) ? (antwort.daten.rechte as RueckkaufRecht[]) : []);
  }, [post]);
  useEffect(() => {
    void lesen();
  }, [lesen]);

  const ziehen = async (recht: RueckkaufRecht) => {
    if (laeuft) return;
    setLaeuft(true);
    setMeldung("");
    const antwort = await post({ aktion: "rueckkauf_ziehen", angebotId: recht.vertragId });
    if (antwort.ok) setGezogen((alt) => [...alt, recht]);
    else setMeldung(antwort.meldung);
    await lesen();
    await laden();
    setLaeuft(false);
  };

  if (rechte.length === 0 && gezogen.length === 0) return null;
  const zeile = (recht: RueckkaufRecht, fertig: boolean) => {
    const spieler = spielerKopf(gameState, recht.playerId);
    const klub = teamKopf(gameState, recht.klubId);
    return (
      <li key={recht.vertragId}>
        <SpielerLink id={recht.playerId} als="span" className="durch-link"><OptimizedMediaImage className="dpo-gesicht" src={spieler.portraitUrl} alt="" fallbackLabel="?" /></SpielerLink>
        <span>
          <b><SpielerLink id={recht.playerId} als="span">{spieler.name}</SpielerLink></b>
          <small>
            bei <TeamLink id={recht.klubId} als="span">{klub.name}</TeamLink>. Heute {zahl(recht.marktwert)} C wert, du zahlst {zahl(recht.preis)} C.
          </small>
        </span>
        {fertig ? (
          <button type="button" className="dwo-kn" onClick={() => kontext.oeffne.spieler(recht.playerId)}>
            Mit ihm sprechen
          </button>
        ) : (
          <button type="button" className="dwo-haupt" disabled={laeuft} onClick={() => void ziehen(recht)} data-testid="rueckkauf-ziehen">
            Für {zahl(recht.preis)} C zurückholen
          </button>
        )}
      </li>
    );
  };
  return (
    <section className="dpo dpo-rueckkauf" data-testid="rueckkauf-karten">
      <h3>Dein Rückkaufrecht</h3>
      <p>Der andere Klub kann nicht Nein sagen, der Spieler schon. Gewechselt wird im nächsten Fenster.</p>
      <ul>
        {gezogen.map((recht) => zeile(recht, true))}
        {rechte.filter((recht) => !gezogen.some((g) => g.vertragId === recht.vertragId)).map((recht) => zeile(recht, false))}
      </ul>
      {meldung ? <p className="dwo-fehler">{meldung}</p> : null}
    </section>
  );
}
