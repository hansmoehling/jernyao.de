"""Read the generated PDF cells back and check local download destinations."""
from pathlib import Path
import json, re, hashlib
import pdfplumber
import build as b

tables,_=b.load()
manifest=json.loads((b.HERE/'manifest.json').read_text(encoding='utf-8'))
assert len(tables)==28
assert sum(len(t['models']) for t in tables)==357
assert [t['printedPage'] for t in tables]==list(range(3,31))
assert hashlib.sha256((b.OUT/'jern-yao-specifications-2023-04-en-zh.pdf').read_bytes()).hexdigest()==manifest['sourceSha256']
reports=[]
for lang,name in [('de','jern-yao-spezifikationen-2023-04-de.pdf'),('it','jern-yao-specifiche-tecniche-2023-04-it.pdf')]:
    count=0
    with pdfplumber.open(b.OUT/name) as pdf:
        assert len(pdf.pages)==manifest['pages']
        for i,page in enumerate(pdf.pages):
            for ch in page.chars:
                assert 0<=ch['x0']<ch['x1']<=page.width+.2,(name,i+1,'horizontal overflow',ch['text'])
                assert 0<=ch['top']<=ch['bottom']<=page.height+.2,(name,i+1,'vertical overflow',ch['text'])
                assert ch['text'] not in ('\ufffd','\u25a0'),(name,i+1,'invalid glyph')
        for ti,t in enumerate(tables):
            for ci,indices in enumerate(b.chunks(len(t['models']))):
                page_number=manifest['pagePlan'][str(ti)][ci]
                page=pdf.pages[page_number-1]
                labelw,unitw=188,35
                cellw=(b.W-2*b.M-labelw-unitw)/len(indices)
                y=b.H-145
                heights=[]
                for row in t['rows']:
                    lines=max([len(b.pretty(row['values'][i]).split('\n')) for i in indices]+[1])
                    if b.pdfmetrics.stringWidth(b.rowlabel(row,lang),'Body',9.4)>labelw-15:
                        lines=max(lines,2)
                    heights.append(max(17,11*lines+5))
                scale=min(1,(y-81)/sum(heights))
                for row,height in zip(t['rows'],heights):
                    height*=scale
                    for j,idx in enumerate(indices):
                        x=b.M+labelw+unitw+cellw*j
                        actual=page.crop((x,b.H-y,x+cellw,b.H-y+height)).extract_text() or ''
                        actual=re.sub(r'\s+','',actual)
                        expected=re.sub(r'\s+','',b.pretty(row['values'][idx]))
                        assert actual==expected,(name,page_number,t['models'][idx],row['key'],expected,actual)
                        count+=1
                    y-=height
    assert count==5835
    reports.append({'language':lang,'pages':manifest['pages'],'cells':count,'sha256':hashlib.sha256((b.OUT/name).read_bytes()).hexdigest()})

from html.parser import HTMLParser
class Links(HTMLParser):
    def __init__(self): super().__init__(); self.links=[]
    def handle_starttag(self,tag,attrs):
        if tag=='a':
            href=dict(attrs).get('href','')
            if href.startswith('/downloads/'): self.links.append(href)

catalogue_links={
    '/downloads/jern-yao-spezifikationen-2023-04-de.pdf',
    '/downloads/jern-yao-specifiche-tecniche-2023-04-it.pdf',
    '/downloads/jern-yao-specifications-2023-04-en-zh.pdf',
}
brochure_links={f'/downloads/jern-yao-imagebroschuere-2026-{lang}.pdf' for lang in ('de','en','it','sl')}
for lang in ('de','en','it','sl','zh'):
    path=b.ROOT/'docs'/('' if lang=='de' else lang)/'index.html'
    parser=Links(); parser.feed(path.read_text(encoding='utf-8'))
    assert set(parser.links)==catalogue_links|brochure_links,(lang,parser.links)
    for link in parser.links: assert (b.ROOT/'docs'/link.lstrip('/')).is_file(),link
    assert '/assets/catalogue.css' in path.read_text(encoding='utf-8')
print(json.dumps({'status':'OK','pdfs':reports,'localDownloadLinks':35,'sourceTables':28,'sourceModels':357},ensure_ascii=False,indent=2))
