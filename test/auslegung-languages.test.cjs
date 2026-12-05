const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const docs=path.join(__dirname,'../docs');
const html=fs.readFileSync(path.join(docs,'auslegung/index.html'),'utf8');
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(match=>match[1]);
const catalogueScript=scripts.find(script=>script.includes('const catalog='));
const browserScript=scripts.find(script=>script.includes('const I=window.JYI18N;'));
const bootstrapScript=scripts.find(script=>script.includes('window.jyLocaleFallback=window.setTimeout'));
assert(catalogueScript&&browserScript&&bootstrapScript);

// Small DOM double exercises the exported production locale controller, including
// split heading text nodes, attributes, mutation updates and language switching.
class Node {
  constructor(tag,text=''){this.nodeType=tag==='#text'?3:1;this.tagName=tag.toUpperCase();this.nodeValue=text;this.childNodes=[];this.attrs={};this.dataset={};this.listeners={};const classes=new Set();this.classList={add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v)};}
  append(node){node.parentElement=this;this.childNodes.push(node);return node;}
  text(value){return this.append(new Node('#text',value));}
  get textContent(){return this.nodeType===3?this.nodeValue:this.childNodes.map(n=>n.textContent).join('');}
  set textContent(value){this.childNodes=[];this.text(value);}
  hasAttribute(key){return key in this.attrs;}
  getAttribute(key){return this.attrs[key]??null;}
  setAttribute(key,value){this.attrs[key]=String(value);if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value);}
  matches(selector){return selector.split(',').some(value=>{
    value=value.trim();
    if(value.startsWith('.'))return(this.attrs.class||'').split(' ').includes(value.slice(1));
    const attribute=value.match(/^([a-z]*)\[([^=\]]+)(?:="([^"]*)")?\]$/);
    if(attribute)return(!attribute[1]||attribute[1]===this.tagName.toLowerCase())&&this.hasAttribute(attribute[2])&&(attribute[3]===undefined||this.getAttribute(attribute[2])===attribute[3]);
    return this.tagName.toLowerCase()===value;
  });}
  closest(selector){return this.matches(selector)?this:this.parentElement?.closest(selector);}
  addEventListener(name,fn){this.listeners[name]=fn;}
}
function page(language='de',saved='de'){
  const documentElement=new Node('html'),head=documentElement.append(new Node('head')),body=documentElement.append(new Node('body'));
  head.append(new Node('title')).text(html.match(/<title>(.*?)<\/title>/)[1]);
  const heading=body.append(new Node('h1'));
  const pieces=html.match(/<h1 id="hero-title">([^<]+)<em>([^<]+)<\/em><\/h1>/);
  assert(pieces,'The split standalone heading must be tested from real markup');
  heading.text(pieces[1]);heading.append(new Node('em')).text(pieces[2]);
  const upload=body.append(new Node('button'));upload.text(html.match(/id="tab-upload"[^>]*>([^<]+)/)[1]);
  const expert=body.append(new Node('a'));expert.setAttribute('data-language-link','');expert.setAttribute('href','/konfigurator/');expert.text('Zum Expertenkonfigurator');
  const catalogue=body.append(new Node('a'));catalogue.setAttribute('data-public-catalogue','');catalogue.setAttribute('href',html.match(/data-public-catalogue href="([^"]+)"/)[1]);
  const question=body.append(new Node('textarea'));question.setAttribute('placeholder','Beschreiben Sie, worüber Sie nachdenken …');question.text('Original customer text 上传图纸');
  const answer=body.append(new Node('p'));answer.setAttribute('class','message-text');answer.text('Original answer 上传图纸');
  const buttons=['de','it','sl','en','zh'].map(code=>{const b=body.append(new Node('button'));b.setAttribute('data-language',code);b.text(code);return b;});
  const storage=new Map([['jy-language',saved]]);
  const window={location:{href:'https://jernyao.de/auslegung/?embedded=1&lang='+language},parent:{},history:{replaceState(_,__,url){window.location.href=url;}},dispatchEvent(){},setTimeout(){return 1;},clearTimeout(id){this.localeTimerCleared=id===1;}};
  const context={window,document:{documentElement,querySelectorAll:()=>buttons},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},URL,MutationObserver:class{observe(){}},CustomEvent:class{},queueMicrotask};
  vm.createContext(context);vm.runInContext(bootstrapScript,context);vm.runInContext(catalogueScript,context);vm.runInContext(browserScript,context);
  return{window,body,documentElement,heading,upload,catalogue,expert,question,answer};
}

test('Slovenian embed URL overrides saved German and translates the complete split heading',()=>{
  const p=page('sl','de');
  assert.equal(p.window.JYLocale.language,'sl');
  assert.equal(p.documentElement.lang,'sl');
  assert.equal(p.heading.textContent,'Na začetku je vaš izdelek.');
  assert.equal(p.upload.textContent,'Naložite risbo');
  assert(!/Am Anfang|Ihr Teil/.test(p.heading.textContent));
});

test('foreign-language bootstrap hides German flash and embedded hero before render, with a timed error fallback',()=>{
  const documentElement=new Node('html');let fallback,delay;
  const window={location:{href:'https://jernyao.de/auslegung/?lang=sl&embedded=1'},parent:{},setTimeout(fn,ms){fallback=fn;delay=ms;return 1;}};
  vm.runInNewContext(bootstrapScript,{window,document:{documentElement},URL,localStorage:{getItem(){return 'de';}}});
  assert.equal(documentElement.lang,'sl');
  assert(documentElement.classList.contains('jy-embedded'));
  assert(documentElement.classList.contains('jy-localizing'));
  assert.equal(delay,2000);
  fallback();
  assert(!documentElement.classList.contains('jy-localizing'),'Translation failure must reveal the form again');
  const translated=page('sl');
  assert(!translated.documentElement.classList.contains('jy-localizing'),'Successful translation reveals the form immediately');
  assert(translated.window.localeTimerCleared,'Successful translation also cancels the error fallback');
});

test('Traditional Chinese applies to UI, accessibility and number locale, preserving original content',()=>{
  const p=page('zh','de'),I=p.window.JYI18N;
  assert.equal(p.documentElement.lang,'zh-Hant');
  assert.equal(I.numberLocale('zh'),'zh-TW');
  assert.equal(p.upload.textContent,'上傳圖面');
  assert.equal(I.t('Datei auswählen','zh'),'選擇檔案');
  assert.equal(I.t('Anfrage senden','zh'),'傳送詢價');
  assert.equal(p.window.JYLocale.autonyms.zh,'繁體中文');
  assert(!/zh-Hans|简体中文/.test(html));
  assert.equal(p.question.textContent,'Original customer text 上传图纸');
  assert.equal(p.answer.textContent,'Original answer 上传图纸');
  for(const [source,values]of Object.entries(I.catalog)){
    const variables=value=>[...value.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(m=>m[1]).sort();
    assert.deepEqual(variables(values[3]),variables(source),source);
  }
});

test('each language and repeated language switches retain native headings and local appropriate PDF links',()=>{
  const p=page();
  const expected={
    de:['Am Anfang steht Ihr Teil.','jern-yao-spezifikationen-2023-04-de.pdf','Deutsch'],
    it:['Tutto parte dal vostro pezzo.','jern-yao-specifiche-tecniche-2023-04-it.pdf','Italiano'],
    sl:['Na začetku je vaš izdelek.','jern-yao-specifications-2023-04-en-zh.pdf','angleščina / kitajščina'],
    en:['It starts with your part.','jern-yao-specifications-2023-04-en-zh.pdf','English / Chinese'],
    zh:['一切從 您的零件開始。','jern-yao-specifications-2023-04-en-zh.pdf','英文／繁體中文']
  };
  for(const language of ['it','sl','zh','en','de','sl']){
    p.window.JYLocale.setLanguage(language);
    const [heading,pdf,label]=expected[language];
    assert.equal(p.heading.textContent,heading);
    assert.equal(p.catalogue.getAttribute('href'),'/downloads/'+pdf);
    assert(p.catalogue.textContent.includes(label));
    assert(fs.existsSync(path.join(docs,'downloads',pdf)));
    assert.equal(p.expert.getAttribute('href'),'/konfigurator/?lang='+language);
    p.window.JYLocale.apply();
    assert.equal(p.catalogue.getAttribute('href'),'/downloads/'+pdf);
  }
  assert(!/<a\b[^>]*href="https:\/\/www\.osyltd\.co\.jp/.test(html),'User-facing catalogue links must stay on jernyao.de');
});

test('new validation/status nodes receive the chosen language after the page is translated',()=>{
  const p=page('sl');
  const status=p.body.append(new Node('p')).text('Ihre Anfrage ist angekommen.');
  p.window.JYLocale.apply();
  assert.equal(status.textContent,'Vaše povpraševanje je prispelo.');
  p.window.JYLocale.setLanguage('zh');
  assert.equal(status.textContent,p.window.JYI18N.t('Ihre Anfrage ist angekommen.','zh'));
});
