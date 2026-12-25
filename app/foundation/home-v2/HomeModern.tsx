"use client";

/**
 * STARTSEITE (neu 23.12.): Vorlage public/mockups/office-neu-22-12/start.html, Doku docs/design/office-start-22-12.md.
 * Sechs Kacheln, drei Spalten (nächstes Spiel und Verletzte; was zu tun ist, Kasse, Sponsorziel; Tabelle und Form) und
 * unten die Ränge in allen 20 Disziplinen. Erklärungen stehen im Hover, nie als fester Text.
 *
 * Alles kommt aus echten Daten: `HomeV2ClientProps` und `props.startseite` (`baueStartseiteModern` + `baueStartseiteNeu`).
 * Fehlt eine Quelle, sagt die Stelle das, statt etwas zu erfinden. 3P-2P-U-N zählt Disziplin-Duelle, nie „Spiele“.
 */
import { useLayoutEffect, useRef, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { NamenLink } from "@/components/foundation/broadcast/NamenLink";
import { WertBalken, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { passeAn, PassendText } from "@/components/foundation/PassendText";
import { formatNlCoins } from "@/components/foundation/new-look/nl-format";
import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { getClassIconSrc } from "@/app/foundation/classVisuals";
import type { HomeV2ClientProps } from "@/app/foundation/home-v2/home-v2-types";
import { duelleText, sunText, type LigaZeile, type SpieltagsKarte, type StartseiteDaten } from "@/lib/foundation/startseite-modern";
import {
  baueZuTun,
  waehleTabellenZeilen,
  type StartKasse,
  type StartSpieler,
  type StartseiteNeu,
  type ZuTunZeile,
} from "@/lib/foundation/startseite-neu";
import { formatPunkte } from "@/lib/standings/punkte-format";
import { BELASTUNG_GRENZEN_7 } from "@/lib/foundation/stufen-farbe";
import "./home-modern.css";

type Daten = StartseiteDaten & { neu?: StartseiteNeu | null };

const de = (x: number, nk = 1) => new Intl.NumberFormat("de-DE", { minimumFractionDigits: nk, maximumFractionDigits: nk }).format(x);
const vz = (x: number, nk = 1) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${de(Math.abs(x), nk)}`;
const cz = (x: number) => `${de(x)} C`;
const vzc = (x: number) => `${vz(x)} C`;

/* ------------------------------------------------------------------ kleine Bausteine */

function Wappen({ url, initials, className }: { url: string | null; initials: string; className?: string }) {
  const leer = (
    <span aria-hidden="true" className={`hm-wappen-leer ${className ?? ""}`}>
      {initials}
    </span>
  );
  return url ? <OptimizedMediaImage src={url} alt="" className={className ?? ""} loading="eager" fallback={leer} /> : leer;
}

function Gesicht({ s, className = "" }: { s: StartSpieler; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return s.bild ? <img className={`hm-pt ${className}`} src={s.bild} alt="" loading="lazy" decoding="async" /> : <span className={`hm-pt hm-pt-leer ${className}`} aria-hidden="true">{s.name.slice(0, 1)}</span>;
}

/**
 * Spielername mit Sprung ins Profil. Die Klasse steht als Icon davor, der Name bleibt neutral (Farbkonzept Abschnitt 6: eine
 * Kennfarbe steht nie auf der Schrift eines Werts; ein roter Name unter „Im Aufwind“ las sich wie ein schlechter Wert).
 */
function Name({ p, s }: { p: HomeV2ClientProps; s: StartSpieler }) {
  const ikon = getClassIconSrc(s.klasse);
  return (
    <span className="hm-sn">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {ikon ? <img className="hm-kik" src={ikon} alt={s.klasse ?? ""} title={s.klasse ?? undefined} /> : null}
      <NamenLink als="span" titel="Spielerprofil öffnen" onOpen={() => p.onOpenPlayer(s.playerId)}>
        {s.name}
      </NamenLink>
    </span>
  );
}

function TeamName({ p, teamId, span, children }: { p: HomeV2ClientProps; teamId: string | null | undefined; span?: boolean; children: ReactNode }) {
  const oeffne = p.onOpenTeam;
  if (!oeffne || !teamId) return <span>{children}</span>;
  return (
    <NamenLink onOpen={() => oeffne(teamId)} titel="Teamprofil öffnen" als={span ? "span" : "knopf"}>
      {children}
    </NamenLink>
  );
}

function Ikon({ id, name, className = "hm-dik" }: { id?: string | null; name: string; className?: string }) {
  const src = getDisciplineIconSrc(id ?? null, name);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className={className} src={src} alt="" aria-hidden="true" loading="lazy" decoding="async" /> : <span className={className} aria-hidden="true" />;
}

/** Inhalt einer Hover-Karte: Titel, Zeilen „Name … Wert“, optional ein erklärender Satz. */
function Karte({ titel, zeilen = [], text }: { titel: string; zeilen?: Array<[ReactNode, ReactNode]>; text?: ReactNode }) {
  return (
    <>
      <div className="bc-hk__kopf">{titel}</div>
      {zeilen.map(([l, w], i) => (
        <div className="hm-hkz" key={i}>
          <span>{l}</span>
          <b>{w}</b>
        </div>
      ))}
      {text ? <div className="bc-hk__klein">{text}</div> : null}
    </>
  );
}

function Tafel({
  titel,
  unter,
  rechts,
  testId,
  klasse = "",
  children,
}: {
  titel: string;
  unter?: ReactNode;
  rechts?: ReactNode;
  testId?: string;
  klasse?: string;
  children: ReactNode;
}) {
  return (
    <section className={`hm-tafel ${klasse}`} data-testid={testId}>
      <header>
        <h2>{titel}</h2>
        {unter ? <small>{unter}</small> : null}
        {rechts ? <span className="hm-rechts">{rechts}</span> : null}
      </header>
      {children}
    </section>
  );
}

const Chip = ({ ton = "", children }: { ton?: "" | "gut" | "warn" | "schlecht" | "neu" | "zu"; children: ReactNode }) => (
  <span className={`hm-chip${ton ? ` hm-chip-${ton}` : ""}`}>{children}</span>
);

/* ------------------------------------------------------------------ Kacheln */

function Kachel({
  titel,
  wert,
  satz,
  onOpen,
  hover,
  testId,
  alarm,
  wertIstWort,
}: {
  titel: string;
  wert: ReactNode;
  satz: ReactNode;
  onOpen: () => void;
  hover: ReactNode;
  testId: string;
  alarm?: boolean;
  /** Wort statt Zahl („Auswärts“): kleiner, damit der Titel daneben ganz lesbar bleibt (Chris 24.12.). */
  wertIstWort?: boolean;
}) {
  return (
    <HoverKarte<HTMLButtonElement> inhalt={hover}>
      {(h) => (
        <button {...h} type="button" className={`hm-ok${alarm ? " hm-alarm" : ""}`} onClick={onOpen} data-testid={testId}>
          <h3>{titel}</h3>
          <span className="hm-wert">{wertIstWort ? <span className="hm-wort">{wert}</span> : wert}</span>
          <span className="hm-satz">{satz}</span>
        </button>
      )}
    </HoverKarte>
  );
}

function Kacheln({ p, sd, neu, zuTun }: { p: HomeV2ClientProps; sd: Daten; neu: StartseiteNeu | null; zuTun: ZuTunZeile[] }) {
  const e = sd.eigene;
  const n = sd.naechster;
  const liga = sd.ligaName;
  const bewegung = e?.bewegung ?? 0;
  const sp = neu?.sponsor ?? null;
  const tage = neu?.tage ?? [];
  const verletzte = neu?.verletzte ?? [];
  const kader = neu?.kaderGroesse ?? p.rosterCount;
  const moral = neu?.moralSchnitt ?? null;
  const platzZiel = sp?.platzZiel && sp.stand != null && sp.ziel != null;
  const einheitKurz = sp?.einheit?.replace("Platz in", "Rang in") ?? "Ziel";
  return (
    <div className="hm-kr" data-testid="hm-hero">
      <Kachel
        titel="Tabelle"
        testId="start-kachel-rang"
        onOpen={p.onOpenSeason}
        wert={e?.rang != null ? `${e.rang}.` : "–"}
        satz={
          e?.rang != null ? (
            <>
              {liga} · <em>{formatPunkte(e.punkte)} Punkte</em>
              {e.bilanz ? ` · ${sunText(e.bilanz)}` : ""}
              {bewegung ? ` · ${Math.abs(bewegung) === 1 ? "einen Platz" : `${Math.abs(bewegung)} Plätze`} ${bewegung > 0 ? "gewonnen" : "verloren"}` : ""}
            </>
          ) : (
            <>{liga} · noch keine Wertung</>
          )
        }
        hover={
          <Karte
            titel="Tabelle"
            zeilen={[
              ["Platz", e?.rang != null ? `${e.rang} von ${sd.zeilen.length}` : "–"],
              ["Punkte", e ? formatPunkte(e.punkte) : "–"],
              ...(e?.bilanz ? ([["Bilanz 3P-2P-U-N", sunText(e.bilanz)], ["Gewertet", duelleText(e.bilanz)]] as Array<[ReactNode, ReactNode]>) : []),
              ...sd.aufDemSpiel.filter((a) => a.id !== "rest").map((a) => [a.label, a.wert] as [ReactNode, ReactNode]),
            ]}
            text="Die Bilanz zählt Disziplin-Duelle: Siege mit 3 Punkten, Siege mit 2 Punkten, Unentschieden, Niederlagen."
          />
        }
      />
      <Kachel
        titel="Nächstes Spiel"
        testId="start-kachel-spiel"
        wertIstWort
        onOpen={p.onOpenLineup}
        wert={sd.saisonEnde ? "–" : n?.heim == null ? "–" : n.heim ? "Heim" : "Auswärts"}
        satz={
          sd.saisonEnde ? (
            <>Die Saison ist zu Ende</>
          ) : n?.gegner ? (
            <>
              Spieltag {n.nummer} gegen <em>{n.gegner.name}</em>
              {n.gegner.rang != null ? `, den ${n.gegner.rang}. der Liga` : ""}
            </>
          ) : (
            <>Für diesen Spieltag ist noch keine Paarung bekannt</>
          )
        }
        hover={
          n && !sd.saisonEnde ? (
            <Karte
              titel={`Spieltag ${n.nummer}`}
              zeilen={[
                ["Gegner", n.gegner?.name ?? "–"],
                ...(n.gegner?.rang != null ? ([["Platz", `${n.gegner.rang} · ${formatPunkte(n.gegner.punkte ?? 0)} Punkte`]] as Array<[ReactNode, ReactNode]>) : []),
                ["Disziplinen", n.karten.map((k) => k.name).join(" und ") || "–"],
                ["Zu holen", sd.punkteHeuteMax != null ? `bis ${formatPunkte(sd.punkteHeuteMax)} Punkte` : "–"],
              ]}
            />
          ) : null
        }
      />
      <Kachel
        titel="Zu tun"
        testId="start-kachel-zutun"
        onOpen={p.onOpenInbox}
        wert={p.inboxOpenCount}
        satz={zuTun[0] ? <><em>{zuTun[0].titel}</em> kommt zuerst</> : <>Nichts offen</>}
        hover={<Karte titel="Was zu tun ist" zeilen={zuTun.map((z) => [z.titel, istVorstand(z) ? "Office" : zielWort(z.ziel)])} text="Die ganze Liste steht in der Mitte der Seite und im Postfach." />}
      />
      <Kachel
        titel="Sponsorziel"
        testId="start-kachel-sponsor"
        onOpen={p.onOpenOffice}
        wert={platzZiel ? `${sp!.stand}.` : sp?.erfuellung != null ? `${Math.round(sp.erfuellung * 100)} %` : "–"}
        satz={
          sp == null ? (
            neu?.sponsorNachDraft ? <>Angebote nach dem Draft</> : <>Noch kein Sponsorvertrag</>
          ) : platzZiel ? (
            <>
              {einheitKurz} · Ziel <em>Platz {sp.ziel}</em>
              {sp.bringtBis != null ? ` bringt bis +${cz(sp.bringtBis)}` : ""}
            </>
          ) : sp.stand != null ? (
            <>
              Stand <em>{de(sp.stand, 0)}</em> von {de(sp.ziel ?? 0, 0)} {sp.einheit}
              {sp.bringtBis != null ? ` · bis +${cz(sp.bringtBis)}` : ""}
            </>
          ) : (
            <>{sp.marke}</>
          )
        }
        hover={
          sp ? (
            <Karte
              titel="Sponsorziel"
              zeilen={[
                ["Sponsor", sp.marke],
                ...(platzZiel ? ([["Ziel", `Platz ${sp.ziel} oder besser`], ["Heute", `Platz ${sp.stand}`]] as Array<[ReactNode, ReactNode]>) : []),
                ...(sp.bringtBis != null ? ([["Bringt", `bis +${cz(sp.bringtBis)}`]] as Array<[ReactNode, ReactNode]>) : []),
              ]}
              text={sp.aufgabe}
            />
          ) : null
        }
      />
      <Kachel
        titel="Form"
        testId="start-kachel-form"
        onOpen={p.onOpenTeams}
        wert={
          tage.length === 0 ? (
            "–"
          ) : (
            tage.map((t) => (
              <i key={t.nummer} className={`hm-fp${t.punkte === 0 ? " hm-schlecht" : t.punkte >= 3 ? " hm-gut" : ""}`}>
                {formatPunkte(t.punkte)}
              </i>
            ))
          )
        }
        satz={
          <>
            {tage.length === 0 ? "Form entsteht mit den Spieltagen" : `Punkte ${tage.length === 1 ? "des letzten Spieltags" : `der letzten ${tage.length} Spieltage`}`}
            {moral != null ? <> · Moral im Kader <em>{de(moral, 0)}</em></> : null}
          </>
        }
        hover={
          tage.length ? (
            <Karte
              titel="Form"
              zeilen={[
                ...tage.map((t) => [`Spieltag ${t.nummer} · ${sd.zeilen.find((z) => z.teamId === t.gegnerId)?.name ?? "Vierergruppe"}`, `${formatPunkte(t.punkte)} Punkte`] as [ReactNode, ReactNode]),
                ...(moral != null ? ([["Moral im Kader", de(moral, 0)]] as Array<[ReactNode, ReactNode]>) : []),
              ]}
            />
          ) : null
        }
      />
      <Kachel
        titel="Verletzte"
        testId="start-kachel-verletzte"
        onOpen={p.onOpenTeams}
        alarm={verletzte.length > 0}
        wert={verletzte.length}
        satz={
          kader === 0 ? (
            <>Du hast noch keinen Kader</>
          ) : verletzte.length === 0 ? (
            <>Alle {kader} Spieler sind einsatzbereit</>
          ) : (
            <>
              <em>{verletzte[0]!.spieler.name}</em> fehlt · {verletzte[0]!.angabe}
              {verletzte.length > 1 ? ` · und ${verletzte.length - 1} weitere` : ""}
            </>
          )
        }
        hover={
          <Karte
            titel="Verletzte"
            zeilen={verletzte.length ? verletzte.map((v) => [v.spieler.name, v.angabe] as [ReactNode, ReactNode]) : kader === 0 ? [["Kader", "noch leer"]] : [["Verletzt", "keiner"], ["Einsatzbereit", `${kader} von ${kader}`]]}
            text="Verletzte sind nicht einsetzbar."
          />
        }
      />
    </div>
  );
}

/* ------------------------------------------------------------------ Nächstes Spiel */

function Disziplin({ p, sd, k: roh, spieler, ohneKader }: { p: HomeV2ClientProps; sd: Daten; k: SpieltagsKarte; spieler: StartSpieler[]; ohneKader: boolean }) {
  // Ohne Kader gibt es keine Kaderstärke: keine Ränge, kein Anteil, kein Wort dazu.
  const k = ohneKader ? { ...roh, rangEigen: null, rangGegner: null, anteil: null, papier: null, gruppe: roh.gruppe.map((g) => ({ ...g, rang: null })) } : roh;
  const n = sd.zeilen.length;
  const plaetze = k.plaetze ?? null;
  const gegnerName = sd.naechster?.gegner?.name ?? "Gegner";
  const hover = (
    <Karte
      titel={k.name}
      zeilen={[
        ...(plaetze != null ? ([["Plätze", String(plaetze)]] as Array<[ReactNode, ReactNode]>) : []),
        ["Ein Sieg bringt", `${formatPunkte(k.siegPunkte)} Punkte`],
        ["Deine Kaderstärke", k.rangEigen ? `Rang ${k.rangEigen} von ${n}` : "–"],
        ...(k.art === "duell" ? ([[`Kaderstärke ${gegnerName}`, k.rangGegner ? `Rang ${k.rangGegner} von ${n}` : "–"], ["Erwarteter Anteil", k.anteil != null ? `${de(k.anteil, 0)} %` : "–"]] as Array<[ReactNode, ReactNode]>) : []),
        ["Aufgestellt", spieler.length ? spieler.map((s) => s.name).join(", ") : "noch niemand"],
        ...(k.einsatz?.formkarten.length ? ([["Formkarte", k.einsatz.formkarten.join(" + ")]] as Array<[ReactNode, ReactNode]>) : []),
      ]}
      text="Die Kaderstärke zählt deine besten Spieler für diese Disziplin. Der Anteil sagt, wie viel vom Ergebnis sie dir zutraut."
    />
  );
  const besetzt = k.einsatz ? k.einsatz.gesetzt : spieler.length;
  return (
    <HoverKarte<HTMLButtonElement> inhalt={hover} seitlich="rechts">
      {(h) => (
        <button {...h} type="button" className="hm-du" onClick={p.onOpenLineup}>
          <Ikon id={k.disciplineId} name={k.name} className="hm-dbild" />
          <div className="hm-dn">
            <h4>{k.name}</h4>
            <span>
              {plaetze != null ? <><b className={k.siegPunkte >= 3 && (plaetze ?? 0) >= 5 ? "hm-drei" : ""} data-testid={plaetze >= 5 ? "hm-karte-gross" : undefined}>{plaetze} Plätze</b> · </> : null}
              ein Sieg bringt {formatPunkte(k.siegPunkte)} Punkte
            </span>
          </div>
          {k.papier ? <Chip ton={k.papier.ton === "plus" ? "gut" : k.papier.ton === "minus" ? "schlecht" : ""}>{k.papier.wort}</Chip> : <span />}
          {k.art === "duell" ? (
            <>
              <div className="hm-dv">
                <span>du {k.rangEigen ? <WertKaestchen wert={k.rangEigen} skala="liga" feld={feldBis(n)} wenigerIstBesser ohneHover text={`${k.rangEigen}.`} /> : "–"}</span>
                <div className="hm-anteil"><i style={{ width: `${(k.anteil ?? 50).toFixed(1)}%` }} /></div>
                <span>{k.rangGegner ? <WertKaestchen wert={k.rangGegner} skala="liga" feld={feldBis(n)} wenigerIstBesser ohneHover text={`${k.rangGegner}.`} /> : "–"} Gegner</span>
              </div>
              <div className="hm-da">
                <span>{k.anteil != null ? `${de(k.anteil, 0)} %` : "–"}</span>
                <span className="hm-ul">erwarteter Anteil</span>
                <span>{k.anteil != null ? `${de(100 - k.anteil, 0)} %` : "–"}</span>
              </div>
            </>
          ) : (
            <div className="hm-pod">
              {k.gruppe.map((g) => (
                <span key={g.teamId} className={g.istEigen ? "hm-wir" : ""}>
                  <Wappen url={g.logoUrl} initials={g.logoInitials} className="hm-wp" />
                  <span className="hm-pn">{g.name}</span>
                  <b>{g.rang ? `${g.rang}.` : "–"}</b>
                </span>
              ))}
            </div>
          )}
          <div className="hm-dauf">
            <span className="hm-ul">Deine Aufstellung</span>
            {spieler.slice(0, 8).map((s) => <Gesicht key={s.playerId} s={s} />)}
            <span className={k.einsatz && besetzt < k.einsatz.benoetigt ? "hm-minus" : ""}>
              {k.einsatz ? `${besetzt} von ${k.einsatz.benoetigt} Plätzen besetzt` : spieler.length ? `${spieler.length} aufgestellt` : "noch nicht aufgestellt"}
            </span>
          </div>
        </button>
      )}
    </HoverKarte>
  );
}

const feldBis = (n: number) => Array.from({ length: Math.max(n, 0) }, (_, i) => i + 1);

function Saisonbilanz({ p, sd }: { p: HomeV2ClientProps; sd: Daten }) {
  const b = sd.bilanzEnde!;
  return (
    <Tafel
      titel="Saisonbilanz"
      testId="hm-saisonbilanz"
      klasse="hm-naechst"
      rechts={<button type="button" className="hm-mehr" onClick={p.onOpenSeason}>Saisonstand ›</button>}
    >
      <div className="hm-bil">
        <strong>{b.rang != null ? `${b.rang}.` : "–"}</strong>
        <span>{b.wort ?? sd.ligaName}</span>
        <small>
          {formatPunkte(b.punkte)} Pkt{b.bilanz ? ` · ${sunText(b.bilanz)} · ${duelleText(b.bilanz)}` : ""}
          {b.verhaeltnis != null ? ` · Verh. ${vz(b.verhaeltnis)}` : ""}
        </small>
      </div>
      {b.zeilen.map((z) => (
        <div key={z.label} className="hm-bilz"><span className="hm-ul">{z.label}</span><b>{z.wert}</b></div>
      ))}
    </Tafel>
  );
}

/** Beide Vereinsnamen gleich groß: jeden einpassen, dann beide auf die kleinere Größe setzen. */
function useGleichGrosseNamen(wurzel: { current: HTMLElement | null }) {
  useLayoutEffect(() => {
    const el = wurzel.current;
    if (!el) return;
    let rahmen = 0;
    const gleiche = () => {
      const namen = [...el.querySelectorAll<HTMLElement>("[data-hm-name]")];
      // Erst einzeilig; passt ein Name auch verkleinert nicht, brechen beide auf zwei Zeilen um (statt winzig zu werden).
      const einpassen = (umbruch: string) =>
        namen.forEach((name) => {
          name.style.whiteSpace = umbruch;
          passeAn(name, 0.8);
        });
      einpassen("");
      // Gemessen am Namen selbst: die Kursiv-Zugabe des Namens-Links zählt nicht als Abschneiden.
      const gekappt = (name: HTMLElement) => {
        const inhalt = name.querySelector<HTMLElement>(".bc-name") ?? name;
        return inhalt.scrollWidth > inhalt.clientWidth;
      };
      if (namen.some(gekappt)) einpassen("normal");
      const klein = Math.min(...namen.map((name) => parseFloat(getComputedStyle(name).fontSize)));
      if (Number.isFinite(klein)) namen.forEach((name) => (name.style.fontSize = `${klein.toFixed(2)}px`));
    };
    const neu = () => {
      cancelAnimationFrame(rahmen);
      rahmen = requestAnimationFrame(gleiche);
    };
    gleiche();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(neu) : null;
    ro?.observe(el);
    void document.fonts?.ready.then(neu);
    return () => {
      cancelAnimationFrame(rahmen);
      ro?.disconnect();
    };
  });
}

function NaechstesSpiel({ p, sd, neu }: { p: HomeV2ClientProps; sd: Daten; neu: StartseiteNeu | null }) {
  const paarung = useRef<HTMLDivElement>(null);
  useGleichGrosseNamen(paarung);
  if (sd.saisonEnde && sd.bilanzEnde) return <Saisonbilanz p={p} sd={sd} />;
  const n = sd.naechster;
  const g = n?.gegner ?? null;
  const e = sd.eigene;
  const stand = (rang: number | null | undefined, punkte: number | null | undefined) =>
    rang != null && sd.hatWertung ? `${rang}. der Liga · ${formatPunkte(punkte ?? 0)} Punkte` : "Saisonstart";
  const ort = n?.heim == null ? null : n.heim ? "Heimspiel in deiner Arena" : `Auswärts bei ${g?.name ?? "dem Gegner"}`;
  return (
    <Tafel
      titel="Nächstes Spiel"
      testId="hm-spieltag"
      klasse="hm-naechst"
      unter={n ? `Spieltag ${n.nummer}${ort ? ` · ${ort}` : ""}` : undefined}
      rechts={n && n.karten.length ? <Chip>{n.karten.length} Disziplinen</Chip> : null}
    >
      {g ? (
        <div className="hm-match" ref={paarung}>
          <div className="hm-ms">
            <Wappen url={p.teamLogoUrl} initials={p.teamLogoInitials} className="hm-gross-wp" />
            <div>
              <h3><span data-hm-name title={p.teamName}><TeamName p={p} teamId={e?.teamId}>{p.teamName}</TeamName></span></h3>
              <span>{stand(e?.rang, e?.punkte)}</span>
              {e?.bilanz ? <small>{sunText(e.bilanz)}</small> : null}
            </div>
          </div>
          <span className="hm-gegen">gegen</span>
          <div className="hm-ms hm-re">
            <Wappen url={g.logoUrl} initials={g.logoInitials} className="hm-gross-wp" />
            <div>
              <h3><span data-hm-name title={g.name}><TeamName p={p} teamId={g.teamId}>{g.name}</TeamName></span></h3>
              <span>{stand(g.rang, g.punkte)}</span>
              {g.bilanz ? <small>{sunText(g.bilanz)}</small> : null}
            </div>
          </div>
        </div>
      ) : (
        <p className="hm-leer">Für diesen Spieltag ist noch keine Paarung bekannt.</p>
      )}
      <div className="hm-luft" />
      {n?.karten.map((k) => <Disziplin key={k.disciplineId} p={p} sd={sd} k={k} spieler={neu?.aufstellung[k.disciplineId] ?? []} ohneKader={(neu?.kaderGroesse ?? p.rosterCount) === 0} />)}
      <div className="hm-luft" />
      <div className="hm-zw"><span className="hm-ul">Auf dem Spiel</span></div>
      <div className="hm-vier">
        {sd.punkteHeuteMax != null ? (
          <div className="hm-box" data-bc-tip="Ein Sieg in einer Disziplin mit 5 oder 6 Plätzen bringt 3 Punkte, sonst 2.">
            <span className="hm-ul">Punkte heute</span>
            <b>bis {formatPunkte(sd.punkteHeuteMax)}</b>
          </div>
        ) : null}
        {sd.aufDemSpiel.filter((a) => a.id !== "rest").slice(0, 3).map((a) => (
          <div key={a.id} className="hm-box"><PassendText as="span" className="hm-ul" mindest={0.7}>{a.label}</PassendText><b>{a.wert.replace(/\s*(Pkt|Punkte)\.?$/, "")}<small>{/(Pkt|Punkte)/.test(a.wert) ? "Punkte" : ""}</small></b></div>
        ))}
        {sd.aufDemSpiel.filter((a) => a.id !== "rest").length < 3 ? (
          <div className="hm-box">
            <span className="hm-ul">Noch offen</span>
            <b>bis {formatPunkte(sd.punkteRestMax)}<small>Punkte</small></b>
          </div>
        ) : null}
      </div>
      {neu?.minusHinweis && neu.minusDringend ? (
        <button type="button" className="hm-minuskarten hm-dringend" data-testid="hm-minuskarten" onClick={p.onOpenLineup}>
          Minuskarten: {neu.minusHinweis} · in der Aufstellung legen ›
        </button>
      ) : neu?.minusHinweis ? (
        <p className="hm-minuskarten" data-testid="hm-minuskarten">Minuskarten: {neu.minusHinweis}</p>
      ) : null}
      <div className="hm-luft hm-rest" />
      <button type="button" className="hm-sprich" onClick={p.onOpenLineup}>ZUR AUFSTELLUNG</button>
    </Tafel>
  );
}

function Verletzte({ p, neu }: { p: HomeV2ClientProps; neu: StartseiteNeu | null }) {
  const verletzte = neu?.verletzte ?? [];
  const belastet = neu?.belastet ?? [];
  const kader = neu?.kaderGroesse ?? p.rosterCount;
  return (
    <Tafel
      titel="Verletzte und Belastung"
      testId="hm-verletzte"
      klasse="hm-vl"
      unter={kader === 0 ? "noch kein Kader" : verletzte.length === 0 ? "alle einsatzbereit" : verletzte.length === 1 ? "einer fehlt" : `${verletzte.length} fehlen`}
      rechts={<Chip ton={verletzte.length ? "schlecht" : "gut"}>{verletzte.length} verletzt</Chip>}
    >
      {kader === 0 ? (
        <p className="hm-leer">Verletzte und Belastung siehst du, sobald dein Kader steht.</p>
      ) : verletzte.length === 0 ? (
        <p className="hm-keiner"><b>Keiner ist verletzt.</b> Alle {kader} Spieler kannst du am nächsten Spieltag aufstellen.</p>
      ) : (
        verletzte.slice(0, 4).map((v) => (
          <HoverKarte<HTMLDivElement>
            key={v.spieler.playerId}
            seitlich="rechts"
            inhalt={<Karte titel={v.spieler.name} zeilen={[["Verletzung", v.angabe], ["Einsetzbar", "nein"]]} text="Verletzte sind nicht einsetzbar." />}
          >
            {(h) => (
              <div {...h} className="hm-vz2" onClick={() => p.onOpenPlayer(v.spieler.playerId)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="currentColor" /></svg>
                <Gesicht s={v.spieler} />
                <div><Name p={p} s={v.spieler} /><p>{v.angabe}</p></div>
                <Chip ton="schlecht">nicht einsetzbar</Chip>
              </div>
            )}
          </HoverKarte>
        ))
      )}
      {kader === 0 ? null : <div className="hm-zw"><span className="hm-ul">Am meisten belastet</span><small>wer viel spielt, wird müde</small></div>}
      {kader === 0 ? null : belastet.length === 0 ? (
        <p className="hm-leer">Noch keiner ist belastet.</p>
      ) : (
        <div className="hm-bliste">
        {belastet.map((b) => (
          <HoverKarte<HTMLDivElement>
            key={b.spieler.playerId}
            seitlich="rechts"
            inhalt={<Karte titel={b.spieler.name} zeilen={[["Belastung", `${b.wert} von 100`]]} text="Ab 60 steigt das Verletzungsrisiko. Eine Pause oder leichtes Training senkt die Belastung." />}
          >
            {(h) => (
              <div {...h} className="hm-bz" onClick={() => p.onOpenPlayer(b.spieler.playerId)}>
                <Gesicht s={b.spieler} />
                <Name p={p} s={b.spieler} />
                <WertBalken wert={b.wert} skala="fest" grenzen={BELASTUNG_GRENZEN_7} wenigerIstBesser tip="" />
                <b>{b.wert}</b>
              </div>
            )}
          </HoverKarte>
        ))}
        </div>
      )}
    </Tafel>
  );
}

/* ------------------------------------------------------------------ Was zu tun ist */

function zielWort(ziel: string | null): string {
  switch (ziel) {
    case "lineup":
      return "Aufstellung";
    case "matchdayArena":
      return "Arena";
    case "teams":
      return "Team";
    case "spieler":
      return "Spieler";
    case "market":
    case "marketV2":
      return "Markt";
    case "training":
    case "trainingCompact":
    case "trainingV2":
      return "Training";
    case "finances":
      return "Finanzen";
    case "office":
    case "boardroom":
    case "hq":
      return "Office";
    case "season":
    case "seasonV2":
      return "Saisonstand";
    default:
      return "Postfach";
  }
}

const istVorstand = (z: ZuTunZeile) => /^Vorstandsziel/.test(z.titel);

function oeffneZiel(p: HomeV2ClientProps, z: ZuTunZeile) {
  if (istVorstand(z) && p.onOpenBoardObjectives) return p.onOpenBoardObjectives();
  if (z.ziel === "spieler" && z.spielerId) return p.onOpenPlayer(z.spielerId);
  switch (zielWort(z.ziel)) {
    case "Aufstellung":
      return p.onOpenLineup();
    case "Arena":
      return (p.onOpenArena ?? p.onOpenSeason)();
    case "Team":
      return p.onOpenTeams();
    case "Markt":
      return p.onOpenMarket();
    case "Training":
      return p.onOpenTraining();
    case "Finanzen":
      return (p.onOpenFinances ?? p.onOpenOffice)();
    case "Office":
      return p.onOpenOffice();
    case "Saisonstand":
      return p.onOpenSeason();
    default:
      return p.onOpenInbox();
  }
}

function ZuTun({ p, zuTun }: { p: HomeV2ClientProps; zuTun: ZuTunZeile[] }) {
  return (
    <Tafel
      titel="Was zu tun ist"
      testId="hm-entscheidungen"
      klasse="hm-zutun"
      unter={p.inboxOpenCount > 0 ? `${p.inboxOpenCount} offen im Postfach` : "im Postfach ist nichts offen"}
      rechts={<button type="button" className="hm-mehr" onClick={p.onOpenInbox}>Postfach ›</button>}
    >
      {zuTun.length === 0 ? <p className="hm-leer">Nichts offen. Alles erledigt.</p> : null}
      {zuTun.map((z) => (
        <button key={z.id} type="button" className={`hm-tun hm-${z.art}`} onClick={() => oeffneZiel(p, z)} data-bc-tip={z.detail || undefined}>
          <i aria-hidden="true" />
          <div>
            <h4><PassendText as="span" mindest={0.82}>{z.titel}</PassendText></h4>
            <small className="hm-tdet">{z.detail}</small>
          </div>
          <Chip ton={z.art === "jetzt" ? "neu" : z.art === "warn" ? "warn" : "zu"}>{z.art === "jetzt" ? "jetzt" : z.art === "warn" ? "wichtig" : "hat Zeit"}</Chip>
          <span className="hm-hin">{istVorstand(z) ? "Office" : zielWort(z.ziel)} ›</span>
        </button>
      ))}
    </Tafel>
  );
}

/* ------------------------------------------------------------------ Kasse */

function achse(werte: number[]): { unten: number; oben: number; marken: number[] } {
  const min = Math.min(...werte);
  const max = Math.max(...werte);
  const spanne = Math.max(max - min, 8);
  const schritt = [2, 5, 10, 20, 25, 50, 100, 200].find((s) => spanne / s <= 4) ?? 500;
  const tief = Math.floor((min - spanne * 0.08) / schritt) * schritt;
  const unten = min >= 0 ? Math.max(0, tief) : tief;
  const oben = Math.ceil((max + spanne * 0.12) / schritt) * schritt;
  const marken: number[] = [];
  for (let v = unten; v <= oben + 1e-6; v += schritt) marken.push(v);
  return { unten, oben, marken };
}

function KasseLinie({ k }: { k: StartKasse }) {
  const pkt = k.punkte;
  const nX = k.gesamtSpieltage + 1;
  const { unten, oben, marken } = achse([...pkt.map((x) => x.kasse), ...(k.ruecklage != null ? [k.ruecklage] : [])]);
  const xP = (x: number) => (x / nX) * 100;
  const yP = (v: number) => ((oben - v) / (oben - unten)) * 100;
  const pfad = (liste: typeof pkt) => liste.map((q, i) => `${i ? "L" : "M"}${xP(q.x).toFixed(2)} ${yP(q.kasse).toFixed(2)}`).join(" ");
  const ersterOffen = pkt.findIndex((q) => !q.gebucht);
  const ist = ersterOffen < 0 ? pkt : pkt.slice(0, Math.max(1, ersterOffen));
  const prognose = ersterOffen < 0 ? [] : pkt.slice(Math.max(0, ersterOffen - 1));
  const heute = ist[ist.length - 1]!;
  const ende = pkt[pkt.length - 1]!;
  let yEnde = yP(ende.kasse);
  let yRueck = k.ruecklage != null ? yP(k.ruecklage) : null;
  // Die beiden Beschriftungen rechts dürfen sich nicht überlappen.
  if (yRueck != null && Math.abs(yEnde - yRueck) < 14) {
    const mitte = (yEnde + yRueck) / 2;
    const obenIstEnde = ende.kasse >= (k.ruecklage ?? 0);
    yEnde = mitte + (obenIstEnde ? -7 : 7);
    yRueck = mitte + (obenIstEnde ? 7 : -7);
  }
  return (
    <div className="hm-kv">
      <div className="hm-ky">{marken.map((v) => <span key={v} style={{ top: `${yP(v)}%` }}>{v}</span>)}</div>
      <div className="hm-kp">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {marken.map((v) => <line key={v} x1="0" x2="100" y1={yP(v)} y2={yP(v)} className="hm-gr" />)}
          {k.ruecklage != null ? <line x1="0" x2="100" y1={yP(k.ruecklage)} y2={yP(k.ruecklage)} className="hm-rl" /> : null}
          {prognose.length > 1 ? <path d={pfad(prognose)} className="hm-prog" /> : null}
          <path d={pfad(ist)} className="hm-ist" />
        </svg>
        {yRueck != null ? <span className="hm-km hm-ruecklage" style={{ top: `${yRueck}%` }}>Notrücklage {cz(k.ruecklage!)}</span> : null}
        <i className="hm-pk" style={{ left: `${xP(heute.x)}%`, top: `${yP(heute.kasse)}%` }} />
        <span className="hm-km hm-heute" style={{ left: `${xP(heute.x)}%`, top: `${yP(heute.kasse)}%` }}>heute <b>{cz(k.heute)}</b></span>
        <i className="hm-pk hm-hohl" style={{ left: `${xP(ende.x)}%`, top: `${yP(ende.kasse)}%` }} />
        <span className="hm-km hm-ende" style={{ top: `${yEnde}%` }}>Saisonende <b>{cz(k.ende)}</b></span>
        {pkt.map((q) => (
          <HoverKarte<HTMLDivElement>
            key={q.id}
            ausrichtung="mitte"
            inhalt={
              <Karte
                titel={q.titel}
                zeilen={[[q.gebucht ? "Kasse" : "Kasse voraussichtlich", cz(q.kasse)], ...(q.x > 0 ? ([["Bewegung", vzc(q.bewegung)]] as Array<[ReactNode, ReactNode]>) : [])]}
                text={q.gebucht ? undefined : "Hochrechnung: bleibt es bei den heutigen Einnahmen und Ausgaben."}
              />
            }
          >
            {(h) => (
              <div {...h} className="hm-ks" style={{ left: `${xP(q.x)}%` }}>
                <i style={{ top: `${yP(q.kasse)}%` }} />
              </div>
            )}
          </HoverKarte>
        ))}
      </div>
      <div className="hm-kx">
        {[0, 5, 10, 15, 20, 25, 30].filter((n) => n <= k.gesamtSpieltage).map((n) => <span key={n} style={{ left: `${xP(n)}%` }}>{n === 0 ? "Start" : n}</span>)}
        <em>Ende</em>
      </div>
    </div>
  );
}

function Kasse({ p, neu }: { p: HomeV2ClientProps; neu: StartseiteNeu | null }) {
  const k = neu?.kasse ?? null;
  const zeile = (name: string, wert: string, ton = "", tipp?: string) => (
    <div className={`hm-zl${ton ? ` hm-${ton}` : ""}`} data-bc-tip={tipp}>
      <span>{name}</span>
      <b>{wert}</b>
    </div>
  );
  // Tiefpunkt der Hochrechnung: ein grünes „bis Saisonende“ darf ein Minus unterwegs nicht verstecken.
  const tief = k?.punkte.filter((q) => !q.gebucht && q.kasse < 0).sort((a, b) => a.kasse - b.kasse)[0] ?? null;
  const zerlegung = (positiv: boolean) => k?.zerlegung.filter((z) => z.betrag > 0 === positiv).map((z) => `${z.label} ${vz(z.betrag, 2)} C`).join("\n") || undefined;
  return (
    <Tafel
      titel="Kasse"
      testId="hm-kasse"
      klasse="hm-kasse"
      unter="nach jedem Spieltag · gestrichelt ist die Hochrechnung"
      rechts={
        <>
          {tief ? <Chip ton="schlecht">Tief {cz(tief.kasse).replace("-", "−")}{tief.x <= k!.gesamtSpieltage ? ` an Spieltag ${tief.x}` : ""}</Chip> : null}
          {k ? <Chip ton={k.delta < 0 ? "warn" : tief ? "" : "gut"}>{vzc(k.delta)} bis Saisonende</Chip> : null}
          <button type="button" className="hm-mehr" onClick={p.onOpenFinances ?? p.onOpenTeams}>Finanzen ›</button>
        </>
      }
    >
      {k ? (
        <>
          <KasseLinie k={k} />
          <div className="hm-kzeile">
            {k.einnahmenJeSpieltag != null ? zeile("Einnahmen je Spieltag", cz(k.einnahmenJeSpieltag), "", zerlegung(true)) : zeile("Kasse heute", cz(k.heute))}
            {k.ausgabenJeSpieltag != null ? zeile("Ausgaben je Spieltag", cz(k.ausgabenJeSpieltag), "", zerlegung(false)) : zeile("Gehälter Saison", formatNlCoins(p.salaryTotal))}
            {k.saldoJeSpieltag != null ? zeile("Saldo je Spieltag", vzc(k.saldoJeSpieltag), k.saldoJeSpieltag < 0 ? "schlecht" : "gut") : zeile("Saisonende", cz(k.ende))}
            {k.ueberRuecklage != null
              ? zeile(k.ueberRuecklage < 0 ? "Unter der Notrücklage" : "Über der Notrücklage", cz(Math.abs(k.ueberRuecklage)), k.ueberRuecklage < 0 ? "schlecht" : "gut", "Kasse am Saisonende im Vergleich zur Notrücklage.")
              : zeile("Gehälter Saison", formatNlCoins(p.salaryTotal))}
          </div>
        </>
      ) : (
        <p className="hm-leer">Die Kasse ist hier noch nicht berechenbar.</p>
      )}
    </Tafel>
  );
}

/* ------------------------------------------------------------------ Sponsorziel */

const FARB_WORT: Record<string, string> = { POW: "var(--bereich-pow)", SPE: "var(--bereich-spe)", MEN: "var(--bereich-men)", SOC: "var(--bereich-soc)" };

function mitAchsen(text: string): ReactNode {
  return text.split(/(POW|SPE|MEN|SOC)/).map((teil, i) => (FARB_WORT[teil] ? <b key={i} style={{ color: FARB_WORT[teil] }}>{teil}</b> : teil));
}

function Sponsor({ p, sd, neu }: { p: HomeV2ClientProps; sd: Daten; neu: StartseiteNeu | null }) {
  const sp = neu?.sponsor ?? null;
  const platzZiel = sp?.platzZiel && sp.stand != null && sp.ziel != null;
  // Ende der Skala: die Zahl der Plätze, die das Ziel zählt (Teams oder alle Spieler der Liga), nie kleiner als der eigene Platz.
  const n = Math.max(sp?.feldGroesse ?? sd.zeilen.length, sp?.stand ?? 0, sp?.ziel ?? 0, 1);
  const fehlt = platzZiel ? sp!.stand! - sp!.ziel! : null;
  const chip = !sp
    ? null
    : fehlt != null
      ? <Chip ton={fehlt > 0 ? "schlecht" : "gut"}>{fehlt > 0 ? (fehlt === 1 ? "ein Platz fehlt" : `${fehlt} Plätze fehlen`) : "Ziel erreicht"}</Chip>
      : sp.erfuellung != null
        ? <Chip ton={sp.erfuellung >= 1 ? "gut" : ""}>{Math.round(sp.erfuellung * 100)} % erreicht</Chip>
        : null;
  return (
    <Tafel
      titel="Sponsorziel"
      testId="hm-sponsor"
      klasse="hm-sponsor"
      unter={sp ? `${sp.marke} · Hauptsponsor` : undefined}
      rechts={
        <>
          {chip}
          <button type="button" className="hm-mehr" onClick={p.onOpenOffice}>Office ›</button>
        </>
      }
    >
      {!sp ? (
        <p className="hm-leer">{neu?.sponsorNachDraft ? "Die Sponsoren melden sich nach dem Draft." : "Noch kein Sponsorvertrag. Die Angebote findest du im Office."}</p>
      ) : (
        <>
          <HoverKarte<HTMLDivElement>
            inhalt={
              <Karte
                titel="Sponsorziel"
                zeilen={[
                  ...(platzZiel ? ([["Heute", `Platz ${sp.stand}`], ["Ziel", `Platz ${sp.ziel}`]] as Array<[ReactNode, ReactNode]>) : []),
                  ...(sp.stufen.length
                    ? (sp.stufen.map((s) => [s.text, s.betrag == null ? "0 C" : `+${cz(s.betrag)}`]) as Array<[ReactNode, ReactNode]>)
                    : sp.bringtBis != null
                      ? ([["Bringt am Saisonende", `bis +${cz(sp.bringtBis)}`]] as Array<[ReactNode, ReactNode]>)
                      : []),
                ]}
                text={sp.wasZaehlt}
              />
            }
          >
            {(h) => (
              <div {...h} className={`hm-szl${platzZiel ? "" : " hm-ohne"}`}>
                <p>
                  {sp.aufgabe ? mitAchsen(sp.aufgabe) : "Kein Sonderziel in diesem Vertrag."}
                  {sp.bringtBis != null ? <> Das bringt bis <b>+{cz(sp.bringtBis)}</b> am Saisonende.</> : null}
                  {sp.standSatz && !platzZiel ? <> {sp.standSatz}</> : null}
                </p>
                {platzZiel ? (
                  <div className="hm-rl2">
                    <i className="hm-zone" style={{ width: `${(sp.ziel! / n) * 100}%` }} />
                    <i className="hm-da2" style={{ left: `${((sp.stand! - 0.5) / n) * 100}%` }} />
                    <span style={{ left: 0 }}>1</span>
                    <span style={{ left: `${(sp.ziel! / n) * 100}%` }}>{sp.ziel}</span>
                    <span className="hm-du2" style={{ left: `${((sp.stand! - 0.5) / n) * 100}%` }}>du {sp.stand}.</span>
                    <span style={{ left: "100%" }}>{n}</span>
                  </div>
                ) : sp.erfuellung != null ? (
                  <span className="hm-fuell hm-gross-fuell"><i style={{ width: `${Math.min(100, sp.erfuellung * 100)}%` }} /></span>
                ) : null}
              </div>
            )}
          </HoverKarte>
          <div className="hm-zw">
            <span className="hm-ul">{sp.art === "praemie" ? "Prämien nach Tabellenplatz" : "Was dein Vertrag bringt"}</span>
            {sp.art !== "fest" && sd.eigene?.rang != null ? <small>du stehst auf Platz {sd.eigene.rang}</small> : null}
          </div>
          <div className="hm-vier">
            {sp.boxen.slice(0, 4).map((b) => (
              <div key={b.titel} className={`hm-box${b.naechste ? " hm-an" : b.erreicht ? " hm-da" : ""}`}>
                <span className="hm-ul">{b.titel}</span>
                <b>{b.wert}</b>
                <span>{b.unter}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </Tafel>
  );
}

/* ------------------------------------------------------------------ Tabelle */

function vorstandRang(p: HomeV2ClientProps): number | null {
  const z = p.boardObjectives.find((o) => /expectation/.test(o.objectiveId));
  const m = /(\d+)/.exec(String(z?.targetValue ?? ""));
  return m ? Number(m[1]) : null;
}

/** Zonen wie im Saisonstand: Farbstreifen am Rang, gestrichelte Linie dort, wo die Zone wechselt. */
function zonenKlasse(zone: LigaZeile["zone"], rang: number | null, teams: number): string | null {
  if (zone === "titel") return "meister";
  if (zone === "aufstieg") return "auf";
  if (zone === "abstieg") return "ab";
  if (zone === "playoff") return rang != null && rang <= teams / 2 ? "relauf" : "rel";
  return null;
}

const ZONEN_WORT: Record<string, string> = { auf: "steigt auf", ab: "steigt ab", rel: "Relegation", relauf: "Aufstiegsspiele" };

function Tabelle({ p, sd, neu }: { p: HomeV2ClientProps; sd: Daten; neu: StartseiteNeu | null }) {
  const vr = vorstandRang(p);
  const sr = neu?.sponsor?.sollRang ?? null;
  const zeilen = waehleTabellenZeilen<LigaZeile>(sd.zeilen, { vorstandRang: vr, sollRang: sr });
  const notiz = (z: LigaZeile): string => {
    const teile: string[] = [];
    const zone = zonenKlasse(z.zone, z.rang, sd.zeilen.length);
    if (zone && ZONEN_WORT[zone]) teile.push(ZONEN_WORT[zone]);
    if (z.istGegner) teile.push("nächster Gegner");
    if (teile.length) return teile.join(" · ");
    if (z.rang === 1 && !z.istEigen) return "Tabellenführer";
    if (z.istEigen) return "";
    if (z.rang != null && z.rang === vr) return "Ziel des Vorstands";
    if (z.rang != null && z.rang === sr) return "Soll des Sponsors";
    return "";
  };
  return (
    <Tafel
      titel="Tabelle"
      testId="hm-tabelle"
      klasse="hm-tab-t"
      unter={`${sd.ligaName} · rund um dich`}
      rechts={<button type="button" className="hm-mehr" onClick={p.onOpenSeason}>Saisonstand ›</button>}
    >
      <div className="hm-tb">
        <div className="hm-tk">
          <span>Pl.</span>
          <span>Team</span>
          <span />
          <span data-bc-tip="Disziplin-Duelle: Siege mit 3 Punkten, Siege mit 2 Punkten, Unentschieden, Niederlagen.">3P-2P-U-N</span>
          <span>Pkt.</span>
        </div>
        {zeilen.map(({ zeile: z, luecke }, i) => {
          const zone = zonenKlasse(z.zone, z.rang, sd.zeilen.length);
          const davor = i > 0 ? zonenKlasse(zeilen[i - 1]!.zeile.zone, zeilen[i - 1]!.zeile.rang, sd.zeilen.length) : null;
          const trennt = i > 0 && zone !== davor && (zone != null || davor !== "meister") ? ` hm-trenn hm-z-${zone ?? davor}` : "";
          return (
          <div key={z.teamId} className="hm-tzw">
            {luecke ? <div className="hm-tluecke" /> : null}
            <div
              className={`hm-tz${z.istEigen ? " hm-ich" : ""}${trennt}`}
              data-rang={z.rang ?? undefined}
              onClick={p.onOpenSeason}
              data-bc-tip={z.verhaeltnis != null ? `Verhältnis ${vz(z.verhaeltnis)}` : undefined}
            >
              <span className={zone ? `hm-tr hm-z-${zone}` : "hm-tr"}>{z.rang != null ? `${z.rang}.` : "–"}</span>
              <span className="hm-tn">
                <Wappen url={z.logoUrl} initials={z.logoInitials} className="hm-wp" />
                <TeamName p={p} teamId={z.teamId} span>{z.name}</TeamName>
              </span>
              <span className={zone && ZONEN_WORT[zone] ? `hm-note hm-z-${zone}` : "hm-note"}>{notiz(z)}</span>
              <span>{z.bilanz ? sunText(z.bilanz) : "0-0-0-0"}</span>
              <b>{formatPunkte(z.punkte)}</b>
            </div>
          </div>
          );
        })}
      </div>
    </Tafel>
  );
}

/* ------------------------------------------------------------------ Form */

const FORM_ZEILE: Array<[number, string, string, string]> = [
  // Richtung: nur Grün, Grau, Rot (Farbkonzept Abschnitt 4), wie `BcFormPfeil`.
  [2, "▲▲", "Hochform", "var(--richtung-gut)"],
  [1, "▲", "im Aufwind", "var(--richtung-gut)"],
  [0, "●", "normal", "var(--stumm)"],
  [-1, "▼", "im Tief", "var(--richtung-schlecht)"],
  [-2, "▼▼", "Formkrise", "var(--richtung-schlecht)"],
];

function Form({ p, sd, neu }: { p: HomeV2ClientProps; sd: Daten; neu: StartseiteNeu | null }) {
  const tage = neu?.tage ?? [];
  const letzter = tage[tage.length - 1] ?? null;
  const gegner = (id: string) => sd.zeilen.find((z) => z.teamId === id) ?? null;
  const kader = neu?.formKader ?? [];
  const mitForm = kader.some((k) => k.spieler.length > 0);
  const held = neu?.tageSpieler ?? null;
  const heldWort = held?.geschlecht === "f" ? "war Spielerin des Tages" : held?.geschlecht === "m" ? "war Spieler des Tages" : "war am stärksten";
  const namen = (stufen: number[]) => kader.filter((k) => stufen.includes(k.stufe)).flatMap((k) => k.spieler);
  return (
    <Tafel titel="Form" testId="hm-form" klasse="hm-form" unter="die letzten Spieltage und der Kader">
      {tage.length === 0 ? (
        <p className="hm-leer">Noch kein gewerteter Spieltag.</p>
      ) : (
        <div className="hm-ftage">
          {tage.map((t) => {
            const g = t.vierergruppe ? null : gegner(t.gegnerId);
            return (
              <HoverKarte<HTMLDivElement>
                key={t.nummer}
                inhalt={
                  <Karte
                    titel={`Spieltag ${t.nummer} · ${t.vierergruppe ? "Vierergruppe" : t.heim ? "Heim" : "Auswärts"}`}
                    zeilen={[
                      ...t.ergebnisse.map((e) => [`${e.name}${e.ergebnis ? ` ${e.ergebnis}` : ""}`, `${e.text}${e.punkte > 0 ? ` +${formatPunkte(e.punkte)}` : ""}`] as [ReactNode, ReactNode]),
                      ["Punkte", formatPunkte(t.punkte)],
                    ]}
                    text={g ? `Gegner: ${g.name}` : undefined}
                  />
                }
              >
                {(h) => (
                  <div {...h} className="hm-ftag">
                    <span className="hm-ul">Spieltag {t.nummer}</span>
                    {g ? <Wappen url={g.logoUrl} initials={g.logoInitials} className="hm-wp" /> : <i className="hm-vg">4er</i>}
                    <span className="hm-es">
                      {t.ergebnisse.map((e) => <i key={e.disciplineId} className={`hm-e hm-e-${e.ton}${e.kurz === "S3" ? " hm-voll" : ""}`}>{e.kurz}</i>)}
                    </span>
                    <b>{formatPunkte(t.punkte)}<small>Pkt.</small></b>
                  </div>
                )}
              </HoverKarte>
            );
          })}
        </div>
      )}
      {letzter ? (
        <>
          <div className="hm-zw">
            <span className="hm-ul">Spieltag {letzter.nummer} im Einzelnen</span>
            {!letzter.vierergruppe && gegner(letzter.gegnerId) ? <small>{letzter.heim ? "zu Hause gegen" : "auswärts bei"} {gegner(letzter.gegnerId)!.name}</small> : null}
          </div>
          {letzter.ergebnisse.map((e) => (
            <div key={e.disciplineId} className="hm-lsp">
              <Ikon id={e.disciplineId} name={e.name} className="hm-dik" />
              <span>{e.name}</span>
              <b>{e.ergebnis ? (e.ergebnis.split(" : ").some((t) => t.includes(":")) ? e.ergebnis : e.ergebnis.replace(/\s/g, "")) : ""}</b>
              <Chip ton={e.ton === "gut" ? "gut" : e.ton === "schlecht" ? "schlecht" : ""}>
                {e.text}{e.punkte > 0 ? ` +${formatPunkte(e.punkte)}` : ""}
              </Chip>
            </div>
          ))}
        </>
      ) : null}
      {held ? (
        <div className="hm-lsp hm-held">
          <Gesicht s={held} />
          <span><Name p={p} s={held} />&nbsp;{heldWort}</span>
          <b />
          <span className="hm-ul">{neu?.tageSpielerDisziplin ? `in ${neu.tageSpielerDisziplin}` : ""}</span>
        </div>
      ) : null}
      <div className="hm-luft" />
      <div className="hm-zw">
        <span className="hm-ul">Form im Kader</span>
        {neu?.moralSchnitt != null ? <small>Moral im Schnitt <b>{de(neu.moralSchnitt, 0)}</b></small> : null}
      </div>
      {mitForm ? (
        <>
          <div className="hm-fkader">
            {FORM_ZEILE.map(([stufe, pfeil, wort, farbe]) => {
              const liste = namen([stufe]);
              return (
                <HoverKarte<HTMLDivElement> key={stufe} ausrichtung="mitte" inhalt={<Karte titel={`${pfeil} ${wort}`} zeilen={liste.length ? liste.map((s) => [s.name, s.klasse ?? ""]) : [["Niemand", ""]]} />}>
                  {(h) => (
                    <div {...h} className="hm-fk">
                      <b style={{ color: farbe }}>{pfeil}</b>
                      <em>{liste.length}</em>
                      <span>{wort}</span>
                    </div>
                  )}
                </HoverKarte>
              );
            })}
          </div>
          {(
            [
              ["Im Aufwind", namen([2, 1])],
              ["Im Tief", namen([-1, -2])],
            ] as const
          ).map(([titel, liste]) => (
            <div key={titel} className="hm-fwer">
              <span className="hm-ul">{titel}</span>
              {liste.length === 0 ? <span className="hm-null">niemand</span> : null}
              {liste.slice(0, 3).map((s) => (
                <span key={s.playerId} className="hm-w1">
                  <Gesicht s={s} />
                  <Name p={p} s={s} />
                </span>
              ))}
              {liste.length > 3 ? <span className="hm-null">+{liste.length - 3}</span> : null}
            </div>
          ))}
        </>
      ) : (
        <p className="hm-leer">Form entsteht mit den ersten Spieltagen.</p>
      )}
    </Tafel>
  );
}

/* ------------------------------------------------------------------ Ränge in allen 20 Disziplinen */

function Raenge({ sd, ohneKader }: { sd: Daten; ohneKader: boolean }) {
  const feld = feldBis(sd.zeilen.length);
  return (
    <section className="hm-tafel hm-raenge" data-testid="hm-disziplinen">
      <span className="hm-ul">Deine Ränge<br />in den {sd.disziplinen.length} Disziplinen</span>
      {sd.disziplinen.map((d) => (
        <HoverKarte<HTMLDivElement>
          key={d.disciplineId}
          ausrichtung="mitte"
          inhalt={
            <Karte
              titel={d.name}
              zeilen={[
                ["Rang deiner Kaderstärke", d.rang && !ohneKader ? `${d.rang} von ${sd.zeilen.length}` : "noch kein Kader"],
                ["Duellpunkte", d.moeglich > 0 ? `${formatPunkte(d.punkte)} / ${formatPunkte(d.moeglich)} Pkt` : "noch offen"],
              ]}
              text={[d.heute ? "Wird am nächsten Spieltag gespielt." : "", d.gross ? "Auftritt mit 5 oder 6 Plätzen: ein Sieg bringt 3 Punkte." : ""].filter(Boolean).join(" ") || undefined}
            />
          }
        >
          {(h) => (
            <div {...h} className={`hm-dr${d.heute ? " hm-an" : ""}`}>
              <Ikon id={d.disciplineId} name={d.name} />
              {d.rang && !ohneKader ? <WertKaestchen wert={d.rang} skala="liga" feld={feld} wenigerIstBesser ohneHover text={`${d.rang}.`} /> : <span>–</span>}
              <span>{d.name}</span>
            </div>
          )}
        </HoverKarte>
      ))}
    </section>
  );
}

/* ------------------------------------------------------------------ Seite */

/** Entwurfsmaß der Seite in rem (Mockup: 1920x1080 bei 16 px, abzüglich 4 rem Schiene und dem flachen Kopf). */
const ENTWURF_BREITE_REM = 116;
const ENTWURF_HOEHE_REM = 62.5;

/**
 * Volle Fläche: Die Wurzelgröße der Seite (`--hm-u`) und ihre Höhe (`--hm-h`) richten sich nach dem, was die Shell
 * tatsächlich übrig lässt (Breite des Elternelements, Fensterhöhe abzüglich Oberkante), nicht nach dem Fenster allein.
 * Ohne Messung (erste Zeichnung, Druckansicht) greifen die Rückfallwerte der CSS.
 */
function useVolleFlaeche(ref: React.RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const messe = () => {
      if (window.matchMedia("(max-width: 760px)").matches) {
        el.style.removeProperty("--hm-u");
        el.style.removeProperty("--hm-h");
        return;
      }
      const breite = el.parentElement?.clientWidth ?? window.innerWidth;
      const oben = el.getBoundingClientRect().top;
      const hoehe = Math.max(480, window.innerHeight - oben - 4);
      const u = Math.min(34, Math.max(10.5, Math.min(breite / ENTWURF_BREITE_REM, hoehe / ENTWURF_HOEHE_REM)));
      el.style.setProperty("--hm-u", `${u.toFixed(2)}px`);
      el.style.setProperty("--hm-h", `${Math.floor(hoehe)}px`);
      // Lässt die Shell unten noch Rand oder Fuß, scrollt die Seite: genau diesen Überstand abziehen.
      const ueber = document.documentElement.scrollHeight - window.innerHeight;
      if (ueber > 0) el.style.setProperty("--hm-h", `${Math.max(480, Math.floor(hoehe - ueber))}px`);
    };
    messe();
    const beobachter = new ResizeObserver(messe);
    if (el.parentElement) beobachter.observe(el.parentElement);
    window.addEventListener("resize", messe);
    return () => {
      beobachter.disconnect();
      window.removeEventListener("resize", messe);
    };
  }, [ref]);
}

export default function HomeModern(props: HomeV2ClientProps) {
  const sd = (props.startseite ?? null) as Daten | null;
  const neu = sd?.neu ?? null;
  const wurzel = useRef<HTMLDivElement>(null);
  useVolleFlaeche(wurzel);

  const schritt =
    props.nextStepLabel && props.nextStepTargetView && !/^home/.test(props.nextStepTargetView)
      ? {
          titel: props.nextStepLabel,
          detail:
            !props.nextStepDetail || /^(Flow bereit|Mindestens ein Board-Ziel)/.test(props.nextStepDetail)
              ? "Das ist der nächste Schritt im Spiel. Die Leertaste führt direkt hin."
              : props.nextStepDetail,
          ziel: props.nextStepTargetView,
          blockiert: Boolean(props.nextStepBlocked),
        }
      : null;
  const zuTun = baueZuTun({ naechsterSchritt: schritt, entscheidungen: sd?.entscheidungen ?? [], inbox: props.inboxItems });

  return (
    <div className="hm bc" data-testid="home-modern" ref={wurzel}>
      {sd ? (
        <>
          <Kacheln p={props} sd={sd} neu={neu} zuTun={zuTun} />
          <div className="hm-start">
            <div className="hm-spalte">
              <NaechstesSpiel p={props} sd={sd} neu={neu} />
              <Verletzte p={props} neu={neu} />
            </div>
            <div className="hm-spalte">
              <ZuTun p={props} zuTun={zuTun} />
              <Kasse p={props} neu={neu} />
              <Sponsor p={props} sd={sd} neu={neu} />
            </div>
            <div className="hm-spalte">
              <Tabelle p={props} sd={sd} neu={neu} />
              <Form p={props} sd={sd} neu={neu} />
            </div>
            <Raenge sd={sd} ohneKader={(neu?.kaderGroesse ?? props.rosterCount) === 0} />
          </div>
        </>
      ) : (
        <p className="hm-leer">Keine aktive Mannschaft: Wähle ein Team, dann füllt sich die Startseite.</p>
      )}
    </div>
  );
}
