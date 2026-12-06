const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const docs = path.join(__dirname, '../docs');
const languages = {de:'de', en:'en', it:'it', sl:'sl', zh:'zh-Hant'};
const prefix = lang => lang === 'de' ? '/' : `/${lang}/`;
const groups = {
  bolzenpressen: {query:'JBF', count:123, values:['2–6','3–46 mm','515 mm','880 t','350 min⁻¹']},
  formteilpressen: {query:'JBP', count:96, values:['3–8','7–45 mm','450 mm','930 t','405 mm']},
  mutternpressen: {query:'JNF', count:144, values:['5–6','8–50 mm','M5–M33','1100 t','450 min⁻¹']},
};
const read = relative => fs.readFileSync(path.join(docs,relative), 'utf8');
const pages = [];

for (const [lang, htmlLang] of Object.entries(languages)) {
  for (const [slug, group] of Object.entries(groups)) {
    const relative = `${prefix(lang).slice(1)}${slug}/index.html`;
    const html = read(relative);
    pages.push({relative,html,lang,slug});
    test(`${relative}: local language, technical range and correct configurator group`, () => {
      assert(html.includes(`<html lang="${htmlLang}">`));
      assert.equal((html.match(/<h1\b/g)||[]).length, 1);
      assert(html.includes('id="series"'), 'structured-data target must exist');
      assert(html.includes(`href="/konfigurator/?lang=${lang}&amp;series=${group.query}"`));
      assert(html.includes(`<dd>${group.count}</dd>`));
      for (const value of group.values) assert(html.includes(`<dd>${value}</dd>`), value);
      assert.equal((html.match(/rel="canonical"/g)||[]).length, 1);
      assert(html.includes(`rel="canonical" href="https://jernyao.de${prefix(lang)}${slug}/"`));
      for (const [otherLang, hreflang] of Object.entries(languages))
        assert(html.includes(`rel="alternate" hreflang="${hreflang}" href="https://jernyao.de${prefix(otherLang)}${slug}/"`));
      assert(html.includes(`hreflang="x-default" href="https://jernyao.de/en/${slug}/"`));
      assert(html.includes(`href="${prefix(lang)}katalog/"`));
      assert(html.includes(`href="${prefix(lang)}#impressum"`));
      assert(html.includes(`href="${prefix(lang)}#datenschutz"`));
      assert(!/€|\bEUR\b|\bUSD\b|"(?:price|preis|price_rank)"\s*:/i.test(html), 'no public monetary amounts or financial fields');
      assert(!/<script\b/.test(html), 'guides need no embedded technical or financial dataset');
    });
  }
}

test('all guide links and their local fragment targets exist', () => {
  for (const {relative, html} of pages) {
    const pageUrl = new URL(relative.replace(/index\.html$/, ''), 'https://jernyao.de/');
    for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const target = new URL(match[1].replace(/&amp;/g, '&'), pageUrl);
      if (target.origin !== 'https://jernyao.de') continue;
      const file = path.join(docs, decodeURIComponent(target.pathname), target.pathname.endsWith('/') ? 'index.html' : '');
      assert(fs.existsSync(file), `${relative} → ${target.pathname}`);
      if (target.hash && path.extname(file) === '.html') {
        const content = fs.readFileSync(file, 'utf8');
        assert(content.includes(`id="${target.hash.slice(1)}"`) || content.includes(`id='${target.hash.slice(1)}'`), `${relative} → ${target.pathname}${target.hash}`);
      }
    }
  }
});

test('family groups cover all 363 public models without inventing a JNL model group', () => {
  const machines = JSON.parse(read('konfigurator/index.html').match(/<script id="daten" type="application\/json">(.*?)<\/script>/s)[1]);
  assert.equal(machines.filter(m => m.f === 'JBF').length, 123);
  assert.equal(machines.filter(m => ['JBP','JNP','JPF'].includes(m.f)).length, 96);
  assert.equal(machines.filter(m => ['JNF','JNFR','JNFP'].includes(m.f)).length, 144);
  assert.equal(machines.length, 363);
  assert(!machines.some(m => m.f === 'JNL'));
  for (const {html, slug} of pages.filter(page => page.slug === 'mutternpressen')) {
    assert(html.includes('JNL'), `${slug}: historic label remains explained`);
    assert(!html.includes('M5–M36'), 'nut range must not inherit the JBF range');
  }
});

test('parts guide distinguishes long knockout from rotational-transfer limit in every language', () => {
  for (const {html} of pages.filter(page => page.slug === 'formteilpressen')) {
    assert(html.includes('JBP-36B6SXL'));
    assert(html.includes('405 mm') || html.includes('405 毫米'));
    assert(html.includes('180 mm') || html.includes('180 毫米'));
  }
});
