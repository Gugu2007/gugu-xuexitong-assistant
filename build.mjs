import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));

const PARTS = [
    'src/01-core.js',
    'src/02-ai.js',
    'src/03-font.js',
    'src/04-matcher.js',
    'src/05-engine.js',
    'src/06-adapters.js',
    'src/07-runner.js',
    'src/08-ui.js',
    'src/09-main.js',
    'vendor/typr-md5.js'
];

const meta = readFileSync(resolve(ROOT, 'src/meta.js'), 'utf8').trimEnd();
const body = PARTS.map((rel) => readFileSync(resolve(ROOT, rel), 'utf8').trim()).join('\n\n');

const output = `${meta}

(() => {
'use strict';

${body}

})();
`;

const distPath = resolve(ROOT, 'dist/Gugu刷课脚本-v5.user.js');
const desktopOut = 'C:\\Users\\95898\\Desktop\\素材2\\Gugu刷课脚本-v5.user.js';

mkdirSync(dirname(distPath), { recursive: true });
writeFileSync(distPath, output, 'utf8');
writeFileSync(desktopOut, output, 'utf8');

const lines = output.split(/\r?\n/).length;
const bytes = Buffer.byteLength(output, 'utf8');
console.log(`Built successfully: ${lines} lines, ${(bytes / 1024).toFixed(1)} KB`);
console.log(`  -> ${distPath}`);
console.log(`  -> ${desktopOut}`);
