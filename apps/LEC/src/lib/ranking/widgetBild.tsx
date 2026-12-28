/**
 * Game Ranking: Zeichnung des Handy-Widgets (Chris 06.12.2026, Mockup „Game Ranking Widgets (S25 Ultra)“, ohne eigene Top 3).
 * Gezeichnet in dp × 3, passend zur Pixeldichte des S25 Ultra. Die Route /api/ranking/widget/bild liefert es als PNG.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { datumBlock, type WidgetDaten, type WidgetDeal, type WidgetRelease } from "./widget";

const S = 3;
const W = 388;
const FARBE = { grund: "#0d121c", feld: "#151c2a", linie: "#212a3b", rand: "#2a3346", text: "#e8ecf4", leise: "#9aa4b8", gold: "#f4be40", gruen: "#3ddc97", lila: "#b7a3ff" };

let schriften: { name: string; data: Buffer; weight: 500 | 600 | 700; style: "normal" }[] | null = null;
async function fonts() {
  if (schriften) return schriften;
  const d = path.join(process.cwd(), "assets", "fonts");
  const [cb, cs, bm, bs] = await Promise.all(
    ["BarlowCondensed-Bold.ttf", "BarlowCondensed-SemiBold.ttf", "Barlow-Medium.ttf", "Barlow-SemiBold.ttf"].map((f) => readFile(path.join(d, f)))
  );
  schriften = [
    { name: "Cond", data: cb, weight: 700, style: "normal" },
    { name: "Cond", data: cs, weight: 600, style: "normal" },
    { name: "Text", data: bm, weight: 500, style: "normal" },
    { name: "Text", data: bs, weight: 600, style: "normal" },
  ];
  return schriften;
}

/* Arbeitsspeicher (Chris 28.12.): ein Widget zeigt höchstens 12 Bilder; 24 reichen für beide Größen, 300 Base64-Kopfbilder hielten bis zu 20 MB. */
const bilder = new Map<string, string | null>();
async function bildDaten(url: string | null): Promise<string | null> {
  if (!url) return null;
  if (bilder.has(url)) return bilder.get(url)!;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const b = r.ok ? `data:${r.headers.get("content-type") ?? "image/jpeg"};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}` : null;
    bilder.set(url, b);
    if (bilder.size > 24) bilder.delete(bilder.keys().next().value as string);
    return b;
  } catch {
    return null;
  }
}

const px = (n: number) => n * S;
const eur = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";

function Kopf({ stand }: { stand: string }) {
  const zeit = new Date(stand).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <div style={{ display: "flex", fontFamily: "Cond", fontWeight: 700, fontSize: px(22), letterSpacing: px(0.6), color: FARBE.text }}>
        GAME <span style={{ color: FARBE.gold, marginLeft: px(5) }}>RANKING</span>
      </div>
      <div style={{ display: "flex", marginLeft: "auto", fontFamily: "Text", fontWeight: 500, fontSize: px(11), color: FARBE.leise }}>Stand {zeit}</div>
    </div>
  );
}

function Titel({ text }: { text: string }) {
  return <div style={{ display: "flex", fontFamily: "Cond", fontWeight: 600, fontSize: px(13), letterSpacing: px(1), color: FARBE.leise }}>{text.toUpperCase()}</div>;
}

function Cover({ src }: { src: string | null }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width={px(92)} height={px(43)} style={{ borderRadius: px(8), objectFit: "cover", flexShrink: 0 }} alt="" />
  ) : (
    <div style={{ display: "flex", width: px(92), height: px(43), flexShrink: 0, borderRadius: px(8), background: FARBE.feld }} />
  );
}

function ReleaseKurz({ r }: { r: WidgetRelease }) {
  const b = datumBlock(r);
  return (
    <div style={{ display: "flex", alignItems: "center", background: FARBE.feld, borderRadius: px(12), padding: `${px(6)}px ${px(10)}px` }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: px(50), flexShrink: 0 }}>
        <div style={{ display: "flex", fontFamily: "Cond", fontWeight: 700, fontSize: px(18), color: FARBE.gold }}>{b.oben}</div>
        <div style={{ display: "flex", fontFamily: "Text", fontWeight: 500, fontSize: px(10), color: FARBE.leise }}>{b.unten}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: px(10), minWidth: 0 }}>
        <div style={{ display: "flex", fontFamily: "Text", fontWeight: 600, fontSize: px(14), color: FARBE.text, whiteSpace: "nowrap", overflow: "hidden" }}>{kurz(r.name, 24)}</div>
        {r.koop ? <div style={{ display: "flex", fontFamily: "Text", fontWeight: 500, fontSize: px(11), color: FARBE.lila }}>Online-Koop</div> : null}
      </div>
      <Pille text={r.abstand} hell={r.tage <= 7} />
    </div>
  );
}

function Pille({ text, hell }: { text: string; hell: boolean }) {
  if (!text) return null;
  return (
    <div style={{ display: "flex", fontFamily: "Text", fontWeight: 600, fontSize: px(12), color: hell ? FARBE.grund : FARBE.text, background: hell ? FARBE.gold : FARBE.rand, borderRadius: px(8), padding: `${px(4)}px ${px(7)}px`, flexShrink: 0, whiteSpace: "nowrap", marginLeft: px(8) }}>
      {text}
    </div>
  );
}

function ReleaseGross({ r, bild }: { r: WidgetRelease; bild: string | null }) {
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <Cover src={bild} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: px(10), minWidth: 0 }}>
        <div style={{ display: "flex", fontFamily: "Text", fontWeight: 600, fontSize: px(14), color: FARBE.text, whiteSpace: "nowrap", overflow: "hidden" }}>{kurz(r.name, 22)}</div>
        <div style={{ display: "flex", fontFamily: "Text", fontWeight: 500, fontSize: px(11.5), color: FARBE.leise, whiteSpace: "nowrap", overflow: "hidden" }}>
          {r.datum}
          {r.koop ? <span style={{ color: FARBE.lila, marginLeft: px(4) }}>· Online-Koop</span> : null}
        </div>
      </div>
      <Pille text={r.abstand} hell={r.tage <= 7} />
    </div>
  );
}

function Prozent({ d, gross }: { d: WidgetDeal; gross: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "center", fontFamily: "Cond", fontWeight: 700, fontSize: px(gross ? 13 : 15), color: FARBE.grund, background: FARBE.gruen, borderRadius: px(6), padding: `${px(3)}px ${px(5)}px`, flexShrink: 0, whiteSpace: "nowrap", ...(gross ? {} : { width: px(48) }) }}>
      −{Math.round(d.ersparnis * 100)} %
    </div>
  );
}

function DealKurz({ d }: { d: WidgetDeal }) {
  return (
    <div style={{ display: "flex", alignItems: "center", padding: `${px(2)}px ${px(2)}px` }}>
      <Prozent d={d} gross={false} />
      <div style={{ display: "flex", flex: 1, marginLeft: px(10), fontFamily: "Text", fontWeight: 600, fontSize: px(14), color: FARBE.text, whiteSpace: "nowrap", overflow: "hidden" }}>{kurz(d.name, 22)}</div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", flexShrink: 0, marginLeft: px(8) }}>
        <div style={{ display: "flex", fontFamily: "Cond", fontWeight: 700, fontSize: px(17), color: FARBE.text }}>{eur(d.key)}</div>
        <div style={{ display: "flex", fontFamily: "Text", fontWeight: 500, fontSize: px(10.5), color: FARBE.leise, whiteSpace: "nowrap" }}>
          <span style={{ textDecoration: "line-through" }}>{eur(d.steam)}</span>
          <span style={{ marginLeft: px(4) }}>· {kurz(d.haendler, 12)}</span>
        </div>
      </div>
    </div>
  );
}

function DealGross({ d, bild }: { d: WidgetDeal; bild: string | null }) {
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <Cover src={bild} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: px(10), minWidth: 0 }}>
        <div style={{ display: "flex", fontFamily: "Text", fontWeight: 600, fontSize: px(14), color: FARBE.text, whiteSpace: "nowrap", overflow: "hidden" }}>{kurz(d.name, 22)}</div>
        <div style={{ display: "flex", fontFamily: "Text", fontWeight: 500, fontSize: px(11.5), color: FARBE.leise, whiteSpace: "nowrap", overflow: "hidden" }}>
          Steam <span style={{ textDecoration: "line-through", marginLeft: px(4) }}>{eur(d.steam)}</span>
          <span style={{ marginLeft: px(4) }}>· {kurz(d.haendler, 14)}</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", flexShrink: 0, marginLeft: px(8) }}>
        <div style={{ display: "flex", fontFamily: "Cond", fontWeight: 700, fontSize: px(19), color: FARBE.text }}>{eur(d.key)}</div>
        <Prozent d={d} gross />
      </div>
    </div>
  );
}

function Hinweis({ text }: { text: string }) {
  return <div style={{ display: "flex", fontFamily: "Text", fontWeight: 500, fontSize: px(12.5), color: FARBE.leise, padding: `${px(6)}px 0` }}>{text}</div>;
}

function kurz(s: string, n: number) {
  const t = s.replace(/[™®]/g, "").replace(/^Warhammer 40,000: /, "WH40K: ").replace(/^Tom Clancy.s /, "");
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
}

export const WIDGET_ANZAHL = { halb: 3, ganz: 6 } as const;

export async function widgetBild(daten: WidgetDaten, ganz: boolean): Promise<ImageResponse> {
  const leerRel = daten.wunsch === "keine-id" ? "Steam-Profil im Game Ranking eintragen" : daten.wunsch === "privat-oder-leer" ? "Wishlist ist privat oder leer" : "Keine Releases mit Datum";
  const leerDeals = daten.dealsStand ? "Gerade kein Key-Deal ab 40 %" : "Key-Preise werden geholt …";
  const H = ganz ? 820 : 420;

  let inhalt;
  if (ganz) {
    const [rb, db] = await Promise.all([Promise.all(daten.releases.map((r) => bildDaten(r.bild))), Promise.all(daten.deals.map((d) => bildDaten(d.bild)))]);
    inhalt = (
      <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: px(12) }}>
        <div style={{ display: "flex", flexDirection: "column", gap: px(7) }}>
          <Titel text="Nächste Releases · Wishlist" />
          {daten.releases.length ? daten.releases.map((r, i) => <ReleaseGross key={r.appid} r={r} bild={rb[i]} />) : <Hinweis text={leerRel} />}
        </div>
        <div style={{ display: "flex", height: px(1), background: FARBE.linie }} />
        <div style={{ display: "flex", flexDirection: "column", gap: px(7) }}>
          <div style={{ display: "flex", alignItems: "baseline" }}>
            <Titel text="Key-Deals · Wishlist" />
            <div style={{ display: "flex", marginLeft: "auto", fontFamily: "Text", fontWeight: 500, fontSize: px(11), color: FARBE.leise }}>KeyForSteam</div>
          </div>
          {daten.deals.length ? daten.deals.map((d, i) => <DealGross key={d.appid} d={d} bild={db[i]} />) : <Hinweis text={leerDeals} />}
        </div>
        <div style={{ display: "flex", marginTop: "auto", justifyContent: "center", fontFamily: "Text", fontWeight: 600, fontSize: px(14), color: FARBE.grund, background: FARBE.gold, borderRadius: px(14), padding: `${px(12)}px 0` }}>
          Game Ranking öffnen
        </div>
      </div>
    );
  } else {
    inhalt = (
      <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: px(12) }}>
        <div style={{ display: "flex", flexDirection: "column", gap: px(6) }}>
          <Titel text="Nächste Releases · Wishlist" />
          {daten.releases.length ? daten.releases.map((r) => <ReleaseKurz key={r.appid} r={r} />) : <Hinweis text={leerRel} />}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: px(6) }}>
          <Titel text="Key-Deals · Wishlist" />
          {daten.deals.length ? daten.deals.map((d) => <DealKurz key={d.appid} d={d} />) : <Hinweis text={leerDeals} />}
        </div>
      </div>
    );
  }

  const bild = new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: FARBE.grund, borderRadius: px(28), padding: `${px(18)}px ${px(18)}px ${px(16)}px`, gap: px(ganz ? 12 : 10) }}>
        <Kopf stand={daten.stand} />
        {inhalt}
      </div>
    ),
    { width: W * S, height: H * S, fonts: await fonts() }
  );
  return bild;
}
