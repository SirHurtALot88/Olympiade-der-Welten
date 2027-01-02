"use client";

/**
 * KOPF der Einsatzliste (Umbau 22.12., Mockup `public/mockups/einsatzliste-neu-21-12.html`, `.tag`): eine flache Zeile aus
 * Team, den zwei Disziplin-Kacheln und den Knöpfen. Ränge und Gegner-Ränge stehen kurz als Marke, die Sätze dazu im Hover.
 * Reine Anzeige: alle Zahlen und Texte kommen fertig herein.
 */
import type { ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { HoverKarte, TeamLink } from "@/components/foundation/broadcast";
import { BcHeroKulisse } from "@/components/foundation/broadcast/BcHeroKulisse";
import { PassendText } from "@/components/foundation/PassendText";
import { feldAusschnitt } from "@/lib/lineups/einsatzliste-diszi-rang";
import { TeamBildLink } from "@/app/foundation/shared/ProfilBild";
import { TaktikReiter } from "@/app/foundation/shared/TaktikReiter";
import { tastenReiter } from "@/lib/foundation/tastatur-fenster";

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

export type KopfKachel = {
  seite: "d1" | "d2";
  aktiv: boolean;
  onClick: () => void;
  name: string;
  ikonSrc: string | null;
  farbe: string | undefined;
  /** Voller Text zur Kachel (Format, Besetzung). */
  titel: string;
  format: ReactNode;
  marken: ReactNode;
  wert: ReactNode;
  wertNote: ReactNode;
  /** Nur Wettkampf mit mehreren Teams: alle Teams, bester Rang zuerst. */
  feld?: KopfTeamFeld[] | null;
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
function Teamfeld({ feld }: { feld: KopfTeamFeld[] }) {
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

export function EinsatzlisteKopf({
  kulisseUrl,
  wappen,
  teamId,
  teamName,
  unterzeile,
  formKopf,
  kacheln,
  tun,
  onFormBilanz,
}: {
  kulisseUrl: string | null | undefined;
  wappen: string | null | undefined;
  teamId?: string | null;
  teamName: string;
  unterzeile: ReactNode;
  formKopf: ReactNode;
  kacheln: KopfKachel[];
  tun: ReactNode;
  /** Reiter „Taktik / Form-Bilanz“ im Kopf; ohne ihn (keine Form-Bilanz) stehen Teamname und Unterzeile wie bisher. */
  onFormBilanz?: () => void;
}) {
  return (
    <header className="elm-kopf">
      <BcHeroKulisse url={kulisseUrl} />
      <div className={`elm-kopf__wer${onFormBilanz ? " has-reiter" : ""}`}>
        <TeamBildLink id={teamId}><OptimizedMediaImage src={wappen} alt={`${teamName} Logo`} className="elm-kopf__wappen" loading="eager" /></TeamBildLink>
        {onFormBilanz ? (
          <div className="elm-kopf__reiterblock">
            <div className="bc-reiterzeile elm-kopf__reiter">
              <div className="bc-reiterzeile__reiter" role="tablist" aria-label="Taktik" {...tastenReiter()}>
                <TaktikReiter aktiv="lineup" onWahl={(id) => (id === "formBilanz" ? onFormBilanz() : undefined)} note={<span className="elm-kopf__unter">{unterzeile}</span>} />
              </div>
            </div>
            {formKopf}
          </div>
        ) : (
          <div>
            <PassendText as="b" mindest={0.6}><TeamLink id={teamId}>{teamName}</TeamLink></PassendText>
            <span className="elm-kopf__unter">{unterzeile}</span>
            {formKopf}
          </div>
        )}
      </div>
      <div className="elm-kopf__dz" role="tablist">
        {kacheln.map((k) => (
          <button
            key={k.seite}
            type="button"
            role="tab"
            aria-selected={k.aktiv}
            className={`elm-dz${k.aktiv ? " is-an" : ""}${k.feld ? " has-feld" : ""}`}
            style={{ "--dk": k.farbe ?? "var(--bc-gold)" } as React.CSSProperties}
            title={k.titel}
            data-testid={`elm-dz-${k.seite}`}
            onClick={k.onClick}
          >
            {k.aktiv ? <span className="elm-dz__an">Wird gerade aufgestellt</span> : null}
            <span className="elm-dz__ic">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {k.ikonSrc ? <img src={k.ikonSrc} alt="" /> : k.name.slice(0, 2)}
            </span>
            <span className="elm-dz__mitte">
              <span className="elm-dz__titel">
                <PassendText as="b" mindest={0.55}>{k.name}</PassendText>
                {k.format}
              </span>
              <span className="elm-dz__zeile">{k.marken}</span>
            </span>
            <span className="elm-dz__wert">
              <strong className="bc-t">{k.wert}</strong>
              <small>{k.wertNote}</small>
            </span>
            {k.feld ? <Teamfeld feld={k.feld} /> : null}
          </button>
        ))}
      </div>
      <div className="elm-kopf__tun">{tun}</div>
    </header>
  );
}
