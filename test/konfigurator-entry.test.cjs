const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../docs/konfigurator/index.html'),'utf8');
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const machines=JSON.parse(html.match(/<script id="daten" type="application\/json">(.*?)<\/script>/s)[1]);
function exported(marker){const script=scripts.find(s=>s.slice(0,350).includes(marker));assert(script,marker);const context={module:{exports:{}},URLSearchParams};vm.runInNewContext(script,context);return context.module.exports;}
// Run the actual browser bundles in order, including the shared cutoff helper.
const context={URLSearchParams};context.window=context;
for(const script of scripts)if(['root.JYMachineDetails=api','root.JYMachinePlausibility=api','root.JYMachineDirect=api'].some(marker=>script.includes(marker)))vm.runInNewContext(script,context);
const D=context.JYMachineDirect,P=context.JYMachinePlausibility;
const I=exported('root.JYI18N=api');

class Element {
  constructor(){this.listeners={};this.dataset={};this.attrs={};this.hidden=false;this.value='';this.checked=false;this.textContent='';this.innerHTML='';this.validity={badInput:false};}
  setAttribute(name,value){this.attrs[name]=String(value);}
  getAttribute(name){return this.attrs[name];}
  addEventListener(name,fn){this.listeners[name]=fn;}
  appendChild(){}
  closest(){return this;}
  focus(){}
}
function mounted(search){
  const ids={};for(const id of ['machine-direct','direct-filters','direct-results','direct-conflicts','direct-turn-length','direct-error','direct-count','direct-show-all','part-configurator'])ids[id]=new Element();
  ids.daten={textContent:JSON.stringify(machines)};
  const form=ids['direct-filters'];form.elements={};
  for(const name of ['family','cutBasis','rotational',...D.NUMERIC_KEYS]){form.elements[name]=new Element();form.elements[name].name=name;}
  form.elements.family.options=['','bolt','parts','nut'].map(value=>Object.assign(new Element(),{value}));
  const stations=[...html.matchAll(/data-direct-station="(\d+)"/g)].map(match=>{const el=new Element();el.dataset.directStation=match[1];return el;});
  assert.equal(stations.length,7);
  form.querySelectorAll=selector=>selector==='[data-direct-station]'?stations:[];
  const tabs=['direct','part'].map(mode=>{const el=new Element();el.dataset.configuratorMode=mode;return el;});
  const example=new Element(),events={};let language=new URLSearchParams(search).get('lang')||'de',intentController;
  const win={location:{search},JY_SHOW_PRICES:false,JYMachinePlausibility:P,JYI18N:I,JYLocale:{get language(){return language;},t:s=>I.t(s,language),apply(){}},addEventListener:(name,fn)=>events[name]=fn,
    JYMachineIntent:{mount(_win,controller){intentController=controller;return {manualChange(){},leave(){},reset(){}};}},
    document:{getElementById:id=>ids[id],createElement:()=>new Element(),querySelector:()=>example,querySelectorAll:s=>s==='[data-configurator-mode]'?tabs:[]}};
  D.mount(win);
  return{ids,form,stations,tabs,changeLanguage(value){language=value;events['jy-languagechange']();},showAll(){ids['direct-show-all'].listeners.click();},reset(){form.listeners.reset({preventDefault(){}});},applyAnalysis(filters){assert(intentController,'AI/direct controller bridge is mounted');intentController.replace(filters);},models(){return[...ids['direct-results'].innerHTML.matchAll(/<h3>([^<]+)<\/h3>/g)].map(m=>m[1]);}};
}

const quietPrompt='Wählen Sie Suchkriterien, um passende Maschinen anzuzeigen.';
test('drawing dialogue, calculation and the qualitative concept stay distinct in both modules',()=>{
  const drawing=fs.readFileSync(path.join(__dirname,'../docs/auslegung/index.html'),'utf8');
  const note=source=>source.match(/<div id="calculation-method-note">([\s\S]*?)<\/div>/)[1];
  assert.equal(note(html),note(drawing));
  assert.match(drawing,/Ihre Zeichnungsanfrage bearbeite ich, Hans Möhling, vertraulich und persönlich\. Für die technische Auslegung steht Ihnen mein Expertenkonfigurator dabei zur Verfügung\./);
  assert.doesNotMatch(note(html),/<strong>|80 Jahre/);
  assert.match(note(html),/Den Bedarf gleiche ich mit den Maschinendaten von Jern Yao ab\./);
  assert.match(note(html),/Berechnung und Maschinenprüfung erfolgen ohne KI/);
  const button=html.match(/<button[^>]+id="geometry-analyse"[^>]*>([^<]+)<\/button>/);
  assert.match(button[0],/aria-describedby="geometry-concept-help"/);
  const help=html.match(/id="geometry-concept-help">([^<]+)</)[1];
  const texts=[...note(html).matchAll(/<(?:strong|p)>([^<]+)</g)].map(m=>m[1]).concat(help);
  for(const [lang,label] of Object.entries({de:'Stadienkonzept skizzieren',it:'Abbozza la sequenza di formatura',sl:'Pripravi osnutek zaporedja stopenj',en:'Outline the forming sequence',zh:'擬定成形道次草案'})){
    assert.equal(I.t(button[1],lang),label);
    if(lang!=='de')for(const text of texts)assert.notEqual(I.t(text,lang),text,lang);
  }
});
test('public configurator header links address separate machine, part and drawing workflows',()=>{
  const nav=html.match(/<div class="wrap mast">([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual([...nav.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m=>m[1]),
    ['https://jernyao.de/','#maschinen','#teil','/#auslegung','#anfrage','https://jernyao.de/']);
  assert.equal((nav.match(/data-site-link/g)||[]).length,2);
  for(const id of ['maschinen','teil','anfrage','machine-inquiry','inquiry-requirement','part-matches']){
    assert.equal(html.split('id="'+id+'"').length,2,id);
  }
  for(const lang of ['it','sl','en','zh']){
    for(const label of ['Bauteil','Zeichnungsanfrage','Maschinenanfrage']){
      assert.notEqual(I.t(label,lang),label);
    }
  }
});
function assertQuiet(p,language='de'){
  assert.equal(p.ids['direct-results'].innerHTML,'','No hidden or visible machine cards before a search');
  assert.equal(p.ids['direct-results'].hidden,true);
  assert.equal(p.ids['direct-show-all'].hidden,true);
  assert.equal(p.ids['direct-count'].hidden,false,'The guidance remains visible');
  assert.equal(p.ids['direct-count'].textContent,I.t(quietPrompt,language));
  if(language!=='de')assert.notEqual(I.t(quietPrompt,language),quietPrompt,'The initial guidance must be translated');
}

for(const lang of ['de','it','sl','en','zh']){
  test(`direct entry stays quiet until criteria are chosen (${lang})`,()=>{
    const p=mounted('?lang='+lang);
    assertQuiet(p,lang);
    assert.equal(p.tabs[0].getAttribute('aria-selected'),'true');
    assert.equal(p.ids['machine-direct'].hidden,false);
    assert.equal(p.ids['part-configurator'].hidden,true);
    p.showAll();assertQuiet(p,lang);
    p.form.listeners.focusin({target:p.form.elements.cutDiameter});assertQuiet(p,lang);
    p.form.listeners.focusout?.({target:p.form.elements.cutDiameter});assertQuiet(p,lang);
    p.tabs[1].listeners.click();p.tabs[0].listeners.click();assertQuiet(p,lang);
    p.tabs[0].listeners.keydown({key:'End',preventDefault(){}});
    p.tabs[1].listeners.keydown({key:'Home',preventDefault(){}});assertQuiet(p,lang);
    p.changeLanguage('en');assertQuiet(p,'en');
    p.changeLanguage(lang);assertQuiet(p,lang);
  });
}

test('switching F40 to F60 uses the empirical value on all public cards and preserves wire input',()=>{
  assert.match(html,/<select name="cutBasis">/);
  const p=mounted('?lang=de');
  const {cutDiameter,cutBasis}=p.form.elements;
  assert.equal(cutBasis.value,'F40');
  cutDiameter.value='16';p.form.listeners.input({target:cutDiameter});p.showAll();
  assert.deepEqual(p.models().sort(),machines.filter(m=>m.cd>=16).map(m=>m.m).sort());
  cutBasis.value='F60';p.form.listeners.change({target:cutBasis});p.showAll();
  assert.deepEqual(p.models().sort(),machines.filter(m=>m.cd>=20).map(m=>m.m).sort());
  assert.equal(cutDiameter.value,'16');
  assert.match(p.ids['direct-results'].innerHTML,/F60-Richtwert/);
  assert.doesNotMatch(p.ids['direct-results'].innerHTML,/€|\bEUR\b/);
  p.reset();assertQuiet(p);assert.equal(cutBasis.value,'F40');
});

test('empty and invalid deep links do not count as a search',()=>{
  for(const query of ['', '?series=UNKNOWN', '?stations=0', '?series=UNKNOWN&stations=9']){
    const p=mounted(query);assertQuiet(p);p.showAll();assertQuiet(p);
  }
});

const groups={JBF:['JBF'],JBP:['JBP','JNP','JPF'],JNF:['JNF','JNL','JNFP','JNFR']};
for(const [series,families]of Object.entries(groups))for(const lang of ['de','it','sl','en','zh']){
  test(`${series} deep link starts the visible family group in direct mode (${lang})`,()=>{
    const p=mounted(`?series=${series}&lang=${lang}`);p.showAll();
    const expected=machines.filter(m=>families.includes(m.f)).map(m=>m.m).sort();
    assert.deepEqual(p.models().sort(),expected);
    assert.equal(p.form.elements.family.value,{JBF:'bolt',JBP:'parts',JNF:'nut'}[series]);
    assert.equal(p.tabs[0].getAttribute('aria-selected'),'true');
    assert.equal(p.ids['machine-direct'].hidden,false);
    assert.equal(p.ids['direct-results'].hidden,false,'A valid family deep link activates the search');
    assert.equal(p.ids['part-configurator'].hidden,true);
    assert(p.stations.every(b=>b.getAttribute('aria-pressed')==='false'));
    p.changeLanguage('en');
    assert.deepEqual(p.models().sort(),expected,'Language changes must preserve the initial filters');
    assert(!/[€]|\bEUR\b/.test(p.ids['direct-results'].innerHTML));
  });
}

test('six-station entry uses exact station count, updates visible buttons and resets without reapplying URL',()=>{
  const p=mounted('?series=JBP&stations=6&lang=sl');p.showAll();
  const expected=machines.filter(m=>groups.JBP.includes(m.f)&&m.st===6).map(m=>m.m).sort();
  assert(expected.length>0);assert.deepEqual(p.models().sort(),expected);
  p.stations.forEach(b=>assert.equal(b.getAttribute('aria-pressed'),String(b.dataset.directStation==='6')));
  p.reset();p.showAll();
  assert.equal(p.form.elements.family.value,'');
  assertQuiet(p,'sl');
  assert.equal(p.models().length,0);
  assert(p.stations.every(b=>b.getAttribute('aria-pressed')==='false'));
  p.changeLanguage('en');assertQuiet(p,'en');
  p.tabs[1].listeners.click();p.tabs[0].listeners.click();assertQuiet(p,'en');
});

test('invalid URL fields are ignored independently; valid impossible combinations remain visible and require deliberate correction',()=>{
  for(const value of ['0','9','6.0','6,7','-2','NaN','<script>']){
    const p=mounted('?series=JBF&stations='+encodeURIComponent(value));p.showAll();
    assert.equal(p.models().length,machines.filter(m=>m.f==='JBF').length);
    assert(p.stations.every(b=>b.getAttribute('aria-pressed')==='false'));
  }
  const unknown=mounted('?series=UNKNOWN&stations=6');unknown.showAll();
  assert.equal(unknown.form.elements.family.value,'');
  assert.equal(unknown.ids['direct-results'].hidden,false,'A valid station count independently activates the search');
  assert.equal(unknown.models().length,machines.filter(m=>m.st===6).length);
  const impossible=mounted('?series=JNF&stations=2');
  assert.equal(impossible.models().length,0);
  assert.equal(impossible.form.elements.family.value,'nut');
  assert.equal(impossible.stations[0].getAttribute('aria-pressed'),'true');
  assert.equal(impossible.ids['direct-conflicts'].hidden,false);
});

test('entry filters remain editable through the production controller',()=>{
  const p=mounted('?series=JBP&stations=6');
  p.form.elements.family.value='bolt';p.form.listeners.change({target:p.form.elements.family});p.showAll();
  assert.deepEqual(p.models().sort(),machines.filter(m=>m.f==='JBF'&&m.st===6).map(m=>m.m).sort());
  const station=p.stations.find(b=>b.dataset.directStation==='6');
  p.form.listeners.click({target:station});p.showAll();
  assert.equal(p.models().length,machines.filter(m=>m.f==='JBF').length);
});

test('deliberate manual criteria and an accepted AI selection activate results after quiet entry or reset',()=>{
  const p=mounted('?lang=de');assertQuiet(p);
  p.form.elements.family.value='bolt';p.form.listeners.change({target:p.form.elements.family});p.showAll();
  assert.equal(p.ids['direct-results'].hidden,false);
  assert.deepEqual(p.models().sort(),machines.filter(m=>m.f==='JBF').map(m=>m.m).sort());
  p.reset();assertQuiet(p);
  const six=p.stations.find(b=>b.dataset.directStation==='6');
  p.form.listeners.click({target:six});p.showAll();
  assert.equal(p.ids['direct-results'].hidden,false);
  assert.deepEqual(p.models().sort(),machines.filter(m=>m.st===6).map(m=>m.m).sort());
  p.reset();assertQuiet(p);
  p.applyAnalysis({family:'parts',stations:[6],rotational:false});p.showAll();
  assert.equal(p.ids['direct-results'].hidden,false);
  assert.deepEqual(p.models().sort(),machines.filter(m=>groups.JBP.includes(m.f)&&m.st===6).map(m=>m.m).sort());
  p.reset();p.showAll();assertQuiet(p);
});

test('rendered machine cards translate weight in every language and use Taiwan terminology consistently',()=>{
  for(const [language,label]of Object.entries({de:'Gewicht',it:'Peso',sl:'Masa',en:'Weight',zh:'重量'})){
    const p=mounted('?series=JNF&stations=6&lang='+language),cards=p.ids['direct-results'].innerHTML;
    assert(cards.includes('<dt>'+label+'</dt>'),language);
    if(language!=='de')assert(!cards.includes('Gewicht'),language);
    if(language==='zh')assert(cards.includes('螺帽')&&!cards.includes('螺母'));
  }
  assert.equal(I.t('Maschinen','zh'),'機台');
  assert.equal(I.t('Muttern','zh'),'螺帽');
  assert(!Object.values(I.catalog).some(values=>/螺母|鍵財/.test(values[3])));
});

test('Taiwan expert terms, language metadata and all translation placeholders are preserved',()=>{
  assert.equal(I.htmlLang('zh'),'zh-Hant');assert.equal(I.numberLocale('zh'),'zh-TW');
  const terms={
    'Expertenkonfigurator':'專業選型配置器',
    'Direkt über Maschinen-Kennwerte filtern':'依機台規格直接篩選',
    'Über Bauteil & Stadiengang auslegen':'依零件與鍛造道次規劃',
    'Schneid-Ø max.':'最大剪斷直徑',
    'Matrize Ø × L':'主模外徑 × 長度',
    'Stempel Ø × L':'沖模外徑 × 長度',
    'Richtpreis einholen':'索取參考報價',
    'Zur Anfrage hinzufügen':'加入詢價清單'
  };
  for(const [key,value]of Object.entries(terms)){assert(html.includes(key),key);assert.equal(I.t(key,'zh'),value);}
  for(const [key,translations]of Object.entries(I.catalog)){
    const placeholders=s=>Array.from(s.matchAll(/\{([A-Za-z0-9_]+)\}/g),m=>m[1]).sort();
    assert.equal(translations.length,4,key);
    for(const text of translations){assert(text.trim(),key);assert.deepEqual(placeholders(text),placeholders(key),key);}
  }
  assert(!/zh-Hans|简体中文/.test(html));
  assert(/<details id="impressum"(?:\s[^>]*)?>/.test(html));
  assert(html.includes('<details id="datenschutz">'));
});
