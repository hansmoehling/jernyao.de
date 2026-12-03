const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../docs');
const editions = [
  {code:'de',lang:'de',prefix:'',locale:'de_DE',pdf:'jern-yao-spezifikationen-2023-04-de.pdf',label:'Deutsch · 66 Seiten'},
  {code:'it',lang:'it',prefix:'it/',locale:'it_IT',pdf:'jern-yao-specifiche-tecniche-2023-04-it.pdf',label:'Italiano · 66 pagine'},
  {code:'sl',lang:'sl',prefix:'sl/',locale:'sl_SI',pdf:'jern-yao-specifications-2023-04-en-zh.pdf',label:'Angleščina / kitajščina'},
  {code:'en',lang:'en',prefix:'en/',locale:'en_GB',pdf:'jern-yao-specifications-2023-04-en-zh.pdf',label:'English / 中文'},
  {code:'zh',lang:'zh-Hant',prefix:'zh/',locale:'zh_TW',pdf:'jern-yao-specifications-2023-04-en-zh.pdf',label:'英文／繁體中文雙語原版 PDF'},
];
const read = e => fs.readFileSync(path.join(root,e.prefix,'katalog/index.html'),'utf8');
const canonical = e => `https://jernyao.de/${e.prefix}katalog/`;

for (const edition of editions) {
  test(`${edition.code} catalogue page keeps its own language, social card and correct PDF`, () => {
    const text=read(edition);
    assert(text.includes(`<html lang="${edition.lang}">`));
    assert.equal((text.match(/rel="canonical"/g)||[]).length,1);
    assert(text.includes(`<link rel="canonical" href="${canonical(edition)}">`));
    assert(text.includes(`<meta property="og:url" content="${canonical(edition)}">`));
    assert(text.includes(`<meta property="og:locale" content="${edition.locale}">`));
    const image=`https://jernyao.de/assets/jern-yao-katalog-vorschau-${edition.code}.jpg`;
    assert(text.includes(`<meta property="og:image" content="${image}">`));
    assert(text.includes(`<meta name="twitter:image" content="${image}">`));
    assert(text.includes('<meta name="twitter:card" content="summary_large_image">'));
    assert(text.includes(`<a class="download" href="/downloads/${edition.pdf}" type="application/pdf">`));
    assert(fs.existsSync(path.join(root,'downloads',edition.pdf)));
    assert(text.includes(edition.label),'PDF language must be accurate and visible');
    const navigation=text.match(/<nav class="languages"[^>]*>(.*?)<\/nav>/s)?.[1];
    assert(navigation);
    assert.equal((navigation.match(/<a\b/g)||[]).length,5);
    assert.equal((navigation.match(/aria-current="page"/g)||[]).length,1);
    assert(navigation.includes(`<a href="/${edition.prefix}katalog/" hreflang="${edition.lang}" lang="${edition.lang}" aria-current="page">`));
    for (const other of editions) {
      assert(text.includes(`<link rel="alternate" hreflang="${other.lang}" href="${canonical(other)}">`));
      assert(navigation.includes(`href="/${other.prefix}katalog/"`));
      assert(fs.existsSync(path.join(root,other.prefix,'katalog/index.html')));
    }
    assert(text.includes('<link rel="alternate" hreflang="x-default" href="https://jernyao.de/en/katalog/">'));
    // The original, dated PDF filenames remain intact; page text and metadata are undated.
    const withoutPdfUrls=text.replace(/href="\/downloads\/[^\"]+\.pdf"/g,'');
    assert(!/2023|Ausgabe|edition\s+20/i.test(withoutPdfUrls));
    assert(!/<script\b|http-equiv=|noindex/i.test(text),'static pages must not redirect visitors or crawlers');
  });
}

test('all catalogue page languages are listed with reciprocal sitemap alternatives', () => {
  const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
  const blocks=[...sitemap.matchAll(/<url>(.*?)<\/url>/gs)].map(m=>m[1]);
  for (const edition of editions) {
    const matches=blocks.filter(block=>block.includes(`<loc>${canonical(edition)}</loc>`));
    assert.equal(matches.length,1);
    for(const other of editions)assert(matches[0].includes(`hreflang="${other.lang}" href="${canonical(other)}"`));
  }
});

test('catalogue preview assets exist at the declared 1200 by 627 dimensions', () => {
  for (const edition of editions) {
    const name=path.join(root,`assets/jern-yao-katalog-vorschau-${edition.code}.jpg`);
    assert(fs.existsSync(name),name);
    const data=fs.readFileSync(name);
    assert.equal(data.readUInt16BE(0),0xffd8,'JPEG signature');
    let dimensions;
    for (let i=2;i<data.length;) {
      assert.equal(data[i],255,'JPEG marker');
      const marker=data[i+1];i+=2;
      if (marker===217||marker===218)break;
      const size=data.readUInt16BE(i);
      if ([192,193,194].includes(marker)) {dimensions=[data.readUInt16BE(i+5),data.readUInt16BE(i+3)];break;}
      i+=size;
    }
    assert.deepEqual(dimensions,[1200,627],edition.code);
  }
});
