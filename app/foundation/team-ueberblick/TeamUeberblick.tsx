"use client";

/**
 * TEAMPROFIL „ÜBERBLICK“ FÜR FREMDE TEAMS (19.12., Scheibe 1; Mockup `public/mockups/schatten-ligen-teamprofil-19-12.html`,
 * Bilder `transferwelt/v2/03-*`). Eine Ansicht für jedes Team, das der Betrachter nicht steuert: Kopf mit Platz, Punkten, Bilanz,
 * Verhältnis, Kasse (im Nebel), Kaderwert und Gehältern; schlanker Kader mit Vertrag; die drei Gefährlichsten mit OVR auf dem Bild;
 * Tabelle um das Team; letzte Transfers; Stärke je Disziplin. KEIN Teamwechsel: die Seite liest nur, sie setzt weder das gewählte
 * noch das aktive Team. Erklärungen stehen als Hover (`title`), nicht als Fließtext. Alle Zahlen kommen aus
 * `lib/foundation/team-ueberblick-modell.ts` (dort steht, aus welcher Rechenstelle welche Zahl stammt).
 */
import { heimatVon } from "@/lib/welt/klub-heimat";
import { useState, type CSSProperties } from "react";

import { getClassIconSrc } from "@/app/foundation/classVisuals";
import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { de } from "@/app/foundation/transfermarkt-modern/tm-format";
import { BcPanel } from "@/components/foundation/broadcast";
import { Delta } from "@/components/foundation/broadcast/Delta";
import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import type { Team } from "@/lib/data/olyDataTypes";
import type { HeuteGegenUns } from "@/lib/foundation/start-kalender/heute-gegen-uns";
import { formatMvsKarte, formatPpKarte } from "@/lib/foundation/team-seite-karten";
import type { TeamAchse } from "@/lib/foundation/team-seite-modell";
import type { TeamFinanzen, TeamKaderDisziplinen as KaderDisziplinenModell, TeamVerlauf } from "@/lib/foundation/team-reiter-modell";
import type { AuslandFinanzen, AuslandTeamSeite, baueAuslandTransfers } from "@/lib/foundation/team-ausland-modell";
import {
  UEBERBLICK_GEFAEHRLICH,
  type TeamUeberblickModell,
  type UeberblickKaderZeile,
} from "@/lib/foundation/team-ueberblick-modell";
import { BILANZ_KOPF } from "@/lib/standings/standings-bilanz";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";

import DisziplinRangLeiste from "@/app/foundation/shared/DisziplinRangLeiste";
import TeamFinanzenTransfers, { TeamNurTransfers } from "./TeamFinanzenTransfers";
import TeamAuslandErgebnisse from "./TeamAuslandErgebnisse";
import TeamAuslandFinanzen from "./TeamAuslandFinanzen";
import TeamHeuteGegenUns from "./TeamHeuteGegenUns";
import TeamKaderDisziplinen from "./TeamKaderDisziplinen";
import TeamUeberblickBilder from "./TeamUeberblickBilder";
import TeamVerlaufPanels from "./TeamVerlauf";
import { f1, OvrWert, Portrait } from "./tue-bausteine";

import "@/app/foundation/team-modern/team-modern.css";
import "@/app/foundation/team-modern/team-ansichten.css";
import "./team-ueberblick.css";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";

function KlasseIcon({ klasse }: { klasse: string | null }) {
  const ik = getClassIconSrc(klasse);
  const f = klassenKartenfarbe(klasse);
  if (!ik) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="tue-klasse" src={ik} alt={klasse ?? ""} title={f && klasse ? `${klasse} · ${f.achse}` : (klasse ?? undefined)} width={16} height={16} loading="lazy" />
  );
}

function VertragsStriche({ rest }: { rest: number | null }) {
  const n = rest == null ? 0 : Math.max(0, Math.min(5, Math.round(rest)));
  const art = n <= 1 ? " aus" : n === 2 ? " bald" : "";
  return (
    <span className={`tue-vp${art}`} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} className={i < n ? "an" : undefined} />
      ))}
    </span>
  );
}

function Kachel({ titel, wert, note, hover, extra, testid }: { titel: string; wert: React.ReactNode; note?: React.ReactNode; hover: string; extra?: string; testid: string }) {
  return (
    <div className={`tue-kz${extra ? ` ${extra}` : ""}`} title={hover} data-testid={testid}>
      <small>{titel}</small>
      <strong className="bc-t">{wert}</strong>
      <span className="bc-t">{note ?? "\u00A0"}</span>
    </div>
  );
}

type KaderAnsicht = "bilder" | "tabelle";
const ANSICHT_MERKER = "oly:teamprofil:kader-ansicht";

/** Bilder sind Standard; die Wahl bleibt je Browser gemerkt, über alle fremden Teams hinweg. */
function useKaderAnsicht(): [KaderAnsicht, (a: KaderAnsicht) => void] {
  const [ansicht, setAnsicht] = useState<KaderAnsicht>(() => {
    try {
      return window.localStorage.getItem(ANSICHT_MERKER) === "tabelle" ? "tabelle" : "bilder";
    } catch {
      return "bilder";
    }
  });
  return [
    ansicht,
    (a) => {
      setAnsicht(a);
      try {
        window.localStorage.setItem(ANSICHT_MERKER, a);
      } catch {
        /* Ohne Speicher gilt die Wahl nur bis zum Verlassen der Seite. */
      }
    },
  ];
}

export type TeamProfilReiterId = "ueberblick" | "kader" | "finanzen";

const REITER: ReadonlyArray<{ id: TeamProfilReiterId; text: string; hover: string }> = [
  { id: "ueberblick", text: "Überblick", hover: "Kopf, Saisonverlauf, Kader, Tabelle, letzte Transfers und Stärken" },
  { id: "kader", text: "Kader und Disziplinen", hover: "Wer holt wo die Punkte, Verträge und Gehaltslast" },
  { id: "finanzen", text: "Finanzen und Transfers", hover: "Vermögen, Einnahmen und Ausgaben, Transferchronik, Arena und Sponsor (fremde Kassen im Nebel)" },
];

/** Auslandsklub: was die Seite anders zeigt. Was es dort nicht gibt (PP je Disziplin, MVS), fällt weg. */
export type TeamUeberblickAusland = {
  kontinentName: string;
  ergebnisse: AuslandTeamSeite["ergebnisse"];
  fruehereSaisons: AuslandTeamSeite["fruehereSaisons"];
  finanzen: AuslandFinanzen | null;
  transfers: ReturnType<typeof baueAuslandTransfers> | null;
};

const REITER_AUSLAND: typeof REITER = [
  { id: "ueberblick", text: "Überblick", hover: "Kopf, Ergebnisse, Kader, Tabelle, letzte Transfers und Stärken" },
  { id: "kader", text: "Finanzen", hover: "Kaderwert, Gehälter und Kasse: heutiger Stand und Verlauf über die Saisons" },
  { id: "finanzen", text: "Transfers", hover: "Zugänge und Abgänge samt Ablöse" },
];

export type TeamUeberblickProps = {
  ausland?: TeamUeberblickAusland;
  modell: TeamUeberblickModell;
  reiter: TeamProfilReiterId;
  onReiter: (id: TeamProfilReiterId) => void;
  /** Saisonverlauf, Kader-Matrix und Finanzen werden nur gebaut, solange der jeweilige Reiter offen ist. */
  verlauf: TeamVerlauf | null;
  kd: KaderDisziplinenModell | null;
  fin: TeamFinanzen | null;
  saisonNr: number;
  team: Team;
  /** Nur auf dem Profil des Tagesgegners: links „Heute gegen uns“ statt Verlauf (der Verlauf bleibt umschaltbar). */
  heute: HeuteGegenUns | null;
  onClose: () => void;
  onOpenPlayer: (playerId: string, activePlayerId: string) => void;
  onOpenTeam?: (teamId: string) => void;
  onOpenWeltkarte?: (ortId: string) => void;
  portraitVon: (playerId: string) => { src: string | null; initials: string } | null;
  logoVon: (teamId: string) => { src: string | null; initials: string };
};

export default function TeamUeberblick({ ausland, modell, reiter, onReiter, verlauf, kd, fin, saisonNr, team, heute, onClose, onOpenPlayer, onOpenTeam, onOpenWeltkarte, portraitVon, logoVon }: TeamUeberblickProps) {
  const logo = getTeamLogoModel(team, { variant: "thumb" });
  const heimat = heimatVon(modell.teamId);
  const spalten = {
    name: { wert: (z: UeberblickKaderZeile) => z.name, standard: "auf" as const },
    ovr: { wert: (z: UeberblickKaderZeile) => z.ovrLiga ?? z.ovr },
    pp: { wert: (z: UeberblickKaderZeile) => z.pps },
    mvs: { wert: (z: UeberblickKaderZeile) => z.mvs },
    dz: { wert: (z: UeberblickKaderZeile) => z.staerkste?.sortWert ?? null },
    mw: { wert: (z: UeberblickKaderZeile) => z.marktwert },
    vt: { wert: (z: UeberblickKaderZeile) => z.restSaisons, standard: "auf" as const },
  };
  const { sortiert, kopf } = useTabellenSortierung(modell.kader, spalten, { key: "ovr", richtung: "ab" });
  const [ansicht, setAnsicht] = useKaderAnsicht();
  const [links, setLinks] = useState<"heute" | "verlauf">("heute");
  const th = (key: keyof typeof spalten, text: string, titel: string, links?: boolean) => {
    const k = kopf(key);
    return (
      <button type="button" className={`tue-th${links ? " l" : ""}${k.aktiv ? " an" : ""}`} title={titel} onClick={k.onKlick}>
        {text}
        {k.pfeil}
      </button>
    );
  };

  const kasseText = modell.kasse.exakt ? (modell.kasse.wert != null ? de(modell.kasse.wert) : "—") : (modell.kasse.text ?? "—");
  const gehaltText = modell.gehalt.exakt ? (modell.gehalt.wert != null ? de(modell.gehalt.wert) : "—") : (modell.gehalt.text ?? "—");
  const vorsaisonDiff =
    modell.platz != null && modell.vorsaison?.platz != null && !modell.vorsaison.ligaName ? modell.vorsaison.platz - modell.platz : null;
  const feldName = modell.ligaName ?? "Liga";

  return (
    <div className="bc tsm tsm-solo tue" data-testid="team-ueberblick" data-team-id={modell.teamId}>
      <header className="tue-kopf" data-testid="team-ueberblick-kopf">
        <div className="tue-id">
          <button type="button" className="tue-zurueck" onClick={onClose} data-testid="team-profil-zurueck" title="Zurück zur vorherigen Seite">
            ‹ Zurück
          </button>
          {logo.src ? (
            <OptimizedMediaImage src={logo.src} alt={`${modell.teamName} Logo`} className="tue-logo" width={64} height={64} loading="eager" fallbackLabel={logo.initials} />
          ) : (
            <span className="tue-logo tue-logo--leer">{logo.initials}</span>
          )}
          <div className="tue-name">
            <h2>{modell.teamName}</h2>
            <p>
              <span>{ausland ? ausland.kontinentName : "Olympiade"}</span>
              {modell.ligaName ? <span>{modell.ligaName}</span> : null}
              {heimat && onOpenWeltkarte ? (
                <span>
                  <button type="button" className="tue-heimat" onClick={() => onOpenWeltkarte(heimat.id)} data-testid="team-heimat" title="Auf der Weltkarte zeigen">
                    Heimat: {heimat.name} ›
                  </button>
                </span>
              ) : null}
              <span title="Fremdes Team: nur Lesemodus, verdeckte Werte bleiben im Scouting-Nebel">Lesemodus</span>
            </p>
          </div>
        </div>
        <div className="tue-kzs">
          <Kachel
            testid="ue-platz"
            titel="Platz"
            wert={modell.platz != null ? `${modell.platz}.` : "—"}
            note={
              modell.vorsaison?.platz != null ? (
                <>
                  {vorsaisonDiff != null && vorsaisonDiff !== 0 ? <Delta wert={vorsaisonDiff} tag="b" /> : null}{" "}
                  Vorsaison {modell.vorsaison.platz}.{modell.vorsaison.ligaName ? ` (${modell.vorsaison.ligaName})` : ""}
                </>
              ) : (
                `von ${modell.ligaTeams}`
              )
            }
            hover="Platz in der Tabelle der eigenen Liga (Rang 1 ist der beste), darunter der Platz der Vorsaison"
          />
          <Kachel testid="ue-punkte" titel="Punkte" wert={modell.punkte != null ? f1(modell.punkte).replace(",0", "") : "—"} note="Saison bisher" hover="Punkte der laufenden Saison aus den gebuchten Duellen (Sieg mit 5 oder 6 Slots 3 Punkte, sonst 2, Remis 1)" />
          <Kachel testid="ue-bilanz" titel="Bilanz" wert={modell.bilanz?.text ?? "—"} note={BILANZ_KOPF} extra="tue-kz--schmal" hover={modell.bilanz?.hover ?? `${BILANZ_KOPF}: Siege mit 3 Punkten, Siege mit 2 Punkten, Unentschieden, Niederlagen`} />
          <Kachel
            testid="ue-verhaeltnis"
            titel="Verhältnis"
            wert={modell.verhaeltnis != null ? <Delta wert={modell.verhaeltnis} tag="b" /> : "—"}
            note="Duell-Differenz"
            hover="Summe der Punktdifferenzen aller gewerteten Duelle dieser Saison (erzielt minus zugelassen)"
          />
          <Kachel
            testid="ue-kasse"
            titel="Kasse"
            wert={`${kasseText} C`}
            note={modell.kasse.exakt ? "exakt" : "Bereich, im Nebel"}
            extra="tue-kz--geld"
            hover={modell.kasse.exakt ? "Kasse des Teams (exakt sichtbar, weil du es steuerst)" : "Die Kasse fremder Teams siehst du nur als Bereich: der wahre Wert liegt darin, die Breite ändert sich mit Team und Saison"}
          />
          <Kachel
            testid="ue-kaderwert"
            titel="Kaderwert"
            wert={modell.kaderwertText != null ? `${modell.kaderwertText} C` : modell.kaderwert != null ? `${de(modell.kaderwert)} C` : "—"}
            note={modell.kaderwertRang != null ? `Rang ${modell.kaderwertRang} der Liga` : "Marktwert exakt"}
            extra="tue-kz--wert"
            hover={modell.kaderwertText != null ? "Summe der Marktwert-Spannen aus deinem Scouting. Rang in der eigenen Liga nach der Mitte (Rang 1 ist der höchste Wert)" : "Summe der Marktwerte des Kaders (für alle Teams exakt sichtbar), Rang in der eigenen Liga (Rang 1 ist der höchste Wert)"}
          />
          <Kachel
            testid="ue-gehaelter"
            titel="Gehälter"
            wert={`${gehaltText} C`}
            note={`je Saison · ${modell.spielerZahl} Spieler`}
            hover={modell.gehalt.exakt ? "Summe der Jahresgehälter des Kaders" : "Gehaltssumme fremder Teams in 10er-Schritten"}
          />
        </div>
      </header>

      <nav className="tue-reiter" aria-label="Teamprofil" data-testid="team-ueberblick-reiter">
        {(ausland ? REITER_AUSLAND : REITER).map((r) => (
          <button key={r.id} type="button" title={r.hover} aria-current={reiter === r.id ? "page" : undefined} className={reiter === r.id ? "tue-reiter__an" : undefined} onClick={() => onReiter(r.id)} data-testid={`tue-reiter-${r.id}`}>
            {r.text}
          </button>
        ))}
      </nav>

      {reiter === "kader" && kd ? <TeamKaderDisziplinen kd={kd} saisonNr={saisonNr} onOpenPlayer={onOpenPlayer} /> : null}
      {reiter === "kader" && ausland?.finanzen ? <TeamAuslandFinanzen modell={modell} fin={ausland.finanzen} saisonNr={saisonNr} onOpenPlayer={onOpenPlayer} /> : null}
      {reiter === "finanzen" && ausland?.transfers ? (
        <TeamNurTransfers fin={ausland.transfers} onOpenPlayer={onOpenPlayer} onOpenTeam={onOpenTeam} logoVon={logoVon} portraitVon={portraitVon} />
      ) : null}
      {reiter === "finanzen" && fin && verlauf ? (
        <TeamFinanzenTransfers fin={fin} verlauf={verlauf} onOpenPlayer={onOpenPlayer} onOpenTeam={onOpenTeam} logoVon={logoVon} portraitVon={portraitVon} />
      ) : null}
      {reiter === "ueberblick" ? (
      <>
      <div className={`tue-koerper${verlauf || heute || ausland ? " tue-koerper--drei" : ""}`}>
        {ausland ? (
          <TeamAuslandErgebnisse ergebnisse={ausland.ergebnisse} fruehereSaisons={ausland.fruehereSaisons} onOpenTeam={onOpenTeam} logoVon={logoVon} />
        ) : heute && links === "heute" ? (
          <div className="tue-links">
            <BcPanel
              className="tue-heute"
              titel="Heute gegen uns"
              kopfInhalt={
                <>
                  <span className="tsm-chips tue-heute__wahl" role="group" aria-label="Linke Spalte">
                    <button type="button" aria-pressed="true" className="an">
                      Heute
                    </button>
                    <button type="button" aria-pressed="false" onClick={() => setLinks("verlauf")} data-testid="ue-links-verlauf" title={`Spieltag ${heute.spieltag} · ${heute.heim ? "Heim" : "Auswärts"}. Entwicklung, PP und Vermögen über die Saisons`}>
                      Verlauf
                    </button>
                  </span>
                </>
              }
              data-testid="team-ueberblick-heute"
            >
              <TeamHeuteGegenUns v={heute} portraitVon={portraitVon} onOpenPlayer={onOpenPlayer} />
            </BcPanel>
          </div>
        ) : verlauf ? (
          <TeamVerlaufPanels verlauf={verlauf} zurueck={heute ? () => setLinks("heute") : undefined} />
        ) : null}
        <BcPanel
          className="tue-kader"
          titel="Kader"
          kopfInhalt={
            <>
              {ausland ? null : <SkalaSchild skala="liga" name={feldName} />}
              <span className="tsm-tag">{modell.spielerZahl} Spieler</span>
              <span className="tue-hinweis">Klick auf den Namen öffnet das Profil</span>
              <span className="tsm-chips tue-ansicht" role="group" aria-label="Ansicht">
                <button type="button" aria-pressed={ansicht === "bilder"} className={ansicht === "bilder" ? "an" : undefined} onClick={() => setAnsicht("bilder")} data-testid="ue-ansicht-bilder">
                  Bilder
                </button>
                <button type="button" aria-pressed={ansicht === "tabelle"} className={ansicht === "tabelle" ? "an" : undefined} onClick={() => setAnsicht("tabelle")} data-testid="ue-ansicht-tabelle">
                  Tabelle
                </button>
              </span>
            </>
          }
          data-testid="team-ueberblick-kader"
        >
          {ansicht === "bilder" ? (
            <TeamUeberblickBilder modell={modell} kader={sortiert} onOpenPlayer={onOpenPlayer} />
          ) : (
          <div className={`tue-tab${modell.verdeckt ? " tue-tab--spannen" : ""}${ausland ? " tue-tab--ausland" : ""}`} role="table">
            <div className="tue-kr tue-kr--kopf" role="row">
              <span />
              {th("name", "Spieler", "Name", true)}
              {modell.verdeckt
                ? th("ovr", "Stärke", "Stärke aus deinem Scouting als Spanne, sortiert nach der Mitte")
                : ausland
                  ? th("ovr", "OVR", "Gesamtwert, Farbe = Stufe im Spiel")
                  : th("ovr", "OVR Liga", "OVR Liga: Gesamtwert gemessen an der eigenen Liga (bester Stammspieler = 100), Farbe = Stufe in der Liga.")}
              {th("pp", "PP", "Player Points der Saison")}
              {ausland ? null : th("mvs", "MVS", "Marktwert-Score")}
              {th("dz", "Stärkste Disziplin", "Beste Eignung des Spielers, im Scouting-Nebel nur als Bereich", true)}
              {th("mw", "MW", modell.verdeckt ? "Marktwert: fremde Spieler als Spanne aus deinem Scouting, sortiert nach dem unteren Wert" : "Marktwert, für alle Spieler exakt sichtbar")}
              <span className="tue-th r" title="Gehalt je Saison: fremde Spieler als 4er-Stufe, solange sie nicht gescoutet sind">
                Gehalt
              </span>
              {th("vt", "Vertrag", "Letzte Vertragssaison (früh zuerst)", true)}
            </div>
            {sortiert.map((z) => (
              <button
                type="button"
                key={z.playerId}
                role="row"
                className={`tue-kr${z.beste6 ? " b6" : ""}`}
                onClick={() => onOpenPlayer(z.playerId, z.activePlayerId)}
                data-testid="ue-kaderzeile"
                title={z.beste6 ? "Gehört zu den sechs Besten des Kaders (zählt für die Kaderstärke)" : undefined}
              >
                <Portrait src={z.portraitUrl} initials={z.portraitInitials} name={z.name} klasse={z.className} />
                <span className="tue-pn">
                  <b>{z.name}</b>
                  <KlasseIcon klasse={z.className} />
                  <small>{[z.className, z.race].filter(Boolean).join(" · ")}</small>
                </span>
                <span className="tue-zahl">
                  <OvrWert ovr={z.ovr} ovrLiga={z.ovrLiga} sicht={modell.ovrSicht} text={z.ovrText} feld={modell.staerkeFeld} />
                </span>
                <span className="tue-zahl tue-pp">{formatPpKarte(z.pps)}</span>
                {ausland ? null : <span className="tue-zahl">{formatMvsKarte(z.mvs)}</span>}
                <span className="tue-dzb">
                  {[z.staerkste, z.zweitStaerkste].map((d, i) =>
                    d ? (
                      <span key={d.id} className={`tue-dzb__e${i === 1 ? " zwei" : ""}`} title={`${d.name} ${d.text}`}>
                        {getDisciplineIconSrc(d.id, d.name) ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={getDisciplineIconSrc(d.id, d.name) as string} alt="" width={20} height={20} loading="lazy" />
                        ) : null}
                        <span>{d.name}</span>
                        <WertKaestchen ohneHover wert={d.sortWert} skala="liga" grenzen={d.grenzen} nebel={d.nebel} text={d.text} />
                      </span>
                    ) : null,
                  )}
                  {!z.staerkste ? "—" : null}
                </span>
                <span className="tue-zahl">{z.marktwertText ?? f1(z.marktwert)}</span>
                <span className="tue-zahl">{z.gehaltText ?? "—"}</span>
                <span className={`tue-vt${z.laeuftAus ? " aus" : ""}`}>
                  <span className="tue-vtt">
                    <VertragsEnde saison={z.vertragBisSaison} />
                    {z.laeuftAus ? <small>läuft aus</small> : null}
                  </span>
                  <VertragsStriche rest={z.restSaisons} />
                </span>
              </button>
            ))}
          </div>
          )}
        </BcPanel>

        <div className="tue-rechts">
          <BcPanel
            className="tue-gef"
            titel="Am gefährlichsten"
            kopfInhalt={<span className="tue-hinweis">meiste PP der Saison</span>}
            data-testid="team-ueberblick-gefaehrlich"
          >
            <div className="tue-gk3">
              {modell.gefaehrlichste.slice(0, UEBERBLICK_GEFAEHRLICH).map((z, i) => {
                const farbe = klassenKartenfarbe(z.className)?.farbe;
                return (
                  <button
                    type="button"
                    key={z.playerId}
                    className="tue-gk"
                    style={farbe ? ({ "--kf": farbe } as CSSProperties) : undefined}
                    onClick={() => onOpenPlayer(z.playerId, z.activePlayerId)}
                    data-testid="ue-gefaehrlich"
                    title={`${z.name}: ${formatPpKarte(z.pps)} PP in dieser Saison`}
                  >
                    <span className="tue-gk__bild">
                      <OptimizedMediaImage src={z.portraitUrl} alt={z.name} className="tue-gk__foto" width={160} height={130} loading="lazy" fallbackLabel={z.portraitInitials} />
                      <i className="tue-gk__nr">{i + 1}</i>
                      <span className="tue-gk__dz">
                        {[z.staerkste, z.zweitStaerkste].map((d) =>
                          d && getDisciplineIconSrc(d.id, d.name) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={d.id} src={getDisciplineIconSrc(d.id, d.name) as string} alt={d.name} title={`${d.name} ${d.text}`} width={22} height={22} loading="lazy" />
                          ) : null,
                        )}
                      </span>
                      <span className="tue-gk__ovr">
                        <small>{z.ovrText != null ? "Stärke" : "OVR Liga"}</small>
                        <OvrWert ovr={z.ovr} ovrLiga={z.ovrLiga} sicht={modell.ovrSicht} text={z.ovrText} feld={modell.staerkeFeld} />
                      </span>
                    </span>
                    <span className="tue-gk__tx">
                      <b>{z.name}</b>
                      <small>{[z.className, z.race].filter(Boolean).join(" · ")}</small>
                      <span>
                        PP <b className="bc-t">{formatPpKarte(z.pps)}</b>
                        {ausland ? null : (
                          <>
                            {" "}
                            · MVS <b className="bc-t">{formatMvsKarte(z.mvs)}</b>
                          </>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </BcPanel>

          <BcPanel className="tue-tbl" titel={`Tabelle um ${modell.teamName.split(" ").slice(-1)[0]}`} kopfInhalt={<span className="tue-hinweis">{modell.ligaName ?? "Liga"}</span>} data-testid="team-ueberblick-tabelle">
            <div className="tue-nach">
              <div className="tue-nr tue-nr--kopf" aria-hidden="true">
                <span />
                <span />
                <span />
                <span title="Duell-Differenz der Saison">Diff</span>
                <span>Pkt</span>
              </div>
              {modell.tabelle.map((r) => {
                const t = onOpenTeam && !r.ist ? onOpenTeam : null;
                const lg = logoVon(r.teamId);
                return (
                  <button type="button" key={r.teamId} className={`tue-nr${r.ist ? " ist" : ""}`} disabled={r.ist || !t} onClick={() => t?.(r.teamId)} data-testid="ue-tabellenzeile">
                    <span className="tue-nr__rg">{r.rang ?? "—"}</span>
                    <OptimizedMediaImage src={lg.src} alt="" className="tue-nr__logo" width={28} height={28} loading="lazy" fallbackLabel={lg.initials} />
                    <b>{r.name}</b>
                    <span className="tue-nr__df">{r.diff != null ? <Delta wert={r.diff} tag="span" /> : "—"}</span>
                    <span className="tue-nr__pt">{r.punkte != null ? f1(r.punkte).replace(",0", "") : "—"}</span>
                  </button>
                );
              })}
            </div>
          </BcPanel>

          <BcPanel className="tue-trf" titel="Letzte Transfers" kopfInhalt={<span className="tue-hinweis" title={ausland ? "Wechsel zwischen Auslandsklubs werden erst seit dem Einbau der Mitschrift festgehalten" : undefined}>öffentliche Ablösen</span>} data-testid="team-ueberblick-transfers">
            <div className="tue-trl">
              {modell.transfers.length === 0 ? <p className="tue-leer">Noch keine Transfers.</p> : null}
              {modell.transfers.map((t) => {
                const p = portraitVon(t.playerId);
                return (
                  <button type="button" key={t.id} className="tue-tz" onClick={() => onOpenPlayer(t.playerId, t.playerId)} data-testid="ue-transfer" title={`${t.art} in Saison ${t.saisonNr}, Marktwert damals ${f1(t.mwDamals)} C`}>
                    <i className={`tue-tz__ri ${t.zugang ? "zu" : "ab"}`}>{t.zugang ? "ZU" : "AB"}</i>
                    <Portrait src={p?.src ?? null} initials={p?.initials ?? t.name.slice(0, 2)} name={t.name} />
                    <span className="tue-tz__wer">
                      <b>{t.name}</b>
                      <small>
                        S{t.saisonNr} · {t.wann} · {t.zugang ? "von" : "an"} {t.gegenueber}
                      </small>
                    </span>
                    <span className="tue-tz__fee bc-t">
                      {t.zugang ? "−" : "+"}
                      {f1(t.abloese)} C<small>MW {f1(t.mwDamals)}</small>
                    </span>
                  </button>
                );
              })}
            </div>
            {modell.transferSaldo != null ? (
              <div className="tue-fuss" title={`Erlöse minus Ablösen aller ${modell.transferAnzahl} Wechsel dieses Teams in allen Saisons ohne Draft und Startkader, nicht nur der hier gezeigten`}>
                Saldo aller {modell.transferAnzahl} Wechsel ohne Draft und Startkader <b className="bc-t">{modell.transferSaldo >= 0 ? "+" : "−"}{f1(Math.abs(modell.transferSaldo))} C</b>
              </div>
            ) : null}
          </BcPanel>
        </div>
      </div>

      <DisziplinRangLeiste
        titel={modell.duell ? "Wer ist wo stärker?" : "Stärken nach Disziplin"}
        untertitel={modell.duell ? `links wir, rechts sie; Kader-Rang ${modell.duell.alleTeams ? "unter allen Teams" : `in ${feldName}`}` : "Rang in der Liga, bester Spieler"}
        untertitelHover={`Rang des Kaders (Rang 1 ist der beste), darunter der beste Spieler der Disziplin; im Scouting-Nebel zählt nur der sichtbare Bereich. Gerahmt sind die Disziplinen dieses Spieltags.${modell.duell?.alleTeams ? " Wir spielen in einer anderen Liga, darum stehen beide Ränge im Feld aller Teams." : ""}`}
        zeilen={modell.staerken.map((s) => ({
          id: s.id,
          name: s.name,
          achse: s.achse,
          rang: modell.duell ? s.duellRang : s.rang,
          wir: s.wirRang,
          unter: s.besterSpieler?.name ?? "—",
          hinweis: [s.besterSpieler ? `bester Spieler ${s.besterSpieler.name}` : null, modell.duell?.alleTeams ? `Rang in ${feldName}: ${s.rang ?? "—"}` : null].filter(Boolean).join(" · "),
        }))}
        heute={new Set(modell.heuteDisziplinIds)}
        feldGroesse={modell.duell?.alleTeams ? modell.duell.feld : modell.ligaGroesse}
        feldName={modell.duell?.alleTeams ? "Alle Teams" : feldName}
        duell={modell.duell != null}
        testId="team-ueberblick-staerken"
      />
      </>
      ) : null}
    </div>
  );
}
