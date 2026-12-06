# Spezifikationskatalog 2023/04

Deutsche und italienische Lesefassung der technischen Tabellen aus Jern Yao **2023.04 V001**, öffentlich bereitgestellt durch [OSY Japan](https://www.osyltd.co.jp/library/5bfe4addea3cd58b678d9c01/65376d675a8a981b6e502c2f.pdf).

Die strukturierte Abschrift enthält alle **28 Tabellen, 357 Modelle und 5.835 Datenzellen** der gedruckten Seiten 3 bis 30. Geteilte Quellzellen sind für jedes betreffende Modell wiederholt. Unbenannte Reserve-Spalten sind weggelassen; leere Datenzellen, Striche, Motorvarianten, Transferkennzeichen und Klammerwerte bleiben erhalten. Die Tabellenrevisionen werden einzeln mitgeführt. Die sechs älteren 45er-Modelle der Website stehen nicht in dieser Katalogausgabe und wurden nicht hinzugefügt.

`tables-2023-04.json` enthält nur öffentliche Katalogangaben. Diese Lesefassung verändert den Datenbestand oder die Auswahlregeln des Maschinenkonfigurators nicht.

## Erstellen

Python mit `reportlab` und `pdfplumber` installieren. Der Satz verwendet die lokal vorhandenen Schriften Calibri und Georgia sowie Microsoft YaHei (`msyh.ttc`) für die chinesische Sprachangabe im Kolophon. Standardmäßig wird `C:/Windows/Fonts` gelesen; mit `JY_CATALOGUE_FONT_DIR` kann ein anderer lizenzierter Schriftordner angegeben werden. Die Schriftdateien sind nicht Bestandteil dieses Repositorys.

```text
python catalogue/build.py
python catalogue/validate.py
```

Die drei bereitgestellten PDFs liegen unter `docs/downloads/`; das Original wird unverändert aufbewahrt. Deutsch und Italienisch werden aus derselben Tabelle erzeugt. Breite Tabellen sind auf mehrere A4-Querformatseiten verteilt. Seitenplan und Original-Prüfsumme stehen in `manifest.json`.

Das Titelblatt unterscheidet die **357 Tabellenmodelle** von den derzeit **363 Modellen im Online-Konfigurator**. Die Online-Anzahl wird beim Erstellen aus dem eingebetteten Modelldatensatz in `docs/konfigurator/index.html` gelesen. Die sechs zusätzlichen Modelle werden nicht in die historischen Tabellen hineingeschrieben.

Seite 66 nennt Hans Möhling als zentralen Ansprechpartner und kennzeichnet die Exklusivvertretung für Deutschland, Österreich und die Schweiz. Die italienische Ausgabe verlinkt auf `/it/`. Der Hersteller mit Sitz in Taiwan steht ausdrücklich in einem eigenen Abschnitt; die historischen Verkaufsadressen und der Shanghai-Kontakt stehen weiterhin im unveränderten Originalkatalog. Redaktioneller Stand der Lesefassungen: **06.12.2026**.

Herstelleridentität: **Jern Yao Enterprises Co., Ltd. / 正曜企業股份有限公司**, Unified Business No. **22965105**, Chairman **蔡念祖** (vom Hersteller als **Alec Tsai** bezeichnet). Quellen: [taiwanisches Unternehmensregister](https://findbiz.nat.gov.tw/fts/company/22965105), [Herstellerprofil](https://www.jernyao.com/en/2-1503/a/Company-Profile.html) und [Herstellerkontakt](https://www.jernyao.com/en/contact.html). Das amtliche Eintragungsdatum und das in der Herstellerchronik genannte Jahr 1993 sind unterschiedliche Angaben.

## Imagebroschüren 2026

Die vier bereitgestellten Imagebroschüren (DE, EN, IT und SL) sind separate Bildbroschüren mit jeweils zehn PDF-Doppelseiten einschließlich Umschlag und Inhaltsübersicht. Sie sind nicht die Quelle der 357 technischen Tabellenmodelle. Bei der Veröffentlichung am 06.12.2026 wurden die Modellzahlen (357 im Tabellenkatalog, 363 online), die Gesamtgrenzen JBF 350 Stück/min und Muttern M5–M33 sowie die DACH-Exklusivität abgeglichen. Nicht belegte Aussagen zu Fremdguss oder vollständig ausgeschlossener Fremdvergabe wurden durch die belegte Eigenbearbeitung von Kernkomponenten ersetzt. Die Maschinenabbildungen bleiben unverändert.

Für die Abnahme wurden alle PDF-Seiten gerendert und visuell geprüft. Zahlen und Tabellenzuordnung wurden zusätzlich unabhängig gegen das Original und gegen den PDF-Text geprüft. Bei späteren Änderungen sind Zahlenabgleich und Sichtprüfung erneut erforderlich.
