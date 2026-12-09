// Builds one self-contained index.html: the bundle is inlined into src/template.html.
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

process.chdir(import.meta.dirname);
const result = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, logLevel: 'error' });
const bundle = result.outputFiles[0].text.replaceAll('</script', '<\\/script');
const template = await readFile('src/template.html', 'utf8');
// A function as the replacement keeps "$" sequences in the bundle literal.
const page = template.replace('/*BUNDLE*/', () => bundle);
await writeFile('index.html', page);
console.log(`index.html ${page.length} bytes`);
