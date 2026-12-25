import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matches,direction,values,pick,coastPair} from '../web/crossings.mjs';
import fs from 'node:fs';
const source=JSON.parse(fs.readFileSync(new URL('../data/survey-2024.json',import.meta.url)));
const list=matches(source);
test('Every example reverses across regions and species with comparable dates',()=>{
  assert.equal(new Set(list.map(p=>p.id)).size,40);
  assert.equal(list.length,40);
  for(const pair of list){
    const long=values(pair,false);
    assert.ok(long.every(r=>r.from===1970&&r.to===2024&&['High','Medium'].includes(r.reliability)));
    assert.ok(values(pair,true).every(r=>r.from===2014&&r.to===2024));
    const [a,b,c,d]=long.map(direction);
    assert.deepEqual([a,b],[d,c]);
    assert.deepEqual([a,b].sort(),['Down','Up']);
    assert.equal(pick(list,'?turn='+pair.id).pair,pair);
  }
});
test('B.C. and Nova Scotia change with the observation period',()=>{
  const {pair,missing}=pick(list,'');
  assert.ok(!missing);
  assert.equal(pair.id,coastPair);
  assert.deepEqual(values(pair,false).map(r=>r.rates[1]),[-1.04,2.46,2.48,-2.43]);
  assert.deepEqual(values(pair,true).map(direction),['Uncertain','Uncertain','Up','Uncertain']);
  assert.equal(direction({rates:[-1,-0.2,0]}),'Uncertain');
  assert.equal(direction(null),'Missing');
  assert.ok(pick(list,'?turn=unknown').missing);
  assert.equal(pick([],''),null);
});
test('Exclude unreliable or nonconcurrent periods and allow a new species',()=>{
  const d=structuredClone(source);
  const b=d.species['Poecile atricapillus'];
  d.species.extra={...structuredClone(b),code:'TEST'};
  assert.ok(matches(d).some(p=>p.id.includes('TEST')));
  const r=b.regions['Nova Scotia']['Long-term'];
  r.reliability='Low';
  assert.ok(!matches(d).some(p=>p.id===coastPair));
  r.reliability='High';r.from++;
  assert.ok(!matches(d).some(p=>p.id===coastPair));
});
