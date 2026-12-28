/* Kartenschmiede – Reiter „Sammlung“: jede Mini mit Foto, Malstatus und Karte, dazu der Bedarf je Map.
   Liste und Fotos kommen erst beim Öffnen des Reiters (ETag, Fotos lazy und lange zwischengespeichert).
   Braucht window.KS (app.js). Nur im Server-Betrieb; die eigenständige Datei zeigt einen Hinweis. */
(function () {
  "use strict";
  const KS = window.KS;
  const { esc } = KS;
  const $ = id => document.getElementById(id);
  const API = "/api/kartenschmiede/sammlung";
  const STATUS = { unbemalt: "Unbemalt", grundiert: "Grundiert", bemalt: "Bemalt" };
  const ROLLE = { held: "Held", gegner: "Gegner", offen: "Offen" };

  let minis = [], bedarf = [], etag = "", geladen = false;
  const filter = { status: "alle", rolle: "alle", suche: "" };
  let bearbeitet = null, neuesFoto = undefined, basis = null;

  async function lade() {
    const r = await fetch(API, { credentials: "same-origin", headers: etag ? { "If-None-Match": etag } : {} });
    if (r.status === 304) return;
    if (!r.ok) { $("smMeldung").textContent = "Die Sammlung ließ sich nicht laden."; return; }
    etag = r.headers.get("ETag") || "";
    const j = await r.json();
    minis = j.minis; bedarf = j.bedarf; geladen = true;
  }

  const zahl = m => m.anzahl;
  function sichtbar() {
    const q = filter.suche.trim().toLowerCase();
    return minis.filter(m => (filter.status === "alle" || m.status === filter.status) && (filter.rolle === "alle" || m.rolle === filter.rolle)
      && (!q || `${m.name} ${m.herkunft} ${m.notiz}`.toLowerCase().includes(q)));
  }

  function chips() {
    const zaehl = s => minis.filter(m => s === "alle" || m.status === s).reduce((a, m) => a + zahl(m), 0);
    const st = ["alle", "bemalt", "grundiert", "unbemalt"].map(s =>
      `<button type="button" class="chip-f" data-st="${s}" aria-pressed="${filter.status === s}">${s === "alle" ? "Alle" : STATUS[s]} ${zaehl(s)}</button>`).join("");
    const ro = ["alle", "held", "gegner", "offen"].map(r =>
      `<button type="button" class="chip-f" data-ro="${r}" aria-pressed="${filter.rolle === r}">${r === "alle" ? "Alle Rollen" : ROLLE[r]}</button>`).join("");
    $("smChips").innerHTML = `<div class="chipset">${st}</div><div class="chipset">${ro}</div>`;
  }

  function raster() {
    const liste = sichtbar();
    $("smRaster").innerHTML = liste.length ? liste.map(m => {
      const foto = m.hatFoto ? `<img src="${API}/foto/${encodeURIComponent(m.id)}?v=${encodeURIComponent(m.stand)}" loading="lazy" decoding="async" alt="${esc(m.name)}">` : `<span>kein Foto</span>`;
      const karte = m.kartenId ? `<button type="button" class="btn sm ghost" data-karte="${esc(m.kartenId)}">Karte öffnen</button>`
        : `<span class="sm-keine">${m.status === "bemalt" && m.hatFoto ? "Karte kann gebaut werden" : "Karte erst nach Bemalung und Foto"}</span>`;
      return `<article class="sm-karte" data-id="${esc(m.id)}"><div class="sm-foto">${foto}</div><div class="sm-text"><h4>${esc(m.name)}${m.anzahl > 1 ? ` <small>×${m.anzahl}</small>` : ""}</h4>
        <div class="sm-meta">${ROLLE[m.rolle]}${m.herkunft ? " · " + esc(m.herkunft) : ""}${m.maps.length ? " · Map " + m.maps.join(", ") : ""}</div>
        <span class="sm-st sm-${m.status}">${STATUS[m.status]}</span>${m.notiz ? `<p class="sm-notiz">${esc(m.notiz)}</p>` : ""}
        <div class="sm-fuss">${karte}<button type="button" class="btn sm ghost" data-edit="${esc(m.id)}">Bearbeiten</button></div></div></article>`;
    }).join("") : `<p class="lede">Nichts gefunden.</p>`;
  }

  function seitenleiste() {
    const zeilen = bedarf.length ? bedarf.map(b => {
      const pct = b.zugeordnet ? Math.round(100 * b.bemalt / b.zugeordnet) : 0;
      const gr = b.grundiert ? `, ${b.grundiert} grundiert` : "";
      return `<div class="sm-zeile"><span>Map ${b.map}</span><span>${b.bemalt} von ${b.zugeordnet} bemalt${gr}</span></div><div class="sm-balken"><i style="width:${pct}%"></i></div>`;
    }).join("") : `<p class="sm-notiz">Noch keiner Map zugeordnet. Beim Bearbeiten einer Mini die Maps ankreuzen.</p>`;
    const aktuell = bedarf.find(b => b.zugeordnet > b.bemalt);
    const nm = aktuell ? minis.find(m => m.maps.includes(aktuell.map) && m.status === "grundiert") || minis.find(m => m.maps.includes(aktuell.map) && m.status === "unbemalt") : null;
    $("smSeite").innerHTML = `<h3>Bedarf je Map</h3><p class="sm-notiz">Gezählt sind Figuren, die einer Map zugeordnet sind.</p>${zeilen}
      ${aktuell && nm ? `<div class="sm-tipp"><b>Als Nächstes malen:</b> ${esc(nm.name)}. Für Map ${aktuell.map} fehlen noch ${aktuell.zugeordnet - aktuell.bemalt} bemalte Figuren${nm.status === "grundiert" ? ", diese Mini ist schon grundiert" : ""}.</div>` : ""}
      <div class="sm-tipp sm-regel"><b>Regel:</b> Karten entstehen nur aus bemalten Minis mit Foto.</div>`;
  }

  function alles() { chips(); raster(); seitenleiste(); }

  // ---------- Bearbeiten ----------
  const neueId = () => "mini-" + (crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Date.now().toString(36));
  function dialog(m) {
    bearbeitet = m ? { ...m } : { id: neueId(), name: "", status: "unbemalt", rolle: "offen", herkunft: "", anzahl: 1, maps: [], kartenId: null, notiz: "", hatFoto: false, quelle: "server" };
    neuesFoto = undefined; basis = null;
    const karten = (KS.serverKarten() || []).map(k => `<option value="${esc(k.id)}"${k.id === bearbeitet.kartenId ? " selected" : ""}>${esc(k.name)}</option>`).join("");
    const mapsBox = [1, 2, 3, 4, 5].map(n => `<label class="sm-ck"><input type="checkbox" value="${n}"${bearbeitet.maps.includes(n) ? " checked" : ""}> Map ${n}</label>`).join("");
    const opt = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}"${k === v ? " selected" : ""}>${t}</option>`).join("");
    $("smForm").innerHTML = `<h3>${m ? "Mini bearbeiten" : "Mini hinzufügen"}</h3>
      <label class="f">Name <input id="smName" value="${esc(bearbeitet.name)}" maxlength="80"></label>
      <div class="sm-zwei"><label class="f">Status <select id="smStatus">${opt(STATUS, bearbeitet.status)}</select></label>
      <label class="f">Rolle <select id="smRolle">${opt(ROLLE, bearbeitet.rolle)}</select></label>
      <label class="f">Anzahl <input id="smAnzahl" type="number" min="1" max="999" value="${bearbeitet.anzahl}"></label></div>
      <label class="f">Herkunft <input id="smHerkunft" value="${esc(bearbeitet.herkunft)}" maxlength="80" placeholder="Box, STL gedruckt, Resin …"></label>
      <div class="f">Gebraucht in <div class="sm-maps">${mapsBox}</div></div>
      <label class="f">Karte <select id="smKarte"><option value="">keine</option>${karten}</select></label>
      <label class="f">Notiz <textarea id="smNotiz" rows="2" maxlength="400">${esc(bearbeitet.notiz)}</textarea></label>
      <label class="f">Foto <input id="smFoto" type="file" accept="image/*"></label><div id="smVorschau" class="sm-vor">${bearbeitet.hatFoto ? `<img src="${API}/foto/${encodeURIComponent(bearbeitet.id)}?v=${encodeURIComponent(bearbeitet.stand || "")}" alt="">` : ""}</div>
      <div class="sm-fuss"><button type="button" class="btn" id="smSpeichern">Speichern</button><button type="button" class="btn ghost" id="smAbbruch">Abbrechen</button>
      ${m && m.quelle === "server" ? `<button type="button" class="btn ghost" id="smLoeschen">Löschen</button>` : ""}<span id="smFormMeldung" class="sm-notiz"></span></div>`;
    $("smFoto").addEventListener("change", async e => {
      const datei = e.target.files[0]; if (!datei) return;
      neuesFoto = await verkleinere(datei);
      $("smVorschau").innerHTML = `<img src="${neuesFoto}" alt="">`;
    });
    $("smAbbruch").onclick = () => $("smDialog").close();
    $("smSpeichern").onclick = speichern;
    if ($("smLoeschen")) $("smLoeschen").onclick = loeschen;
    $("smDialog").showModal();
  }

  /** Foto auf höchstens 720 px Kantenlänge als JPEG verkleinern: bleibt klein, Seite und Server bleiben schnell. */
  async function verkleinere(datei) {
    const bmp = await createImageBitmap(datei, { imageOrientation: "from-image" });
    const f = Math.min(1, 720 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.72);
  }
  async function alsDatenUri(url) {
    const blob = await (await fetch(url, { credentials: "same-origin" })).blob();
    return await new Promise(res => { const l = new FileReader(); l.onload = () => res(l.result); l.readAsDataURL(blob); });
  }

  async function speichern() {
    const name = $("smName").value.trim();
    if (!name) { $("smFormMeldung").textContent = "Bitte einen Namen eintragen."; return; }
    const inhalt = {
      name, status: $("smStatus").value, rolle: $("smRolle").value, anzahl: Math.max(1, parseInt($("smAnzahl").value, 10) || 1),
      herkunft: $("smHerkunft").value.trim(), notiz: $("smNotiz").value.trim(), kartenId: $("smKarte").value || null,
      maps: [...document.querySelectorAll("#smForm .sm-maps input:checked")].map(i => Number(i.value)),
    };
    let vorschau = neuesFoto || null;
    // Hat der Server-Eintrag schon ein eigenes Foto und kommt kein neues, schicken wir das alte mit, sonst ginge es beim Speichern verloren.
    if (!vorschau && bearbeitet.hatFoto && bearbeitet.quelle === "server") vorschau = await alsDatenUri(`${API}/foto/${encodeURIComponent(bearbeitet.id)}?v=${encodeURIComponent(bearbeitet.stand || "")}`);
    $("smSpeichern").disabled = true;
    const r = await fetch(`${API}/${encodeURIComponent(bearbeitet.id)}`, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inhalt, vorschau }) });
    $("smSpeichern").disabled = false;
    if (!r.ok) { $("smFormMeldung").textContent = r.status === 413 ? "Das Foto ist zu groß." : "Speichern fehlgeschlagen."; return; }
    $("smDialog").close(); etag = ""; await lade(); alles();
  }
  async function loeschen() {
    if (!confirm(`„${bearbeitet.name}“ aus der Sammlung entfernen? (Liegt danach im Papierkorb des Servers.)`)) return;
    await fetch(`${API}/${encodeURIComponent(bearbeitet.id)}`, { method: "DELETE", credentials: "same-origin" });
    $("smDialog").close(); etag = ""; await lade(); alles();
  }

  // ---------- Verdrahtung ----------
  async function zeigen() {
    if (!KS.SERVER) { $("smRaster").innerHTML = `<p class="lede">Die Sammlung gibt es nur auf dem Server, nicht in der eigenständigen Datei.</p>`; return; }
    $("smMeldung").textContent = geladen ? "" : "Lade …";
    await lade(); $("smMeldung").textContent = ""; alles();
  }
  document.addEventListener("click", e => {
    const t = e.target.closest("button"); if (!t || !$("tabSammlung") || $("tabSammlung").hidden) return;
    if (t.dataset.st) { filter.status = t.dataset.st; alles(); }
    else if (t.dataset.ro) { filter.rolle = t.dataset.ro; alles(); }
    else if (t.dataset.edit) dialog(minis.find(m => m.id === t.dataset.edit));
    else if (t.dataset.karte) { KS.ladeKarte(t.dataset.karte); }
    else if (t.id === "smNeu") dialog(null);
  });
  if ($("smSuche")) $("smSuche").addEventListener("input", e => { filter.suche = e.target.value; raster(); });
  window.KartenschmiedeSammlung = { zeigen };
  if (!$("tabSammlung").hidden) zeigen();
})();
