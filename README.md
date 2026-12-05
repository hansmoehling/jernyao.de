# jernyao.de
Jern Yao by Hans Moehlng

## Auslegung und Experten-Konfigurator

Die fünf Hauptseiten binden `/auslegung/?lang=de&embedded=1` direkt ein und verlinken `/konfigurator/?lang=de`. Entsprechend gelten `en`, `it`, `sl` und `zh`. Beide Module liefern technische Maschinenfunde ohne Maschinenpreise. Der bestehende separate Auftritt auf `jern-yao.de` behält seine Preise.

Die Module werden aus dem gemeinsamen Rechenkern und der Oberfläche im internen Repository `hansmoehling/jern-yao.de` erzeugt. Dort zuerst `python quelle/bauen.py`, danach `python quelle/integration_bauen.py <dieser Checkout>/docs` ausführen. Der Export übernimmt ausschließlich freigegebene technische Katalogfelder und einen ganzzahligen `price_rank`; Geldbeträge, Spannen und interne Wirtschaftlichkeitsformeln werden entfernt. Beide Konfiguratoren sortieren technisch zulässige Treffer nach diesem Rang. Der interne Preisansatz kann dokumentiert oder ausdrücklich abgeleitet sein; fehlt ein Ansatz vollständig, steht das Modell am Ende. Keine Schlüssel oder privaten Wissensdateien gehören in dieses Repository.

Der Cloudflare-Dienst gibt Preise ausschließlich nach geprüfter serverseitiger Authentifizierung frei; eine Herkunftsangabe allein genügt nicht. Upload, Queue, Analyse, Folgechat und Status verwenden dieselbe Vorgabe. Öffentliche Richtpreis-Anfragen senden den serverseitig berechneten Preis ausschließlich an Hans, niemals an den Browser oder automatisch an Interessenten. Die öffentliche Dienstadresse steht im erzeugten Modul; die Zugänge bleiben ausschließlich im Dienst.

`docs/assets/auslegung-embed.js` übernimmt Höhenänderungen nur von der eingebetteten Seite derselben Herkunft. Die vorhandenen Hauptseiteninhalte und Sprachpfade bleiben erhalten. GitHub Pages veröffentlicht `main:/docs` auf `jernyao.de`.

Die öffentliche Zeichnungsanfrage verwendet `zh-Hant` und lokale, sprachabhängige Katalog-PDFs. Diese Anpassungen liegen im internen Exportgenerator (`quelle/integration_locale.py` und `quelle/integration-zh-hant.json`), damit ein neuer Export sie erhält. Die Sprach- und Linkwechsel sowie der frühe Sprachstart werden hier mit `node --test test/*.test.cjs` geprüft.
