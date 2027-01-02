"use client";

import { useEscSchliesst } from "@/app/foundation/shared/klickregel";
import { figurPoseUrl, getFigurSpriteForPlayer } from "@/lib/data/figurenSprites";
import { wirkungMitKandidat, type TeamVorbereitung } from "@/lib/market/transfermarkt-kaderstaerke";
import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";
import { MARKT_ACHSEN, type SpielerSicht } from "@/lib/market/transfermarkt-sicht";

import { betragC, de, jeSpieltag, rangText } from "./tm-format";
import { forderungAnzeige } from "./tm-team";
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { WertBalken, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { spalteDisziplin } from "@/lib/foundation/stufen-farbe";
import { potenzialFarbKlasse } from "@/lib/scouting/potenzial-farbe";
import { spanneMitte } from "@/lib/scouting/scout-spanne";
import { SpielerLink } from "@/components/foundation/broadcast";

type Zeile = { item: TransfermarktFreeAgentItem; sicht: SpielerSicht };

function abloeseText(item: TransfermarktFreeAgentItem): string {
  const f = forderungAnzeige(item);
  return f.betrag === 0 || f.betrag == null ? f.text : `${f.text} C`;
}

type ReihenDef = {
  schluessel: string;
  gruppe?: string;
  label?: string;
  /** Wert, nach dem der „beste" bestimmt wird (nur sichtbare Größen). `null` = nicht vergleichbar. */
  zahl?: (z: Zeile) => number | null;
  besser?: "hoch" | "tief";
  text?: (z: Zeile) => string;
  /** Stufe nach deiner Liga (WertKaestchen): Spalte der Grenzen, Untergrenze als Wert, Nebel wenn nicht exakt. */
  stufe?: (z: Zeile) => { spalte: string; wert: number | null; nebel: boolean };
  /** Balken: `farbe` = Wert der Stufenfarbe (wie das Kästchen), `laenge` = Mitte der sichtbaren Spanne (nie der wahre Wert). */
  balken?: (z: Zeile) => { farbe: number | null; laenge: number | null };
  rang?: (z: Zeile) => ReturnType<typeof wirkungMitKandidat> | null;
  disziplinId?: string;
  /** Stufenfarbe für Zeilen ohne Kästchen (Potenzial aus den Scouting-Spannen). */
  farbe?: (z: Zeile) => string;
};

export default function VergleichDialog(props: {
  /** Sieben-Stufen-Grenzen der eigenen Liga je Spalte (`scoutStufenGrenzen`). */
  /** Porträt eines Spielers (wie in der Marktliste); ohne Bild die Figur. */
  bildUrl?: (item: TransfermarktFreeAgentItem) => string | null;
  stufenGrenzen?: Readonly<Record<string, readonly number[]>>;
  zeilen: Zeile[];
  disziplinIds: string[];
  disziplinNamen: Record<string, string>;
  vorbereitung: TeamVorbereitung;
  disziplin: string;
  kulisse: string | null;
  cash: number | null;
  onEntfernen: (id: string) => void;
  onVerhandeln: (id: string) => void;
  onSchliessen: () => void;
}) {
  const { zeilen, disziplinIds, disziplinNamen } = props;
  useEscSchliesst(true, props.onSchliessen);
  const reihen: ReihenDef[] = [
    { schluessel: "g-kosten", gruppe: "Kosten" },
    // Wie die Liste: bei fremden Spielern die Spanne (nie die genaue Zahl), bester = niedrigster unterer Wert.
    { schluessel: "abloese", label: "Ablöse", zahl: (z) => forderungAnzeige(z.item).sortWert, besser: "tief", text: (z) => abloeseText(z.item) },
    { schluessel: "saison", label: "Gehalt je Saison", zahl: (z) => z.item.salary, besser: "tief", text: (z) => betragC(z.item.salary) },
    { schluessel: "st", label: "Gehalt je Spieltag", zahl: (z) => z.item.salary, besser: "tief", text: (z) => betragC(jeSpieltag(z.item.salary), 2) },
    { schluessel: "g-profil", gruppe: "Profil (so weit gescoutet)" },
    {
      schluessel: "potenzial",
      label: "Potenzial",
      zahl: (z) => (z.item.potentialRange ? (z.item.potentialRange.min + z.item.potentialRange.max) / 2 : null),
      farbe: (z) => (z.item.scoutSpannen?.potenzial ? potenzialFarbKlasse(spanneMitte(z.item.scoutSpannen.potenzial)) : ""),
      besser: "hoch",
      text: (z) => (z.item.potentialRange ? `${z.item.potentialRange.min}–${z.item.potentialRange.max}` : "—"),
    },
    ...MARKT_ACHSEN.map<ReihenDef>((a) => ({
      schluessel: `achse-${a}`,
      label: a.toUpperCase(),
      zahl: (z) => z.sicht.achsen[a].summe ?? z.sicht.achsen[a].sortWert,
      stufe: (z) => ({ spalte: a, wert: z.sicht.achsen[a].summe, nebel: !z.sicht.achsen[a].exakt }),
      besser: "hoch",
      text: (z) => z.sicht.achsen[a].anzeige ?? "?",
    })),
    { schluessel: "g-disz", gruppe: "Eignung und Kaderrang" },
    ...disziplinIds.map<ReihenDef>((d) => ({
      schluessel: `d-${d}`,
      disziplinId: d,
      label: disziplinNamen[d],
      zahl: (z) => z.sicht.disziplinen[d]?.schaetzung ?? null,
      stufe: (z) => ({ spalte: spalteDisziplin(d), wert: z.sicht.disziplinen[d]?.von ?? null, nebel: !(z.sicht.disziplinen[d]?.exakt ?? false) }),
      besser: "hoch",
      text: (z) => {
        const w = z.sicht.disziplinen[d];
        return w ? w.text : "?";
      },
      balken: (z) => {
        const w = z.sicht.disziplinen[d];
        return { farbe: w?.von ?? null, laenge: w?.schaetzung ?? null };
      },
      rang: (z) => {
        const w = z.sicht.disziplinen[d];
        return wirkungMitKandidat(
          props.vorbereitung,
          d,
          w && w.schaetzung != null && w.von != null && w.bis != null ? { von: w.von, mitte: w.schaetzung, bis: w.bis } : null,
        );
      },
    })),
  ];

  /** Alle Spalten mit dem besten SICHTBAREN Wert (gleiche Stufe = gleichauf, alle gold). */
  function istBester(r: ReihenDef, spalte: number): boolean {
    if (!r.zahl) return false;
    const werte = zeilen.map((z) => r.zahl!(z));
    const gueltig = werte.filter((w): w is number => w != null);
    if (gueltig.length < 2) return false;
    const ziel = r.besser === "tief" ? Math.min(...gueltig) : Math.max(...gueltig);
    if (gueltig.every((w) => w === ziel)) return false;
    return werte[spalte] === ziel;
  }

  return (
    <div className="schleier" role="dialog" aria-modal="true" aria-label="Vergleich" data-testid="tm-vergleich">
      <div className="dlg">
        <div className="dk">
          <em>Vergleich</em>
          <h2>{zeilen.length} Spieler nebeneinander</h2>
          <span className="sp" />
          <span className="gk">Bester sichtbarer Wert je Zeile mit Goldrand · Stufen nach deiner Liga</span>
          <button type="button" className="zu" onClick={props.onSchliessen} aria-label="Schließen">×</button>
        </div>
        <div className="vg" style={{ ["--n" as string]: zeilen.length }}>
          <div className="lab">
            <div className="kopfk">Ablöse und Gehalt gegen deine Kasse{props.cash != null ? ` (${de(props.cash, 1)} C)` : ""}</div>
            {reihen.map((r) => (r.gruppe ? <div key={r.schluessel} className="vz gr">{r.gruppe}</div> : <div key={r.schluessel} className="vz">{r.label}</div>))}
          </div>
          {zeilen.map((z, spalte) => {
            const sprite = getFigurSpriteForPlayer(z.item.playerId);
            const bild = props.bildUrl?.(z.item) ?? null;
            return (
              <div key={z.item.playerId}>
                <div className="kopfk" style={props.kulisse ? { backgroundImage: `url(${props.kulisse})` } : undefined}>
                  <button type="button" className="knopf klein" onClick={() => props.onEntfernen(z.item.playerId)}>Entfernen</button>
                  {bild ? <SpielerLink id={z.item.playerId} als="span" className="durch-link"><img className="por" src={bild} alt="" /></SpielerLink> : sprite ? <img className="fig" src={figurPoseUrl(sprite, "south")} alt="" /> : null}
                  <div className="txt">
                    <h3><SpielerLink id={z.item.playerId} als="span">{z.item.name}</SpielerLink></h3>
                    <small><KlassenFarbTag className={z.item.className} mitAchse={false} /> · {z.item.race}</small>
                    <div><button type="button" className="knopf klein" onClick={() => props.onVerhandeln(z.item.playerId)}>Verhandeln</button></div>
                  </div>
                </div>
                {reihen.map((r) => {
                  if (r.gruppe) return <div key={r.schluessel} className="vz gr" />;
                  const bester = istBester(r, spalte);
                  const st = r.stufe?.(z);
                  const w = r.rang?.(z) ?? null;
                  const b = r.balken?.(z) ?? null;
                  return (
                    <div key={r.schluessel} className={`vz${bester ? " best" : ""}${b ? " mb" : ""}`}>
                      {st ? (
                        <WertKaestchen wert={st.wert} text={r.text?.(z)} nebel={st.nebel} skala="liga" grenzen={props.stufenGrenzen?.[st.spalte] ?? null} feldName="deiner Liga" />
                      ) : (
                        <b className={`t ${r.farbe?.(z) ?? ""}`.trim()}>{r.text?.(z)}</b>
                      )}
                      {b && (
                        <span className="bal">
                          <WertBalken ueber wert={b.farbe} laenge={b.laenge} skala="liga" grenzen={st ? (props.stufenGrenzen?.[st.spalte] ?? null) : null} feldName="deiner Liga" />
                        </span>
                      )}
                      {w ? (
                        <span className="rg t">
                          <s>{w.vorher}.</s><u>→</u>
                          <b className={w.nachherBest < w.vorher ? "auf" : w.nachherSchlecht > w.vorher ? "ab" : "gl"}>{rangText(w.nachherBest, w.nachherSchlecht)}</b>
                        </span>
                      ) : b ? <span className="rg" /> : null}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
