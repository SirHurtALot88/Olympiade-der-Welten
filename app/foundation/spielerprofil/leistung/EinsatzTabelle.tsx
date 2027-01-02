"use client";

/**
 * „Einsatz für Einsatz“: je Spieltag eine Zeile, vier Spaltengruppen, sortierbar, Bestwerte unterstrichen, jede gerechnete Zelle mit
 * Auflistung im Hover. Spieltage ohne Einsatz sagen in einer breiten Zeile, warum. Kommende Erwartungen sind Schätzungen
 * (gestrichelt und blass). Gezeigt wird der GEBUCHTE Platz (`platz`), nie `platzNachPp`.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { PassendText } from "@/components/foundation/PassendText";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import {
  ERSTE_RICHTUNG,
  ausfallText,
  bestwerteDerSaison,
  sortiereZeilen,
  verletzungFuerSpieltag,
  zeilenHinweise,
  type LeistungSpalte,
} from "@/lib/foundation/spielerprofil-leistung-ansicht";
import type { SaisonLeistung, SaisonLeistungVerletzung, SaisonZeile } from "@/lib/foundation/spielerprofil-leistung-saison";
import { spieltagNummer, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import type { ProfilMarke } from "@/lib/foundation/sprung";

import { FARBE } from "../../KlassenFarbTag";
import { HoverListe, type HoverZeile } from "../gemeinsam/HoverListe";
import { MedailleZeichen } from "../start/Zeichen";
import { Delta, NIX, Nix, RangKaestchen, SortKopf, Tipp, de, vz, type Richtung } from "./teile";

/** [Spalte, Kopf, Hover-Titel des Kopfs, Ausrichtung, Breite in fr]; `null` = Lücke zwischen zwei Gruppen. */
const SPALTEN: ReadonlyArray<readonly [LeistungSpalte, ReactNode, string, "" | "li" | "mi", number] | null> = [
  ["st", "ST", "Spieltag", "", 2.3],
  ["disziplin", "Disziplin", "Disziplin", "li", 9],
  ["gegner", "Gegner", "Gegner", "li", 11.4],
  ["team", "Team", "Ergebnis des Teams und Tabellenpunkte", "mi", 3.8],
  null,
  ["eignung", "Eignung", "Eignung in der Disziplin", "", 4],
  ["erw", "Erw.", "Erwartete Player Points", "", 2.9],
  ["pp", "PP", "Player Points", "", 2.9],
  ["delta", "± Erw.", "Abstand zur Erwartung", "", 4.2],
  ["platz", "Platz", "Platz im ganzen Starterfeld", "", 5.7],
  ["medaille", <span key="m" className="spl-kopfmed"><MedailleZeichen stufe="gold" /></span>, "Medaille", "mi", 1.9],
  ["teamplatz", "im Team", "Platz im eigenen Team", "", 3.9],
  null,
  ["form", "Form", "Form nach dem Spieltag", "", 4.9],
  ["karte", "Karte", "Gespielte Formkarte", "mi", 3],
  ["zeichen", "★", "Kapitän, Spieler des Spieltags, Sperre", "mi", 3],
  ["support", "Support", "Hilfen gegeben und bekommen", "", 3.8],
  null,
  ["ppg", "PP ges.", "Player Points gesamt nach diesem Spieltag", "", 3.6],
  ["rang", "Rang", "PP-Rang nach diesem Spieltag, beide Ligen", "", 3.4],
  null,
  ["hinweis", "Hinweis", "Hinweis zum Spieltag", "li", 12.6],
];
const gridFuer = (ppBreite?: number) => SPALTEN.map((s) => `minmax(0, ${s ? (s[0] === "pp" && ppBreite ? ppBreite : s[4]) : 0.5}fr)`).join(" ");
const GRID = gridFuer();
/** Mit dem Posten „Einsatz +x“ (Regel `einsatzPp`) braucht die PP-Spalte mehr Platz. */
const GRID_EINSATZ = gridFuer(4.6);
const GRUPPEN: ReadonlyArray<readonly [string, number]> = [["Spieltag", 4], ["Leistung", 7], ["Zustand und Drumherum", 4], ["Saison danach", 2]];

export type EinsatzTabelleProps = {
  leistung: SaisonLeistung;
  gameState: GameState;
  name: string;
  saisonName: string;
  aktuellerSpieltag: number | null;
  label: (disziplinId: string) => string;
  /** Vergleichsfeld der Stufenfarbe je Disziplin (beste sechs je Kader der Liga). */
  eignungsFeld: (disziplinId: string) => ReadonlyArray<number> | undefined;
  feldName?: string;
  verletzungen: ReadonlyArray<SaisonLeistungVerletzung>;
  leer: string;
  onOpenBestenliste?: () => void;
  /** Saison-Auswahl im Kopf der Tabelle. */
  wahl?: ReactNode;
  /** Frühere Saison: Summenzeile „Saison gesamt“ statt „Saison bisher“. */
  abgeschlossen?: boolean;
  /** Sprung-Karte: nur ein Bereich bzw. eine Disziplin, oder ein Spieltag aufgeklappt. */
  marke?: ProfilMarke | null;
  achseVon?: (disziplinId: string) => AchseId | string;
  onFilterAus?: () => void;
  onEignung?: (disziplinId: string) => void;
};

export function EinsatzTabelle({ leistung: l, gameState, name, saisonName, aktuellerSpieltag, label, eignungsFeld, feldName, verletzungen, leer, onOpenBestenliste, wahl, abgeschlossen, marke, achseVon, onFilterAus, onEignung }: EinsatzTabelleProps) {
  const [sort, setSort] = useState<{ spalte: LeistungSpalte; richtung: Richtung }>({ spalte: "st", richtung: 1 });
  const onSort = (spalte: LeistungSpalte) =>
    setSort((alt) => ({ spalte, richtung: alt.spalte === spalte ? (alt.richtung === 1 ? -1 : 1) : ERSTE_RICHTUNG[spalte] }));

  const teamVon = new Map(gameState.teams.map((t) => [t.teamId, t] as const));
  const teamName = (id: string) => teamVon.get(id)?.name ?? id;
  const best = bestwerteDerSaison(l.zeilen);
  const istHeute = (z: SaisonZeile) => z.art === "heute" || (z.spieltag === aktuellerSpieltag && z.art !== "gespielt" && z.ppGesamt == null);
  const hinweisText = (z: SaisonZeile) =>
    !z.disziplinId && z.art !== "gespielt" ? null : zeilenHinweise(z, istHeute(z))[0]?.text ?? null;
  // Sprung-Karte: Filter auf Bereich oder Disziplin (auch geplante Einsätze zählen mit), Spieltag wird aufgeklappt.
  const filterDisziplin = marke?.disziplinId ?? null;
  const filterBereich = marke?.bereich ?? null;
  const passt = (z: SaisonZeile) => {
    const ids = z.disziplinId ? [z.disziplinId as string] : (z.disziplinen as string[]);
    if (filterDisziplin) return ids.includes(filterDisziplin);
    if (filterBereich) return ids.some((id) => achseVon?.(id) === filterBereich);
    return true;
  };
  const gefiltert = Boolean(filterDisziplin || filterBereich);
  const zeilen = sortiereZeilen(l.zeilen, sort.spalte, sort.richtung, { label, hinweis: hinweisText }).filter(passt);
  const gefilterteEinsaetze = gefiltert ? zeilen.filter((z) => z.art === "gespielt") : [];
  const offenerSpieltag = marke?.spieltag ?? null;
  const offeneZeile = useRef<HTMLDivElement>(null);
  useEffect(() => {
    offeneZeile.current?.scrollIntoView?.({ block: "nearest" });
  }, [offenerSpieltag]);
  const bereichName: Record<string, string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };
  const vorZeile = new Map(l.zeilen.map((z, i) => [z.schluessel, l.zeilen[i - 1] ?? null] as const));

  const besser = (istBest: boolean, inhalt: ReactNode) => (istBest ? <span className="spl-best">{inhalt}</span> : inhalt);

  const wappen = (teamId: string) => {
    const team = teamVon.get(teamId);
    const bild = team ? getTeamLogoModel(team) : null;
    return <OptimizedMediaImage className="spl-wappen" src={bild?.src} alt="" fallbackLabel={bild?.initials ?? "?"} loading="eager" />;
  };

  /* ---------------------------------------------------------------- Hover je Zelle */
  const tippTeam = (z: SaisonZeile) => {
    const t = z.team!;
    const art = t.bilanz === "3P" ? "Sieg mit 3 Punkten" : t.bilanz === "2P" ? "Sieg" : t.bilanz === "U" ? "Unentschieden" : t.bilanz === "N" ? "Niederlage" : "Ohne Wertung";
    return (
      <HoverListe
        titel={`${teamName(t.teamId)} · ${label(z.disziplinId!)}`}
        zeilen={[
          { name: `Team-Wert ${teamName(t.teamId)}`, wert: de(t.teamWert) },
          ...t.gegner.map((g) => ({ name: `Team-Wert ${g.name}`, wert: de(g.teamWert) })),
          { name: art, wert: t.punkte != null ? `${de(t.punkte, t.punkte % 1 === 0 ? 0 : 1)} P` : NIX, summe: true },
          ...(t.anteilProzent != null ? [{ name: `Anteil von ${name} am Team-Wert`, wert: `${t.anteilProzent} %` }] : []),
        ]}
      />
    );
  };

  const tippGegner = (z: SaisonZeile) => <HoverListe titel={z.gegner.length > 1 ? "Gegner" : "Gegner an diesem Spieltag"} zeilen={z.gegner.map((g) => ({ name: g.name }))} />;

  const tippPp = (z: SaisonZeile) => {
    const t = z.zerlegung;
    const platzZeile: HoverZeile = { name: z.platz != null ? `Platz ${z.platz} von ${z.feld}` : "Platz", wert: `${de(z.pp)} PP` };
    const einsatzZeilen: HoverZeile[] = z.einsatzPp ? [{ name: "davon für harten Einsatz", wert: vz(z.einsatzPp) }] : [];
    if (!t) {
      return (
        <HoverListe
          titel={`So kamen ${de(z.pp)} PP zustande`}
          zeilen={[{ name: `Eignung in ${label(z.disziplinId!)}`, wert: z.eignung != null ? de(z.eignung) : z.eignungSpanne ?? NIX }, platzZeile, ...einsatzZeilen]}
          fuss={l.nebel ? "Anteile fremder Spieler sind nicht bekannt." : "Für diesen Einsatz ist keine Zerlegung gespeichert."}
        />
      );
    }
    return (
      <HoverListe
        titel={`So kamen ${de(z.pp)} PP zustande`}
        zeilen={[
          { name: `Eignung in ${label(z.disziplinId!)}`, wert: de(t.eignung) },
          { name: t.formVorher != null ? `Form vorher ${de(t.formVorher, 0)}` : "Form", wert: vz(t.form) },
          t.kartenwert != null
            ? { name: `Formkarte ${vz(t.kartenwert, 0)}${t.farbbonus ? " mit Farbbonus" : ""}`, wert: vz(t.formkarte) }
            : { name: "Formkarte", wert: t.formkarte !== 0 ? vz(t.formkarte) : "keine" },
          { name: "Kapitän", wert: t.kapitaen !== 0 ? vz(t.kapitaen) : "nein" },
          ...(t.verletzung !== 0 ? [{ name: "Verletzung", wert: vz(t.verletzung) }] : []),
          ...(t.rolle !== 0 ? [{ name: "Rolle des Platzes", wert: vz(t.rolle) }] : []),
          ...(t.rest !== 0 ? [{ name: "Moral, Mutator und Übriges", wert: vz(t.rest) }] : []),
          { name: "Wert im Wettkampf", wert: de(t.wert), summe: true },
          platzZeile, ...einsatzZeilen,
        ]}
        fuss="Die Anteile sind Punkte im Wettkampfwert."
      />
    );
  };

  const tippErw = (z: SaisonZeile) => {
    if (z.art !== "gespielt") {
      return (
        <HoverListe
          titel={`Schätzung für Spieltag ${z.spieltag}`}
          zeilen={[
            { name: `Eignung in ${label(z.disziplinId!)}`, wert: z.eignung != null ? de(z.eignung) : NIX },
            { name: "Erwartet", wert: `${de(z.erwartet)} PP`, summe: true },
          ]}
          fuss={z.erwartetQuelle === "disziplin" ? "Geschätzt aus dem letzten Feld dieser Disziplin." : "Geschätzt aus den PP der Saison."}
        />
      );
    }
    return z.erwartet == null ? (
      <HoverListe titel="Gegen die Erwartung" fuss={l.nebel ? "Bei fremden Spielern nicht bekannt." : "Für diesen Einsatz ist keine Erwartung gespeichert."} />
    ) : (
      <HoverListe
        titel="Gegen die Erwartung"
        zeilen={[
          { name: z.eignung != null ? `Eignung ${de(z.eignung)} lässt erwarten` : "Erwartet", wert: `${de(z.erwartet)} PP` },
          { name: "Gebucht", wert: `${de(z.pp)} PP` },
          { name: "Unterschied", wert: vz(z.delta), summe: true },
        ]}
      />
    );
  };

  const tippPlatz = (z: SaisonZeile) => {
    const p = z.platz!;
    const fuss = p <= 3 ? "Zählt als Top 10 und als Medaille." : p <= 10 ? "Zählt als Top 10." : p <= 25 ? "Zählt als Top 25." : p <= 50 ? "Zählt als Top 50." : null;
    return (
      <HoverListe
        titel={`${label(z.disziplinId!)} · Spieltag ${z.spieltag} · ${z.feld} Starter`}
        zeilen={z.starter.map((s) => ({
          name: s.ich ? <b className="spl-ich">{s.platz}. {s.name}</b> : `${s.platz}. ${s.name}`,
          wert: `${de(s.pp)} PP`,
          summe: s.ich && s.platz > 3,
        }))}
        fuss={fuss}
      />
    );
  };

  const tippImTeam = (z: SaisonZeile) => (
    <HoverListe
      titel={`${z.team ? teamName(z.team.teamId) : "Im Team"} in ${label(z.disziplinId!)}`}
      zeilen={z.teamListe.map((s) => ({ name: s.ich ? <b className="spl-ich">{s.platz}. {s.name}</b> : `${s.platz}. ${s.name}`, wert: `${de(s.pp)} PP` }))}
    />
  );

  const tippForm = (z: SaisonZeile) => {
    const f = z.form!;
    return (
      <HoverListe
        titel={`Form nach Spieltag ${z.spieltag}`}
        zeilen={[
          { name: "Form vorher", wert: de(f.vorher, 0) },
          { name: "Veränderung am Spieltag", wert: vz(f.delta, 0) },
          ...(f.bremse ? [{ name: f.bremse.art === "erschoepfung" ? "Darin: Bremse durch Erschöpfung" : "Darin: Bremse durch Verletzung", wert: vz(-Math.abs(f.bremse.punkte), 0) }] : []),
          { name: "Form danach", wert: de(f.nachher, 0), summe: true },
        ]}
      />
    );
  };

  const tippKarte = (z: SaisonZeile) => {
    const k = z.karte!;
    const farbe = k.farbe ? FARBE[k.farbe as keyof typeof FARBE] : null;
    return (
      <HoverListe
        titel="Gespielte Formkarte"
        zeilen={[
          { name: "Farbe", wert: farbe?.achse ?? NIX },
          { name: "Wert der Karten", wert: vz(k.wert, 0) },
          { name: "Farbbonus", wert: k.farbbonus == null ? NIX : k.farbbonus ? "ja" : "nein" },
          ...(z.zerlegung ? [{ name: "Wirkung im Wettkampfwert", wert: vz(z.zerlegung.formkarte), summe: true }] : []),
        ]}
        fuss="Farbbonus: Die Kartenfarbe passt zur Klassenfarbe."
      />
    );
  };

  const tippSupport = (z: SaisonZeile) => {
    const s = z.support!;
    const extra: HoverZeile[] = [
      ...(s.gezogen > 0 ? [{ name: "Davon hochgezogen", wert: s.gezogen }] : []),
      ...(s.geschoben > 0 ? [{ name: "Davon angeschoben", wert: s.geschoben }] : []),
      ...(s.heilZahl ? [{ name: "Davon geheilt", wert: s.heilZahl }] : []),
      ...(s.abfangZahl ? [{ name: "Davon abgefangen", wert: s.abfangZahl }] : []),
      ...(s.opferSek >= 0.05 ? [{ name: "Dafür geopferte Sekunden", wert: de(s.opferSek) }] : []),
    ];
    return <HoverListe titel={`Support in ${label(z.disziplinId!)}`} zeilen={[{ name: "Hilfen gegeben", wert: s.gegeben }, { name: "Hilfen bekommen", wert: s.bekommen }, ...extra]} />;
  };

  const tippStand = (z: SaisonZeile) => {
    const vor = vorZeile.get(z.schluessel);
    const vorher = z.ppRangVorher ?? vor?.ppRang ?? null;
    const diff = vorher != null && z.ppRang != null ? vorher - z.ppRang : null;
    return (
      <HoverListe
        titel={`Stand nach Spieltag ${z.spieltag}`}
        zeilen={[
          { name: "Player Points gesamt", wert: de(z.ppGesamt) },
          { name: "PP-Rang, beide Ligen", wert: z.ppRang != null ? `${z.ppRang} von ${z.ppRangVon}` : NIX },
          { name: "Veränderung", wert: diff == null ? NIX : diff === 0 ? "±0" : diff > 0 ? `▲ ${diff} Plätze` : `▼ ${-diff} Plätze` },
          ...(z.platzImKader != null ? [{ name: "Platz im Kader", wert: `${z.platzImKader}.` }] : []),
        ]}
      />
    );
  };

  /* ---------------------------------------------------------------- Zellen */
  const gegnerZelle = (z: SaisonZeile) =>
    z.gegner.length === 0 ? (
      <Nix />
    ) : (
      <Tipp inhalt={tippGegner(z)} className="spl-gegner">
        {wappen(z.gegner[0]!.teamId)}
        <PassendText className="spl-gname" title="" mindest={0.74}>{z.gegner[0]!.name}</PassendText>
        {z.gegner.length > 1 ? <small>+{z.gegner.length - 1}</small> : null}
      </Tipp>
    );

  const disziplinZelle = (z: SaisonZeile) =>
    z.disziplinId ? (
      <>
        <DisziplinIkon disciplineId={z.disziplinId} label={label(z.disziplinId)} />
        <PassendText className="spl-dname" mindest={0.74}>{label(z.disziplinId)}</PassendText>
      </>
    ) : (
      <>
        {z.disziplinen.map((d) => (
          <DisziplinIkon key={d} disciplineId={d} label={label(d)} />
        ))}
        {/* Offener Spieltag ohne jede Vorhersage (Nebel): noch offen, nicht „kein Einsatz“. */}
        <span className="spl-nix spl-dname">
          {(z.art === "heute" || z.art === "kommt") && z.aufgestellt == null && !z.kaderRaenge ? "noch offen" : "kein Einsatz"}
        </span>
      </>
    );

  const standZellen = (z: SaisonZeile) => ({
    ppg: z.ppGesamt != null ? <Tipp inhalt={tippStand(z)}>{de(z.ppGesamt)}</Tipp> : null,
    rang:
      z.ppRang != null && z.ppRangVon != null ? (
        <Tipp inhalt={tippStand(z)}>
          <RangKaestchen rang={z.ppRang} von={z.ppRangVon} />
        </Tipp>
      ) : null,
  });

  const zellen = (z: SaisonZeile): Partial<Record<LeistungSpalte, ReactNode>> => {
    const gespielt = z.art === "gespielt";
    const h = zeilenHinweise(z, istHeute(z));
    const hinweis = h[0] ? (
      <Tipp inhalt={<HoverListe titel={`Spieltag ${z.spieltag}`} zeilen={h.map((x) => ({ name: x.text }))} />} className={`spl-hinweis is-${h[0].ton}`}>
        <PassendText className="spl-hinweis__t" title="" mindest={0.74}>
          {h[0].text}
        </PassendText>
      </Tipp>
    ) : null;
    const basis = { st: z.spieltag, disziplin: disziplinZelle(z), gegner: gegnerZelle(z), ...standZellen(z), hinweis };
    if (!gespielt) {
      return {
        ...basis,
        eignung: z.eignung != null ? <span className="spl-schaetz">{de(z.eignung)}</span> : null,
        erw: z.erwartet != null ? <Tipp inhalt={tippErw(z)} className="spl-blass">{de(z.erwartet)}</Tipp> : null,
      };
    }
    const feld = eignungsFeld(z.disziplinId!);
    const untergrenze = z.eignungSpanne ? Number.parseInt(z.eignungSpanne, 10) : null;
    return {
      ...basis,
      team: z.team ? (
        <Tipp inhalt={tippTeam(z)} className={`splg-erg is-${(z.team.ergebnis ?? "o").toLowerCase()}`}>
          {z.team.ergebnis ?? NIX}
          {z.team.punkte != null ? <i>{de(z.team.punkte, z.team.punkte % 1 === 0 ? 0 : 1)} P</i> : null}
        </Tipp>
      ) : (
        <Nix />
      ),
      eignung:
        z.eignung != null ? (
          <WertKaestchen wert={z.eignung} skala="liga" feld={feld} feldName={feldName} text={de(z.eignung)} />
        ) : z.eignungSpanne ? (
          <WertKaestchen wert={untergrenze} skala="liga" feld={feld} feldName={feldName} text={z.eignungSpanne} nebel />
        ) : (
          <Nix />
        ),
      erw: z.erwartet != null ? <Tipp inhalt={tippErw(z)}>{de(z.erwartet)}</Tipp> : <Nix />,
      pp: (
        <Tipp inhalt={tippPp(z)} testId="spielerprofil-leistung-pp">
          {z.einsatzPp ? (
            <span className="splg-ppzelle">
              {besser(best.pp != null && z.pp === best.pp, <b>{de(z.pp)}</b>)}
              <i className="splg-einsatz">Einsatz {vz(z.einsatzPp)}</i>
            </span>
          ) : (
            besser(best.pp != null && z.pp === best.pp, <b>{de(z.pp)}</b>)
          )}
        </Tipp>
      ),
      delta: z.delta != null ? <Tipp inhalt={tippErw(z)}>{besser(best.delta != null && z.delta === best.delta, <Delta wert={z.delta} />)}</Tipp> : <Nix />,
      platz:
        z.platz != null && z.feld != null ? (
          <Tipp inhalt={tippPlatz(z)}>
            <RangKaestchen rang={z.platz} von={z.feld} />
            {besser(best.platz != null && z.platz === best.platz, <small className="spl-von">/ {z.feld}</small>)}
          </Tipp>
        ) : (
          <Nix />
        ),
      medaille: z.medaille ? (
        <Tipp inhalt={<HoverListe titel={z.medaille === "gold" ? "Gold" : z.medaille === "silber" ? "Silber" : "Bronze"} zeilen={[{ name: `Platz ${z.platz} von ${z.feld}`, wert: `${de(z.pp)} PP` }]} />}>
          <MedailleZeichen stufe={z.medaille} />
        </Tipp>
      ) : null,
      teamplatz:
        z.platzImTeam != null ? (
          <Tipp inhalt={tippImTeam(z)}>
            {z.platzImTeam}.<small>/ {z.teamListe.length}</small>
          </Tipp>
        ) : (
          <Nix />
        ),
      form: z.form ? (
        <Tipp inhalt={tippForm(z)}>
          {besser(best.form != null && z.form.nachher === best.form, de(z.form.nachher, 0))}
          <Delta wert={z.form.delta} stellen={0} />
        </Tipp>
      ) : (
        <Nix />
      ),
      karte: z.karte ? (
        <Tipp inhalt={tippKarte(z)}>
          <span className="spl-karte" style={{ background: (z.karte.farbe ? FARBE[z.karte.farbe as keyof typeof FARBE]?.farbe : null) ?? "var(--bc-leise)" }}>
            {vz(z.karte.wert, 0)}
          </span>
        </Tipp>
      ) : (
        <Nix />
      ),
      zeichen: (
        <span className="spl-zeichen">
          {z.kapitaen ? (
            <Tipp inhalt={<HoverListe titel="Kapitän an diesem Spieltag" zeilen={[]} />}>
              <i className="spl-binde" aria-label="Kapitän">C</i>
            </Tipp>
          ) : null}
          {z.spielerDesSpieltags ? (
            <Tipp
              inhalt={
                <HoverListe
                  titel="Spieler des Spieltags"
                  zeilen={l.kopf.spielerDesSpieltags.liste
                    .filter((t) => t.spieltag === z.spieltag)
                    .flatMap((t) => [{ name: "Bester Wert des Spieltags", wert: `${de(t.pp)} PP` }, ...(t.zweiter ? [{ name: `Zweiter: ${t.zweiter.name}`, wert: `${de(t.zweiter.pp)} PP` }] : [])])}
                />
              }
            >
              <span className="spl-stern" aria-label="Spieler des Spieltags">★</span>
            </Tipp>
          ) : null}
          {z.sperreAusgeloest ? (
            <Tipp inhalt={<HoverListe titel={z.sperreAusgeloest === "rot" ? "Rote Karte" : "5. gelbe Karte"} zeilen={[{ name: "Folge", wert: "Sperre" }]} />}>
              <i className={`spl-kt is-${z.sperreAusgeloest === "rot" ? "rot" : "gelb"}`} aria-label="Sperre" />
            </Tipp>
          ) : null}
        </span>
      ),
      support: z.support && z.support.gegeben + z.support.bekommen > 0 ? (
        <Tipp inhalt={tippSupport(z)}>
          {z.support.gegeben} · {z.support.bekommen}
        </Tipp>
      ) : (
        <Nix />
      ),
    };
  };

  const zelle = (z: SaisonZeile, i: number, inhalt: ReactNode) => {
    const s = SPALTEN[i];
    return s ? (
      <span key={s[0]} role="cell" className={s[3] || undefined} data-sprung={s[0] === "form" ? "form" : undefined}>
        {inhalt}
      </span>
    ) : (
      <span key={`l${i}`} className="spl-lk" aria-hidden="true" />
    );
  };

  const zeile = (z: SaisonZeile) => {
    const k = zellen(z);
    const klasse = istHeute(z) ? " is-aktiv" : z.art === "kommt" || z.art === "heute" ? " is-kommt" : z.art !== "gespielt" ? " is-aus" : "";
    const breit = z.art !== "gespielt" && !z.disziplinId;
    const breitVon = SPALTEN.findIndex((s) => s?.[0] === "eignung");
    const breitBis = SPALTEN.findIndex((s) => s?.[0] === "support");
    const offen = offenerSpieltag != null && z.spieltag === offenerSpieltag;
    const reihe = (
      <div key={z.schluessel} ref={offen ? offeneZeile : undefined} role="row" className={`spl-z${klasse}`} data-sprung-markiert={offen ? "" : undefined} data-art={z.art} data-testid={`spielerprofil-leistung-zeile-${z.spieltag}`}>
        {SPALTEN.map((s, i) => {
          if (breit && i > breitVon && i <= breitBis) return null;
          if (breit && i === breitVon) {
            const offen = z.art === "heute" || z.art === "kommt" || (z.ppGesamt == null && z.spieltag >= (aktuellerSpieltag ?? 0));
            const verletzung = z.art === "verletzt" ? verletzungFuerSpieltag(verletzungen, l.saisonId, z.spieltag, (id) => spieltagNummer(id) ?? 0) : null;
            const text = ausfallText(z, label, verletzung, offen);
            return (
              <span key="breit" role="cell" className="spl-breit" style={{ gridColumn: `span ${breitBis - breitVon + 1}` }}>
                {z.art === "verletzt" ? <i className="spl-kreuz" aria-hidden="true">+</i> : null}
                <Tipp inhalt={<HoverListe titel={`Spieltag ${z.spieltag}`} fuss={text} />} className="spl-breit__t">
                  <PassendText className="spl-breit__p" title="" mindest={0.8}>
                    {text}
                  </PassendText>
                </Tipp>
              </span>
            );
          }
          return zelle(z, i, s ? k[s[0]] ?? null : null);
        })}
      </div>
    );
    if (!offen || z.art !== "gespielt") return reihe;
    return (
      <div key={z.schluessel} role="rowgroup">
        {reihe}
        <div className="spl-auf" data-testid="spielerprofil-leistung-aufgeklappt">
          <div className="spl-auf__t">{tippPp(z)}</div>
          {z.form ? <div className="spl-auf__t">{tippForm(z)}</div> : null}
        </div>
      </div>
    );
  };

  /* ---------------------------------------------------------------- Fußzeilen */
  const b = l.summe.bilanz;
  const summeZellen: Partial<Record<LeistungSpalte, ReactNode>> = {
    disziplin: <span className="spl-dname">{abgeschlossen ? "Saison gesamt" : "Saison bisher"}</span>,
    gegner: <span className="spl-gname">{`${l.summe.einsaetze} von ${l.summe.spieltage} Spieltagen`}</span>,
    team: (
      <Tipp
        inhalt={
          <HoverListe
            titel={`Team-Bilanz mit ${name}`}
            zeilen={[
              { name: "Siege mit 3 Punkten", wert: b.dreiP },
              { name: "Siege mit 2 Punkten", wert: b.zweiP },
              { name: "Unentschieden", wert: b.u },
              { name: "Niederlagen", wert: b.n },
              { name: "Punkte", wert: de(l.summe.teamPunkte, 0), summe: true },
            ]}
          />
        }
      >
        {de(l.summe.teamPunkte, 0)} P
      </Tipp>
    ),
    erw: de(l.summe.erwartet),
    pp: <b>{de(l.summe.pp)}</b>,
    delta: l.summe.delta != null ? <Delta wert={l.summe.delta} /> : <Nix />,
    // Erwartung gibt es nur fuer Einsaetze ab dem Speichern: sonst passten Erw., PP und Abstand der Summenzeile fuers Auge nicht zusammen.
    platz:
      l.summe.delta != null && l.kopf.erwartung && l.kopf.erwartung.ohneErwartung > 0 ? (
        <span className="spl-ausn">{`aus ${l.kopf.erwartung.von} ${l.kopf.erwartung.von === 1 ? "Einsatz" : "Einsätzen"}`}</span>
      ) : null,
    karte: l.summe.karten ? `${l.summe.karten} ×` : <Nix />,
    support: l.summe.supportGegeben + l.summe.supportBekommen > 0 ? `${l.summe.supportGegeben} · ${l.summe.supportBekommen}` : <Nix />,
    ppg: de(l.summe.pp),
    rang: l.summe.ppRang != null ? <RangKaestchen rang={l.summe.ppRang} von={l.kopf.pp.rangVon} /> : null,
  };
  const s = l.schnitt;
  const schnittZellen: Partial<Record<LeistungSpalte, ReactNode>> = {
    disziplin: <span className="spl-dname">Ø je Einsatz</span>,
    team: s.teamPunkte != null ? `${de(s.teamPunkte, 2)} P` : <Nix />,
    eignung: s.eignung != null ? de(s.eignung) : <Nix />,
    erw: de(s.erwartet, 2),
    pp: de(s.pp, 2),
    delta: s.delta != null ? <Delta wert={s.delta} stellen={2} /> : <Nix />,
    platz: s.platz != null ? de(s.platz) : <Nix />,
    teamplatz: s.platzImTeam != null ? de(s.platzImTeam) : <Nix />,
    form: s.form != null ? de(s.form, 0) : <Nix />,
  };
  // FC (Chris, 25.12.): dieselbe Rechnung wie die Kachel „Hochrechnung“, als Zeile unter der Tabelle. Ein Rang wird dafür nicht gerechnet.
  const hoch = l.kopf.hochrechnung;
  const fcZellen: Partial<Record<LeistungSpalte, ReactNode>> | null = hoch
    ? {
        disziplin: (
          <Tipp
            inhalt={<HoverListe titel="Forecast bis Saisonende" zeilen={[{ name: "Bisher gebucht", wert: `${de(hoch.gebucht)} PP` }, ...hoch.offen.map((o) => ({ name: `Spieltag ${o.spieltag}, ${label(o.disziplinId)} (erwartet)`, wert: de(o.erwartet) })), { name: "Forecast", wert: `${de(hoch.pp)} PP`, summe: true }]} fuss="Schätzung: geplante Einsätze mit Stammplatz, Ausfälle abgezogen." />}
          >
            <span className="spl-dname">FC Saisonende</span>
          </Tipp>
        ),
        gegner: <span className="spl-gname">{`Prognose: ${hoch.einsaetze} ${hoch.einsaetze === 1 ? "Einsatz" : "Einsätze"}`}</span>,
        pp: <b>{de(hoch.pp)}</b>,
        ppg: de(hoch.pp),
      }
    : null;

  return (
    <section className="spl-tafel spl-einsaetze" data-testid="spielerprofil-einsatztabelle">
      <header>
        <h2>{saisonName}, Einsatz für Einsatz</h2>
        <small>unterstrichen ist der Bestwert der Saison</small>
        {onOpenBestenliste ? (
          <button type="button" className="spl-schild" onClick={onOpenBestenliste} data-testid="spielerprofil-leistung-bestenliste">
            Alle Spieler · Bestenliste
          </button>
        ) : null}
        {wahl}
      </header>
      {l.summe.spieltage === 0 && l.summe.einsaetze === 0 ? <p className="splg-leer">{leer}</p> : null}
      {gefiltert ? (
        <div className="spl-filter" data-testid="spielerprofil-leistung-filter">
          <b>Nur {filterDisziplin ? label(filterDisziplin) : bereichName[filterBereich!]}</b>
          <span>
            {gefilterteEinsaetze.length === 0
              ? "noch kein Einsatz"
              : `${gefilterteEinsaetze.length} ${gefilterteEinsaetze.length === 1 ? "Einsatz" : "Einsätze"} · ${de(gefilterteEinsaetze.reduce((a, z) => a + (z.pp ?? 0), 0))} PP`}
          </span>
          {filterDisziplin && onEignung ? (
            <button type="button" className="spl-schild" onClick={() => onEignung(filterDisziplin)}>
              Eignung in {label(filterDisziplin)}
            </button>
          ) : null}
          <button type="button" className="spl-schild" onClick={onFilterAus} data-testid="spielerprofil-leistung-filter-aus">
            Alle Spieltage zeigen
          </button>
        </div>
      ) : null}
      <div className="spl-tabelle" role="table" aria-label={`${saisonName}: Einsatz für Einsatz`} style={{ ["--spl-spalten" as string]: l.zeilen.some((z) => z.einsatzPp) ? GRID_EINSATZ : GRID }}>
        <div className="splg-kopf" role="rowgroup">
          <div className="spl-gruppen" aria-hidden="true">
            {GRUPPEN.map(([titel, n], i) => (
              <span key={titel} style={{ gridColumn: `${GRUPPEN.slice(0, i).reduce((a, [, c]) => a + c + 1, 1)} / span ${n}` }}>
                {titel}
              </span>
            ))}
          </div>
          <div className="spl-kz" role="row">
            {SPALTEN.map((sp, i) =>
              sp ? (
                <SortKopf key={sp[0]} testId="einsatz" spalte={sp[0]} sort={sort} onSort={onSort} titel={sp[2]} className={sp[3] || undefined}>
                  {sp[1]}
                </SortKopf>
              ) : (
                <span key={`l${i}`} aria-hidden="true" />
              ),
            )}
          </div>
        </div>
        <div className="spl-koerper" role="rowgroup">
          {zeilen.map(zeile)}
        </div>
        {gefiltert ? null : <div className="spl-fuss" role="rowgroup">
          {[["summe", summeZellen] as const, ["schnitt", schnittZellen] as const, ...(fcZellen ? [["fc", fcZellen] as const] : [])].map(([art, k]) => (
            <div key={art} role="row" className={`spl-z is-${art}`} data-testid={`spielerprofil-leistung-${art}`}>
              {SPALTEN.map((sp, i) =>
                sp ? (
                  <span key={sp[0]} role="cell" className={sp[3] || undefined}>
                    {k[sp[0]] ?? null}
                  </span>
                ) : (
                  <span key={`l${i}`} className="spl-lk" aria-hidden="true" />
                ),
              )}
            </div>
          ))}
        </div>}
      </div>
    </section>
  );
}
