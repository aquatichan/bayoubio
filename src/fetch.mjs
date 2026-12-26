// Refresh data/snapshot/ from the public GBIF occurrence search API (no key).
// Keeps only the fields the build uses; observer names are never stored.
// Counts drift as GBIF grows, so a refresh can change published numbers.
import { writeFileSync, mkdirSync } from 'node:fs';

const SPECIES = {
  eichhornia: 'Eichhornia crassipes', salvinia: 'Salvinia molesta',
  pomacea_maculata: 'Pomacea maculata', pomacea_canaliculata: 'Pomacea canaliculata',
  triadica: 'Triadica sebifera',
};
const OUT = new URL('../data/snapshot/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const fetched = new Date().toISOString().slice(0, 16) + 'Z';
const datasetKeys = new Set();

for (const [file, scientificName] of Object.entries(SPECIES)) {
  const records = [];
  let gbifCount = 0;
  for (let offset = 0; ; offset += 300) {
    const q = new URLSearchParams({ scientificName, hasCoordinate: 'true', limit: '300', offset: String(offset) });
    const res = await fetch(`https://api.gbif.org/v1/occurrence/search?${q}&decimalLatitude=29.5,30.1&decimalLongitude=-95.9,-95.0`);
    if (!res.ok) throw new Error(`GBIF ${res.status} for ${scientificName}`);
    const page = await res.json();
    gbifCount = page.count;
    for (const r of page.results) records.push({
      key: r.key, lon: r.decimalLongitude, lat: r.decimalLatitude,
      uncertaintyM: r.coordinateUncertaintyInMeters ?? null, year: r.year ?? null,
      basis: r.basisOfRecord, license: (r.license ?? 'unspecified').replace(/.*licenses?\/|.*publicdomain\/|\/(4\.0|1\.0)\/legalcode/g, ''),
      datasetKey: r.datasetKey,
    });
    if (page.endOfRecords) break;
  }
  records.forEach(r => datasetKeys.add(r.datasetKey));
  records.sort((a, b) => a.key - b.key);
  writeFileSync(new URL(`${file}.json`, OUT), JSON.stringify({ scientificName, fetched, gbifCount, records }) + '\n');
  console.log(`${scientificName}: ${records.length} of ${gbifCount}`);
}

// Dataset titles and DOIs, so every contributing dataset can be credited.
const datasets = {};
for (const key of [...datasetKeys].sort()) {
  const res = await fetch(`https://api.gbif.org/v1/dataset/${key}`);
  if (!res.ok) throw new Error(`GBIF ${res.status} for dataset ${key}`);
  const d = await res.json();
  datasets[key] = { title: d.title, doi: d.doi ?? null };
}
writeFileSync(new URL('datasets.json', OUT), JSON.stringify(datasets, null, 1) + '\n');
console.log(`${datasetKeys.size} datasets`);
