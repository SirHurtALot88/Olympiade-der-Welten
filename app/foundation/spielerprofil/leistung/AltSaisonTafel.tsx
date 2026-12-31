"use client";

/** Reiter „Leistung“, frühere Saison: Spieltag, Disziplin, Gegner, Platz, PP. Lädt erst, wenn die Saison gewählt ist. */
import { useEffect, useState, type ReactNode } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { PassendText } from "@/components/foundation/PassendText";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { AltEinsatz, AltSaison } from "@/lib/foundation/spielerprofil-einsatz-saison-alt";

import { MedailleZeichen } from "../start/Zeichen";
import { Nix, RangKaestchen, SortKopf, de, type Richtung } from "./teile";

type Spalte = "st" | "disziplin" | "gegner" | "team" | "platz" | "medaille" | "pp";
const SPALTEN: ReadonlyArray<readonly [Spalte, string, string, "" | "li" | "mi"]> = [
  ["st", "ST", "Spieltag", ""],
  ["disziplin", "Disziplin", "Disziplin", "li"],
  ["gegner", "Gegner", "Gegner", "li"],
  ["team", "Team", "Ergebnis des Teams", "mi"],
  ["platz", "Platz", "Platz im ganzen Starterfeld", ""],
  ["medaille", "Medaille", "Medaille", "mi"],
  ["pp", "PP", "Player Points", ""],
];
const GRID = "minmax(0, 2.3fr) minmax(0, 9fr) minmax(0, 14fr) minmax(0, 4fr) minmax(0, 6fr) minmax(0, 4fr) minmax(0, 4fr)";

export function AltSaisonTafel({ saveId, playerId, saisonId, saisonName, gameState, label, wahl }: { saveId: string | null; playerId: string; saisonId: string; saisonName: string; gameState: GameState; label: (id: string) => string; wahl: ReactNode }) {
  const [stand, setStand] = useState<{ fuer: string; daten: AltSaison | null; fehler: boolean }>({ fuer: "", daten: null, fehler: false });
  const [sort, setSort] = useState<{ spalte: Spalte; richtung: Richtung }>({ spalte: "st", richtung: 1 });
  const fuer = `${saveId}|${playerId}|${saisonId}`;

  useEffect(() => {
    let abgebrochen = false;
    void (async () => {
      try {
        if (!saveId) throw new Error("kein_spielstand");
        const antwort = await fetch(`/api/player/einsatz-saison?${new URLSearchParams({ saveId, playerId, seasonId: saisonId })}`, { cache: "no-store" });
        if (!antwort.ok) throw new Error("fehler");
        const daten = (await antwort.json()) as AltSaison;
        if (!abgebrochen) setStand({ fuer, daten, fehler: false });
      } catch {
        if (!abgebrochen) setStand({ fuer, daten: null, fehler: true });
      }
    })();
    return () => {
      abgebrochen = true;
    };
  }, [fuer, saveId, playerId, saisonId]);

  const aktuell = stand.fuer === fuer ? stand : null;
  const daten = aktuell?.daten ?? null;
  const wert: Record<Spalte, (z: AltEinsatz) => number | string> = {
    st: (z) => z.spieltag,
    disziplin: (z) => label(z.disziplinId),
    gegner: (z) => z.gegner[0]?.name ?? "",
    team: (z) => (z.ergebnis === "S" ? 1 : z.ergebnis === "U" ? 2 : z.ergebnis === "N" ? 3 : 4),
    platz: (z) => z.platz ?? 9999,
    medaille: (z) => (z.medaille ? (z.platz ?? 9999) : 9999),
    pp: (z) => z.pp,
  };
  const zeilen = [...(daten?.zeilen ?? [])].sort((a, b) => {
    const x = wert[sort.spalte](a);
    const y = wert[sort.spalte](b);
    return (typeof x === "string" ? x.localeCompare(String(y), "de") : x - (y as number)) * sort.richtung || a.spieltag - b.spieltag;
  });
  const onSort = (spalte: Spalte) => setSort((alt) => ({ spalte, richtung: alt.spalte === spalte ? (alt.richtung === 1 ? -1 : 1) : spalte === "pp" ? -1 : 1 }));
  const teamVon = new Map(gameState.teams.map((t) => [t.teamId, t] as const));

  const zellen = (z: AltEinsatz): Record<Spalte, ReactNode> => {
    const team = z.gegner[0] ? teamVon.get(z.gegner[0].teamId) : null;
    const bild = team ? getTeamLogoModel(team) : null;
    return {
      st: z.spieltag,
      disziplin: (
        <>
          <DisziplinIkon disciplineId={z.disziplinId} label={label(z.disziplinId)} />
          <PassendText className="spl-dname" mindest={0.74}>{label(z.disziplinId)}</PassendText>
        </>
      ),
      gegner: z.gegner[0] ? (
        <span className="spl-gegner spl-tip">
          <OptimizedMediaImage className="spl-wappen" src={bild?.src} alt="" fallbackLabel={bild?.initials ?? "?"} loading="eager" />
          <PassendText className="spl-gname" title="" mindest={0.74}>{z.gegner[0].name}</PassendText>
          {z.gegner.length > 1 ? <small title={z.gegner.map((g) => g.name).join(", ")}>+{z.gegner.length - 1}</small> : null}
        </span>
      ) : (
        <Nix />
      ),
      team: z.ergebnis ? <span className={`splg-erg is-${z.ergebnis.toLowerCase()}`}>{z.ergebnis}</span> : <Nix />,
      platz:
        z.platz != null ? (
          <>
            <RangKaestchen rang={z.platz} von={z.feld} />
            <small className="spl-von">/ {z.feld}</small>
          </>
        ) : (
          <Nix />
        ),
      medaille: z.medaille ? <MedailleZeichen stufe={z.medaille} /> : null,
      pp: <b>{de(z.pp)}</b>,
    };
  };

  const hinweis = aktuell?.fehler
    ? "Diese Saison konnte nicht geladen werden."
    : !daten
      ? "Lädt …"
      : !daten.einzeln
        ? `Für ${saisonName} sind die einzelnen Einsätze nicht gespeichert.${daten.summe ? ` Bekannt sind nur die Summen: ${daten.summe.einsaetze} ${daten.summe.einsaetze === 1 ? "Einsatz" : "Einsätze"}, ${de(daten.summe.pp)} PP.` : ""}`
        : daten.zeilen.length === 0
          ? `Kein Einsatz in ${saisonName}.`
          : null;

  return (
    <section className="spl-tafel spl-einsaetze" data-testid="spielerprofil-einsatz-alt">
      <header>
        <h2>{saisonName}, Einsatz für Einsatz</h2>
        {daten?.einzeln && daten.summe ? <small>{`${daten.summe.einsaetze} ${daten.summe.einsaetze === 1 ? "Einsatz" : "Einsätze"}, ${de(daten.summe.pp)} PP`}</small> : null}
        {wahl}
      </header>
      {hinweis ? (
        <p className="splg-leer" data-testid="spielerprofil-einsatz-alt-hinweis">{hinweis}</p>
      ) : (
        <div className="spl-tabelle" role="table" aria-label={`${saisonName}: Einsatz für Einsatz`} style={{ ["--spl-spalten" as string]: GRID }}>
          <div className="splg-kopf" role="rowgroup">
            <div className="spl-kz" role="row">
              {SPALTEN.map(([id, titel, tipp, seite]) => (
                <SortKopf key={id} testId="alt" spalte={id} sort={sort} onSort={onSort} titel={tipp} className={seite || undefined}>
                  {titel}
                </SortKopf>
              ))}
            </div>
          </div>
          <div className="spl-koerper" role="rowgroup">
            {zeilen.map((z) => {
              const k = zellen(z);
              return (
                <div key={z.schluessel} role="row" className="spl-z" data-testid="spielerprofil-einsatz-alt-zeile">
                  {SPALTEN.map(([id, , , seite]) => (
                    <span key={id} role="cell" className={seite || undefined}>
                      {k[id]}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
