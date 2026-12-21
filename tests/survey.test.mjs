import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {birdnet,interpretation} from '../web/survey-model.mjs';
import {names} from '../web/species.mjs';

test('BirdNET names and confidence survive quoting, ignored paths and BOM',()=>{
  const csv='\uFEFFStart (s),End (s),Scientific name,Common name,Confidence,File\r\n'+
    '0,3,"Gavia immer","Loon, Common",0.925,"private ""dir""\ntest.wav"\r\n'+
    '3,6,gavia   immer,Loon,.54,private.wav\r\n'+
    '6,9,Gavia sp.,Common Loon,0.99,"private,2.wav"\r\n';
  const result=birdnet(csv);
  assert.deepEqual(result.groups[0],{label:'Gavia immer',count:2,match:'Gavia immer',low:.54,high:.925});
  assert.equal(result.groups[1].match,'');
  assert.equal(result.total,3);
  assert.doesNotMatch(JSON.stringify(result),/private|\.wav/);
});
test('bad rows are counted, malformed files report errors',()=>{
  const header='scientific_name;Confidence\n';
  assert.equal(birdnet(header+'Gavia immer;1\nTurdus migratorius;2\n;0.4\nGavia immer;').invalid,3);
  assert.throws(()=>birdnet(header+'Gavia immer;NaN'),/No usable/);
  assert.throws(()=>birdnet(header+'"Gavia immer;0.92'),/quotation/);
  assert.throws(()=>birdnet('Common name,Confidence\nRobin,1'),/Scientific name/);
  assert.throws(()=>birdnet('Scientific Name,Confidence,Confidence\nA,0,1'),/Scientific name/);
  assert.throws(()=>birdnet(header+'Robin;1\n'.repeat(50001)),/50,000/);
});
test('intervals overlapping or touching zero show uncertainty',()=>{
  assert.equal(interpretation([-2,-1,1]),'Direction uncertain');
  assert.equal(interpretation([0,1,2]),'Direction uncertain');
  assert.equal(interpretation([-2,-1,-0.0001]),'Decline');
  assert.equal(interpretation([0.1,2,3]),'Increase');
});
test('survey covers the roster and keeps absent regional estimates absent',()=>{
  const d=JSON.parse(readFileSync(new URL('../data/survey-2024.json',import.meta.url)));
  assert.deepEqual(Object.keys(d.species).sort(),Object.keys(names).sort());
  assert.equal(d.species['Zonotrichia leucophrys'].regions['Nova Scotia'],undefined);
  assert.deepEqual(d.species['Gavia immer'].regions['Nova Scotia']['Short-term'].rates,[-5.23,-2.66,.0457]);
  let count=0;
  for(const bird of Object.values(d.species)){
    assert.ok(bird.regions.Canada);
    for(const [region,rows] of Object.entries(bird.regions)){
      assert.ok(d.regions.includes(region));
      for (const row of Object.values(rows)){
        const [low,mid,high]=row.rates;
        assert.ok(low<=mid&&mid<=high&&row.from<row.to&&row.to===2024&&row.routes>0);
        count++;
      }
    }
  }
  assert.equal(count,1116);
});
