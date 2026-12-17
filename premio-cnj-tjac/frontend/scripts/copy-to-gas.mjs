// Copia o build (arquivo único) para a pasta do projeto Apps Script.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../dist/index.html');
const dst = resolve(here, '../../apps-script/Index.html');
let html = readFileSync(src, 'utf8');
// Servido com HtmlService.createHtmlOutputFromFile (sem template), portanto "<?" no bundle não é problema.
writeFileSync(dst, html);
console.log(`Index.html gerado em ${dst} (${(html.length / 1024).toFixed(0)} KB)`);
