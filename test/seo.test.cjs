const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../docs');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const home = read('index.html');
const redirect = home.match(/<script>(\(function\(\).*?navigator\.userAgent.*?)<\/script>/s)[1];

function navigate({ua='Mozilla/5.0', lang='en-US', saved='', query='', storageError=false}={}) {
  let destination = null;
  vm.runInNewContext(redirect, {
    URL, navigator: {userAgent:ua, language:lang},
    location: {href:'https://jernyao.de/'+query, replace(value){destination=value;}},
    localStorage: {getItem(){if(storageError)throw Error('Storage unavailable');return saved;},setItem(){if(storageError)throw Error('Storage unavailable');}},
  });
  return destination;
}

test('canonical German homepage does not guess visitor language', () => {
  for(const lang of ['en-US','it-IT','sl-SI','zh-CN','de-DE','fr-FR'])assert.equal(navigate({lang}), null);
  assert.equal(navigate({storageError:true}), null);
});
test('explicit language choices retain query and anchor', () => {
  assert.equal(navigate({query:'?lang=it#technik'}), '/it/?lang=it#technik');
  assert.equal(navigate({saved:'sl',query:'#programm'}), '/sl/#programm');
  assert.equal(navigate({saved:'en',query:'?lang=de'}), null);
  assert.equal(navigate({query:'?lang=fr'}), null);
});
test('search and sharing crawlers never follow preference redirects', () => {
  for(const ua of ['Googlebot','bingbot','LinkedInBot','facebookexternalhit','WhatsApp','Twitterbot','Slackbot','Discordbot','Applebot','Preview'])
    assert.equal(navigate({ua,saved:'it',query:'?lang=sl#technik'}), null, ua);
});
test('every language has one self canonical and a complete social card', () => {
  for(const directory of ['', 'it/', 'sl/', 'en/', 'zh/']){
    const text=read(directory+'index.html');
    assert.equal((text.match(/rel="canonical"/g)||[]).length,1);
    assert(text.includes('<link rel="canonical" href="https://jernyao.de/'+directory+'">'));
    assert(text.includes('hreflang="x-default" href="https://jernyao.de/en/"'));
    for(const property of ['type','url','title','description','image','image:width','image:height','image:alt','locale'])
      assert.equal((text.match(new RegExp('property="og:'+property+'"','g'))||[]).length,1, directory+property);
    assert(text.includes('https://jernyao.de/assets/og-jernyao-dach.jpg'));
  }
});
test('public configurator is indexable and embedded enquiry stays excluded', () => {
  const config=read('konfigurator/index.html');
  assert(!/<meta name="robots"[^>]*noindex/.test(config));
  assert(config.includes('<link rel="canonical" href="https://jernyao.de/konfigurator/">'));
  assert(read('auslegung/index.html').includes('<meta name="robots" content="noindex, nofollow">'));
});
test('sitemap lists existing public pages and catalogues without embedded duplicates', () => {
  const sitemap=read('sitemap.xml');
  const locations=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  assert.equal(new Set(locations).size,locations.length);
  for(const directory of ['', 'it/', 'sl/', 'en/', 'zh/'])
    assert(locations.includes('https://jernyao.de/'+directory+'katalog/'));
  for(const directory of ['', 'it/', 'sl/', 'en/', 'zh/'])
    for(const family of ['bolzenpressen','formteilpressen','mutternpressen'])
      assert(locations.includes('https://jernyao.de/'+directory+family+'/'));
  for(const language of ['de','en','it','sl'])
    assert(locations.includes('https://jernyao.de/downloads/jern-yao-imagebroschuere-2026-'+language+'.pdf'));
  for(const location of locations){const relative=location.replace('https://jernyao.de/','');assert(fs.existsSync(path.join(root,relative.endsWith('/')||!relative?relative+'index.html':relative)),location);}
  assert(!locations.some(url=>url.includes('auslegung')));
  assert(read('robots.txt').includes('Sitemap: https://jernyao.de/sitemap.xml'));
});
