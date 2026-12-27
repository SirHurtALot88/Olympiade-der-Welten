"use client";

/**
 * SOMMERGELD, Preseason Woche 1 (Mockups 2-vorstand und 2b-vorstand-antwort): wo ihr steht, sein Urteil und die Antworten darauf.
 * Geschrieben wird über `/api/finance/vorstand` (`sommer_antwort`); die Beträge auf den Karten sind die, die danach gelten.
 */
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { GameState, SommerUrteil, SommerUrteilAntwort } from "@/lib/data/olyDataTypes";
import { CHARAKTER_TEXT_VERHANDLUNG } from "@/lib/finance/vorstand-gespraech";
import { sommerOptionen } from "@/lib/finance/sommer-urteil";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { getRosterEntryDisplaySalary } from "@/lib/foundation/tabs/season-stand-render-helpers";
import { sommerEinkaeufe, vorstandGesicht, zieleDerVorsaison } from "@/lib/foundation/saison-woche/sommer-geld-modell";
import { getTeamApronSalaryBase, resolveSeasonApronLinesForTeam } from "@/lib/season/apron-service";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";

import "../sommer-geld.css";
import { c } from "../sommer-format";

const TITEL: Record<SommerUrteil["urteil"], string> = { drauf: "Es gibt etwas drauf", bleibt: "So bleibt es", sparen: "Wir müssen sparen" };

const WORT: Record<SommerUrteilAntwort, string> = {
  nehmen: "Dann macht was draus.",
  gehalt: "Gute Leute kosten. Meinetwegen.",
  liegen: "Sparen. Das höre ich selten.",
  passt: "Kurz und gut. So mag ich das.",
  mehr: "Ich nehme dich beim Wort.",
  zusagen: "Ein Wort, eine Zahl. So mag ich das.",
  verhandeln: "Gut. Ich nehme dich beim Wort.",
  ablehnen: "Dann eben nicht. Ich merke mir das.",
};

type ApronLage = { name: "1st Apron" | "2nd Apron"; linie: number; ueber: number };

/** Die Gehaltsgrenze, über der der Klub liegt (sonst die erste), mit denselben Zahlen wie die Finanzseite. */
function apronLage(gameState: GameState, teamId: string): ApronLage & { basis: number; deutlich: boolean } {
  const basis = getTeamApronSalaryBase(gameState, teamId);
  const { line1, line2 } = resolveSeasonApronLinesForTeam(gameState, teamId);
  const zweite = line2 > 0 && basis > line2 + 0.05;
  const linie = zweite ? line2 : line1;
  return { basis, name: zweite ? "2nd Apron" : "1st Apron", linie, ueber: linie > 0 ? basis - linie : 0, deutlich: line1 > 0 && basis > line1 * 1.05 };
}

function urteilsSaetze(urteil: SommerUrteil, lage: { kasse: number; gehalt: number; apron: ApronLage }): { blase: string; satz: string } {
  if (urteil.antwort) {
    const satz: Record<SommerUrteilAntwort, string> = {
      nehmen: `${c(urteil.betrag)} mehr für Einkäufe.`,
      gehalt: `${c(urteil.betrag)} mehr Gehaltsbudget.`,
      liegen: "Das Geld bleibt auf dem Konto.",
      passt: "Es bleibt, wie es ist.",
      mehr: `Du versprichst Platz ${urteil.zielRang} oder besser und bekommst ${c(urteil.betrag)} mehr.`,
      zusagen: `Du senkst die Gehälter bis zum Deadline Day um ${c(urteil.betrag)}. Schaffst du es, wächst das Vertrauen und nächsten Sommer der Satz.`,
      verhandeln: `Du versprichst Platz ${urteil.zielRang} oder besser. Die Gehälter dürfen bis zum Winter warten.`,
      ablehnen: "Du sagst nichts zu. Es bleibt beim Rest, und sein Vertrauen sinkt etwas.",
    };
    return { blase: WORT[urteil.antwort], satz: satz[urteil.antwort] };
  }
  // Warum er so entscheidet: ein bis zwei Zeilen mit den zwei Zahlen, die zählen.
  const kasse = `In der Kasse liegen ${c(lage.kasse)}, die Notreserve wäre ${c(urteil.reserve)}.`;
  const gehaelter = `Die Gehälter liegen bei ${c(lage.gehalt)}, der ${lage.apron.name} bei ${c(lage.apron.linie)}.`;
  if (urteil.urteil === "drauf") return { blase: "Es ist Luft in der Kasse. Nutzt sie.", satz: `${kasse} Es bleibt genug übrig, er gibt ${c(urteil.betrag)} mehr frei.` };
  if (urteil.urteil === "bleibt") {
    const knapp = lage.apron.ueber > 0.05 ? `liegen nur knapp über dem ${lage.apron.name}` : `liegen unter dem ${lage.apron.name}`;
    return { blase: "Der Sommer war in Ordnung. Weiter so.", satz: `${kasse} Die Gehälter von ${c(lage.gehalt)} ${knapp}. Er lässt alles, wie es ist.` };
  }
  const gehalt = urteil.linie > 0 && urteil.gehalt > urteil.linie;
  return {
    blase: gehalt ? "Der Sommer war schön. Die Gehälter sind es nicht." : "Der Sommer war schön. Die Kasse ist es nicht.",
    satz: `${gehalt ? gehaelter : kasse} Darum gibt er weniger frei. Deine Einkäufe aus dem Sommer fasst er nicht an.`,
  };
}

export function SommerAusgegeben({ gameState, teamId, urteil }: { gameState: GameState; teamId: string; urteil: SommerUrteil }) {
  const einkaeufe = sommerEinkaeufe(gameState, teamId);
  return (
    <>
      <section className="dsg-kasten">
        <h3>Schon ausgegeben</h3>
        {einkaeufe.zeilen.length ? (
          <>
            <ul className="dsg-posten">
              {einkaeufe.zeilen.slice(0, 5).map((z) => (
                <li key={z.id}>
                  <span>{z.titel}</span>
                  <b className="dsg-c">{c(z.betrag)}</b>
                </li>
              ))}
              <li className="is-summe">
                <span>Zusammen</span>
                <b className="dsg-c">{c(einkaeufe.summe)}</b>
              </li>
            </ul>
            <p>Das bleibt so. Niemand holt es zurück.</p>
          </>
        ) : (
          <p>Im Sommer habt ihr nichts gekauft.</p>
        )}
      </section>
      <section className="dsg-kasten">
        <h3>Es kann auch anders laufen</h3>
        <ul className="dsg-anders">
          {(
            [
              ["drauf", "Es gibt etwas drauf", "wenn viel Geld über der Notreserve liegt"],
              ["bleibt", "So bleibt es", "wenn alles im Rahmen ist"],
              ["sparen", "Wir müssen sparen", "bei leerer Kasse oder zu hohen Gehältern"],
            ] as const
          ).map(([art, titel, wann]) => (
            <li key={art} className={`is-${art}${art === urteil.urteil ? " is-jetzt" : ""}`}>
              <b>{titel}</b>
              <small>{wann}</small>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default function SommerUrteilFlaeche({
  gameState,
  teamId,
  urteil,
  laeuft,
  meldung,
  antworte,
}: {
  gameState: GameState;
  teamId: string;
  urteil: SommerUrteil;
  laeuft: boolean;
  meldung: string | null;
  antworte: (antwort: SommerUrteilAntwort) => void;
}) {
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const optionen = sommerOptionen(gameState, teamId);
  const { charakter, bild } = vorstandGesicht(gameState, teamId);
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const sponsor = getTeamSponsorContract(gameState, teamId);
  const vertrauen = stand.vertrauen ?? 5;
  const ziele = zieleDerVorsaison(gameState, teamId);
  const apron = apronLage(gameState, teamId);
  // Dieselbe Zahl wie oben in der Kopfzeile. Weicht die Zahl, mit der die Liga rechnet, ab (Handgeld, Jahresschnitt), sagt die Kachel das.
  const spielerVonId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kopfGehalt = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .reduce((summe, r) => summe + (spielerVonId.has(r.playerId) ? Number(getRosterEntryDisplaySalary(r, spielerVonId.get(r.playerId)) ?? 0) : 0), 0);
  const jahresschnitt = Math.abs(apron.basis - kopfGehalt) >= 0.5;
  const gehaltGezeigt = jahresschnitt ? apron.basis : kopfGehalt;
  const { blase, satz } = urteilsSaetze(urteil, { kasse, gehalt: gehaltGezeigt, apron });

  return (
    <>
      <section className="dwo-t dsg-vorstand" data-testid="sommer-vorstand">
        <div className="dsg-bild">
          <OptimizedMediaImage className="dsg-gesicht" src={bild} alt="Der Vorstand" fallbackLabel="V" loading="eager" />
          <div>
            <h2>Der Vorstand</h2>
            <small>{CHARAKTER_TEXT_VERHANDLUNG[charakter].name}</small>
          </div>
        </div>
        <p className="dsg-blase">„{blase}“</p>
      </section>

      <section className="dwo-t" data-testid="sommer-urteil" data-urteil={urteil.urteil}>
        <header>
          <h2>Wo ihr steht</h2>
          <small>Der Vorstand rechnet nur neu, was noch da ist</small>
        </header>
        <ul className="dsg-kacheln">
          <li className={kasse < urteil.reserve ? "is-warn" : undefined}>
            <small>Kasse</small>
            <b className="dsg-c">{c(kasse)}</b>
            <span>Notreserve wäre {c(urteil.reserve)}</span>
          </li>
          <li className={apron.deutlich ? "is-rot" : apron.ueber > 0.05 ? "is-warn" : undefined}>
            <small>{jahresschnitt ? "Gehälter im Jahresschnitt" : "Gehälter"}</small>
            <b className="dsg-c">{c(gehaltGezeigt)}</b>
            <span>{apron.ueber > 0.05 ? `${c(apron.ueber)} über dem ${apron.name}` : `unter dem ${apron.name}`}</span>
          </li>
          <li className={sponsor ? undefined : "is-leise"}>
            <small>Sponsor</small>
            <b>{sponsor ? sponsor.name : "offen"}</b>
            <span>{sponsor ? "unterschrieben" : "unterschreibst du gleich"}</span>
          </li>
          <li className={vertrauen < 3 ? "is-warn" : undefined}>
            <small>Vertrauen</small>
            <b>{vertrauen >= 5 ? "hoch" : vertrauen >= 3 ? "mittel" : "niedrig"}</b>
            <span>{ziele ? `${ziele.geschafft} von ${ziele.gesamt} Zielen erreicht` : "noch keine Ziele gewertet"}</span>
          </li>
        </ul>

        <div className="dsg-urteil">
          <div>
            <small>Sein Urteil</small>
            <h2>{urteil.antwort ? "Abgemacht" : TITEL[urteil.urteil]}</h2>
            <p>{satz}</p>
          </div>
          <span className="dsg-urteil__zahl">
            <small>Neu zum Einkaufen</small>
            <b className="dsg-c" data-testid="sommer-neu">{c(stand.investition.frei)}</b>
          </span>
        </div>

        {meldung ? <p className="dwo-fehler">{meldung}</p> : null}
        <ul className={`dsg-karten${optionen.length === 2 ? " is-zwei" : ""}`}>
          {optionen.map((o) => (
            <li key={o.antwort}>
              <button
                type="button"
                className={o.antwort === urteil.antwort ? "is-gewaehlt" : undefined}
                disabled={laeuft || urteil.antwort != null || !o.moeglich}
                onClick={() => antworte(o.antwort)}
                data-testid={`sommer-${o.antwort}`}
              >
                <b>{o.titel}</b>
                <small>{o.satz}</small>
                <strong className="dsg-c">{c(o.frei)}</strong>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
