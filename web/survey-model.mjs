import {names} from './species.mjs';

const clean = value => value.trim().replace(/\s+/g,' ');
const scientific = new Map(Object.keys(names).map(s => [s.toLowerCase(), s]));

// Preserve quoted field boundaries even in ignored columns such as file paths.
// Stream rows to the reducer and never attach those columns to the resulting groups.
function* rows(text) {
  const header = text.split(/[\n\r]/, 1)[0];
  const delimiter = ['\t',';',','].find(c => header.includes(c)) || ',';
  let row = [], field = '', quoted = false, closed = false;
  const error = () => Error('Check the CSV quotation marks. Try exporting the file again.');
  for (let i=0; i<=text.length; i++) {
    const c = text[i] ?? '\n';
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i+1] === '"') { field += c; i++; }
      else { quoted = false; closed = true; }
    } else if (c === delimiter || c === '\r' || c === '\n') {
      row.push(field);
      if (row.length > 128) throw Error('Choose a CSV with at most 128 columns.');
      field = ''; closed = false;
      if (c !== delimiter) {
        if (row.some(v => v.trim())) yield row;
        row = [];
      }
    } else if (c === '"' && !field && !closed) quoted = true;
    else if (c === '"' || closed) throw error();
    else field += c;
  }
  if (quoted) throw error();
}

export function birdnet(text) {
  const records = rows(text.replace(/^\uFEFF/, ''));
  const header = (records.next().value ?? []).map(x => x.toLowerCase().replace(/[_\s]+/g,''));
  if (!['scientificname','confidence'].every(key => header.filter(x=>x===key).length===1)) {
    throw Error('Choose a BirdNET CSV with one Scientific name and one Confidence column.');
  }
  const sci = header.indexOf('scientificname'), score = header.indexOf('confidence');
  let invalid = 0, total = 0;
  const groups = new Map();
  for (const row of records) {
    if (++total>50000) throw Error('Choose up to 50,000 detections at a time.');
    const label = clean(row[sci] ?? ''), value = (row[score] ?? '').trim();
    if (row.length !== header.length || !label || label.length > 128 ||
        !/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || +value>1) {
      invalid++;
      continue;
    }
    const key = label.toLowerCase();
    const group = groups.get(key) ?? {label, match:scientific.get(key) ?? '', count:0, low:1, high:0};
    group.count++;
    group.low = Math.min(group.low, +value);
    group.high = Math.max(group.high, +value);
    groups.set(key, group);
    if (groups.size>1000) throw Error('Choose a smaller file with up to 1,000 different names.');
  }
  if (!groups.size) throw Error('No usable detections. Check the scientific names and confidence values from 0 to 1.');
  return {groups:[...groups.values()], total:total-invalid, invalid};
}

export function interpretation(rates) {
  const [low,,high] = rates;
  if (low>0) return 'Increase';
  if (high<0) return 'Decline';
  return 'Direction uncertain';
}
