"""Build the fifteen public series guides from reviewed copy and technical data.

Run from any directory: python website/series_pages.py
Only writes series guides; homepage links, legal content and sitemap are maintained
separately. Financial fields are neither read into the page model nor exported.
"""
from html import escape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
LANGUAGES = {
    "de": ("de", "Deutsch", "de_DE"),
    "en": ("en", "English", "en_GB"),
    "it": ("it", "Italiano", "it_IT"),
    "sl": ("sl", "Slovenščina", "sl_SI"),
    "zh": ("zh-Hant", "繁體中文", "zh_TW"),
}
SERIES = {
    "bolzenpressen": {"query": "JBF", "families": {"JBF"}, "name": "JBF", "metrics": ["models", "stations", "diameter", "length", "force", "output"]},
    "formteilpressen": {"query": "JBP", "families": {"JBP", "JNP", "JPF"}, "name": "JBP · JNP · JPF", "metrics": ["models", "stations", "diameter", "length", "force", "knockout"]},
    "mutternpressen": {"query": "JNF", "families": {"JNF", "JNFR", "JNFP"}, "name": "JNF · JNL · JNFP · JNFR", "metrics": ["models", "stations", "diameter", "size", "force", "output"]},
}


def prefix(language):
    return "/" if language == "de" else f"/{language}/"


def url(language, slug):
    return f"https://jernyao.de{prefix(language)}{slug}/"


def technical_values(rows):
    def span(field):
        values = [r[field] for r in rows if isinstance(r.get(field), (int, float))]
        return f"{min(values):g}–{max(values):g}"
    sizes = [int(r["sz"][1:]) for r in rows if re.fullmatch(r"M\d+", r.get("sz", ""))]
    return {
        "models": str(len(rows)),
        "stations": span("st"),
        "diameter": span("cd") + " mm",
        "length": f"{max(r['cl'][1] for r in rows if r.get('cl') and r['cl'][1] is not None):g} mm",
        "force": f"{max(r['pw'] for r in rows):g} t",
        "output": f"{max(r['out'] for r in rows):g} min⁻¹",
        "knockout": f"{max(r['ko'] for r in rows):g} mm",
        "size": f"M{min(sizes)}–M{max(sizes)}" if sizes else "",
    }


def build():
    content = json.loads((ROOT / "website/series-content.json").read_text(encoding="utf-8"))
    source = (DOCS / "konfigurator/index.html").read_text(encoding="utf-8")
    machines = json.loads(re.search(r'<script id="daten" type="application/json">(.*?)</script>', source, re.S)[1])
    for language, (html_lang, _, og_locale) in LANGUAGES.items():
        common = content[language]["common"]
        for slug, group in SERIES.items():
            page = content[language][slug]
            values = technical_values([m for m in machines if m["f"] in group["families"]])
            canonical = url(language, slug)
            alternates = "\n".join(f'<link rel="alternate" hreflang="{entry[0]}" href="{url(code, slug)}">' for code, entry in LANGUAGES.items())
            languages = "\n".join(f'<a href="{prefix(code)}{slug}/" lang="{entry[0]}" hreflang="{entry[0]}"' + (' aria-current="page"' if code == language else '') + f'>{entry[1]}</a>' for code, entry in LANGUAGES.items())
            metrics = "\n".join(f'<div><dt>{escape(common["metrics"][key])}</dt><dd>{escape(values[key])}</dd></div>' for key in group["metrics"])
            sections = "\n".join('<section class="guide-section"><h2>' + escape(section["title"]) + '</h2>' + ''.join('<p>' + escape(p) + '</p>' for p in section["paragraphs"]) + '</section>' for section in page["sections"])
            related = "\n".join(f'<a href="{prefix(language)}{other}/">{escape(content[language][other]["short"])}</a>' for other in SERIES if other != slug)
            configurator = f'/konfigurator/?lang={language}&series={group["query"]}'
            html = f'''<!doctype html>
<html lang="{html_lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(page['title'])}</title>
<meta name="description" content="{escape(page['description'], quote=True)}">
<link rel="canonical" href="{canonical}">
{alternates}
<link rel="alternate" hreflang="x-default" href="{url('en', slug)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Jern Yao · Hans Möhling">
<meta property="og:url" content="{canonical}">
<meta property="og:locale" content="{og_locale}">
<meta property="og:title" content="{escape(page['title'], quote=True)}">
<meta property="og:description" content="{escape(page['description'], quote=True)}">
<link rel="stylesheet" href="/assets/fonts.css">
<link rel="stylesheet" href="/assets/series.css?v=20261206">
</head>
<body>
<a class="skip-link" href="#content">{escape(common['skip'])}</a>
<header class="mast">
  <a class="brand" href="{prefix(language)}" aria-label="Jern Yao · {escape(common['home'], quote=True)}"><img src="/assets/logo.png" alt="Jern Yao" width="141" height="38"></a>
  <nav class="languages" aria-label="{escape(common['languages'], quote=True)}">{languages}</nav>
</header>
<main id="content">
  <nav class="breadcrumb" aria-label="{escape(common['navigation'], quote=True)}"><a href="{prefix(language)}#programm">{escape(common['programme'])}</a><span aria-hidden="true"> / </span><span>{escape(page['short'])}</span></nav>
  <section class="intro" id="series" aria-labelledby="page-title">
    <p class="eyebrow">JERN YAO · {group['name']}</p>
    <h1 id="page-title">{escape(page['heading'])}</h1>
    <div class="rule" aria-hidden="true"></div>
    <p class="lede">{escape(page['lede'])}</p>
    <a class="button" href="{escape(configurator, quote=True)}">{escape(page['cta'])}</a>
  </section>
  <section class="technical" aria-labelledby="technical-title">
    <h2 id="technical-title">{escape(common['range'])}</h2>
    <dl class="metrics">{metrics}</dl>
    <p class="note">{escape(common['limits'])}</p>
  </section>
  <div class="guide-columns">{sections}</div>
  <aside class="selection-note"><p>{escape(common['selection'])}</p><a href="{escape(configurator, quote=True)}">{escape(common['configure'])} →</a><a href="{prefix(language)}katalog/">{escape(common['catalogue'])} →</a></aside>
  <nav class="related" aria-label="{escape(common['other'], quote=True)}"><span>{escape(common['other'])}</span>{related}</nav>
</main>
<footer><a href="{prefix(language)}">{escape(common['home'])}</a><a href="{prefix(language)}katalog/">{escape(common['catalogue'])}</a><a href="{prefix(language)}#impressum">{escape(common['legal'])}</a><a href="{prefix(language)}#datenschutz">{escape(common['privacy'])}</a></footer>
</body>
</html>
'''
            destination = DOCS / prefix(language).strip("/") / slug / "index.html"
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_text(html, encoding="utf-8", newline="\n")
    print("15 localized series guides generated from the public technical catalogue.")


if __name__ == "__main__":
    build()
