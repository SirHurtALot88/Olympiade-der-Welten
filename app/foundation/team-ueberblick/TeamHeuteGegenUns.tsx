"use client";

/**
 * „HEUTE GEGEN UNS“ (27.12.): links auf dem Teamprofil des Tagesgegners. Auf einen Blick je Disziplin, wer im Rang vorne liegt,
 * darunter seine erwarteten Starter. Reine Anzeige aus `baueHeuteGegenUns` (dieselbe Schätzung wie auf der Startseite).
 */
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { URTEIL_WORT } from "@/app/foundation/start-kalender/GegnerVorschau";
import type { HeuteGegenUns } from "@/lib/foundation/start-kalender/heute-gegen-uns";
import type { VorschauDisziplin, VorschauSpieler } from "@/lib/foundation/start-kalender/gegner-vorschau";
import { minMaxText } from "@/lib/lineups/gegner-schaetzung";

type PortraitVon = (playerId: string) => { src: string | null; initials: string } | null;

const platz = (rang: number | null) => (rang != null ? `${rang}.` : "—");

type Portrait = { portraitVon: PortraitVon; onOpenPlayer: (playerId: string, activePlayerId: string) => void; starId: string | null };

function Spieler({ n, portraitVon, onOpenPlayer, starId }: { n: VorschauSpieler } & Portrait) {
  const p = portraitVon(n.playerId);
  const star = starId === n.playerId;
  return (
    <button type="button" className={star ? "is-star" : undefined} onClick={() => onOpenPlayer(n.playerId, n.playerId)} title={[n.name, n.teamName, star ? "Ihr gefährlichster Starter heute" : null].filter(Boolean).join(" · ")}>
      <OptimizedMediaImage src={p?.src ?? null} alt="" className="hgu-bild" width={36} height={36} loading="eager" fallbackLabel={p?.initials ?? "?"} />
      <span>
        {n.name}
        {star ? <i>Aufpassen</i> : null}
      </span>
      {n.spanne ? <b>{minMaxText(n.spanne)}</b> : null}
    </button>
  );
}

/** Vierergruppe: alle vier nach Rang, je Gegner sein stärkster erwarteter Starter. Wer vor uns liegt, ist orange, wer hinter uns, grün. */
function Gruppe({ d, ...rest }: { d: VorschauDisziplin } & Portrait) {
  const zeilen = [{ teamId: "", teamName: "Wir", rang: d.rangEigen }, ...d.feld].sort((a, b) => (a.rang ?? 999) - (b.rang ?? 999));
  const platzInGruppe = d.rangEigen == null ? null : 1 + d.feld.filter((g) => g.rang != null && g.rang < d.rangEigen!).length;
  const weitere = d.feldGroesse - d.feld.length;
  const ton = platzInGruppe == null ? "" : platzInGruppe === 1 ? " is-chance" : platzInGruppe >= d.feld.length ? " is-gefahr" : "";
  return (
    <>
      {platzInGruppe != null ? (
        <p className={`hgu-gruppe${ton}`}>
          Wir sind {platzInGruppe}. von {d.feld.length + 1}
          {weitere > 0 ? " der stärksten" : ""}
        </p>
      ) : null}
      <ul className="hgu-feld">
        {zeilen.map((z) => {
          const n = d.namen.find((x) => x.teamName === z.teamName);
          const art = !z.teamId ? "is-wir" : z.rang == null || d.rangEigen == null ? "" : z.rang < d.rangEigen ? "is-vor" : "is-hinter";
          return (
            <li key={z.teamId || "wir"} className={art || undefined}>
              <p>
                <b>{platz(z.rang)}</b>
                <span>{z.teamName}</span>
              </p>
              {n && z.teamId ? <Spieler n={n} {...rest} /> : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Duell({ d }: { d: VorschauDisziplin }) {
  return (
    <div className={`hgu-vs is-${d.urteil ?? "offen"}`}>
      <p>
        <small>Wir</small>
        <b>{platz(d.rangEigen)}</b>
      </p>
      <em>{d.urteil ? URTEIL_WORT[d.urteil] : "Noch kein Rang"}</em>
      <p>
        <small>Sie</small>
        <b>{platz(d.rangGegner)}</b>
      </p>
    </div>
  );
}

export default function TeamHeuteGegenUns({ v, portraitVon, onOpenPlayer }: { v: HeuteGegenUns; portraitVon: PortraitVon; onOpenPlayer: (playerId: string, activePlayerId: string) => void }) {
  const quelle = v.disziplinen.some((d) => d.rangQuelle === "saison") ? "Rang nach Saisonpunkten" : "Rang nach Kaderstärke";
  const rest: Portrait = { portraitVon, onOpenPlayer, starId: v.star?.playerId ?? null };
  return (
    <div className="hgu" data-testid="heute-gegen-uns">
      <p className="hgu-quelle">
        Spieltag {v.spieltag} · {v.heim ? "Heim" : "Auswärts"} · {quelle}
      </p>
      {v.disziplinen.map((d) => (
        <section key={d.disciplineId} className="hgu-d" data-testid={`heute-diszi-${d.disciplineId}`}>
          <h4>
            <DisziplinIkon disciplineId={d.disciplineId} label={d.name} size="1.4em" rand="0.35em" />
            {d.name}
          </h4>
          {d.art === "vierer" ? (
            <Gruppe d={d} {...rest} />
          ) : (
            <>
              <Duell d={d} />
              {d.namen.length > 0 ? (
                <ul className="hgu-namen">
                  {d.namen.map((n) => (
                    <li key={n.playerId}>
                      <Spieler n={n} {...rest} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="hgu-still">Wer antritt, ist noch nicht zu erkennen.</p>
              )}
            </>
          )}
        </section>
      ))}
      <p className="hgu-fuss">
        {v.verletzte.length > 0 ? `Verletzt bei ihnen: ${v.verletzte.slice(0, 3).map((x) => x.name).join(", ")}${v.verletzte.length > 3 ? ` und ${v.verletzte.length - 3} weitere` : ""}. ` : ""}
        {v.vermutung ? "Die Namen sind eine Vermutung." : ""}
      </p>
    </div>
  );
}
