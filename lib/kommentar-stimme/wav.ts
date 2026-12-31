/** WAV (16 Bit mono) lesen, angleichen, Tonhoehe messen. Ohne ffmpeg, das Server-Image hat keins. */
export type Ton = { rate: number; samples: Int16Array };

export function leseWav(daten: Buffer): Ton | null {
  if (daten.length < 44 || daten.toString("ascii", 0, 4) !== "RIFF" || daten.toString("ascii", 8, 12) !== "WAVE") return null;
  let rate = 0;
  for (let i = 12; i + 8 <= daten.length; ) {
    const art = daten.toString("ascii", i, i + 4);
    // Fish streamt: die Laenge im Kopf kann groesser sein als die Datei.
    const laenge = Math.min(daten.readUInt32LE(i + 4), daten.length - i - 8);
    if (art === "fmt " && laenge >= 16) {
      if (daten.readUInt16LE(i + 8) !== 1 || daten.readUInt16LE(i + 10) !== 1 || daten.readUInt16LE(i + 22) !== 16) return null;
      rate = daten.readUInt32LE(i + 12);
    } else if (art === "data" && rate > 0) {
      const n = Math.floor(laenge / 2);
      const samples = new Int16Array(n);
      for (let k = 0; k < n; k++) samples[k] = daten.readInt16LE(i + 8 + k * 2);
      return { rate, samples };
    }
    i += 8 + laenge + (laenge % 2);
  }
  return null;
}

export function schreibeWav({ rate, samples }: Ton): Buffer {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write("RIFF", 0, "ascii");
  b.writeUInt32LE(36 + samples.length * 2, 4);
  b.write("WAVEfmt ", 8, "ascii");
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36, "ascii");
  b.writeUInt32LE(samples.length * 2, 40);
  for (let k = 0; k < samples.length; k++) b.writeInt16LE(samples[k]!, 44 + k * 2);
  return b;
}

/** Stille an den Raendern kuerzen und auf gleiche Lautheit bringen (Effektivwert -19 dBFS, Spitze hoechstens -1,5). */
export function angleichen({ rate, samples }: Ton): Ton {
  const schwelle = 32768 * 10 ** (-50 / 20);
  const rest = Math.round(rate * 0.05);
  let a = 0;
  let e = samples.length - 1;
  while (a < e && Math.abs(samples[a]!) < schwelle) a++;
  while (e > a && Math.abs(samples[e]!) < schwelle) e--;
  const teil = samples.slice(Math.max(0, a - rest), Math.min(samples.length, e + 1 + rest));
  let summe = 0;
  let n = 0;
  let spitze = 0;
  for (const s of teil) {
    const betrag = Math.abs(s);
    if (betrag > spitze) spitze = betrag;
    if (betrag >= schwelle) {
      summe += s * s;
      n++;
    }
  }
  if (!n) return { rate, samples: teil };
  const faktor = Math.min((32768 * 10 ** (-19 / 20)) / Math.sqrt(summe / n), (32768 * 10 ** (-1.5 / 20)) / spitze, 5);
  return { rate, samples: teil.map((s) => Math.round(s * faktor)) };
}

/** Mittlere Grundfrequenz (Median ueber stimmhafte Fenster) per Autokorrelation; 0 = nicht messbar. */
export function tonhoeheHz({ rate, samples }: Ton): number {
  // Auf rund 8 kHz verduennen: reicht fuer 60 bis 500 Hz und rechnet schnell.
  const schritt = Math.max(1, Math.round(rate / 8000));
  const sr = rate / schritt;
  const x = new Float32Array(Math.floor(samples.length / schritt));
  for (let i = 0; i < x.length; i++) {
    let s = 0;
    for (let k = 0; k < schritt; k++) s += samples[i * schritt + k]!;
    x[i] = s / schritt / 32768;
  }
  const fenster = Math.round(sr * 0.05);
  const hopp = Math.round(sr * 0.02);
  const vonLag = Math.floor(sr / 500);
  const bisLag = Math.ceil(sr / 60);
  const werte: number[] = [];
  for (let start = 0; start + fenster <= x.length; start += hopp) {
    let mittel = 0;
    for (let i = 0; i < fenster; i++) mittel += x[start + i]!;
    mittel /= fenster;
    let e0 = 0;
    for (let i = 0; i < fenster; i++) e0 += (x[start + i]! - mittel) ** 2;
    if (Math.sqrt(e0 / fenster) < 0.03) continue;
    const kor: number[] = [];
    let beste = 0;
    for (let lag = vonLag; lag <= bisLag && lag < fenster; lag++) {
      let s = 0;
      for (let i = 0; i + lag < fenster; i++) s += (x[start + i]! - mittel) * (x[start + i + lag]! - mittel);
      kor[lag] = s;
      if (s > beste) beste = s;
    }
    if (beste > 0.45 * e0) {
      let lag = vonLag;
      while (kor[lag] !== beste) lag++;
      werte.push(sr / lag);
    }
  }
  if (!werte.length) return 0;
  werte.sort((a, b) => a - b);
  return werte[Math.floor(werte.length / 2)]!;
}
