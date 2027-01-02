"use client";

/**
 * FELD DER VIERERGRUPPE bzw. Liga-Staffel in der Taktik (25.12.): Logo, Kürzel, Rang und Ø Stärke je Team. Reine Anzeige.
 */
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { HoverKarte, TeamLink } from "@/components/foundation/broadcast";
import { feldAusschnitt } from "@/lib/lineups/einsatzliste-diszi-rang";
import { TeamBildLink } from "@/app/foundation/shared/ProfilBild";

/** Ein Team des gemeinsamen Felds in der Kachel: Vierergruppe (25.12.) oder alle Teams der Liga (große Staffel). */
export type KopfTeamFeld = {
  teamId: string;
  kuerzel: string;
  logo: string | null;
  name: string;
  rang: string;
  staerke: string;
  eigen: boolean;
  titel: string;
};

function FeldTeam({ t, tip }: { t: KopfTeamFeld; tip: boolean }) {
  return (
    <span className={`elm-feld4__t${t.eigen ? " is-eigen" : ""}`} data-team={t.teamId} data-bc-tip={tip ? t.titel : undefined}>
      {t.logo ? <TeamBildLink id={t.teamId}><OptimizedMediaImage src={t.logo} alt="" className="elm-feld4__logo" loading="eager" /></TeamBildLink> : null}
      <b><TeamLink id={t.teamId} als="span">{t.kuerzel}</TeamLink></b>
      <span className="elm-feld4__r">{t.rang}</span>
      <span className="elm-feld4__s">Ø {t.staerke}</span>
    </span>
  );
}

/** Die ganze Liste eines großen Felds: eine Zeile je Team (Rang, Name, Ø Stärke), wir hervorgehoben. */
function FeldListe({ feld }: { feld: KopfTeamFeld[] }) {
  return (
    <>
      <span className="bc-hk__kopf">
        <b>Alle {feld.length} Teams im Rennen</b>
        <span>Ø Stärke</span>
      </span>
      {feld.map((t) => (
        <span key={t.teamId} className={`bc-hk__zeile elm-feldliste__z${t.eigen ? " is-eigen" : ""}`} data-team={t.teamId}>
          <span>{t.rang}</span>
          <span>{t.name}</span>
          <span />
          <span>{t.staerke}</span>
        </span>
      ))}
    </>
  );
}

/**
 * Eigener Baustein: das Feld in einer Zeile. Bis vier Teams stehen alle da; ein größeres Feld (Staffel mit der ganzen
 * Liga) zeigt drei Zeilen und „Alle N Teams“, die ganze Liste liegt im Hover, damit die Kachel nicht höher wird.
 */
export function Teamfeld({ feld }: { feld: KopfTeamFeld[] }) {
  if (feld.length <= 4) {
    return (
      <span className="elm-feld4" data-testid="elm-gegner-rang">
        {feld.map((t) => (
          <FeldTeam key={t.teamId} t={t} tip />
        ))}
      </span>
    );
  }
  return (
    <HoverKarte<HTMLSpanElement> inhalt={<FeldListe feld={feld} />} ausrichtung="mitte" breite={300}>
      {(p) => (
        // title="": sonst läge der Text-Hinweis der Kachel über der Liste.
        <span {...p} className="elm-feld4" data-testid="elm-gegner-rang" title="">
          {feldAusschnitt(feld).map((t) => (
            <FeldTeam key={t.teamId} t={t} tip={false} />
          ))}
          <span className="elm-feld4__t elm-feld4__alle">Alle {feld.length} Teams ▾</span>
        </span>
      )}
    </HoverKarte>
  );
}
