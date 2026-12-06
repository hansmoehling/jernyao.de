# Machine-family guides

Run `python website/series_pages.py` to regenerate the fifteen public guides. The generator reads `website/series-content.json` and the public technical dataset embedded as `#daten` in `docs/konfigurator/index.html`. It writes only the three guide directories under the five language roots. The design is in `docs/assets/series.css`.

## Numerical scope

Reviewed on 6 December 2026 against the public 363-model dataset and `catalogue/tables-2023-04.json`:

| Group | Included dataset families | Models | Stations | Cut-off diameter | Additional limits |
| --- | --- | ---: | --- | --- | --- |
| Bolt formers | JBF | 123 | 2–6 | 3–46 mm | M3–M36; cut-off length 515 mm; force 880 t; speed 350 min⁻¹ |
| Parts formers | JBP, JNP, JPF | 96 | 3–8 | 7–45 mm | cut-off length 450 mm; force 930 t; die knockout 405 mm |
| Nut formers | JNF, JNFR, JNFP | 144 | 5–6 | 8–50 mm | M5–M33; force 1,100 t; speed 450 min⁻¹ |

These are group extrema, not simultaneous capabilities of one machine. Generated metric cards use the current technical data rather than fixed copies of these values. The editorial copy must be reviewed when that dataset changes.

JNL remains in the displayed family line to match older factory overviews and the homepage. There is no separate JNL model in the current dataset: the nut group comprises JNF (56), JNFR (37) and JNFP (51); long-stroke versions include SL and SXL suffixes. No model is excluded by this grouping.

The 2023/04 specification tables contain 357 distinct models. The public configurator contains six additional nut variants. Therefore the guide counts describe the configurator, not the number of models in the original PDF.

## Technical sources and limits

- [Original specification catalogue, 2023/04](https://www.osyltd.co.jp/library/5bfe4addea3cd58b678d9c01/65376d675a8a981b6e502c2f.pdf), also hosted at `/downloads/jern-yao-specifications-2023-04-en-zh.pdf`. The reviewed transcription is `catalogue/tables-2023-04.json`; provenance and page mapping are recorded in `catalogue/manifest.json`.
- JBF-55B4S / JBF-55B5S: maximum cut-off length 515 mm in the public dataset and specification tables.
- JBP-36B6SXL: die knockout 405 mm, 180 mm with rotational transfer; original PDF page 15, printed page 30, table DSC05-0526-2017. The guides explicitly distinguish the two limits.
- JNF-50B5S and JNFR-50B5S: nominal size M33, not M36; original PDF pages 7 and 9 (printed pages 14 and 18). The JNFR-50B5S has 1,100 t forming force; the 450 min⁻¹ speed belongs to smaller models.
- [Manufacturer company profile](https://www.jernyao.com/en/2-1503/a/Company-Profile.html): quick tool changes, tools set outside the machine, motorized adjustment possibilities and manufacturer representative information.
- Original Jern Yao image/technology brochure, printed pages 7–8 and 11–12: S-CAM cut-off driven by the crankshaft; servo/linear feeding, adjustment aids, preset tool blocks and opening transfer housing. These items are configuration-dependent and are not represented as universal standard equipment. Current model numbers and numeric ranges come from the newer specification dataset, not the older image brochure.
- JBF-13B4SE energy/CO₂ example and project-specific European press-force monitoring preparation follow the reviewed factory-film transcript already published in the five local subtitle files under `docs/assets/untertitel/`. The SE statement is explicitly an example, not a feature attributed to every model.
- [Marposs / Brankamp multi-station and bolt-maker monitoring](https://www.marposs.com/eng/application/monitoring-solutions-for-multistations-and-boltmaker) and [Schwer + Kopka cold-forming monitoring](https://www.schwer-kopka.de/en/products/process-monitoring/applications/160-cold-forming.html) establish the monitoring application, not factory certification of every Jern Yao model.
- [HERO customer service](https://hero-industrieservice.de/kundenservice/) plus the representative's supplied scope: project support in Germany, Austria and Switzerland. The pages present this as additional support available for the project, not as the machine manufacturer or an unconditional service guarantee.

No prices, estimated prices or commercial source documents are exported into these guides. The CTA keeps both the selected language and the intended machine-family group. The public configurator defines the group mapping.

Run `node --test test/series-pages.test.cjs` to check language/canonical links, local targets, technical extrema, complete family grouping and public price-free output.
