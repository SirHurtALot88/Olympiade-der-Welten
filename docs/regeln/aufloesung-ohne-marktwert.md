# Vertragsauflösung ohne Marktwert (Stempel `aufloesungOhneMarktwert`, 22.12.)

**Befund** (Transfer-Prüfung 22.12., Maßstab Chris: „fm27 Transfers in der Logik wie in echt halt“): Löste ein Team den Vertrag auf Spielerwunsch auf, bekam es den vollen Verkaufspreis, obwohl kein Klub den Spieler kauft. Das Geld entstand aus dem Nichts.

**Regel** (Entscheidung des PM mit Chris' Delegation: „Gut entscheide du die erstmal“):

- Die Auflösung bringt **keinen Erlös**. Das Team zahlt nur den Teil des Restgehalts, auf den der Spieler nicht verzichtet (Verzicht wie bisher nach Moral und Charakter).
- Reicht die Kasse nicht, **bleibt der Spieler** (wie bei der Abgabe ohne Käufer). Das Angebot bleibt offen.
- Geld bringt nur der Verkauf an einen Klub (Angebot mit Ablöse), unverändert.
- Mensch und KI gleich: das Fenster zeigt vorher die Kosten, die KI wägt mit demselben Betrag ab (kein blindes Annehmen mehr bei geplantem Verkauf).

`seasonState.aufloesungOhneMarktwert` (`lib/resolve/aufloesung-ohne-marktwert.ts`, `aufloesungOhneMarktwertAktivFuer`): **nur neue Spiele** (Marke `ursprung: "neu"`), Laden und Saisonwechsel führen fort, schalten nie von `alt` auf `neu`. Rückweg `OLY_AUFLOESUNG_OHNE_MARKTWERT=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`, nur Server (compose + `deploy/hetzner/.env`). Wirkt nicht auf die Wertung.
