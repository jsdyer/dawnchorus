import {setupSurvey} from './survey.mjs';
import {validateDataset,filterRecords,groupSpecies,licenceName,dateLabel,csv} from './model.mjs?v=flock';
const $=id=>document.getElementById(id);
let published=null,current=null,selected=new URL(location.href).searchParams.get('bird')||'Gavia immer',filtered=[],local=false,history=[];
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const link=(text,url)=>{const n=el('a',text);n.href=url;n.target='_blank';n.rel='noopener noreferrer';return n;};
function download(text,type,name){const url=URL.createObjectURL(new Blob([text],{type}));const a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function stopAudio(){document.querySelectorAll('audio').forEach(a=>a.pause());}
// Both sets of controls use the same two original recordings. Changing an
// option replaces its audio element, so a late event must not affect its successor.
function shortPlayer(coast,record,audio) {
  const button=$('play-'+coast);
  const name=coast==='pacific'?'Pacific':'Atlantic';
  const mark=el('span',undefined,'playmark');
  mark.setAttribute('aria-hidden','true');
  const label=el('span',name);
  const info=el('small',record ? record.id+(record.length?' · '+record.length:'') : 'No match');
  label.append(info);
  button.replaceChildren(mark,label);
  button.disabled=!audio;
  button.onclick=null;
  const describe=action=>{
    mark.classList.toggle('pause',action==='Pause');
    button.setAttribute('aria-label',action+' '+name+(record?' · '+record.common_name+' · '+record.id:''));
  };
  if(!audio){
    describe('No playable audio for');
    if(record)info.textContent='Source only';
    return;
  }
  describe('Play');
  const notify=message=>{
    if(!audio.isConnected)return;
    $('player-info').hidden=false;
    $('player-info').replaceChildren(document.createTextNode(message+' '),link('Open '+record.id+' on xeno-canto',record.source_url));
  };
  audio.addEventListener('play',()=>{
    if(!audio.isConnected)return;
    $('player-info').hidden=true;
    describe('Pause');
  });
  audio.addEventListener('pause',()=>{if(audio.isConnected && !audio.error)describe('Play');});
  audio.addEventListener('error',()=>{
    if(!audio.isConnected)return;
    describe('Unavailable');
    button.disabled=true;
    info.textContent='Unavailable';
    notify(name+' audio did not load. Choose another clip below.');
  });
  button.onclick=()=>{
    if(!audio.paused){audio.pause();return;}
    audio.play().catch(error=>{
      if(!audio.error && error.name!=='AbortError')notify('Playback could not start. Try the audio controls below.');
    });
  };
}

function recordCard(coast,rows){
  const card=el('article',undefined,'recording-card '+coast);card.append(el('p',coast==='pacific'?'01 / Pacific Canada':'02 / Atlantic Canada','coast-tag'));
  if(!rows.length){shortPlayer(coast,null,null);card.append(el('h4','No matching recording'),el('p','Try widening your sound, month or quality filters. This does not mean the species is absent from this coast.','location'));return card;}
  let active=rows[0];const content=el('div');
  const chooseLabel=el('label','Choose a recording');const choose=el('select');choose.setAttribute('aria-label',`Choose ${coast} recording`);
  rows.forEach(r=>{const option=el('option',`${r.id} · ${r.sound_type} · ${r.quality} · ${dateLabel(r.recorded_at)} · ${r.length||'length unknown'}`);option.value=r.id;choose.append(option);});chooseLabel.append(choose);card.append(chooseLabel,content);
  function render(){
    $('player-info').hidden=true;
    content.replaceChildren();content.append(el('h4',active.province),el('p',active.location,'location'));
    if(active.audio_url){
      const audio=el('audio');audio.controls=true;audio.preload='none';audio.src=active.audio_url;audio.setAttribute('aria-label',`${active.common_name}, ${coast}, ${active.id}`);
      const status=el('p','Original audio · plays from xeno-canto','clip-status');
      status.setAttribute('role','status');
      audio.addEventListener('play',()=>{document.querySelectorAll('audio').forEach(other=>{if(other!==audio)other.pause();});status.textContent='Loading '+active.id+'…';});
      audio.addEventListener('playing',()=>{status.textContent='Listening to '+active.id+' · original, unmodified audio';});
      audio.addEventListener('pause',()=>{if(!audio.error)status.textContent=audio.ended?'Recording finished':'Paused · '+active.id;});
      audio.addEventListener('error',()=>{status.textContent='This clip did not load here. Listen on xeno-canto below or choose another recording.';});content.append(audio,status);
    }else content.append(el('p','Audio is unavailable in the source metadata. Open the source recording below.','clip-status'));
    shortPlayer(coast,active,content.querySelector('audio'));
    content.append(link('Listen on xeno-canto · '+active.id+' ↗',active.source_url));
    const dl=el('dl',undefined,'metadata');
    for(const [name,value] of [['Recorded',dateLabel(active.recorded_at)],['Sound',active.sound_type],['Quality / length',`${active.quality} / ${active.length||'not supplied'}`],['Uploaded',dateLabel(active.uploaded_at)]]){const box=el('div');box.append(el('dt',name),el('dd',value));dl.append(box);}
    content.append(dl);const credit=el('p',undefined,'credit');credit.append(el('span','© '+active.recordist),el('br'),link(licenceName(active.licence_url)+' ↗',active.licence_url));content.append(credit);
    if(active.remarks){const details=el('details');details.append(el('summary','Recordist’s notes'),el('p',active.remarks));content.append(details);}
  }
  choose.addEventListener('change',()=>{stopAudio();active=rows.find(r=>r.id===choose.value);render();});render();return card;
}
function reportsFor(group){
  const target=new URL('../hotspotledger/',location.href);
  target.searchParams.set('bird',group.name);
  // Preserve a visitor's two public hotspots for the return trip.
  const source=new URLSearchParams(location.search);
  const a=source.get('a'),b=source.get('b');
  if(a!==b&&[a,b].every(key=>/^(west|east|[a-z]{2})$/.test(key))){
    target.searchParams.set('a',a);
    target.searchParams.set('b',b);
  }
  target.hash='ledger-title';
  $('reports').href=target.href;
  $('reports').textContent='Find '+group.common+' in Hotspot Ledger →';
}
const syncSurvey=setupSurvey(name=>{
  if(!current?.records.some(r=>r.species===name))return false;
  reset(name, false);
  $('bird').focus();
  $('workspace').scrollIntoView();
  return true;
});
function render(){
  if(!current)return;stopAudio();
  const ready=current.status==='ready';const shared=groupSpecies(current.records).length;
  $('species-count').textContent=ready?shared.toLocaleString():'—';$('recording-count').textContent=ready?current.records.length.toLocaleString():'—';
  $('snapshot-date').textContent=ready?dateLabel(current.captured_at):'Awaiting collection';$('checked-date').textContent=ready?'Checked '+dateLabel(current.checked_at):'Weekly source checks';
  $('dataset-label').textContent=local?'Local snapshot':'xeno-canto · saved collection';$('restore').hidden=!local||!published;
  $('notice').hidden=false;$('notice').textContent=!ready?'The first source collection is pending. No recordings or counts have been invented. Once the scheduled collection succeeds, both coasts will appear here.':local?'You are viewing a local snapshot. It stays in this tab. Playing audio still contacts xeno-canto.':`Saved collection, checked ${dateLabel(current.checked_at)}. ${current.warnings?.length?current.warnings.join(' '):'Choose another clip for either coast below.'}`;
  filtered=filterRecords(current.records,{search:$('search').value,sound:$('sound').value,quality:$('quality').value,month:$('month').value});
  const groups=groupSpecies(filtered,$('paired').checked);if(!groups.some(g=>g.name===selected))selected=groups[0]?.name||'';
  const matched=new Set(groups.map(g=>g.name));
  filtered=filtered.filter(r=>matched.has(r.species));
  $('bird').replaceChildren(...groups.map(g=>new Option(g.common,g.name)));
  $('bird').disabled=!groups.length;
  $('previous-bird').disabled=$('next-bird').disabled=groups.length<2;
  $('duet').hidden=!groups.length;
  $('player-info').hidden=true;
  for(const coast of ['pacific','atlantic']) {
    const button=$('play-'+coast);
    button.onclick=null;
    button.replaceChildren();
  }
  $('bird').value=selected;
  syncSurvey(selected);
  if(!local){
    const url=new URL(location.href);
    if(selected)url.searchParams.set('bird',selected);else url.searchParams.delete('bird');
    if(!$('paired').checked)url.searchParams.set('both','0');else url.searchParams.delete('both');
    window.history.replaceState(null,'',url);
  }
  if(!groups.length)$('bird').add(new Option('No matching birds',''));
  $('results-count').textContent=`${groups.length} species · ${filtered.length} filtered recordings`;$('species-list').replaceChildren();
  groups.forEach(g=>{const b=el('button',g.common,'species-choice');b.type='button';b.setAttribute('aria-pressed',String(g.name===selected));b.append(el('small',`${g.pacific.length} Pacific · ${g.atlantic.length} Atlantic`));b.addEventListener('click',()=>{selected=g.name;render();$('species-list').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});});$('species-list').append(b);});
  const active=$('species-list').querySelector('[aria-pressed=true]');
  if(active)$('species-list').scrollTop=active.offsetTop-$('species-list').clientHeight/2;
  const group=groups.find(g=>g.name===selected);$('recording-pair').replaceChildren();$('empty').hidden=Boolean(group);$('comparison-heading').hidden=!group;
  $('bird-count').textContent=group ? group.pacific.length+' Pacific · '+group.atlantic.length+' Atlantic' : '';
  $('reports').hidden=!group||local;
  if(group&&!local)reportsFor(group);
  if(group){$('selected-name').textContent=group.common;$('selected-scientific').textContent=group.name;$('recording-pair').append(recordCard('pacific',group.pacific),recordCard('atlantic',group.atlantic));}
  else {$('empty').querySelector('h3').textContent=ready?'No recordings match these filters.':'Your listening room is ready.';$('empty-detail').textContent=ready?'Clear the search or widen the sound, month and quality filters. Turn off “Available on both coasts” to explore one coast at a time.':'The first authenticated xeno-canto collection has not completed. You can open a previously saved Dawn Chorus snapshot below, or visit xeno-canto while the collection is prepared.';}
  $('export-csv').disabled=!filtered.length;$('export-json').disabled=!ready;
  $('coverage').textContent=current.coverage||'Coverage was not supplied by this snapshot.';
  $('coverage-detail').replaceChildren();
  for(const source of current.sources||[]){const p=el('p',`${source.species} / ${source.province}: ${source.received} received, ${source.retained} retained; ${source.reported_total} reported matches${source.truncated?' · first page only':''}.`,'coverage-row');$('coverage-detail').append(p);}
  if(!(current.sources||[]).length)$('coverage-detail').append(el('p','No completed source queries yet.'));
}
$('bird').addEventListener('change',()=>{selected=$('bird').value;render();});
function stepBird(change) {
  const picker=$('bird');
  if(picker.disabled || picker.length<2)return;
  const i=(picker.selectedIndex+change+picker.length)%picker.length;
  selected=picker.options[i].value;
  $('missing-bird').hidden=true;
  render();
}
$('next-bird').onclick=()=>stepBird(1);
$('previous-bird').onclick=()=>stepBird(-1);
$('paired').checked=new URL(location.href).searchParams.get('both')!=='0';
function reset(name='',paired=true){$('missing-bird').hidden=true;for(const id of ['search','sound','quality','month'])$(id).value=id==='search'?'':'all';$('paired').checked=paired;selected=name;render();}
for(const id of ['search','sound','quality','month','paired'])$(id).addEventListener(id==='search'?'input':'change',render);
$('reset').addEventListener('click',()=>reset());
$('search').addEventListener('input',()=>{$('missing-bird').hidden=true;});
$('export-csv').addEventListener('click',()=>download(csv(filtered),'text/csv;charset=utf-8','dawnchorus-recordings.csv'));
$('export-json').addEventListener('click',()=>download(JSON.stringify(current),'application/json','dawnchorus-snapshot.json'));
$('restore').addEventListener('click',()=>{current=published;local=false;$('import-status').textContent='Published collection restored.';reset();});
$('import-file').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>64_000_000)throw Error('Choose a JSON snapshot up to 64 MB.');const parsed=validateDataset(JSON.parse(await file.text()));current=parsed;local=true;$('import-status').textContent=`Opened ${file.name} in this tab.`;reset();}catch(error){$('import-status').textContent=error instanceof SyntaxError?'This file is not valid JSON. The current collection is unchanged.':error.message;}finally{event.target.value='';}});
async function start(){
  try{const response=await fetch('./data/current.json');if(!response.ok)throw Error('Snapshot not available');published=validateDataset(await response.json());current=published;
    const requested=new URLSearchParams(location.search).get('bird');
    const match=published.records.filter(r=>r.species===requested);
    if(match.length&&new Set(match.map(r=>r.coast)).size===1)$('paired').checked=false;
    if(requested&&!match.length&&published.status==='ready'){
      // An older link must never silently select a different species.
      $('search').value=requested.slice(0,120);
      $('missing-bird').hidden=false;
    }
    render();
    if(location.hash==='#comparison-heading'&&match.length)$('comparison-heading').scrollIntoView({block:'start'});
  }
  catch{ $('notice').textContent='The saved collection could not load. Reload the page or open a saved Dawn Chorus JSON snapshot below.';$('empty').hidden=false;$('empty-detail').textContent='A source dataset is required before recording comparisons can be shown.';$('export-csv').disabled=true;$('export-json').disabled=true;}
  try{const response=await fetch('./data/history.json');history=await response.json();if(!Array.isArray(history))return;const recent=[...history].reverse().slice(0,12);$('history').append(el('h4',`${history.length} retained snapshots`));for(const item of recent){if(!/^archive\/\d{4}-\d{2}\/[A-Za-z0-9-]+\.json\.gz$/.test(item.file))continue;const a=link(`${dateLabel(item.captured_at)} · ${item.records} recordings · archived JSON (gzip)`,'./'+item.file);a.className='history-row';$('history').append(a);}}
  catch{$('history').textContent='Snapshot history is not available.';}
  try{const response=await fetch('./data/build.json');const build=await response.json();$('build-date').textContent='Site built '+dateLabel(build.built_at)+'. Source checks run weekly; the source date above may differ.';}catch{}
}
start();
