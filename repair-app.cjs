const fs = require('node:fs');
const vm = require('node:vm');

const original = fs.readFileSync('app.js', 'utf8');
const lines = original.split(/\r?\n/);

if (
    lines[851]?.trim() !== '};' ||
    lines[852]?.trim() !== ');' ||
    lines[892]?.trim() !== '};' ||
    !lines[893]?.includes('async function restoreSpotifyCallback')
) {
    throw new Error('The file has changed. Nothing was overwritten.');
}

lines.splice(852, 41);

const fixed = lines
    .join('\n')
    .replace(/'connectYoutube'/g, "'connectYouTube'");

new vm.Script(fixed, { filename: 'app.js' });

fs.copyFileSync('app.js', '../app.js.backup-' + Date.now());
fs.writeFileSync('app.js', fixed, 'utf8');

console.log('app.js replaced and syntax checked successfully.');
