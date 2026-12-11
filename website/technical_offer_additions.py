"""Apply public technical evidence to existing articles in all five languages.

Only technical wording lives here. The original quotation, customer information
and commercial terms remain outside the public repository. This idempotent step
also runs after the normal website enrichment, so rebuilding existing articles
does not lose the reviewed additions.
"""
import argparse
import html
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
LANGUAGES = ('de', 'en', 'it', 'sl', 'zh')
MARKER = 'data-technical-offer="2026-12-10"'


def enrich_articles(docs=None):
    docs = Path(docs or HERE.parent / 'docs')
    data = json.loads((HERE / 'technical-offer-additions.json').read_text(encoding='utf-8'))
    modified = 0
    for slug, article in data['articles'].items():
        assert set(LANGUAGES).issubset(article), slug
        for language in LANGUAGES:
            path = docs / ('' if language == 'de' else language) / 'technik' / slug / 'index.html'
            original = path.read_text(encoding='utf-8')
            text = re.sub(r'<section class="article-section" ' + MARKER + r'>.*?</section>\n?', '', original, flags=re.S)
            text = re.sub(r'\n?<li id="source-\d+" ' + MARKER + r'>.*?</li>', '', text, flags=re.S)
            number = max([int(n) for n in re.findall(r'id="source-(\d+)"', text)] + [0]) + 1
            citation = f'<sup class="source-ref"><a href="#source-{number}">[{number}]</a></sup>'
            item = article[language]
            paragraphs = [data['scope'][language], *item['paragraphs']]
            addition = f'<section class="article-section" {MARKER}><h2>{html.escape(item["heading"])}</h2>'
            addition += ''.join(f'<p>{html.escape(p)} {citation}</p>' for p in paragraphs)
            addition += '</section>\n'
            assert text.count('<aside class="article-action">') == 1, path
            text = text.replace('<aside class="article-action">', addition + '<aside class="article-action">', 1)
            pages = ', '.join(map(str, article['pages']))
            source = html.escape(data['source'][language].replace('{pages}', pages))
            sources = re.search(r'<section class="article-sources">.*?</section>', text, re.S)
            assert sources and sources[0].count('</ol>') == 1, path
            citation_item = f'\n<li id="source-{number}" {MARKER}>{source}</li>'
            text = text[:sources.start()] + sources[0].replace('</ol>', citation_item + '</ol>') + text[sources.end():]
            if text != original:
                path.write_text(text, encoding='utf-8')
                modified += 1
    return modified


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--docs', type=Path)
    args = parser.parse_args()
    print(f'Updated {enrich_articles(args.docs)} articles with dated technical evidence.')
