import {matches,pick,values,direction,periodKey} from './crossings.mjs';
const $=id=>document.getElementById('turn-'+id);
function make(tag,text){
  const el=document.createElement(tag);
  if(text!==undefined)el.textContent=text;
  return el;
}
const pct=n=>(n<0?'−':n>0?'+':'')+Math.abs(n)+'%';
const pretty=s=>s.replace('-and-',' and ');
export function mountOpposites(data,listen){
  const list=matches(data);
  const initial=pick(list,location.search);
  if(!initial)return;
  let {pair,recent}=initial;
  const panel=document.getElementById('opposites');
  $('select').replaceChildren(...list.map(p=>new Option(p.codes.join(' / ')+' · '+p.birds.map(b=>b.label).join(' + '),p.id)));
  $('rules').textContent='The '+list.length+' examples use two birds with opposite trends in two regions over the same long period. All four long-term estimates have Medium or High reliability and intervals clear of zero. Switch to the shorter period to see what still holds.';
  $('source').href=data.source;
  $('warning').hidden=!initial.missing;
  function draw(write){
    $('select').value=pair.id;
    $('birds').replaceChildren();
    $('proof').replaceChildren();
    $('note').hidden=true;
    for(const [term,isShort] of [['long',false],['short',true]]){
      const dates=values(pair,isShort).find(Boolean);
      $(term).textContent=dates?dates.from+'–'+dates.to:'Unavailable';
      $(term).disabled=!dates;
      $(term).setAttribute('aria-pressed',recent===isShort);
    }
    $('west').textContent=pretty(pair.regions[0]);
    $('east').textContent=pretty(pair.regions[1]);
    const rows=values(pair,recent);
    const dates=rows.find(Boolean);
    $('dates').textContent='Average change per year in relative abundance'+(dates?' · '+dates.from+'–'+dates.to:'');
    for(const [i,bird] of pair.birds.entries()){
      const tr=make('tr'),label=make('th');
      label.scope='row';
      const icon=make('span');
      icon.className='turn-bird '+bird.code;
      icon.setAttribute('aria-hidden','true');
      const button=make('button','Find recordings');
      button.type='button';
      button.setAttribute('aria-label','Find recordings of '+bird.label);
      button.onclick=()=>{
        $('note').hidden=listen(bird.name);
        if($('note').hidden){
          const url=new URL(location.href);
          url.searchParams.delete('turn');
          url.searchParams.delete('period');
          url.hash='workspace';
          window.history.replaceState(null,'',url);
        }
        $('note').textContent='No recordings for '+bird.label+' in the current collection.';
      };
      const title=make('div',bird.label);
      title.append(button);
      label.append(icon,title);
      tr.append(label);
      for(const [j,region] of pair.regions.entries()){
        const row=rows[2*i+j];
        const cell=make('td');
        const trend=direction(row);
        cell.className='turn-'+trend;
        const status=make('span',trend);
        status.prepend(make('i'));
        status.firstChild.setAttribute('aria-hidden','true');
        cell.append(status,make('b',row?pct(row.rates[1]):'—'));
        tr.append(cell);
        const item=make('li');
        item.append(make('strong',bird.label+' ('+bird.code+') · '+pretty(region)),
          make('span',row?row.from+'–'+row.to+' · '+pct(row.rates[1])+' per year · 95% interval '+pct(row.rates[0])+' to '+pct(row.rates[2])+' · '+row.routes+' routes · '+row.reliability+' reliability':'No estimate'));
        $('proof').append(item);
      }
      $('birds').append(tr);
    }
    const unclear=rows.filter(x=>direction(x)==='Uncertain').length;
    const states=rows.map(direction);
    const flips=rows.every(Boolean)&&states[0]===states[3]&&states[1]===states[2]&&states[0]!==states[1];
    $('answer').textContent=!rows.every(Boolean)?'Some estimates are unavailable for this period.':
      unclear?unclear+' of 4 trends '+(unclear===1?'is':'are')+' uncertain. The interval includes zero in each of those cases.':
      'The two regions no longer show a complete reversal.';
    if(flips&&!unclear&&rows.every(Boolean)){
      const up=states[0]==='Up'?0:1;
      $('answer').textContent=pair.birds[up].label+' abundance rose in '+pretty(pair.regions[0])+' and fell in '+pretty(pair.regions[1])+'. The '+pair.birds[1-up].label+' did the reverse.';
    }
    $('fields').textContent='In ECCC’s '+data.edition+' survey file (retrieved '+data.retrieved+'), filter species and region_en to the names above and trend_period_en to '+periodKey(recent)+'. Read trend_tendence and its 0.025 and 0.975 quantiles.';
    const url='?turn='+pair.id+'&period='+(recent?'short':'long')+'#opposites';
    $('share').href=url;
    if(write){
      $('warning').hidden=true;
      window.history.replaceState(null,'',url);
    }
  }
  $('long').onclick=()=>{recent=false;draw(true)};
  $('short').onclick=()=>{recent=true;draw(true)};
  $('select').onchange=()=>{pair=list[$('select').selectedIndex];draw(true)};
  $('next').onclick=()=>{pair=list[(list.indexOf(pair)+1)%list.length];draw(true)};
  draw(false);
  $('invite').hidden=false;panel.hidden=false;
  if(location.hash==='#opposites'||new URLSearchParams(location.search).has('turn')){
    const view=()=>panel.scrollIntoView({behavior:'instant'});
    view();
    // Loading the recording list can move this section after the first paint.
    if(!document.getElementById('bird').options.length){
      const observer=new MutationObserver(()=>{observer.disconnect();if(location.hash==='#opposites')view()});
      observer.observe(document.getElementById('bird'),{childList:true});
    }
  }
}
