const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {spawnSync} = require('node:child_process');
const root = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'website/technical-offer-additions.json'), 'utf8'));
const languages = {de:'de', en:'en', it:'it', sl:'sl', zh:'zh-Hant'};
const pages = [];

test('dated technical article evidence is complete, scoped and free of private commercial data', () => {
  assert.equal(Object.keys(data.articles).length, 7);
  assert.deepEqual(data.models, ['JBP-24B6S', 'JBP-30B6S', 'JBP-36B6S']);
  assert.deepEqual(data.articles['kurze-abschnitte'].pages, [1,2,3]);
  assert.deepEqual(data.articles['transfer-180-grad'].pages, [1]);
  const raw = JSON.stringify(data);
  assert(!/\bEUR\b|€|\bpayment\b|\bFOB\b|C:\\\\|priceVerification|customerAddress|customerName|buyerAddress|quotationNumber|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(raw));
  assert.equal(data.date, '2026-12-10', 'internal evidence date remains traceable');
  const visibleSourceAndScope = JSON.stringify([data.source, data.scope]);
  assert(!/Angebot|offer dated|Technical offer|Offerta tecnica|nell.offerta|ponudb|報價|2026|10\.12\./i.test(visibleSourceAndScope), 'readers see technical manufacturer documentation, not quotation context');
});

for (const [slug, article] of Object.entries(data.articles)) {
  for (const [lang, htmlLang] of Object.entries(languages)) {
    const relative = `${lang === 'de' ? '' : lang + '/'}technik/${slug}/index.html`;
    const html = fs.readFileSync(path.join(root, 'docs', relative), 'utf8');
    pages.push({relative, html});
    test(`${relative}: local addition, exact offer scope and working source reference`, () => {
      assert(html.includes(`<html lang="${htmlLang}">`));
      assert.equal((html.match(/<section class="article-section" data-technical-offer="2026-12-10">/g)||[]).length, 1);
      assert(article[lang].heading.length > 10);
      assert(html.includes(article[lang].heading));
      const section = html.match(/<section class="article-section" data-technical-offer="2026-12-10">(.*?)<\/section>/s)[1];
      assert(!/Angebot vom|Angebotsumfang|angebotenen JBP-Ausführung|offered JBP configuration|offered configurations|configurazione JBP offerta|ponujeni izvedbi|報價/.test(section));
      for (const model of data.models) assert(section.includes(model));
      const refs = [...section.matchAll(/href="#(source-\d+)"/g)];
      assert.equal(refs.length, article[lang].paragraphs.length + 1);
      assert.equal(new Set(refs.map(m => m[1])).size, 1);
      for (const [,id] of refs) {
        assert.equal((html.match(new RegExp(`id="${id}"`, 'g'))||[]).length, 1);
        assert(html.includes(`id="${id}" data-technical-offer="2026-12-10"`));
      }
      assert(!/href="(?:file:|C:|.*20261210143550918)/.test(html));
      assert.equal((html.match(/<h1\b/g)||[]).length, 1);
    });
  }
}

test('article enrichment restores additions after a rebuild and is idempotent', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jy-offer-articles-'));
  for (const {relative,html} of pages) {
    const file = path.join(tmp, relative);
    fs.mkdirSync(path.dirname(file), {recursive:true});
    const baseline = html.replace(/<section class="article-section" data-technical-offer="2026-12-10">.*?<\/section>\r?\n?/s, '')
      .replace(/(?:\r?\n)?<li id="source-\d+" data-technical-offer="2026-12-10">.*?<\/li>/s, '');
    fs.writeFileSync(file, baseline);
  }
  for (let run = 0; run < 2; run++) {
    const result = spawnSync('python', ['-X','utf8',path.join(root,'website/technical_offer_additions.py'),'--docs',tmp], {encoding:'utf8'});
    assert.equal(result.status, 0, result.stderr);
    for (const {relative,html} of pages) assert.equal(fs.readFileSync(path.join(tmp,relative),'utf8'), html, relative);
  }
  // Only test-created files are removed; the production checkout is untouched.
  for (const {relative} of pages) fs.unlinkSync(path.join(tmp,relative));
});
