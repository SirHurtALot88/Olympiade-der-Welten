import { describe, expect, it } from "vitest";
import { eintraegeAusAntwort, eintraegeAusHtml, eintraegeAusXml, eintraegeBereinigen } from "./bibliothek";

const XML = `<?xml version="1.0"?><gamesList><steamID64>76561198000000000</steamID64><games>
<game><appID>570</appID><name><![CDATA[Dota 2 & Co]]></name><hoursOnRecord>1,234.5</hoursOnRecord></game>
<game><appID>1086940</appID><name><![CDATA[Baldur's Gate 3]]></name><hoursOnRecord>210.2</hoursOnRecord><hoursLast2Weeks>3.0</hoursLast2Weeks></game>
<game><appID>440</appID><name><![CDATA[Ungespielt]]></name></game></games></gamesList>`;

describe("Steam-Bibliothek", () => {
  it("liest die XML-Liste mit Tausenderkomma und ohne Spielzeit", () => {
    expect(eintraegeAusXml(XML)).toEqual([
      [570, "Dota 2 & Co", 74070, 0],
      [1086940, "Baldur's Gate 3", 12612, 0],
      [440, "Ungespielt", 0, 0],
    ]);
  });
  it("liest das Datenattribut der Profilseite", () => {
    const j = JSON.stringify({ rgGames: [{ appid: 7, name: "A", hours_forever: "2.5", last_played: 1700000000 }] }).replace(/"/g, "&quot;");
    expect(eintraegeAusHtml(`<div data-profile-gameslist="${j}"></div>`)).toEqual([[7, "A", 150, 1700000000]]);
    expect(eintraegeAusHtml("<html>nichts</html>")).toEqual([]);
  });
  it("erkennt GetOwnedGames-Antworten und die Fassung je Inhalt", () => {
    const j = JSON.stringify({ response: { games: [{ appid: 9, name: "B", playtime_forever: 30, rtime_last_played: 5 }] } });
    expect(eintraegeAusAntwort(j)).toEqual([[9, "B", 30, 5]]);
    expect(eintraegeAusAntwort(XML)).toHaveLength(3);
    expect(eintraegeAusAntwort("kaputt {")).toEqual([]);
  });
  it("fasst Doppelte zusammen und sortiert nach Spielzeit", () => {
    expect(eintraegeBereinigen([[1, "a", 5, 0], [2, "b", 50, 0], [1, "a", 9, 0]]).map((e) => [e[0], e[2]])).toEqual([[2, 50], [1, 9]]);
  });
});
