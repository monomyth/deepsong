import { readFileSync, writeFileSync } from 'node:fs';
const load = (file, encoding = 'utf8') => readFileSync(new URL(file, import.meta.url), encoding);
const page = load('src/page.html.in');
const parts = {
  css: load('src/style.css').replace('FONTDATA', load('fonts/geist.woff2', 'base64')),
  licenses: load('vendor/three-LICENSE.txt') + '\n' + load('fonts/geist-OFL.txt'),
  three: load('vendor/three.min.js'),
  song: load('src/humpback.mp3', 'base64'),
  js: ['math', 'sea', 'whale', 'creatures', 'audio', 'game', 'view', 'main']
    .map((name) => load('src/' + name + '.js'))
    .join('\n'),
};
const html = page.replace(/{{(\w+)}}/g, (_, key) => {
  if (!(key in parts)) throw Error(key);
  return parts[key];
});
writeFileSync(new URL('index.html', import.meta.url), html);
console.log('Built DeepSong, ' + Buffer.byteLength(html) + ' bytes');
