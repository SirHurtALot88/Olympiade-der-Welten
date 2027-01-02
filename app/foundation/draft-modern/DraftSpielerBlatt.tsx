"use client";

/**
 * SPIELER NEBEN DER LISTE (24.12.): Kopf, dein Angebot, Werte, beste Disziplinen und Ränge des Teams an einer Stelle, statt Fenster
 * und eigener Profilseite. Zahlen und Nebel wie in der Liste und am Verhandlungstisch.
 */
import { VertragsPunkteFeld } from "@/app/foundation/transfermarkt-modern/VertragsPunkteFeld";
import { BekanntBlock } from "@/app/foundation/shared/KaderBekannte";
import ApronHinweis from "@/app/foundation/shared/ApronHinweis";
import { kandidatSpanne } from "@/app/foundation/shared/mein-kader-daten";
import { betragC, de, gehaltSpanneText, mwSpanneText, mwVerschleiert } from "@/app/foundation/transfermarkt-modern/tm-format";
import { draftKasseHover, draftKasseMehr, draftRuecklageSatz, draftRuecklageWarnung } from "@/lib/finance/draft-kassen-anzeige";
import { apronWarnungAus } from "@/lib/market/apron-warnung";
import { hebtInDisziplinen, wirkungMitKandidat, type RangWirkung } from "@/lib/market/transfermarkt-kaderstaerke";
import { MARKT_ACHSEN, type MarktAchse } from "@/lib/market/transfermarkt-sicht";
import { officialDisciplineWeightLabels, officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { spalteDisziplin, stufenKlasseFuer, stufenKlasseFuerSichtWert } from "@/lib/foundation/stufen-farbe";
import { anzeigeText } from "@/lib/foundation/potenzial-anzeige";
import { scoutNoteFarbe, scoutNoteHinweis } from "@/lib/scouting/scout-plan-note";
import { pronomen } from "@/lib/text/pronomen";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { saisonsText } from "@/lib/contracts/vertragsende";
import KlassenFarbTag from "../KlassenFarbTag";
import OptimizedMediaImage from "../OptimizedMediaImage";
import type { DraftKontext, DraftZeile } from "./draft-kontext";
import { platzImKader } from "./DraftSteckbriefSpalte";
import { OVR_SPALTE, ovrAusSicht } from "./draft-ovr";
import { potenzialMitte, POTENZIAL_SPALTE } from "./draft-potenzial";
import { VertragWahl, type DraftLaufzeitSicht } from "./DraftVertrag";
import { GEHALT_SCHRITT, type DraftAngebot } from "./useDraftAngebot";
import { TeamLink } from "@/components/foundation/broadcast";
import { NamenLink } from "@/components/foundation/broadcast";

const ACHSEN_NAME: Record<MarktAchse, string> = { pow: "Kraft", spe: "Tempo", men: "Kopf", soc: "Sozial" };
const BESTE = 4;

/** Platz-Spanne „5.“ bzw. „3.–5.“. */
function raenge(von: number, bis: number): string {
  return von === bis ? `${von}.` : `${von}.–${bis}.`;
}

export function wirkungenFuer(k: DraftKontext, z: DraftZeile): RangWirkung[] {
  return k.vorbereitung ? officialDisciplineWeightOrder.map((d) => wirkungMitKandidat(k.vorbereitung!, d, kandidatSpanne(z.sicht, d))) : [];
}

function Werte({ k, z, preis }: { k: DraftKontext; z: DraftZeile; preis: number | null }) {
  const disz = k.disziplin;
  const namen = officialDisciplineWeightLabels as Record<string, string>;
  const eg = z.sicht.disziplinen[disz];
  const ovr = ovrAusSicht(z.sicht);
  return (
    <div className="dsb-werte">
      <div><small>{namen[disz] ?? disz}</small><strong className={`t ${stufenKlasseFuerSichtWert(eg, spalteDisziplin(disz), k.stufenSchwellen)}`}>{eg?.text ?? "?"}</strong></div>
      <div><small>OVR</small><strong className={`t ${stufenKlasseFuerSichtWert(ovr, OVR_SPALTE, k.stufenSchwellen)}`}>{ovr?.text ?? "?"}</strong></div>
      <div data-testid="draft-blatt-potenzial"><small>Potenzial</small><strong className={`t ${z.potenzial ? stufenKlasseFuer(potenzialMitte(z.potenzial), POTENZIAL_SPALTE, k.stufenSchwellen) : ""}`}>{z.potenzial ? anzeigeText(z.potenzial) : "?"}</strong></div>
      <div><small>Ablöse</small><strong className="t">{preis != null ? betragC(preis) : mwSpanneText(z.item.marketValue ?? 0, z.item.marktwertSpanne)}</strong></div>
      {MARKT_ACHSEN.map((x) => {
        const s = z.sicht.achsen[x];
        return (
          <div key={x} title={k.bereichTip}><small>{ACHSEN_NAME[x]}</small><strong className={`t ${stufenKlasseFuer(s.summe, x, k.stufenSchwellen)}`}>{s.anzeige ?? "?"}</strong></div>
        );
      })}
    </div>
  );
}

/**
 * BUDGET IM ANGEBOT (Chris 24.12.: „wie viel cash man hat … nicht das budget“): was du ausgeben DARFST, vorher und nach diesem Pick. Dieselben
 * Zahlen wie die Kachel „Transfer frei“ und der Reiter „Mein Kader“. Nur ohne Vorstandsdeckel ist die Kasse die Grenze und heißt dann auch so.
 */
function BudgetZeile({ mein, ablöse, gehalt, pruefung }: { mein: NonNullable<DraftKontext["ansicht"]["mein"]>; ablöse: number | null; gehalt: number | null; pruefung: DraftAngebot["pruefung"] }) {
  // Weiche Grenze: frei bis zum Wunsch des Vorstands (kann ins Minus gehen), nicht bis zur nie bindenden Obergrenze.
  const wunsch = mein.geld?.weicheGrenze ? mein.geld.empfohlen : null;
  const gehaltFrei = wunsch != null ? wunsch - (mein.geld?.gehalt ?? (mein.budget ? mein.budget.gehalt.ausgegeben : mein.gehaltTopf.ausgegeben)) : mein.budget ? mein.budget.gehalt.frei : mein.gehaltTopf.frei;
  const transferFrei = mein.transferFrei ?? mein.kasse;
  // Startdraft mit einer Kasse: Gehalt über dem Sockel kommt aus demselben Topf wie die Ablöse.
  const mehr = mein.gemeinsameKasse && gehalt != null ? draftKasseMehr(mein.gemeinsameKasse, mein.budget ? mein.budget.gehalt.ausgegeben : mein.gehaltTopf.ausgegeben, gehalt) : 0;
  const ruecklage = mein.gemeinsameKasse?.ruecklage ?? 0;
  const warnung = ablöse != null ? draftRuecklageWarnung(ruecklage, mein.kasse, { von: ablöse, bis: ablöse }) : null;
  const posten = [
    {
      id: "transfer",
      name: mein.transferFrei == null ? "Kasse frei" : "Transfer frei",
      vor: transferFrei,
      // Sperrt der Kaufweg, steht hier sein Fehlbetrag: dieselbe Zahl wie im Satz darunter.
      nach: pruefung && pruefung.fehltTransfer > 0 ? -pruefung.fehltTransfer : ablöse != null ? transferFrei - ablöse - mehr : null,
      titel:
        mein.transferFrei == null
          ? "Der Vorstand setzt gerade keinen Deckel: bezahlt wird aus der Kasse."
          : `Dein Budget für Ablösen laut Vorstand, jetzt und nach diesem Pick.${mein.kader < mein.pflichtKader ? ` Unter ${mein.pflichtKader} Spielern stoppt es noch keinen Pick.` : ""}${mein.gemeinsameKasse ? ` ${draftKasseHover(mein.gemeinsameKasse, betragC)}` : ""}`,
    },
    {
      id: "gehalt",
      name: wunsch != null ? "Gehalt bis Wunsch" : "Gehalt frei",
      vor: gehaltFrei,
      nach: pruefung && pruefung.fehltGehalt > 0 ? -pruefung.fehltGehalt : gehalt != null ? gehaltFrei - gehalt : null,
      titel: wunsch != null
        ? `Der Vorstand wünscht sich höchstens ${betragC(wunsch)} Gehalt je Saison, jetzt und mit diesem Vertrag. In Saison 1 ist das keine harte Grenze.`
        : `Dein Gehaltsbudget je Saison, jetzt und mit diesem Vertrag.${mein.gemeinsameKasse ? " Was darüber liegt, zahlt der Transfertopf." : ""}`,
    },
  ];
  return (
    <div className="dsb-budget" data-testid="draft-angebot-budget">
      {posten.map((p) => (
        <span key={p.id} className="dsb-danach" title={p.titel}>
          {p.name}
          <b className={`t${p.nach != null && p.nach < -0.004 ? " minus" : ""}`} data-testid={`draft-angebot-budget-${p.id}`}>
            <i>{de(p.vor, 1)} → </i>
            {p.nach != null ? betragC(p.nach) : "…"}
          </b>
        </span>
      ))}
      {warnung ? <span className="dsb-ruecklage" data-testid="draft-angebot-ruecklage">{draftRuecklageSatz(warnung, ruecklage, betragC)}</span> : null}
    </div>
  );
}

function AngebotKasten({ k, z, angebot, onDetails }: { k: DraftKontext; z: DraftZeile; angebot: DraftAngebot; onDetails: () => void }) {
  const mein = k.ansicht.mein!;
  const { stand, antwort } = angebot;
  const neg = stand?.neg;
  const forderung = neg?.expectedSalary ?? null;
  const gehalt = angebot.angebot;
  const chancen = [neg?.acceptChance ?? 0, neg?.counterChance ?? 0, neg?.rejectChance ?? 0];
  const summe = Math.max(1, chancen[0]! + chancen[1]! + chancen[2]!);
  const wunsch = stand?.laufzeit?.wunsch ?? neg?.contractPreference?.idealLength ?? null;
  const mindest = stand?.laufzeit?.mindest ?? null;
  // Gegenüber seinem Wunsch, aus seinen echten Forderungen je Länge (Server): so passt die Zahl immer zum Gehalt oben.
  const jeLaenge = neg?.forderungJeLaufzeit ?? null;
  const basis = wunsch != null ? jeLaenge?.[wunsch - 1] ?? null : null;
  const prozentFuer = (j: number) => (basis && jeLaenge?.[j - 1] != null ? Math.round((jeLaenge[j - 1]! / basis - 1) * 100) : null);
  const er = pronomen(z.item.gender);
  return (
    <div className={`dsb-angebot${antwort ? ` ${antwort.art}` : angebot.sperre ? " nein" : ""}`} data-testid="draft-angebot" aria-busy={angebot.laedt || angebot.beschaeftigt}>
      <div className="dsb-reihe">
        <span className="gk" data-testid="draft-angebot-titel">{antwort ? antwort.titel : "Dein Angebot je Saison"}</span>
        <span className="gk" title={`So viel verlangt ${er.er} bei dieser Laufzeit`}>{angebot.laedt ? "wird gerechnet …" : forderung != null ? `Forderung ${betragC(forderung)}` : ""}</span>
      </div>
      <div className="dsb-gehalt">
        <button type="button" onClick={() => angebot.setzeGehalt((gehalt ?? 0) - GEHALT_SCHRITT)} disabled={gehalt == null} title="Weniger bieten (Pfeil links)" aria-label="Weniger Gehalt">−</button>
        <b className="t" data-testid="draft-angebot-gehalt">{gehalt != null ? de(gehalt) : "…"}</b>
        <button type="button" onClick={() => angebot.setzeGehalt((gehalt ?? 0) + GEHALT_SCHRITT)} disabled={gehalt == null} title="Mehr bieten (Pfeil rechts)" aria-label="Mehr Gehalt">+</button>
      </div>
      <BudgetZeile mein={mein} ablöse={stand?.purchasePrice ?? null} gehalt={antwort?.gegenGehalt ?? neg?.yearlySalarySchedule?.[0]?.salary ?? gehalt} pruefung={angebot.pruefung} />
      <div className="dsb-jahre" role="group" aria-label="Vertragslänge">
        {[1, 2, 3, 4, 5].map((j) => {
          const prozent = prozentFuer(j);
          return (
          <button key={j} type="button" className={angebot.laenge === j ? "an" : ""} aria-pressed={angebot.laenge === j} onClick={() => angebot.setzeLaenge(j)} title={`${saisonsText(j)} (Taste ${j})${jeLaenge?.[j - 1] != null ? ` · Forderung ${betragC(jeLaenge[j - 1]!)}, Prozent gegenüber seinem Wunsch` : ""}`} data-testid={`draft-angebot-laenge-${j}`}>
            <b>{j}</b>
            <small>{j === wunsch ? "Wunsch" : mindest != null && j < mindest ? `zu kurz${prozent != null && prozent > 0 ? ` +${prozent} %` : ""}` : prozent != null ? (prozent === 0 ? "±0 %" : `${prozent > 0 ? "+" : "−"}${Math.abs(prozent)} %`) : j === 1 ? "Saison" : "Saisons"}</small>
          </button>
          );
        })}
      </div>
      {neg?.vertragsPunkte ? <VertragsPunkteFeld key={z.item.playerId} ansicht={neg.vertragsPunkte} eigeneWahl={angebot.punkte} gesperrt={angebot.beschaeftigt} onWahl={angebot.setzePunkte} /> : null}
      {antwort ? (
        <p className="dsb-antwort" data-testid="draft-angebot-antwort">{antwort.text}</p>
      ) : (
        <>
          <div className="dsb-chance" aria-hidden>
            <i style={{ width: `${(chancen[0]! / summe) * 100}%`, background: "var(--gut)" }} />
            <i style={{ width: `${(chancen[1]! / summe) * 100}%`, background: "var(--acht)" }} />
            <i style={{ width: `${(chancen[2]! / summe) * 100}%`, background: "var(--warn)" }} />
          </div>
          <div className="dsb-legende">
            <span>Zusage <b>{neg?.acceptChance != null ? `${Math.round(neg.acceptChance)} %` : "…"}</b></span>
            <span>Nachforderung <b>{neg?.counterChance != null ? `${Math.round(neg.counterChance)} %` : "…"}</b></span>
            <span>Absage <b>{neg?.rejectChance != null ? `${Math.round(neg.rejectChance)} %` : "…"}</b></span>
          </div>
        </>
      )}
      <div className="dsb-reihe dsb-fuss">
        <span className="dsb-sperre" data-testid="draft-angebot-sperre">{angebot.fehler ?? angebot.sperre ?? ""}</span>
        <button type="button" className="knopf klein" onClick={onDetails} title="Vertragsform, Werbeklausel, Handgeld und Budget am Verhandlungstisch" data-testid="draft-angebot-details">Alle Vertragsdetails</button>
      </div>
    </div>
  );
}

/** Zwei Spieler nebeneinander (Taste V): je Zeile ist die bessere Seite grün. */
function Vergleich({ k, a, b }: { k: DraftKontext; a: DraftZeile; b: DraftZeile }) {
  const disz = k.disziplin;
  const namen = officialDisciplineWeightLabels as Record<string, string>;
  const alter = (z: DraftZeile) => k.alterVon?.(z.item.playerId) ?? null;
  const wirk = [wirkungenFuer(k, a), wirkungenFuer(k, b)].map(hebtInDisziplinen);
  // Verglichen wird nur, was auch angezeigt wird (Schätzung bzw. Untergrenze), nie der verdeckte Wert.
  const zeilen: Array<[string, string, string, number | null, number | null]> = [
    [namen[disz] ?? disz, a.sicht.disziplinen[disz]?.text ?? "?", b.sicht.disziplinen[disz]?.text ?? "?", a.sicht.disziplinen[disz]?.schaetzung ?? null, b.sicht.disziplinen[disz]?.schaetzung ?? null],
    ["OVR", ovrAusSicht(a.sicht)?.text ?? "?", ovrAusSicht(b.sicht)?.text ?? "?", ovrAusSicht(a.sicht)?.schaetzung ?? null, ovrAusSicht(b.sicht)?.schaetzung ?? null],
    ["Potenzial", a.potenzial ? anzeigeText(a.potenzial) : "?", b.potenzial ? anzeigeText(b.potenzial) : "?", potenzialMitte(a.potenzial), potenzialMitte(b.potenzial)],
    ["Alter", String(alter(a) ?? "?"), String(alter(b) ?? "?"), alter(a) != null ? -alter(a)! : null, alter(b) != null ? -alter(b)! : null],
    ...MARKT_ACHSEN.map((x): [string, string, string, number | null, number | null] => [ACHSEN_NAME[x], a.sicht.achsen[x].anzeige ?? "?", b.sicht.achsen[x].anzeige ?? "?", a.sicht.achsen[x].summe ?? a.sicht.achsen[x].sortWert ?? null, b.sicht.achsen[x].summe ?? b.sicht.achsen[x].sortWert ?? null]),
    ["Gehalt", a.item.gehaltSpanne ? gehaltSpanneText(a.item.salary, a.item.gehaltSpanne) : de(a.item.salary ?? 0), b.item.gehaltSpanne ? gehaltSpanneText(b.item.salary, b.item.gehaltSpanne) : de(b.item.salary ?? 0), -(a.item.salary ?? 0), -(b.item.salary ?? 0)],
    ["Ablöse", mwSpanneText(a.item.marketValue ?? 0, a.item.marktwertSpanne), mwSpanneText(b.item.marketValue ?? 0, b.item.marktwertSpanne), mwVerschleiert(a.item.marktwertSpanne) ? null : -(a.item.marketValue ?? 0), mwVerschleiert(b.item.marktwertSpanne) ? null : -(b.item.marketValue ?? 0)],
    ["Verstärkt", `${wirk[0]} /20`, `${wirk[1]} /20`, wirk[0]!, wirk[1]!],
  ];
  const besser = (x: number | null, y: number | null) => (x != null && y != null && x > y ? "besser" : "");
  return (
    <div className="dsb-vgl" data-testid="draft-vergleich">
      {[a, b].map((z, i) => {
        const bild = k.portrait(z.item.playerId);
        return (
          <div key={z.item.playerId} className="dsb-vgl-kopf" style={{ gridColumn: i === 0 ? 1 : 3, gridRow: 1 }}>
            {bild ? <NamenLink als="span" className="durch-link" onOpen={() => k.profil(z.item.playerId)} titel="Spielerprofil öffnen"><OptimizedMediaImage key={bild} className="dsb-por" src={bild} alt={z.item.name} loading="eager" /></NamenLink> : null}
            <h3><NamenLink als="span" onOpen={() => k.profil(z.item.playerId)} titel="Spielerprofil öffnen">{z.item.name}</NamenLink></h3>
          </div>
        );
      })}
      {zeilen.map(([label, x, y, wx, wy], i) => (
        <div className="dsb-vgl-zeile" key={label} style={{ gridRow: i + 2 }}>
          <b className={`t ${besser(wx, wy)}`}>{x}</b>
          <span className="gk">{label}</span>
          <b className={`t ${besser(wy, wx)}`}>{y}</b>
        </div>
      ))}
    </div>
  );
}

export function DraftSpielerBlatt({
  k,
  playerId,
  angebot,
  vertrag,
  vergleichId,
  onVergleich,
  onDetails,
}: {
  k: DraftKontext;
  playerId: string | null;
  angebot: DraftAngebot;
  /** Vertragslänge ohne Verhandlung (Stempel `draftLaufzeit`). */
  vertrag: DraftLaufzeitSicht;
  vergleichId: string | null;
  onVergleich: (id: string | null) => void;
  onDetails: () => void;
}) {
  const mein = k.ansicht.mein;
  const z = playerId ? k.zeilenById.get(playerId) : undefined;
  // Ein Vergebener ohne Brettzeile (nach dem Neuladen): ausgewählt ist er trotzdem, sein Profil öffnet der Name in der Liste.
  const vergebenAn = !z && playerId ? k.ansicht.verlauf.find((e) => e.art === "pick" && e.playerId === playerId) : undefined;
  if (vergebenAn && mein) {
    return (
      <div className="dsb-inhalt" data-testid="draft-spieler-blatt">
        <p className="hin"><b>{k.spielerName(playerId!)}</b> ist schon an {k.teamName(vergebenAn.teamId)} vergeben. Ein Klick auf den Namen öffnet das Profil.</p>
      </div>
    );
  }
  if (!z || !mein) {
    return (
      <div className="dsb-inhalt" data-testid="draft-spieler-blatt">
        <p className="hin">{mein ? "Wähle links einen Spieler. Hier stehen dann Angebot, Werte und Ränge." : "Dieses Team ist nicht im Draft. Du schaust zu."}</p>
      </div>
    );
  }
  const it = z.item;
  const bild = k.portrait(it.playerId);
  const note = k.scoutNoten?.get(it.playerId);
  const alter = k.alterVon?.(it.playerId) ?? null;
  const weg = k.ansicht.verlauf.find((e) => e.art === "pick" && e.playerId === it.playerId) ?? null;
  const imKader = k.meinKader.some((s) => s.playerId === it.playerId);
  const abgesagt = mein.abgesagt.includes(it.playerId);
  const namen = officialDisciplineWeightLabels as Record<string, string>;
  const preis = angebot.stand?.purchasePrice ?? null;
  const vergleich = vergleichId && vergleichId !== it.playerId ? k.zeilenById.get(vergleichId) : undefined;
  const beste = Object.entries(z.sicht.disziplinen)
    .filter(([, w]) => w.schaetzung != null && w.von != null && w.bis != null)
    .sort((x, y) => (y[1].schaetzung as number) - (x[1].schaetzung as number))
    .slice(0, BESTE);
  const gewinne = imKader
    ? []
    : wirkungenFuer(k, z)
        .filter((w) => w.nachherBest < w.vorher)
        .sort((x, y) => y.vorher - y.nachherBest - (x.vorher - x.nachherBest))
        .slice(0, 4);
  const gruende = (angebot.stand?.neg.negotiationScoreBreakdown ?? [])
    .filter((g) => Math.abs(g.points) >= 0.5)
    .sort((x, y) => Math.abs(y.points) - Math.abs(x.points))
    .slice(0, 6);
  const konkurrenz = !mein.amZug
    ? k.ansicht.naechste.slice(0, mein.picksBisZug ?? 0).filter((t) => t.art === "ki" && t.top3?.includes(it.playerId))
    : [];
  const gehaltText = it.gehaltSpanne ? gehaltSpanneText(it.salary, it.gehaltSpanne) : de((it.salary ?? 0) * vertrag.faktor);

  return (
    <div className="dsb-inhalt" data-testid="draft-spieler-blatt">
      <div className="dsb-kopf">
        {bild ? (
          <button type="button" className="dsb-bild" onClick={() => k.profil(it.playerId)} title="Profil öffnen (Enter)" data-testid="draft-blatt-portrait">
            {/* `key`: ein anderer Spieler beginnt wieder ohne den Fehlerzustand des vorigen. */}
            <OptimizedMediaImage key={bild} className="dsb-por" src={bild} alt={it.name} loading="eager" fetchPriority="high" />
          </button>
        ) : null}
        <div className="dsb-wer">
          <h3><NamenLink als="span" onOpen={() => k.profil(it.playerId)} titel="Spielerprofil öffnen">{it.name}</NamenLink></h3>
          <div className="dsb-info">
            <KlassenFarbTag className={it.className} mitAchse={false} />
            <span>{it.race}</span>
            {alter != null ? <span>{alter} Jahre</span> : null}
          </div>
          {k.scoutNoten ? (
            <div className="dsb-scout" title={note?.note ? scoutNoteHinweis(note.note) : "Zu wenig gesehen für eine Note."}>
              <span className={`dsn gross n${note?.note?.stufe ?? 0}${note?.note ? ` wk-${scoutNoteFarbe(note.note.stufe)}` : ""}`}>{note?.note?.text ?? "?"}</span>
              <span>{note?.urteil.wort ?? "Zu wenig gesehen"}</span>
            </div>
          ) : null}
          <div className="dsb-knoepfe">
            <button type="button" className="knopf klein" onClick={() => k.profil(it.playerId)} title="Ganzes Profil (Enter)" data-testid="draft-blatt-profil">Profil ›</button>
            <button type="button" className={`knopf klein${k.wunsch.has(it.playerId) ? " an" : ""}`} onClick={() => k.toggleWunsch(it)} title="Merkliste (Taste M)" data-testid="draft-blatt-merken">{k.wunsch.has(it.playerId) ? "★ gemerkt" : "☆ merken"}</button>
            <button type="button" className={`knopf klein${vergleichId ? " an" : ""}`} onClick={() => onVergleich(vergleichId ? null : it.playerId)} title="Festhalten und mit einem zweiten vergleichen (Taste V)" data-testid="draft-blatt-vergleich">{vergleichId ? "⇄ Vergleich beenden" : "⇄ Vergleichen"}</button>
          </div>
        </div>
      </div>

      {weg ? (
        <div className={`dsb-angebot ${weg.teamId === mein.teamId ? "" : "nein"}`}>
          <b className="dsb-gross">{weg.teamId === mein.teamId ? "Dein Spieler" : <>Weg an <TeamLink id={weg.teamId} als="span">{k.teamName(weg.teamId)}</TeamLink></>}</b>
        </div>
      ) : abgesagt ? (
        <div className="dsb-angebot nein" data-testid="draft-angebot-abgesagt">
          <b className="dsb-gross">{it.name} hat abgesagt</b>
          <p className="dsb-antwort">Erst bei deinem nächsten Pick wieder ansprechbar.</p>
        </div>
      ) : k.verhandlung && mein.darfPicken ? (
        <AngebotKasten k={k} z={z} angebot={angebot} onDetails={onDetails} />
      ) : (
        <div className="dsb-angebot" data-testid="draft-angebot-ausblick">
          <div className="dsb-reihe">
            <span className="gk">{mein.darfPicken ? "Dein Pick" : mein.picksBisZug ? `In ${mein.picksBisZug} Picks bist du dran` : "Du bist gerade nicht dran"}</span>
            <span className="gk">{k.verhandlung ? "Gehalt wird dann verhandelt" : ""}</span>
          </div>
          <div className="dsb-gehalt">
            <b className="t" data-testid="draft-mein-gehalt">{gehaltText}</b>
            <span className="dsb-danach">C je Saison</span>
          </div>
          {!k.verhandlung ? <VertragWahl sicht={vertrag} name={it.name} listenpreis={`${it.gehaltSpanne ? gehaltSpanneText(it.salary, it.gehaltSpanne) : de(it.salary ?? 0)} C`} /> : null}
        </div>
      )}

      {vergleich ? (
        <Vergleich k={k} a={vergleich} b={z} />
      ) : (
        <>
          {vergleichId === it.playerId ? <p className="hin dsb-hinweis">Festgehalten. Wähle links einen zweiten Spieler.</p> : null}
          <Werte k={k} z={z} preis={preis} />
          <table className="dsb-tab" data-testid="draft-blatt-disziplinen">
            <thead>
              <tr><th>Beste Disziplinen</th><th>Eignung</th><th title="Platz unter deinen Spielern, wenn er dazukommt">Platz bei dir</th></tr>
            </thead>
            <tbody>
              {beste.map(([d, w]) => {
                const platz = k.vorbereitung && !imKader ? platzImKader(k.vorbereitung.werte[d] ?? [], w.von as number, w.bis as number) : null;
                return (
                  <tr key={d}>
                    <td>{namen[d] ?? d}</td>
                    <td className={`t ${stufenKlasseFuerSichtWert(w, spalteDisziplin(d), k.stufenSchwellen)}`}>{w.text}</td>
                    <td className="t" style={platz && platz.von <= 6 ? { color: "var(--gut)" } : undefined}>{platz ? <>{platz.text}<small>/{platz.gesamt}</small></> : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {gewinne.length ? (
            <div data-testid="draft-blatt-raenge">
              <span className="gk">Ränge deines Teams, wenn {pronomen(it.gender).er} kommt</span>
              <div className="dsb-raenge">
                {gewinne.map((w) => (
                  <span key={w.disziplinId}>{namen[w.disziplinId] ?? w.disziplinId}<b className="t">{w.vorher}. → {raenge(w.nachherBest, w.nachherSchlecht)}</b></span>
                ))}
              </div>
            </div>
          ) : null}
          <div className="dsb-gruende">
            {gruende.map((g) => (
              <span key={g.key} className={g.points > 0 ? "p" : "m"} title={g.reason}>{g.points > 0 ? "+" : "−"} {g.label.split(":")[0]}</span>
            ))}
            {it.traitsPositive.map((x) => <span key={x} className="p">{traitAnzeige(x)}</span>)}
            {it.traitsNegative.map((x) => <span key={x} className="m">{traitAnzeige(x)}</span>)}
            {it.hiddenPositiveTraitCount + it.hiddenNegativeTraitCount > 0 ? <span className="v">Wesenszüge verdeckt</span> : null}
            {it.marketability ? <span title="Vermarktbarkeit für dein Team (Fanprofil), Genauigkeit nach Scouting" data-testid="draft-mein-marketability">Vermarktbarkeit {it.marketability.text}</span> : null}
          </div>
        </>
      )}
      <BekanntBlock kandidatId={it.playerId} kandidatName={it.name} bekannte={k.bekannte?.get(it.playerId)} />
      {mein.apron && !imKader && !weg ? (
        <ApronHinweis warnung={apronWarnungAus(mein.apron, mein.apron.basis + (angebot.angebot ?? it.gehaltSpanne?.bis ?? it.salary ?? 0))} />
      ) : null}
      {konkurrenz.length ? (
        <div className="hin a" data-testid="draft-konkurrenz"><b>Achtung:</b> {konkurrenz.map((t) => `${k.teamName(t.teamId)} (${(t.top3 ?? []).indexOf(it.playerId) + 1}.)`).join(", ")} {konkurrenz.length > 1 ? "haben" : "hat"} {pronomen(it.gender).ihn} in den Top 3 und {konkurrenz.length > 1 ? "picken" : "pickt"} vor dir.</div>
      ) : null}
    </div>
  );
}
