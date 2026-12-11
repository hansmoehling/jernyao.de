const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'../docs');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const languages=['de','en','it','sl','zh'];
const prefix=lang=>lang==='de'?'':lang+'/';
const graph=text=>JSON.parse(text.match(/<script id="jy-structured-data" type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];

test('editorial pages attribute machine data to Jern Yao without third-party source links',()=>{
  const allowedHosts=new Set(['jernyao.com','www.jernyao.com','jernyao.de','www.jernyao.de','jern-yao.de','www.jern-yao.de']);
  let sourceSections=0;
  const visit=directory=>{
    for(const entry of fs.readdirSync(directory,{withFileTypes:true})){
      const file=path.join(directory,entry.name);
      if(entry.isDirectory()){visit(file);continue;}
      if(!entry.name.endsWith('.html'))continue;
      const relative=path.relative(root,file).replaceAll('\\','/');
      // The generated configurators have their own data/rendering regression checks.
      if(['auslegung/index.html','konfigurator/index.html'].includes(relative))continue;
      const html=fs.readFileSync(file,'utf8');
      assert(!/truformequipment|trueformequipment|osyltd|Vertriebsangabe|Jern-Yao-Vertrieb/i.test(html),relative);
      for(const [section] of html.matchAll(/<section\b[^>]*class="[^"]*\barticle-sources\b[^"]*"[^>]*>[\s\S]*?<\/section>/g)){
        sourceSections++;
        assert(/Jern Yao Enterprises Co\., Ltd\.|正曜企業股份有限公司/.test(section),relative);
        for(const [,href] of section.matchAll(/href="([^"]+)"/g)){
          const target=new URL(href.replaceAll('&amp;','&'),'https://jernyao.de/');
          assert(target.protocol==='https:'&&allowedHosts.has(target.hostname),`${relative}: ${href}`);
        }
      }
    }
  };
  visit(root);
  assert(sourceSections>=45,'the technical articles in all five languages must be covered');
});

test('all homepage notices identify Hans in Ljubljana separately from the Taiwan manufacturer',()=>{
  for(const lang of languages){
    const text=read(prefix(lang)+'index.html');
    const notice=text.match(/<details id="impressum"[^>]*>(.*?)<\/details>/s)[1];
    assert(notice.includes('Hans Möhling'));
    assert(notice.includes('c/o Burja d.o.o.'));
    assert(notice.includes('Slovenceva Ulica 15'));
    assert(notice.includes('1000 Ljubljana'));
    assert(notice.includes('22965105'));
    assert(!notice.includes('sales@jernyao.com'));
    const data=graph(text);
    assert.equal(data.find(n=>n['@type']==='Person').address.addressCountry,'SI');
    assert.equal(data.find(n=>n['@type']==='Organization').address.addressCountry,'TW');
    assert(data.find(n=>n['@type']==='WebSite').publisher['@id'].endsWith('#hans-moehling'));
    const video=data.find(n=>n['@type']==='VideoObject');
    assert(text.includes(`data-src="${video.contentUrl}"`));
    assert(video.contentUrl.endsWith('/'+lang+'.mp4'));
    assert.equal(video.inLanguage,lang==='zh'?'zh-Hant':lang);
    const products=data.find(n=>n['@type']==='ItemList').itemListElement;
    assert.equal(products.length,3);
    assert(products.every(n=>n.item.manufacturer['@id'].includes('jernyao.com')));
    assert(products.every(n=>!n.item.offers&&!n.item.aggregateRating));
  }
});

test('brochures use existing local PDFs, with the selected language first and English fallback for Chinese',()=>{
  for(const lang of languages){
    const own=lang==='zh'?'en':lang;
    const home=read(prefix(lang)+'index.html');
    const row=home.match(/<p class="note catalogue-downloads brochure-downloads">(.*?)<\/p>/s)[1];
    const files=[...row.matchAll(/href="(\/downloads\/[^"]+\.pdf)"/g)].map(m=>m[1]);
    assert.equal(files.length,4);
    assert(files[0].endsWith('-'+own+'.pdf'));
    for(const file of files)assert(fs.existsSync(path.join(root,file)),file);
    const catalogue=read(prefix(lang)+'katalog/index.html');
    assert(catalogue.includes(`class="download download--secondary" href="/downloads/jern-yao-imagebroschuere-2026-${own}.pdf"`));
  }
});

test('imprint and privacy anchors open and scroll on initial load and subsequent hash changes; unrelated anchors stay untouched',()=>{
  const events={},docEvents={};
  const imprint={tagName:'DETAILS',open:false,dataset:{},scrolls:0,scrollIntoView(){this.scrolls++;}};
  const privacy={tagName:'DETAILS',open:false,scrolls:0,scrollIntoView(){this.scrolls++;}};
  const document={readyState:'loading',documentElement:{lang:'zh-Hant'},
    addEventListener(name,fn){docEvents[name]=fn;},querySelector(){return imprint;},
    getElementById(id){return {impressum:imprint,datenschutz:privacy}[id];}};
  const window={location:{hash:'#impressum'},requestAnimationFrame:fn=>fn(),addEventListener(name,fn){events[name]=fn;}};
  vm.runInNewContext(read('assets/legal.js'),{document,window});
  docEvents.DOMContentLoaded();
  assert.equal(imprint.open,true);assert.equal(imprint.scrolls,1);
  assert(imprint.innerHTML.includes('網站經營者與內容負責人'));
  window.location.hash='#datenschutz';events.hashchange();
  assert.equal(privacy.open,true);assert.equal(privacy.scrolls,1);
  window.location.hash='#programm';events.hashchange();
  assert.equal(privacy.scrolls,1);assert.equal(imprint.scrolls,1);
  document.documentElement.lang='it';events['jy-languagechange']();
  assert(imprint.innerHTML.includes('Gestore del sito e responsabile editoriale'));
  assert(imprint.innerHTML.includes('Slovenceva Ulica 15'));
});

test('modules keep static operator fallback and opt into the shared localized notice without exposing machine prices',()=>{
  for(const module of ['auslegung','konfigurator']){
    const text=read(module+'/index.html');
    assert(text.includes('<details id="impressum" class="notranslate" data-jy-legal>'));
    assert(text.includes('Slovenceva Ulica 15'));
    assert(text.includes('window.JY_SHOW_PRICES = false;'));
    assert(text.includes('<script src="/assets/legal.js?v='));
  }
  const app=graph(read('konfigurator/index.html')).find(n=>n['@type']==='WebApplication');
  assert.equal(app.isAccessibleForFree,true);
  assert(!app.offers);
  assert.deepEqual(app.inLanguage,['de','en','it','sl','zh-Hant']);
});
