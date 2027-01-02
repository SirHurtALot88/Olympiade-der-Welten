"use client";

/**
 * „Nächstes Spiel“ grafisch (Chris, 02.01.): der Blick liegt auf dem GEGNER, je Disziplin seine erwarteten Leute mit
 * geschätzter Stärke, daneben dein Bester dafür. Weniger Text, Erklärungen im Hover.
 * Reine Anzeige, Inhalt aus `baueGegnerVorschau`, Bausteine aus dem Saisonstand.
 */
import type { ReactElement, ReactNode } from "react";

import { TipInhalt, Tz } from "@/app/foundation/bestenliste/teile";
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { BalkenZeile } from "@/app/foundation/season-v2/saisonstand/PaarListe";
import { SpanneKaestchen } from "@/app/foundation/spielerprofil/stufen-anzeige";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { RangKaestchen } from "@/app/foundation/season-v2/saisonstand/gemeinsam";
import { Bild, punkteText } from "@/app/foundation/start-kalender/teile";
import type { GegnerVorschau, VorschauDisziplin } from "@/lib/foundation/start-kalender/gegner-vorschau";
import type { NaechsterSpieltag, SpieltagsKarte } from "@/lib/foundation/startseite-modern";
import type { StartSpieler } from "@/lib/foundation/startseite-neu";
import { formTon } from "@/lib/season/saisonstand-modern-logik";

export type SpielerBild = (playerId: string) => { src: string | null; kuerzel: string };

export const URTEIL_WORT = { gefahr: "Hier sind sie stärker", chance: "Hier hast du gute Chancen", offen: "Auf Augenhöhe" } as const;
const URTEIL_ZEICHEN = { gefahr: "▼", chance: "▲", offen: "=" } as const;

/** Ein Wort je Manager-Typ, dazu der Halbsatz für den Hover. */
const MANAGER_WORT = {
  draufgaenger: ["Draufgänger", "riskiert gern viel"],
  ruhig: ["Vorsichtig", "spielt lieber vorsichtig"],
  taktiker: ["Taktiker", "blufft gern"],
  hitzkopf: ["Hitzkopf", "Rivalen reizen ihn"],
} as const;

const tip = (titel: string, zeilen: Array<{ l: ReactNode; w: ReactNode }>, fuss?: ReactNode): ReactElement => <TipInhalt titel={titel} zeilen={zeilen} fuss={fuss} />;

function Form({ punkte, wer }: { punkte: number[]; wer: string }) {
  if (punkte.length === 0) return null;
  return (
    <Tz inhalt={tip(`Form · ${wer}`, [{ l: "Punkte der letzten Spieltage", w: punkte.map(punkteText).join(" · ") }], "Der neueste rechts. Grün ab 3, rot unter 2 Punkten.")}>
      <span className="ssn-fb">
        {punkte.map((p, i) => (
          <span key={i} className={formTon(p)}>{punkteText(p)}</span>
        ))}
      </span>
    </Tz>
  );
}

export type DuellSeite = { name: string; logoUrl: string | null; logoInitials: string; rang: number | null; punkte: number | null; form: number[] };

/** Die beiden Klubs in einer Zeile: Wappen, Liga-Platz als Farbkästchen, Form. */
export function DuellKopf({ eigen, gegner, groesse, ligaName, onGegner }: { eigen: DuellSeite; gegner: DuellSeite; groesse: number; ligaName: string; onGegner: () => void }) {
  const seite = (s: DuellSeite, onClick?: () => void) => (
    <div className={`skal-gseite${onClick ? " is-sie" : ""}`}>
      <button type="button" disabled={!onClick} onClick={onClick} aria-label={onClick ? `Teamprofil ${s.name}` : s.name} title={s.name}>
        <Bild src={s.logoUrl} kuerzel={s.logoInitials} className="skal-gwappen" />
      </button>
      <span>
        <b>{s.name}</b>
        <span className="skal-gstand">
          <Tz inhalt={tip(s.name, [{ l: `Platz in ${ligaName}`, w: s.rang != null ? `${s.rang}.` : "–" }, { l: "Punkte", w: s.punkte != null ? punkteText(s.punkte) : "–" }])}>
            <RangKaestchen rang={s.rang} groesse={groesse} />
          </Tz>
          <Form punkte={s.form} wer={s.name} />
        </span>
      </span>
    </div>
  );
  return (
    <div className="skal-gduell">
      {seite(eigen)}
      <i>vs</i>
      {seite(gegner, onGegner)}
    </div>
  );
}

/** Wie sicher die erwartete Aufstellung ist: drei Stufen als Zeichen, die Zahl im Hover. */
export function Sicherheit({ pct, vermutung }: { pct: number | null; vermutung: boolean }) {
  if (pct == null) return null;
  const stufe = vermutung ? 1 : pct >= 70 ? 3 : 2;
  return (
    <Tz inhalt={tip("Wie sicher sie so antreten", [{ l: "Treffsicherheit", w: `ca. ${pct} %` }], "Geschätzt aus deinem Scouting, mehr Scouting macht es sicherer.")} ausrichtung="rechts">
      <span className="skal-gsicher" data-testid="gegner-sicherheit" aria-label={`Aufstellung zu etwa ${pct} Prozent sicher`}>
        {[1, 2, 3].map((n) => (
          <i key={n} className={n <= stufe ? "an" : ""} />
        ))}
        <small>Aufstellung {pct} % sicher</small>
      </span>
    </Tz>
  );
}

const mitte = (s: { min: number; max: number } | null) => (s ? (s.min + s.max) / 2 : -1);

/** Eine Disziplin: oben Ränge als Balken, darunter ihre erwarteten Leute (stärkster zuerst), daneben dein Bester. */
export function DuellDisziplin({
  karte,
  d,
  eigene,
  groesse,
  starId,
  spielerBild,
  onSpieler,
  onAufstellen,
  kompakt,
}: {
  kompakt?: boolean;
  karte: SpieltagsKarte;
  d: VorschauDisziplin | undefined;
  /** Deine echte Aufstellung; leer, solange nichts steht. */
  eigene: StartSpieler[];
  groesse: number;
  /** Ihr gefährlichster Spieler (hervorgehoben). */
  starId: string | null;
  spielerBild: SpielerBild;
  onSpieler: (id: string) => void;
  onAufstellen: () => void;
}) {
  const disziplin = { id: karte.disciplineId, name: karte.name, kurz: karte.name };
  const namen = [...(d?.namen ?? [])].sort((a, b) => mitte(b.spanne) - mitte(a.spanne));
  const steht = eigene.length > 0;
  const wertVon = new Map((d?.eigene ?? []).map((e) => [e.playerId, e.wert] as const));
  const meine = steht
    ? eigene.map((s) => ({ playerId: s.playerId, name: s.name, wert: wertVon.get(s.playerId) ?? null }))
    : d?.bester ? [d.bester] : [];
  const marke = meine.reduce<number | null>((max, m) => (m.wert != null && (max == null || m.wert > max) ? m.wert : max), null);
  return (
    <div className={`skal-diszi skal-gdiszi${kompakt ? " is-kompakt" : ""}`} data-testid={`gegner-diszi-${karte.disciplineId}`} style={kompakt ? undefined : { flexGrow: Math.max(2, namen.length) }}>
      <p>
        <b>
          <DisziplinIkon disciplineId={karte.disciplineId} label={karte.name} size="1.4em" rand="0.35em" />
          {karte.name}
        </b>
        <Tz inhalt={tip(karte.name, [...(karte.plaetze != null ? [{ l: "Plätze je Team", w: karte.plaetze }] : []), { l: "Punkte für den Sieg", w: karte.siegPunkte }])}>
          <span className={`skal-gpunkte${karte.siegPunkte >= 3 ? " is-gold" : ""}`}>+{karte.siegPunkte}</span>
        </Tz>
        {d?.art === "duell" ? (
          <span className="skal-gbalken" title="Rang nach Kaderstärke in dieser Disziplin: links du, rechts sie">
            <RangKaestchen rang={d.rangEigen} groesse={groesse} />
            <span className="ssn-torzeile">
              <BalkenZeile d={disziplin} ra={d.rangEigen} rb={d.rangGegner} groesse={groesse} seite="links" />
            </span>
            <RangKaestchen rang={d.rangGegner} groesse={groesse} />
          </span>
        ) : d ? (
          <span className="skal-gbalken">
            <RangKaestchen rang={d.rangEigen} groesse={groesse} />
            <span className="skal-gfeld">gegen</span>
            {d.feld.map((g) => (
              <span key={g.teamId} title={g.teamName}><RangKaestchen rang={g.rang} groesse={groesse} /></span>
            ))}
          </span>
        ) : null}
        {d?.urteil ? (
          <Tz inhalt={tip(URTEIL_WORT[d.urteil], [{ l: "Dein Rang", w: d.rangEigen ?? "–" }, { l: "Ihr Rang", w: d.rangGegner ?? "–" }], "Rang nach Kaderstärke in dieser Disziplin.")} ausrichtung="rechts">
            <span className={`skal-gurteil is-${d.urteil}`} aria-label={URTEIL_WORT[d.urteil]}>{URTEIL_ZEICHEN[d.urteil]}</span>
          </Tz>
        ) : null}
      </p>
      <div className="skal-ginhalt">
        <ul aria-label="So treten sie wohl an">
          {namen.map((n) => {
            const b = spielerBild(n.playerId);
            const star = n.playerId === starId;
            const herkunft = `${n.muster ? "Ihr Einsatzmuster ist erkannt" : "Aufstellung ist eine Prognose"}, Stärke aus Scouting-Stufe ${n.scoutStufe ?? 0} von 5`;
            return (
              <li key={`${n.teamName ?? ""}${n.playerId}`}>
                <button type="button" className={star ? "is-star" : ""} data-testid={star ? "gegner-star" : undefined} title={[n.name, n.teamName, star ? "Auf den musst du aufpassen" : null, herkunft].filter(Boolean).join(" · ")} onClick={() => onSpieler(n.playerId)}>
                  <Bild src={b.src} kuerzel={b.kuerzel} className="skal-gkopf" />
                  <span className="skal-gname">{star ? <i aria-hidden="true">⚠ </i> : null}{n.name}</span>
                  {n.spanne ? <SpanneKaestchen spanne={{ von: n.spanne.min, bis: n.spanne.max, exakt: false }} skala="fest" feld={undefined} feldName="Fest 0 bis 100" tip={herkunft} /> : <span className="skal-gleise">?</span>}
                  <span className="skal-gspanne" aria-hidden="true">
                    {n.spanne ? <b style={{ left: `${n.spanne.min}%`, width: `${Math.max(2, n.spanne.max - n.spanne.min)}%` }} /> : null}
                    {marke != null ? <i style={{ left: `${Math.min(99, marke)}%` }} /> : null}
                  </span>
                </button>
              </li>
            );
          })}
          {namen.length === 0 ? <li className="skal-gleise">Wer antritt, ist noch nicht zu erkennen.</li> : null}
        </ul>
        <div className="skal-gmeine">
          <small title={steht ? undefined : "Beste Verteilung deiner Leute auf beide Disziplinen, jeder nur einmal, ohne Verletzte und Gesperrte."}>{steht ? "Aufgestellt" : "Dein Bester"}</small>
          {meine.map((m) => {
            const b = spielerBild(m.playerId);
            return (
              <button type="button" key={m.playerId} title={`${m.name} · ${karte.name} in der Einsatzliste öffnen`} onClick={onAufstellen} data-testid="gegner-dein-bester">
                <Bild src={b.src} kuerzel={b.kuerzel} className="skal-gkopf" />
                {meine.length <= 2 && !kompakt ? <span className="skal-gname">{m.name}</span> : null}
                {m.wert != null ? <WertKaestchen wert={m.wert} skala="fest" ohneHover /> : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Die Gegner-Einzelheiten als kleine Zeichen; was sie bedeuten, steht im Hover. */
export function VorschauFuss({ v, ansage, ruhen }: { v: GegnerVorschau; ansage: string | null; ruhen: string[] }) {
  const chip = (zeichen: string, wort: ReactNode, inhalt: ReactElement, testId?: string) => (
    <Tz inhalt={inhalt}>
      <span className="skal-gchip" data-testid={testId} tabIndex={0}>
        <i aria-hidden="true">{zeichen}</i>
        {wort}
      </span>
    </Tz>
  );
  return (
    <div className="skal-gfuss" data-testid="gegner-fuss">
      {v.manager ? chip("♟", `Manager: ${MANAGER_WORT[v.manager][0]}`, tip("Ihr Manager", [{ l: MANAGER_WORT[v.manager][0], w: MANAGER_WORT[v.manager][1] }]), "gegner-manager") : null}
      {chip(
        "✚",
        v.verletzte.length === 0 ? "niemand verletzt" : `${v.verletzte.length} verletzt`,
        v.verletzte.length === 0 ? tip("Bei ihnen verletzt", [{ l: "Niemand", w: "" }]) : tip("Bei ihnen verletzt", v.verletzte.map((x) => ({ l: x.name, w: x.angabe }))),
      )}
      {ansage ? chip("❝", "Ansage", tip("Von drüben", [{ l: ansage, w: "" }])) : null}
      {ruhen.length > 0 ? chip("☾", `${ruhen.length} geschont`, tip("Deine Assistentin schont", ruhen.map((name) => ({ l: name, w: "" })))) : null}
    </div>
  );
}

export function groesseVon(naechstes: NaechsterSpieltag, sonst: number): number {
  return naechstes.liga?.teams.length ?? sonst;
}
