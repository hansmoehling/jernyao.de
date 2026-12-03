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

Für die Abnahme wurden alle PDF-Seiten gerendert und visuell geprüft. Zahlen und Tabellenzuordnung wurden zusätzlich unabhängig gegen das Original und gegen den PDF-Text geprüft. Bei späteren Änderungen sind Zahlenabgleich und Sichtprüfung erneut erforderlich.
