import {mountOpposites} from './opposites.mjs';
import {names} from './species.mjs';
import {birdnet,interpretation} from './survey-model.mjs';

const $ = id=>document.getElementById(id);
const el = (tag, text, cls='')=>{
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  return node;
};
const signed = n=>(n>0?'+':'')+String(n).replace('-', '−')+'%';

function draw(id, row, scale) {
  const card = $(id+'-trend');
  card.replaceChildren();
  if (!row) {
    card.append(el('h3','No regional estimate'),el('p','The survey has no estimate for this species, region and period. Try Canada or another region. Missing evidence does not mean there are no birds here.'));
    return;
  }
  const [low, rate, high] = row.rates;
  const head = el('div','','trend-heading');
  head.append(el('strong',signed(rate)),el('span','per year · '+row.from+'–'+row.to));
  const graph = el('div','','trend-plot');
  graph.setAttribute('aria-hidden','true');
  const interval = el('span','','trend-interval'), dot = el('span','','trend-dot');
  interval.style.left = 50+50*low/scale+'%';
  interval.style.width = 50*(high-low)/scale+'%';
  dot.style.left = 50+50*rate/scale+'%';
  graph.append(interval,dot);
  const axis = el('div','','trend-axis');
  axis.setAttribute('aria-hidden','true');
  for (const n of [-scale,0,scale]) axis.append(el('span',signed(n)));
  card.append(head,graph,axis,el('h3',interpretation(row.rates)),
    el('p','95% interval '+signed(low)+' to '+signed(high)),
    el('p',row.reliability+' reliability · '+row.routes+' route'+(row.routes===1?'':'s'),'trend-routes'));
}

export function setupSurvey(listen) {
  const species = $('survey-bird'), period = $('survey-period'), status = $('survey-status');
  const west = $('survey-west'), east = $('survey-east'), detection = $('detection');
  let audio = 'Gavia immer', data, groups = [], ticket = 0;
  const active = ()=>groups[detection.selectedIndex];
  function render() {
    const group = active();
    if (group) {
      const score = group.low===group.high ? group.low : group.low+' to '+group.high;
      const message = group.corrected ? 'Your selection.' : group.match ? 'Exact match.' : 'Unmatched. Choose a species below if you can verify it.';
      $('detection-status').textContent = group.label+' · '+group.count+' detection'+(group.count===1?'':'s')+
        ' · Confidence '+score+'. '+message;
    }
    const bird = data.species[species.value];
    $('survey-listen').disabled = !bird;
    $('survey-note').textContent = bird ? species.value+' · '+bird.label+' ('+bird.code+')' : 'An exact species identification is needed to compare regions.';
    const a = bird?.regions[west.value]?.[period.value], b = bird?.regions[east.value]?.[period.value];
    document.querySelector('#trends .survey-cards').hidden = !bird;
    document.querySelector('#trends .survey-key').hidden = !bird;
    if (!bird) return;
    const scale = Math.max(1,Math.ceil(Math.max(...[a,b].flatMap(r=>(r?.rates||[]).map(Math.abs)))));
    draw('west',a,scale);
    draw('east',b,scale);
  }
  function chooseDetection() {
    const group = active();
    species.value = group.corrected ?? group.match;
    render();
  }
  function clear() {
    ticket++;
    groups = [];
    detection.replaceChildren();
    $('birdnet').value = '';
    $('detections').hidden = $('birdnet-clear').hidden = true;
    $('survey-picker').firstElementChild.textContent = 'Choose a species';
    status.textContent = '';
    species.value = Object.hasOwn(names,audio) ? audio : 'Gavia immer';
    render();
  }
  $('birdnet').onchange = async event=>{
    const file = event.target.files[0];
    if (!file) return;
    clear();
    const generation = ticket;
    try {
      if (file.size>5000000) throw Error('Choose a BirdNET CSV up to 5 MB.');
      const text = await file.text();
      if (generation!==ticket) return;
      const result = birdnet(text);
      groups = result.groups;
      const matched = groups.filter(g=>g.match).length;
      status.textContent = result.total+' detections · '+matched+' of '+groups.length+' names matched · '+result.invalid+' rows skipped.';
      for (const g of groups) detection.add(new Option(g.label+(g.match?'':' · unmatched')));
      $('detections').hidden = $('birdnet-clear').hidden = false;
      $('survey-picker').firstElementChild.textContent = 'Confirm or correct species';
      chooseDetection();
    } catch (error) {
      if (generation===ticket) status.textContent = error.message;
    }
  };
  $('birdnet-clear').onclick = ()=>{clear();$('birdnet').focus()};
  detection.onchange = chooseDetection;
  species.onchange = ()=>{
    const group = active();
    if (group) {
      group.corrected = species.value===group.match ? undefined : species.value;
      detection.selectedOptions[0].textContent = group.label+(group.corrected?' · corrected':group.match?'':' · unmatched');
    }
    render();
  };
  for (const control of [period,west,east]) control.onchange = render;
  $('survey-listen').onclick = ()=>{
    if (!listen(species.value)) $('survey-note').textContent = 'No recordings available for '+names[species.value]+' in the current collection.';
  };
  fetch('./data/survey-2024.json').then(response=>response.json()).then(result=>{
    data = result;
    species.add(new Option('Select a species',''));
    species.options[0].disabled = true;
    for (const [name,label] of Object.entries(names).sort((a,b)=>a[1].localeCompare(b[1]))) {
      species.add(new Option(label,name));
    }
    for (const region of data.regions) {
      for (const select of [west,east]) select.add(new Option(region.replace('-and-',' and '),region));
    }
    east.selectedIndex = 1;
    $('survey-edition').textContent = 'Survey version '+data.edition+' · Retrieved '+data.retrieved+'. Published independently of the weekly recording collection.';
    clear();
    $('survey-ready').hidden = $('birdnet').disabled = false;
    mountOpposites(data,listen);
  }).catch(()=>{status.textContent = 'The survey could not load. Reload to retry. The listening controls above work independently.'});
  return name=>{
    if (audio===name || !Object.hasOwn(names,name)) return;
    audio = name;
    if (!data || groups.length) return;
    species.value = name;
    render();
  };
}
