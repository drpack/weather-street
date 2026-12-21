const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const avatar = fs.readFileSync(path.join(root, 'avatar3d.js'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const csv = fs.readFileSync(path.join(root, 'odezhda_po_pogode.csv'), 'utf8');
const svg = fs.readFileSync(path.join(root, 'assets', 'icon.svg')).toString('base64');
const avatarFront = fs.readFileSync(path.join(root, 'assets', 'avatar-front.png')).toString('base64');
html = html.replace(/\s*<link rel="manifest"[^>]*>/, '');
html = html.replace('<link rel="icon" href="./assets/icon.svg" type="image/svg+xml" />', `<link rel="icon" href="data:image/svg+xml;base64,${svg}" type="image/svg+xml" />`);
html = html.replace('<link rel="stylesheet" href="./styles.css" />', `<style>\n${css}\n</style>`);
html = html.replaceAll('./assets/avatar-front.png', `data:image/png;base64,${avatarFront}`);
html = html.replace('<script src="./avatar3d.js" defer></script>', `<script>\n${avatar}\n</script>`);
html = html.replace('<script src="./app.js" defer></script>', `<script>window.__WEATHER_STREET_TABLE_TEXT = ${JSON.stringify(csv)};\n${app}\n</script>`);
fs.writeFileSync(path.join(root, 'preview.html'), html, 'utf8');
console.log('Created standalone demo preview.html.');
