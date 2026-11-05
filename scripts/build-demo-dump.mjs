import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const sourceDump = resolve(process.argv[2] ?? 'D:/DESCARGAS 2024/sofia_local.sql');
const seedFile = join(process.cwd(), 'src', 'sofia_demo_seed.sql');
const outFile = join(process.cwd(), 'src', 'sofia_local_demo_full.sql');

const dump = readFileSync(sourceDump, 'utf8').trimEnd();
const seed = readFileSync(seedFile, 'utf8').trim();

writeFileSync(
  outFile,
  `${dump}\n\n-- --------------------------------------------------------\n-- Datos demo adicionales\n-- --------------------------------------------------------\n\n${seed}\n`,
  'utf8',
);

console.log(`Dump combinado generado: ${outFile}`);
