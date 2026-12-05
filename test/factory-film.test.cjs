const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const vm = require('node:vm');

const editions = [
  {directory:'', code:'de', label:'Deutsch', duration:'5:08 Min.', start:'Film starten'},
  {directory:'it/', code:'it', label:'Italiano', duration:'5:08 min', start:'Avvia il film'},
  {directory:'sl/', code:'sl', label:'Slovenščina', duration:'5:08 min', start:'Predvajaj film'},
  {directory:'en/', code:'en', label:'English', duration:'5:08 min', start:'Play film'},
  {directory:'zh/', code:'zh', label:'繁體中文', duration:'5 分 08 秒', start:'播放影片'},
];
const read = edition => fs.readFileSync(path.join(__dirname, '../docs', edition.directory, 'index.html'), 'utf8');
const film = text => text.match(/<aside\b[^>]*class="factory-film"[^>]*>.*?<\/aside>/s)?.[0];
const captionSource = code => {
  const content=fs.readFileSync(path.join(__dirname,'../docs/assets/untertitel',code+'.vtt'),'utf8').replace(/\r\n/g,'\n');
  const version=createHash('sha256').update(content).digest('hex').slice(0,12);
  return `/assets/untertitel/${code}.vtt?v=${version}`;
};

test('homepage film styles and activation script use content-based cache keys', () => {
  for (const asset of ['marketing.css','factory-film.js']) {
    const content=fs.readFileSync(path.join(__dirname, '../docs/assets',asset),'utf8').replace(/\r\n/g,'\n');
    const version=createHash('sha256').update(content).digest('hex').slice(0,12);
    for (const edition of editions) assert(read(edition).includes(`/assets/${asset}?v=${version}"`),
      `${edition.label}: returning visitors must receive the current ${asset}`);
  }
});

for (const edition of editions) {
  test(`${edition.label} homepage offers its own native film with a local poster`, () => {
    const text = read(edition);
    const technology = text.match(/<section id="technik">.*?<\/section>/s)?.[0];
    assert(technology, 'technology section remains available');
    const block = film(technology);
    assert(block, 'film belongs below the technical content');
    assert.equal((text.match(/class="factory-film"/g) || []).length, 1, 'one film invitation per page');
    assert(block.includes('id="im-werk"'), 'published factory-film links reach the player');
    assert.equal((text.match(/id="im-werk"/g) || []).length, 1, 'factory-film anchor is unique');
    const video=block.match(/<video\b[^>]*>/)?.[0];
    assert(video,'native video is present');
    for(const attribute of [' controls',' playsinline','preload="none"','width="512"','height="288"','style="max-width:100%;height:auto"','poster="/assets/werksfilm-2026-poster.jpg"','aria-describedby="factory-film-note"'])assert(video.includes(attribute),attribute);
    assert(!/\ssrc\s*=/.test(video),'MP4 is not attached before an explicit request');
    const source=video.match(/data-src="([^"]+)"/)?.[1];
    assert.equal(source,`https://jy-medien.ki-gutachter.workers.dev/werksfilm/2026-v1/${edition.code}.mp4`);
    const tracks = [...block.matchAll(/<track\b[^>]*>/g)].map(match=>match[0]);
    assert.equal(tracks.length,1,'one caption language follows the page language');
    assert(tracks[0].includes('kind="captions"'));
    assert(tracks[0].includes(`srclang="${edition.code==='zh'?'zh-Hant':edition.code}"`));
    assert(tracks[0].includes(`label="${edition.label}"`));
    assert(tracks[0].includes(`data-src="${captionSource(edition.code)}"`),
      'returning visitors must receive the current caption content and layout');
    assert(!/\ssrc\s*=|\sdefault(?:\s|>)/.test(tracks[0]),'captions stay inert before film start');
    assert(video.includes('aria-label="'),'video has a localized accessible name');
    const start=block.match(/<button\b[^>]*>(.*?)<\/button>/s)?.[0];
    assert(start?.includes('aria-controls="factory-film-video"'));
    assert(start.includes(edition.start),'start label follows page language');
    assert(start.includes(' hidden'),'the script activates its own button');
    const links = [...block.matchAll(/<a\b([^>]*)href="([^"]+)"([^>]*)>/g)];
    assert.equal(links.length, 1, 'one direct video fallback');
    assert.equal(links[0][2], source,'fallback opens the same own-hosted language edition');
    const attributes = links[0][1] + links[0][3];
    assert(attributes.includes('target="_blank"'));
    assert(attributes.includes('rel="noopener noreferrer"'));
    const note = block.match(/<p[^>]*id="factory-film-note"[^>]*>(.*?)<\/p>/s)?.[1];
    assert(note?.includes(edition.label), 'film language is explicitly identified');
    assert(note?.includes(edition.duration), 'verified running time is visible');
    for (const other of editions.filter(x => x !== edition)) {
      assert(!block.includes(`/2026-v1/${other.code}.mp4`), 'never links another language edition');
    }
  });
}

test('film blocks have no third-party player, automatic media source or oversized play icon', () => {
  for (const edition of editions) {
    const text = read(edition), block = film(text);
    assert(block, 'film invitation must exist before testing its media behaviour');
    assert(!/<(?:iframe|embed|object|audio|source|svg)\b|\bautoplay\b/i.test(block));
    assert(!/google|youtube|youtu\.be/i.test(block));
    assert(!/<(?:video|source|track)\b[^>]*\ssrc\s*=/i.test(block));
    assert(!/youtube\.com|youtu\.be|class="fig-strip"/i.test(text));
    for (const resource of text.matchAll(/<(?:iframe|script|img|video|audio|source|track|embed|object|link)\b[^>]*>/gi)) {
      assert(!/https?:\/\/[^"\s>]*(?:google\.com|googleapis\.com|googleusercontent\.com)/i.test(resource[0]), resource[0]);
    }
    assert(!/\b(?:fetch|XMLHttpRequest)\b[^;]*drive\.google\.com/i.test(text));
  }
});

const activation=fs.readFileSync(path.join(__dirname,'../docs/assets/factory-film.js'),'utf8');
function player(playback, options={}) {
  const attributes={},handlers={},clicks={},calls=[],trackAttributes={},trackHandlers={};
  const caption={mode:'disabled'};
  const tracks=[caption];
  tracks.addEventListener=(name,fn)=>{trackHandlers[name]=fn;};
  const trackElement={
    dataset:{src:captionSource('it')},
    getAttribute(name){return trackAttributes[name]||null;},
    setAttribute(name,value){trackAttributes[name]=value;calls.push(['track',value]);},
  };
  const video={
    muted:options.muted||false,
    volume:options.volume??1,
    textTracks:tracks,
    querySelectorAll(){return [trackElement];},
    dataset:{src:'https://media.example/werksfilm-2026-it.mp4'},
    getAttribute(name){return attributes[name]||null;},
    setAttribute(name,value){attributes[name]=value;calls.push(['source',value]);},
    addEventListener(name,fn){handlers[name]=fn;},
    focus(){calls.push(['focus']);},
    play(){calls.push(['play']);return playback?.();},
  };
  const start={hidden:true,addEventListener(name,fn){clicks[name]=fn;}};
  const status={hidden:true};
  const block={querySelector(selector){return {'.factory-film__video':video,'.factory-film__start':start,'.factory-film__status':status}[selector];}};
  vm.runInNewContext(activation,{document:{querySelectorAll(){return [block];}}});
  return {video,start,status,attributes,handlers,clicks,calls,caption,trackAttributes,trackHandlers};
}

test('film source is attached only after a deliberate start, then native playback begins', () => {
  const state=player();
  assert.deepEqual(state.calls,[],'initialization cannot load or play the film');
  assert.equal(state.attributes.src,undefined);
  assert.equal(state.trackAttributes.src,undefined,'no VTT request before start');
  state.video.muted=true;
  state.handlers.volumechange();
  assert.equal(state.caption.mode,'disabled','pre-start volume preferences do not load captions');
  state.video.muted=false;
  assert.equal(state.start.hidden,false,'a keyboard-accessible start is available');
  state.clicks.click();
  assert.equal(state.attributes.src,state.video.dataset.src);
  assert.equal(state.trackAttributes.src,captionSource('it'),'caption cache key survives activation');
  assert.equal(state.caption.mode,'disabled','sound is enabled, captions stay opt-in');
  assert.equal(state.calls.filter(call=>call[0]==='play').length,1);
  assert.equal(state.start.hidden,true,'poster button cannot obstruct native controls');
  assert.equal(state.status.hidden,true);
  state.clicks.click();
  assert.equal(state.calls.filter(call=>call[0]==='source').length,1);
  assert.equal(state.calls.filter(call=>call[0]==='track').length,1);
});

test('muting or zero volume enables office captions; restored sound disables automatic captions', () => {
  const state=player();
  state.clicks.click();
  state.video.muted=true;
  state.handlers.volumechange();
  assert.equal(state.caption.mode,'showing');
  state.trackHandlers.change(); // Browser dispatches our mode-change event asynchronously.
  state.video.muted=false;
  state.handlers.volumechange();
  assert.equal(state.caption.mode,'disabled');
  state.trackHandlers.change();
  state.video.volume=0;
  state.handlers.volumechange();
  assert.equal(state.caption.mode,'showing');
  state.video.volume=0.25;
  state.handlers.volumechange();
  assert.equal(state.caption.mode,'disabled');
});

test('a film starting with muted sound or zero volume has captions from the start', () => {
  for(const options of [{muted:true},{volume:0}]) {
    const state=player(undefined,options);
    assert.equal(state.caption.mode,'disabled');
    state.clicks.click();
    assert.equal(state.caption.mode,'showing');
  }
});

test('explicit native CC choices remain authoritative across volume and mute changes', () => {
  const state=player();
  state.clicks.click();
  state.caption.mode='showing';
  state.trackHandlers.change();
  state.video.muted=true;
  state.handlers.volumechange();
  state.video.muted=false;
  state.handlers.volumechange();
  assert.equal(state.caption.mode,'showing','manual CC on survives unmuting');
  state.caption.mode='disabled';
  state.trackHandlers.change();
  state.video.volume=0;
  state.handlers.volumechange();
  assert.equal(state.caption.mode,'disabled','manual CC off survives silent mode');
});

test('manual CC off during silent mode is respected even before its queued change event', () => {
  const state=player(undefined,{muted:true});
  state.clicks.click();
  state.caption.mode='disabled';
  state.video.volume=0.5;
  state.handlers.volumechange();
  state.trackHandlers.change();
  assert.equal(state.caption.mode,'disabled');
});

test('all caption cues stay in the top of the frame with valid monotonic timings', () => {
  for(const edition of editions) {
    const text=fs.readFileSync(path.join(__dirname,'../docs/assets/untertitel',edition.code+'.vtt'),'utf8');
    assert(text.startsWith('WEBVTT'),'UTF-8 WebVTT signature');
    assert(!text.includes('\ufffd'),'no malformed UTF-8 replacement characters');
    const cues=[...text.matchAll(/^(\d{2}:\d{2}:\d{2}\.\d{3}) --> (\d{2}:\d{2}:\d{2}\.\d{3})(.*)$/gm)];
    assert.equal(cues.length,18,edition.code);
    let previousEnd=0;
    const seconds=value=>value.split(':').reduce((total,part)=>total*60+Number(part),0);
    for(const cue of cues) {
      assert.equal(cue[3].trim(),'line:8%,start position:50%,center size:90% align:center','bounded caption box avoids clipping and lower information panels');
      const start=seconds(cue[1]),end=seconds(cue[2]);
      assert(start>=previousEnd&&end>start,'cue timings are ordered and do not overlap');
      assert(end<=308,'captions end within the factory film');
      previousEnd=end;
    }
  }
});

test('playback failures expose the localized fallback guidance and recover when playing', async () => {
  const state=player(()=>Promise.reject(new Error('Unavailable')));
  state.clicks.click();
  await Promise.resolve();
  assert.equal(state.status.hidden,false);
  state.handlers.playing();
  assert.equal(state.status.hidden,true);
  state.handlers.error();
  assert.equal(state.status.hidden,false);
});

test('film copy stays concise and does not repeat unverified catalogue claims', () => {
  for (const edition of editions) {
    const block = film(read(edition));
    assert(block);
    const visibleCopy=block.replace(/<[^>]*>/g,' ');
    assert(!/45\s*(?:CNC|cent|台)|12[.,]560|357|200|100\s*%|Fremdguss|SKD|TÜV|萊因/i.test(visibleCopy));
    assert(block.includes('aria-labelledby="factory-film-title"'));
    assert(/<h3 id="factory-film-title">[^<]+<\/h3>/.test(block));
  }
});
