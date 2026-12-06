  // SEITENRAND (05.12., docs/design/arena-seitenleisten-05-12.md): im Arena-HUD des Hosts liegen die Spielerkarten der App links und rechts
  // ueber der Leinwand. Der Host misst ihre Breite und meldet sie in LOGISCHEN Leinwand-Pixeln (Breite 1240) ueber __arena.seitenRand(l, r);
  // die Buehnen-Zeichner halten ihre Seitenbloecke (Tafeln, Ketten, Balken, Kopf) innerhalb dieses Rands, der Hintergrund bleibt vollflaechig.
  // SEITEN_UNTEN_L/R = Unterkante des Kartenstapels (logisches y, 8er-Raster): was unter den Karten haengt und nicht nach innen kann, rueckt darunter.
  // 0/0 = kein Rand (Karten aus, Pod, Motor-Seite, Tests). Reine Anzeige: nie in rr(), nie in der Wertung.
  let SEITEN_RAND_L=0, SEITEN_RAND_R=0, SEITEN_UNTEN_L=0, SEITEN_UNTEN_R=0;
  const BUEHNE_ART={
