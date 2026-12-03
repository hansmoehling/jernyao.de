const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const editions = [
  {directory:'', id:'1RtE0uUmchzWKHK3lwAHC_CKC16ZPF6BO', label:'Deutsch', duration:'5:08 Min.'},
  {directory:'it/', id:'1BNUNc20JizBZaWdUsXu1yYLbPFC_bexC', label:'Italiano', duration:'5:08 min'},
  {directory:'sl/', id:'1d2ctG4B7rPG_hxA3Xx1ONUE8dYVYXP52', label:'Slovenščina', duration:'5:08 min'},
  {directory:'en/', id:'1EkCwXSt7tBvObRVH5O7ZKD42sbGYlae0', label:'English', duration:'5:08 min'},
  {directory:'zh/', id:'1wm6wA7wEszgzzkPWtV7bnldjqMDshIP5', label:'繁體中文', duration:'5 分 08 秒'},
];
const read = edition => fs.readFileSync(path.join(__dirname, '../docs', edition.directory, 'index.html'), 'utf8');
const film = text => text.match(/<aside\b[^>]*class="factory-film"[^>]*>.*?<\/aside>/s)?.[0];

test('homepage styles change their cache key whenever the stylesheet changes', () => {
  const css = fs.readFileSync(path.join(__dirname, '../docs/assets/marketing.css'), 'utf8').replace(/\r\n/g, '\n');
  const version = createHash('sha256').update(css).digest('hex').slice(0, 12);
  for (const edition of editions) {
    assert(read(edition).includes(`href="/assets/marketing.css?v=${version}"`),
      `${edition.label}: returning visitors must receive the current film styles`);
  }
});

test('play icons remain bounded when the external stylesheet is unavailable', () => {
  for (const edition of editions) {
    const icon = film(read(edition))?.match(/<svg\b[^>]*>/)?.[0];
    assert(icon?.includes('width="12"') && icon.includes('height="14"'),
      `${edition.label}: the SVG needs intrinsic dimensions independent of CSS`);
  }
});

for (const edition of editions) {
  test(`${edition.label} homepage offers its own film in the technology section`, () => {
    const text = read(edition);
    const technology = text.match(/<section id="technik">.*?<\/section>/s)?.[0];
    assert(technology, 'technology section remains available');
    const block = film(technology);
    assert(block, 'film invitation belongs below the technical content');
    assert.equal((text.match(/class="factory-film"/g) || []).length, 1, 'one film invitation per page');
    const links = [...block.matchAll(/<a\b([^>]*)href="([^"]+)"([^>]*)>/g)];
    assert.equal(links.length, 1, 'one clear film destination');
    assert.equal(links[0][2], `https://drive.google.com/file/d/${edition.id}/view`);
    const attributes = links[0][1] + links[0][3];
    assert(attributes.includes('target="_blank"'));
    assert(attributes.includes('rel="noopener noreferrer"'));
    assert(attributes.includes('aria-describedby="factory-film-note"'));
    const note = block.match(/<p[^>]*id="factory-film-note"[^>]*>(.*?)<\/p>/s)?.[1];
    assert(note?.includes('Google Drive'), 'destination is visible before clicking');
    assert(note?.includes(edition.label), 'film language is explicitly identified');
    assert(note?.includes(edition.duration), 'verified running time is visible');
    for (const other of editions.filter(x => x !== edition)) {
      assert(!block.includes(other.id), 'never links another language edition');
    }
  });
}

test('film invitations neither preload third-party media nor reintroduce embedded videos', () => {
  for (const edition of editions) {
    const text = read(edition), block = film(text);
    assert(block, 'film invitation must exist before testing its media behaviour');
    assert(!/<(?:iframe|embed|object|video|audio|source|track|img)\b|\bautoplay\b/i.test(block));
    assert(!/youtube\.com|youtu\.be|class="fig-strip"/i.test(text));
    for (const resource of text.matchAll(/<(?:iframe|script|img|video|audio|source|track|embed|object|link)\b[^>]*>/gi)) {
      assert(!/https?:\/\/[^"\s>]*(?:google\.com|googleapis\.com|googleusercontent\.com)/i.test(resource[0]), resource[0]);
    }
    assert(!/\b(?:fetch|XMLHttpRequest)\b[^;]*drive\.google\.com/i.test(text));
  }
});

test('film copy stays concise and does not repeat unverified catalogue claims', () => {
  for (const edition of editions) {
    const block = film(read(edition));
    assert(block);
    assert(!/45\s*(?:CNC|cent|台)|12[.,]560|357|200|100\s*%|Fremdguss|SKD|TÜV|萊因/i.test(block));
    assert(block.includes('aria-labelledby="factory-film-title"'));
    assert(/<h3 id="factory-film-title">[^<]+<\/h3>/.test(block));
  }
});
