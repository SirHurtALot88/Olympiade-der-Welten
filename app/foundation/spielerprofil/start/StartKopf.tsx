"use client";

import { potenzialKurzwort } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { zuwachsToepfeFuerSpieler } from "@/lib/training/zuwachs-toepfe-spieler";
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import { useMemo } from "react";

import ClassIcon from "@/app/foundation/ClassIcon";
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import PlayerPixelSprite from "@/app/foundation/PlayerPixelSprite";
import { RasseIkon } from "@/app/foundation/RaceIcon";
import { BcFormPfeil, BcMoralGesicht, sprungEigenschaften } from "@/components/foundation/broadcast";
import type { ProfilMarke, SprungZiel } from "@/lib/foundation/sprung";
import type { PlayerProfileTabId } from "@/lib/foundation/player-profile-service";
import { LeidenMarken } from "@/components/foundation/leiden";
import { HoverKarte, type HoverKarteAusloeser } from "@/components/foundation/broadcast/HoverKarte";
import { formatNlNumber } from "@/components/foundation/new-look/nl-tones";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { getFigurSpriteForPlayer } from "@/lib/data/figurenSprites";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { getCachedPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { saisonsText, vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { aufEineStelle, baueMarktwertVerlauf, baueVertragsVerlauf, type MarktwertVerlauf } from "@/lib/foundation/spielerprofil-verlaeufe";
import { moralStufe } from "@/lib/morale/moral-anzeige";
import type { StaerkePotenzial } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { CharakterSchild } from "../TabCharakter";
import { begriffFuer } from "@/lib/persoenlichkeit/persoenlichkeit-anzeige";
import { figurEinpassen, useFigurHuelle } from "../figur-huelle";
import { geld, marktwertZahl, zahl, useKastenGroesse } from "../bausteine";
import { gehaltSpanneText } from "@/app/foundation/transfermarkt-modern/tm-format";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { FeldKaestchen, type StartFelder } from "./start-felder";
import { SpanneKaestchen, bereichMassstab } from "../stufen-anzeige";
import { KlubName } from "../gemeinsam/KlubName";
import { HoverListe } from "../gemeinsam/HoverListe";

const ABSICHT: Record<string, string> = {
  willing_to_extend: "verlängerungsbereit",
  open: "offen",
  unwilling: "will weg",
};
const FIGUR_RAND = { links: 0.04, rechts: 0.04, oben: 0.08, unten: 0.06 };
/** Belastung: weniger ist besser. Feste Grenzen negiert (`stufeFuer` rechnet bei „weniger ist besser“ mit negierten Werten). */
const BELASTUNG_GRENZEN = [1, -15, -30, -50, -70, -85] as const;

/** Die Pixel-Figur klein im Kopf (Chris, 19.12.: „das Pixel-Bild kann klein bleiben“), ganz sichtbar eingepasst. */
function KleineFigur({ playerId }: { playerId: string }) {
  const sprite = useMemo(() => getFigurSpriteForPlayer(playerId), [playerId]);
  const kasten = useKastenGroesse();
  const huelle = useFigurHuelle(sprite, ["stand"], "south");
  if (!sprite) return null;
  const lage = figurEinpassen(huelle, kasten.groesse.b, kasten.groesse.h, FIGUR_RAND);
  return (
    <div className="sps-figur" ref={kasten.ref} data-testid="spielerprofil-figur-klein">
      <PlayerPixelSprite
        key={playerId}
        playerId={playerId}
        size={lage.size}
        dir="south"
        anim="pose"
        className="sps-figur__bild"
        style={{ left: lage.links, top: lage.oben }}
      />
    </div>
  );
}

/** „79“ oder, solange die Decke verdeckt ist, „76–82“. */
function bisText(sp: StaerkePotenzial): string {
  return sp.potenzialBis != null ? `${zahl(sp.potenzial, 0)}–${zahl(sp.potenzialBis, 0)}` : zahl(sp.potenzial, 1);
}

/**
 * Hover-Karte zu Stärke und Potenzial (Chris, 20.12.): beides aus den zwölf Attributen, je Bereich das Mittel von drei, gesamt das Mittel aller.
 * Zahlen als Kästchen nach festen Grenzen 0 bis 100 (Farbkonzept, wie die Attribute-Tafel); bei verdeckter Decke zählt die Untergrenze
 * der Spanne für die Farbe, nie ein wahrer Wert. Der OVR der Liga ist etwas anderes und steht nur als Hinweis darunter.
 */
function PotenzialKarte({ sp, ovr, felder, modell }: { sp: StaerkePotenzial; ovr: number | null; felder: StartFelder; modell: SpielerprofilModell }) {
  const relativ = modell.staerkeRelativ;
  const zeilen = sp.bereiche.filter((b) => b.heute != null);
  return (
    <>
      <div className="bc-hk__kopf">
        <b>{`Stärke heute ${zahl(sp.staerke, 1)} · Potenzial bis ${bisText(sp)}`}</b>
        <span className="wk-schild">{["Bereiche relativ wie die Stärke", bereichMassstab(modell, "pow").tip].filter(Boolean).join(" · ")}</span>
      </div>
      {zeilen.map((b) => {
        const heute = relativ(b.heute!);
        const max = b.max != null ? relativ(b.max) : null;
        const maxBis = max != null && b.maxBis != null && Math.round(relativ(b.maxBis)) > Math.round(max) ? relativ(b.maxBis) : null;
        return (
          <div key={b.id} className="bc-hk__zeile breit sps-pz" data-testid={`spielerprofil-potenzial-${b.id}`} style={{ ["--sf-farbe" as string]: `var(--spr-${b.id})` }}>
            <span>{b.label}</span>
            <span className="bc-hk__balken sps-pb">
              {max != null ? <i className="max" style={{ width: `${Math.min(100, max)}%` }} /> : null}
              <i style={{ width: `${Math.min(100, heute)}%` }} />
            </span>
            <WertKaestchen wert={heute} {...bereichMassstab(modell, b.id)} ohneHover text={zahl(heute, 0)} />
            <span className="sps-pz__max">
              {max != null ? (
                <>
                  <small>bis</small>
                  <WertKaestchen wert={max} {...bereichMassstab(modell, b.id)} ohneHover text={maxBis != null ? `${zahl(max, 0)}–${zahl(maxBis, 0)}` : zahl(max, 0)} />
                </>
              ) : null}
            </span>
          </div>
        );
      })}
      {sp.staerke != null && sp.potenzial != null ? (
        <div className="bc-hk__zeile breit sps-pz is-gesamt" data-testid="spielerprofil-potenzial-gesamt">
          <span>Ges.</span>
          <span className="bc-hk__balken sps-pb">
            <i className="max" style={{ width: `${Math.min(100, sp.potenzial)}%` }} />
            <i style={{ width: `${Math.min(100, sp.staerke)}%` }} />
          </span>
          <WertKaestchen wert={sp.staerke} skala={felder.skala} feld={felder.staerke} ohneHover text={zahl(sp.staerke, 1)} />
          <span className="sps-pz__max">
            <small>bis</small>
            <WertKaestchen wert={sp.potenzial} skala={felder.skala} feld={felder.staerke} ohneHover text={bisText(sp)} />
          </span>
        </div>
      ) : null}
      <div className="bc-hk__klein" data-hover="potenzial-karte">
        Stärke: Mittel der zwölf Attribute{sp.staerkeRoh != null ? ` (${zahl(sp.staerkeRoh, 1)})` : ""}, an allen {sp.skala ? `${sp.skala.anzahl.toLocaleString("de-DE")} ` : ""}{sp.skala?.gestreckt === false ? "Spielern der Welt gemessen: die Mitte aller Spieler liegt bei 60, der Beste bei 100. Sonst müsste ein Spieler in jedem Attribut 100 haben, um 100 zu erreichen." : "Spielern der Welt gemessen und rangtreu gestreckt: die Mitte aller Spieler liegt bei 60, die breite Mitte etwa von 40 bis 80, der Schwächste nahe 5 und der Beste nahe 100. Wer mehr Attributpunkte hat, hat die höhere Stärke; wie viele Punkte ein Spieler braucht, ändert sich nicht, nur der Sprung wirkt größer. Eine Stärke ist nicht der OVR der Liga."}
      </div>
      <div className="bc-hk__klein" data-hover="potenzial-karte">
        Potenzial: was der Spieler nach seinem Potenzialwert aus den Obergrenzen der Attribute erreicht{sp.potenzialRoh != null ? ` (roh ${zahl(sp.potenzialRoh, 1)})` : ""}. Die Obergrenzen werden dafür gestaucht, denn nicht jeder erreicht alle auf einmal. Es liegt nie unter der Stärke. 100 entspricht einem Attribut-Schnitt von 78, mehr kann niemand erreichen. POW, SPE, MEN und SOC stehen auf derselben Skala wie die Stärke{zeilen.length ? `; echte Schnitte heute: ${zeilen.map((b) => `${b.label} ${zahl(b.heute, 0)}`).join(", ")}` : ""}.
      </div>
      {ovr != null ? <div className="bc-hk__klein" data-hover="potenzial-karte">Der OVR ({zahl(ovr, 1)}) ist etwas anderes: er vergleicht den Spieler mit allen anderen und hängt an PP und Form der Saison.</div> : null}
    </>
  );
}

/** Von der Stärke heute (gefüllt) bis zum Potenzial (umrandet). Spannen gestrichelt; grob gescoutet ohne Spannen kein Balken. */
function StaerkeBalken({ modell, sp }: { modell: SpielerprofilModell; sp: StaerkePotenzial }) {
  const lage = (von: number, bis: number) => ({ left: `${Math.max(0, Math.min(100, von))}%`, width: `${Math.max(0, Math.min(100, bis) - Math.max(0, von))}%` });
  const spanne = modell.spannen?.staerke;
  if (spanne) {
    const pot = modell.spannen?.potenzial;
    return (
      <span className="sps-vb is-spanne" data-testid="spielerprofil-staerke-balken" aria-hidden="true">
        {pot ? <i className="max" style={lage(pot.von, pot.bis)} /> : null}
        <i className="ist" style={lage(spanne.von, spanne.bis)} />
      </span>
    );
  }
  if (modell.nebel || sp.staerke == null || sp.potenzial == null) return null;
  return (
    <span className="sps-vb" data-testid="spielerprofil-staerke-balken" aria-hidden="true">
      <i className="max" style={lage(0, sp.potenzial)} />
      <i className="ist" style={lage(0, sp.staerke)} />
    </span>
  );
}

function Kennzahl({ klein, children, balken, mitte, unter, tip, hover, testId, sprung }: { sprung?: SprungZiel; klein: string; children: React.ReactNode; balken?: React.ReactNode; mitte?: React.ReactNode; unter?: React.ReactNode; tip?: string; hover?: React.ReactNode; testId?: string }) {
  const inhalt = (p: Partial<HoverKarteAusloeser<HTMLDivElement>> & { tabIndex?: number }) => (
    // Mit eigener Hover-Karte kein zweiter Browser-Tooltip.
    <div {...p} {...sprungEigenschaften(sprung ?? null, `${klein}: ansehen`)} title={hover ? undefined : (tip ?? (sprung ? `${klein}: ansehen` : undefined))} className={hover ? "is-hover" : undefined} data-testid={testId}>
      <small>{klein}</small>
      <div className="w">{children}</div>
      {balken}
      {mitte != null ? <div className="u">{mitte}</div> : null}
      {unter != null ? <div className="u">{unter}</div> : null}
    </div>
  );
  if (!hover) return inhalt({});
  return (
    <HoverKarte<HTMLDivElement> ausrichtung="mitte" inhalt={hover}>
      {(p) => inhalt({ ...p, tabIndex: 0 })}
    </HoverKarte>
  );
}

const vorzeichen = (wert: number) => `${wert > 0 ? "+" : wert < 0 ? "−" : "±"}${formatNlNumber(Math.abs(wert), 1, 1)}`;

/** Kleine Linie über Kauf, Saisonenden und heute. Grün gestiegen, rot gefallen, grau unverändert. */
function MarktwertLinie({ verlauf }: { verlauf: MarktwertVerlauf }) {
  const werte = verlauf.punkte.map((p) => p.wert);
  const min = Math.min(...werte);
  const spanne = Math.max(...werte) - min;
  // Kleine Schwankungen sollen klein aussehen: die Höhe steht mindestens für 10 % des Werts.
  const hoehe = Math.max(spanne, Math.max(...werte) * 0.1, 0.1);
  const punkte = werte.map((w, i) => `${(1 + (i / Math.max(1, werte.length - 1)) * 58).toFixed(1)},${(14 - ((w - min + (hoehe - spanne) / 2) / hoehe) * 12).toFixed(1)}`);
  const ton = verlauf.seitKauf > 0 ? "is-plus" : verlauf.seitKauf < 0 ? "is-minus" : "";
  return (
    <svg className={`sps-mwl ${ton}`} viewBox="0 0 60 16" preserveAspectRatio="none" aria-hidden="true" data-testid="spielerprofil-marktwert-linie">
      <polyline points={punkte.join(" ")} />
    </svg>
  );
}

function MarktwertHover({ verlauf }: { verlauf: MarktwertVerlauf }) {
  const name = (p: MarktwertVerlauf["punkte"][number]) => (p.art === "kauf" ? `Kauf${p.saison != null ? ` in S${p.saison}` : ""}` : p.art === "saisonende" ? `Ende S${p.saison}` : p.art === "spieltag" ? `Nach Spieltag ${p.spieltag}` : "Heute");
  return (
    <HoverListe
      titel="Marktwert seit dem Kauf"
      zeilen={[
        ...verlauf.punkte.map((p) => ({ name: name(p), wert: geld(p.wert, 1) })),
        { name: "Höchstwert", wert: `${geld(verlauf.hoechst.wert, 1)} · ${name(verlauf.hoechst)}` },
        { name: "Seit dem Kauf", wert: <span className={verlauf.seitKauf > 0 ? "is-plus" : verlauf.seitKauf < 0 ? "is-minus" : undefined}>{vorzeichen(verlauf.seitKauf)} C</span>, summe: true },
      ]}
      fuss={verlauf.punkte.some((p) => p.art === "spieltag") ? "Je Spieltag gespeichert in der laufenden Saison, frühere Saisons mit dem Endwert." : "Gespeichert sind Kauf, Saisonenden und heute; ab dem nächsten Spieltag auch jeder Spieltag."}
    />
  );
}

/** Laufender Vertrag, Forderung heute und frühere Verträge (nur eigene Spieler: Gehälter anderer sind verdeckt). */
function GehaltHover({ data, modell, vertragBis, forderung }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell; vertragBis: number | null; forderung: number | null }) {
  const gameState = modell.gameState!;
  const { laufend, fruehere } = baueVertragsVerlauf(data, gameState.seasonState.contractEvents);
  const kurz = (teamId: string | null) => gameState.teams.find((t) => t.teamId === teamId)?.shortCode ?? "?";
  // Gestaffelte Verträge: jede Vertragssaison einzeln (Index 0 = laufende Saison).
  const staffel = data.yearlySalarySchedule.length > 1 && data.yearlySalarySchedule.some((j) => Math.abs(j.salary - data.yearlySalarySchedule[0]!.salary) >= 0.05) ? data.yearlySalarySchedule : [];
  return (
    <HoverListe
      titel="Gehalt je Saison"
      zeilen={[
        { name: "Laufender Vertrag", wert: geld(data.salary, 1) },
        ...(laufend?.saison != null ? [{ name: laufend.art === "verlaengert" ? "Verlängert in" : "Unterschrieben in", wert: `S${laufend.saison}` }] : []),
        ...staffel.slice(1).map((jahr) => ({ name: `dann in ${jahr.label.replace(/^Season\s*/, "S")}`, wert: geld(jahr.salary, 1) })),
        ...(vertragBis != null ? [{ name: "Läuft", wert: <VertragsEnde saison={vertragBis} /> }] : []),
        ...(forderung != null ? [{ name: "Marktüblich", wert: geld(forderung, 1), summe: true }] : []),
        ...fruehere.map((u) => ({ name: `${u.saison != null ? `S${u.saison} · ` : ""}${kurz(u.teamId)} · ${u.art}${u.laufzeit ? `, ${saisonsText(u.laufzeit)}` : ""}`, wert: geld(u.gehalt, 1) })),
      ]}
      fuss={fruehere.length === 0 ? "Keine früheren Verträge gespeichert." : "Darunter: frühere Verträge."}
    />
  );
}

export function StartKopf({ data, modell, felder }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell; felder: StartFelder }) {
  const nebel = modell.nebel;
  const betrachterTeamId = useFoundationStateOptional()?.activeManagerTeamId ?? null;
  const raenge = modell.raenge;
  const staerkste = useMemo(
    () =>
      data.disciplineValues
        .filter((zeile) => zeile.value != null)
        .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
        .slice(0, 3),
    [data.disciplineValues],
  );
  const sp = modell.staerkePotenzial;
  const ovr = !nebel && data.ovr != null && data.ovr > 0 ? data.ovr : null;
  // Derselbe OVR-Rang wie auf der Kaderkarte (23.12.): vorher zählte der Kopf nur die besten 6 je Kader der eigenen Liga.
  const ovrPlatz = useMemo(() => {
    if (nebel || ovr == null || data.ovrRank == null || !modell.gameState) return null;
    let von = 0;
    for (const zeile of getCachedPlayerRatingContractMap(modell.gameState).values()) if (zeile.ovrRank != null) von += 1;
    return von > 0 ? { platz: data.ovrRank, von } : null;
  }, [modell.gameState, nebel, ovr, data.ovrRank]);
  const jeSpieltag = gehaltJeSpieltag(data.salary);
  const absicht = data.morale?.contractIntent ? (ABSICHT[data.morale.contractIntent] ?? null) : null;
  const vertragBis = vertragsEndSaisonFuerSpieler(modell.gameState, data.playerId, data.teamId);
  const kaderEintrag = modell.gameState?.rosters.find((r) => r.playerId === data.playerId && r.teamId === data.teamId) ?? null;
  const mwVerlauf = useMemo(() => {
    const kauf = (modell.gameState?.transferHistory ?? []).filter((t) => t.playerId === data.playerId && t.transferType === "buy" && t.toTeamId === data.teamId && t.seasonId === modell.gameState?.season.id).at(-1);
    const kaufTag = spieltagNummer(kauf?.matchdayId);
    return baueMarktwertVerlauf(data, kaderEintrag?.joinedSeasonId, modell.gameState?.season.id, kaufTag);
  }, [data, kaderEintrag?.joinedSeasonId, modell.gameState]);
  // Forderung und Vertragsverlauf nur für eigene Spieler (dieselbe Zahl wie im Reiter Vertrag).
  const eigen = Boolean(modell.gameState && data.teamId && !modell.fremdesTeam && !data.gehaltSpanne && data.salary != null);
  const forderung = eigen ? (data.normalSalary ?? null) : null;
  // Dieselbe Prognose wie die Entwicklungs-Tafel (nur eigene Spieler): was bis Saisonende noch dazukommt.
  const prognoseRest = useMemo(() => {
    if (!eigen || nebel || !modell.gameState) return null;
    const toepfe = zuwachsToepfeFuerSpieler(modell.gameState, data.playerId);
    return toepfe ? toepfe.gesamt - toepfe.sicher.gesamt : null;
  }, [eigen, nebel, modell.gameState, data.playerId]);
  const mehr = forderung != null && data.salary != null ? aufEineStelle(aufEineStelle(forderung) - aufEineStelle(data.salary)) : null;
  const form = modell.form;
  const moral = form?.moral ?? data.morale?.morale ?? null;
  const belastung = data.fatigue;
  const namensKlasse = data.name.length > 14 ? " is-l" : data.name.length > 9 ? " is-m" : "";
  const verletzt = modell.verletzung.verletzt;
  // Ehemaliger: kein Gehalt, Vertrag, Form, Moral oder Belastung mehr.
  const beendet = Boolean(data.nachfolge?.karriereEnde);
  // Sprung-Karte: dieselbe Seite, passender Reiter und Stelle. Im Nebel zeigt das Ziel nur, was es ohnehin zeigt.
  const nach = (reiter: PlayerProfileTabId, marke: ProfilMarke = {}): SprungZiel => ({ art: "profil", playerId: data.playerId, reiter, ...marke });
  // Die Trainingsseite führt nur das eigene Team.
  const training: SprungZiel | null = data.teamId && data.teamId === betrachterTeamId ? { art: "training", playerId: data.playerId } : null;


  return (
    <section className={`sps-kopf${verletzt ? " is-verletzt" : ""}`} data-testid="spielerprofil-start-kopf" aria-label={`${data.name}, Kopf`}>
      <div className="sps-bildname">
        <div className="sps-wer">
          <h2 className={`sps-name${namensKlasse}`}>{data.name}</h2>
          <div className="sps-zeile">
            <ClassIcon classNameValue={data.className} />
            <span className="sps-rasse">
              <RasseIkon race={data.race} />
              {data.race}
            </span>
            {/* Team und Alter stehen zusammen in einer eigenen Zeile: ein Trennpunkt davor bliebe beim Umbruch allein hängen (23.12.). */}
            <span style={{ whiteSpace: "nowrap", flexBasis: "100%" }}>
              <KlubName teamId={data.teamId} name={data.teamName ?? "Vertragslos"} />
              {(data.nachfolge?.karriereEnde?.alter ?? modell.alter) != null ? <> · <span data-testid="spielerprofil-alter">{data.nachfolge?.karriereEnde?.alter ?? modell.alter} J.</span></> : null}
            </span>
          </div>
          <div className="sps-zeile">
            {modell.charakter ? <CharakterSchild anzeige={modell.charakter} kompakt /> : null}
            {modell.vertragsCharakter ? (
              <span className="sps-vertragstyp" data-testid="spielerprofil-vertragstyp">
                {/* Heisst der Charakterbegriff im Schild schon so, steht hier nur der Satz. */}
                {modell.charakter?.begriff && begriffFuer(modell.charakter.begriff, modell.charakter.gender) === modell.vertragsCharakter.wort ? null : <b>{modell.vertragsCharakter.wort}</b>} {modell.vertragsCharakter.satz}
              </span>
            ) : null}
            <LeidenMarken gameState={modell.gameState} playerId={data.playerId} viewerTeamId={betrachterTeamId} groesse={18} mitName />
          </div>
        </div>
        <KleineFigur playerId={data.playerId} />
      </div>

      <div className="sps-stk" data-testid="spielerprofil-staerkste">
        <h3>Am stärksten in</h3>
        {staerkste.map((zeile) => {
          const rang = raenge?.disziplinen.get(zeile.id);
          return (
            <div key={zeile.id} className="sps-zl" {...sprungEigenschaften(data.ausland ? null : nach("performance", { disziplinId: zeile.id }), `${zeile.label}: seine Einsätze`)}>
              <DisziplinIkon disciplineId={zeile.id} label={zeile.label} size="1.2em" />
              <span className="n">{zeile.label}</span>
              {!nebel && rang?.kaderRang != null ? <span className="is-stumm">Nr. {rang.kaderRang} {modell.fremdesTeam ? `bei ${modell.fremdesTeam.kurz}` : "im Kader"}</span> : null}
              <FeldKaestchen wert={zeile.value} spanne={modell.spannen?.disziplinen[zeile.id]} feld={felder.disziplin(zeile.id)} felder={felder} modell={modell} stellen={1} />
            </div>
          );
        })}
        {staerkste.length === 0 ? <div className="sps-leer">Noch keine Eignungswerte.</div> : null}
      </div>

      <div className="sps-kz" data-testid="spielerprofil-kennzahlen">
        <Kennzahl
          sprung={nach("development", { stelle: "staerke" })}
          klein="Stärke · Potenzial"
          balken={<StaerkeBalken modell={modell} sp={sp} />}
          unter={ovrPlatz ? <span title="OVR: aus der Leistung genormt, Rang unter allen Spielern mit Team (beide Ligen), wie auf der Kaderkarte. Die Stärke daneben kommt nur aus den zwölf Attributen.">OVR {zahl(ovr, 1)} · <b>Rang {ovrPlatz.platz}</b> von {ovrPlatz.von}</span> : modell.spannen && nebel ? "Spanne nach deinem Wissen" : nebel ? "grob gescoutet" : null}
        >
          {modell.spannen?.staerke ? (
            <>
              <FeldKaestchen wert={null} spanne={modell.spannen.staerke} feld={felder.staerke} felder={felder} modell={modell} gross tip="Stärke: Spanne aus den bekannten Attributen" />
              {modell.spannen.potenzial ? (
                <em className="sps-bis" data-testid="spielerprofil-potenzial-bis" title="Potenzial: Spanne aus den bekannten Attributen">
                  Potenzial <SpanneKaestchen spanne={modell.spannen.potenzial} skala={felder.skala} feld={felder.staerke} feldName={felder.feldName} />
                </em>
              ) : null}
            </>
          ) : sp.staerke != null ? (
            <FeldKaestchen wert={sp.staerke} feld={felder.staerke} felder={felder} modell={modell} stellen={1} gross tip="Mittel der zwölf Attribute, am Feld aller Spieler gemessen" />
          ) : (
            <FeldKaestchen wert={nebel ? data.ovr : ovr} feld={felder.ovr} felder={felder} modell={modell} stellen={1} gross />
          )}
          {sp.staerke != null && sp.potenzial != null ? (
            <HoverKarte<HTMLElement> ausrichtung="mitte" inhalt={<PotenzialKarte sp={sp} ovr={ovr} felder={felder} modell={modell} />}>
              {(p) => (
                <em {...p} tabIndex={0} className="sps-bis" data-testid="spielerprofil-potenzial-bis">
                  {potenzialKurzwort(sp.potenzialBis != null && sp.staerke != null ? Math.max(sp.luft ?? 0, sp.potenzialBis - sp.staerke) : sp.luft, bisText(sp), prognoseRest)}
                </em>
              )}
            </HoverKarte>
          ) : null}
        </Kennzahl>
        <Kennzahl
          klein={beendet ? "Letzter Marktwert" : "Marktwert"}
          testId="spielerprofil-kachel-marktwert"
          sprung={nach("contract", { stelle: "marktwert" })}
          hover={mwVerlauf ? <MarktwertHover verlauf={mwVerlauf} /> : undefined}
          mitte={
            mwVerlauf ? (
              <span className="sps-mwz" data-testid="spielerprofil-marktwert-seit-kauf">
                <b className={mwVerlauf.seitKauf > 0 ? "is-plus" : mwVerlauf.seitKauf < 0 ? "is-minus" : undefined}>
                  {mwVerlauf.seitKauf > 0 ? "▲ " : mwVerlauf.seitKauf < 0 ? "▼ " : ""}
                  {vorzeichen(mwVerlauf.seitKauf)}
                </b>
                <MarktwertLinie verlauf={mwVerlauf} />
              </span>
            ) : null
          }
          unter={!data.nachfolge?.karriereEnde && data.purchasePrice != null ? <>gekauft für <b>{geld(data.purchasePrice, 1)}</b></> : null}
        >
          {marktwertZahl(data.marketValue, data.marktwertSpanne, 1)}
          <em>C</em>
        </Kennzahl>
        {beendet ? null : (<>
        <Kennzahl
          klein="Gehalt je Saison"
          testId="spielerprofil-kachel-gehalt"
          sprung={nach("contract", { stelle: "gehalt" })}
          hover={eigen ? <GehaltHover data={data} modell={modell} vertragBis={vertragBis} forderung={forderung} /> : undefined}
          mitte={
            forderung != null && mehr != null ? (
              <span data-testid="spielerprofil-gehalt-forderung">
                marktüblich <b>{geld(forderung, 1)}</b>
                {mehr !== 0 ? <span className={mehr > 0 ? "is-minus" : "is-plus"}> {vorzeichen(mehr)}</span> : null}
              </span>
            ) : null
          }
          unter={data.gehaltSpanne ? (data.teamId ? "nur als Spanne bekannt" : "genau nach dem Pick") : jeSpieltag != null ? <span data-testid="spielerprofil-gehalt-spieltag-kurz">{geld(jeSpieltag, 2)} je Spieltag</span> : modell.gehaltNebel ? <span data-testid="spielerprofil-gehalt-spieltag-kurz">{modell.gehaltNebel.jeSpieltag} C je Spieltag</span> : null}
        >
          {data.gehaltSpanne ? gehaltSpanneText(data.salary, data.gehaltSpanne) : data.salary != null && Number.isFinite(data.salary) ? formatNlNumber(data.salary, 1, 1) : (modell.gehaltNebel?.text ?? "—")}
          <em>C</em>
        </Kennzahl>
        <Kennzahl sprung={nach("contract", { stelle: "gehalt" })} klein="Vertrag" unter={modell.verletzung.karriereAus ? "danach ohne Kosten" : absicht}>
          {modell.verletzung.karriereAus ? "Saisonende" : <VertragsEnde saison={vertragBis} zweiteilig />}
        </Kennzahl>
        </>)}
      </div>

      <div className={`sps-zu${beendet ? " is-beendet" : ""}`} data-testid="spielerprofil-zustand">
        <div {...sprungEigenschaften(verletzt ? training : null, "Im Training ansehen")}>
          <small>Status</small>
          {verletzt ? (
            <span className="sps-status is-rot" data-testid="spielerprofil-status-verletzt" title={modell.verletzung.text ?? undefined}>
              {modell.verletzung.karriereAus ? "Karriereende" : "verletzt"}
            </span>
          ) : data.teamId ? (
            <span className="sps-status is-gut">{modell.verletzung.genesend ? "genesen" : "einsatzbereit"}</span>
          ) : (
            <span className="sps-status">{beendet ? "Karriere beendet" : "vertragslos"}</span>
          )}
        </div>
        {beendet ? null : (<>
        <div {...sprungEigenschaften(data.ausland ? null : nach("performance", { stelle: "form" }), "Form je Spieltag mit Gründen")}>
          <small>Form</small>
          <span className="zw">
            {form?.formVerfuegbar ? (
              <>
                <BcFormPfeil stufe={form.formStufe} />
                {nebel ? null : <WertKaestchen wert={form.form} skala="fest" feldName="Fest 0 bis 100" text={zahl(form.form, 0)} />}
              </>
            ) : (
              <span className="is-stumm">–</span>
            )}
          </span>
        </div>
        <div {...sprungEigenschaften(modell.charakter ? nach("relations", { stelle: "moral" }) : null, "Moral mit Gründen")}>
          <small>Moral</small>
          <span className="zw">
            {moral != null ? (
              <>
                <BcMoralGesicht wert={moral} mitZahl={false} groesse={22} />
                {nebel ? null : <WertKaestchen wert={moral} skala="fest" feldName="Fest 0 bis 100" tip={moralStufe(moral).wort} text={zahl(moral, 0)} />}
              </>
            ) : (
              <span className="is-stumm" title={modell.moralVerdeckt ? "Die Moral kennt nur sein Klub." : undefined}>{modell.moralVerdeckt ? "?" : "–"}</span>
            )}
          </span>
        </div>
        <div {...sprungEigenschaften(training, "Im Training ansehen")}>
          <small>Belastung</small>
          <span className="zw">
            {belastung != null && !nebel ? (
              <WertKaestchen wert={-belastung} skala="fest" grenzen={BELASTUNG_GRENZEN} feldName="weniger ist besser" tip="Erschöpfung: weniger ist besser" text={`${zahl(belastung, 0)} %`} />
            ) : (
              <span className="is-stumm">–</span>
            )}
          </span>
        </div>
        </>)}
      </div>
    </section>
  );
}

