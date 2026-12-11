# jernyao.de
Jern Yao by Hans Moehlng

## Auslegung und Experten-Konfigurator

Die fünf Hauptseiten binden `/auslegung/?lang=de&embedded=1` direkt ein und verlinken `/konfigurator/?lang=de`. Entsprechend gelten `en`, `it`, `sl` und `zh`. Beide Module liefern technische Maschinenfunde ohne Maschinenpreise. Der bestehende separate Auftritt auf `jern-yao.de` behält seine Preise.

Die Module werden aus dem gemeinsamen Rechenkern und der Oberfläche im internen Repository `hansmoehling/jern-yao.de` erzeugt. Dort zuerst `python quelle/bauen.py`, danach `python quelle/integration_bauen.py <dieser Checkout>/docs` ausführen. Der Export übernimmt ausschließlich freigegebene technische Katalogfelder und einen ganzzahligen `price_rank`; Geldbeträge, Spannen und interne Wirtschaftlichkeitsformeln werden entfernt. Beide Konfiguratoren sortieren technisch zulässige Treffer nach diesem Rang. Der interne Preisansatz kann dokumentiert oder ausdrücklich abgeleitet sein; fehlt ein Ansatz vollständig, steht das Modell am Ende. Keine Schlüssel oder privaten Wissensdateien gehören in dieses Repository.

Die Maschinen-Direktwahl nimmt auch frei formulierte Wünsche entgegen. Der Analyse-Endpunkt `/machine-search` übersetzt den Text in bearbeitbare technische Filter; die vorhandene Katalogprüfung erzeugt anschließend die Treffer. Unklare oder nicht abbildbare Wünsche bleiben sichtbar. Die optionale Diktierfunktion nutzt die Spracherkennung des Browsers nach bewusstem Start; alternativ funktioniert die Diktierfunktion des Betriebssystems im Textfeld. Die KI-Analyse startet erst mit dem Suchknopf. Die fünf Sprachfassungen und beide Auslieferungen stammen aus derselben Oberfläche.

Der Cloudflare-Dienst gibt Preise ausschließlich nach geprüfter serverseitiger Authentifizierung frei; eine Herkunftsangabe allein genügt nicht. Upload, Queue, Analyse, Folgechat und Status verwenden dieselbe Vorgabe. Öffentliche Richtpreis-Anfragen senden den serverseitig berechneten Preis ausschließlich an Hans, niemals an den Browser oder automatisch an Interessenten. Die öffentliche Dienstadresse steht im erzeugten Modul; die Zugänge bleiben ausschließlich im Dienst.

`docs/assets/auslegung-embed.js` übernimmt Höhenänderungen nur von der eingebetteten Seite derselben Herkunft. Die vorhandenen Hauptseiteninhalte und Sprachpfade bleiben erhalten. GitHub Pages veröffentlicht `main:/docs` auf `jernyao.de`.

Die öffentliche Zeichnungsanfrage verwendet `zh-Hant` und lokale, sprachabhängige Katalog-PDFs. Diese Anpassungen liegen im internen Exportgenerator (`quelle/integration_locale.py` und `quelle/integration-zh-hant.json`), damit ein neuer Export sie erhält. Die Sprach- und Linkwechsel sowie der frühe Sprachstart werden hier mit `node --test test/*.test.cjs` geprüft.

## Technische Fachartikel

Die modellbezogenen Ergänzungen aus technischen Herstellerunterlagen liegen ohne kaufmännische Angaben in `website/technical-offer-additions.json`. Das interne Datum erhält die genaue Belegzuordnung; sichtbar werden Hersteller, technische Ausführung und Seitenangaben referenziert. `python -X utf8 website/technical_offer_additions.py` ergänzt sieben bestehende Themen in allen fünf Sprachen. Der Schritt läuft auch bei `website/enrich.py`, einschließlich `--modules-only`, und muss nach einem externen Neubau der Fachartikel erneut ausgeführt werden. Er ist idempotent; vertrauliche Originalbelege, Kundenangaben und Preise gehören nicht in dieses Repository. Die drei zusätzlich beschlossenen Beitragsthemen bleiben bis zur gesonderten Artikelproduktion in der Redaktionsplanung auf Google Drive.

## Öffentliche Inhalte und Impressum

`python -X utf8 website/enrich.py` aktualisiert die statischen Impressen, die gemeinsame Sprach-/Ankerbehandlung, strukturierte Suchmaschinendaten, Broschürenlinks und Sitemap. `website/legal.json` enthält die fünf geprüften Sprachfassungen. Der Websitebetreiber ist Hans Möhling, c/o Burja d.o.o., Slovenceva Ulica 15, 1000 Ljubljana, Slowenien (vom Betreiber am 06.12.2026 bestätigt). Hersteller und Websitebetreiber sind getrennt ausgewiesen. Diese Daten werden nicht als Garantie für eine bestimmte Suchmaschinenanzeige verstanden.

Der interne Modulexport ruft `website/enrich.py --modules-only` auf, wenn dieser öffentliche Checkout das Ziel ist. Damit bleiben Betreiberangaben und strukturierte Daten auch nach einem neuen Export erhalten. `node --test test/*.test.cjs` prüft unter anderem die Sprachwechsel, Deep Links, Preisfreiheit, Downloadziele und das automatische Öffnen der Rechtsinformationen.

Herstellerdaten: [taiwanesisches Unternehmensregister, 22965105](https://findbiz.nat.gov.tw/fts/company/22965105), [Herstellerprofil](https://www.jernyao.com/en/2-1503/a/Company-Profile.html) und [Werksanschrift](https://www.jernyao.com/en/contact.html). Das Registerdatum der juristischen Gesellschaft und die Markengeschichte ab 1993 werden nicht gleichgesetzt. Auftrags-MDs und private Prüfberichte gehören ausschließlich in die Projektablage, nicht in dieses Repository.
