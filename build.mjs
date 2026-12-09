// Builds two things:
//   dist/pixelfps.min.js  the library as one minified ES module (three stays an import)
//   index.html            the demo, one self-contained file with the bundle inlined
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

process.chdir(import.meta.dirname);

await build({ entryPoints: ['src/pixelfps.js'], bundle: true, format: 'esm', minify: true, external: ['three'], outfile: 'dist/pixelfps.min.js', logLevel: 'error' });

const result = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, logLevel: 'error' });
const bundle = result.outputFiles[0].text.replaceAll('</script', '<\\/script');
const template = await readFile('src/template.html', 'utf8');
// A function as the replacement keeps "$" sequences in the bundle literal.
const page = template.replace('/*BUNDLE*/', () => bundle);
await writeFile('index.html', page);
console.log(`index.html ${page.length} bytes`);
