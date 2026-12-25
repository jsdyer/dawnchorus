// Find two species that trade directions across the same two regions.
// Include whole intervals on opposite sides of zero, never the sign alone.
export const coastPair='BC.NS.BCCH.WTSP';
const regionCodes={
  'British Columbia':'BC','Nova Scotia':'NS',Alberta:'AB',Manitoba:'MB',
  'New Brunswick':'NB','Newfoundland-and-Labrador':'NL','Northwest Territories':'NT',
  Ontario:'ON','Prince Edward Island':'PE',Quebec:'QC',Saskatchewan:'SK','Yukon Territory':'YT'
};
export function direction(row){
  if(!row)return 'Missing';
  return row.rates[0]>0?'Up':row.rates[2]<0?'Down':'Uncertain';
}
function chooseTwo(list){
  return list.flatMap((item,i)=>list.slice(i+1).map(next=>[item,next]));
}
export const periodKey=recent=>recent?'Short-term':'Long-term';
export function values(pair,recent){
  return pair.birds.flatMap(b=>pair.regions.map(region=>b.regions[region]?.[periodKey(recent)]));
}
export function matches(data){
  const birds=Object.entries(data.species).map(([name,b])=>({...b,name}));
  const list=[];
  for(const regions of chooseTwo(data.regions.filter(r=>Object.hasOwn(regionCodes,r)))){
    const split=birds.filter(bird=>{
      const rows=values({birds:[bird],regions},false);
      return rows.every(r=>r&&['High','Medium'].includes(r.reliability))&&
        ['Up','Down'].every(d=>rows.some(row=>direction(row)===d));
    });
    for(const birds of chooseTwo(split)){
      const pair={regions,birds};
      const rows=values(pair,false);
      if(direction(rows[0])===direction(rows[2])||
          !rows.every(r=>r.from===rows[0].from&&r.to===rows[0].to))continue;
      const codes=regions.map(r=>regionCodes[r]);
      list.push({...pair,codes,id:[...codes,...birds.map(b=>b.code)].join('.')});
    }
  }
  return list;
}
export function pick(list,search){
  const params=new URLSearchParams(search);
  if(!list.length)return null;
  const pair=list.find(p=>p.id===params.get('turn'))||list.find(p=>p.id===coastPair)||list[0];
  return {pair,recent:params.get('period')==='short',
    missing:(params.has('turn')&&params.get('turn')!==pair.id)||
      (params.has('period')&&!['short','long'].includes(params.get('period')))};
}
