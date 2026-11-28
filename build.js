// node build.js <banque.xlsx> <dossier schemas> <sortie dir>
const fs = require('fs'), path = require('path');
const XLSX = require(path.join(__dirname, 'src/xlsx.mini.min.js'));
global.XLSX = XLSX;
const QCore = require(path.join(__dirname, 'src/core.js'));
const [xlsxPath, schDir, outDir] = process.argv.slice(2);
const wb = XLSX.read(fs.readFileSync(xlsxPath), { type: 'buffer' });
const name = wb.SheetNames.find(n => QCore.plain(n).startsWith('question')) || wb.SheetNames[0];
const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { defval: '', raw: false });
const questions = rows.map(QCore.fromRow).filter(Boolean);
const images = {};
for (const f of fs.readdirSync(schDir)) if (/\.png$/i.test(f)) images[f.replace(/\.png$/i, '')] = 'data:image/png;base64,' + fs.readFileSync(path.join(schDir, f)).toString('base64');
const bank = { name: path.basename(xlsxPath, '.xlsx'), questions, images };
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'bank.json'), JSON.stringify(bank));
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const fill = (html) => html.split('/*CORE_CSS*/').join(src('core.css')).split('/*CORE_JS*/').join(src('core.js'))
  .split('/*XLSX*/').join(src('xlsx.mini.min.js').replace(/<\/script/gi, '<\\/script')).split('/*DATA*/null').join(JSON.stringify(bank).replace(/<\//g, '<\\/'));
fs.writeFileSync(path.join(outDir, 'puissance4.html'), fill(src('p4.html')));
const fillAll = h => fill(h).split('/*QRCODE*/').join(src('qrcode.js')).split('<!--ICONS-->').join(src('icons.html'))
  .split('/*ICONSVG*/').join(src('icon_svg.txt').trim()).split('/*SEASON_CSS*/').join(src('season.css')).split('/*SEASON_JS*/').join(src('season.js')).split('/*AVATARS_JS*/').join(src('avatars.js'));
const web = path.join(__dirname, 'server/web'); fs.mkdirSync(web, { recursive: true });
fs.writeFileSync(path.join(web, 'prof.html'), fillAll(src('prof.html')));
fs.writeFileSync(path.join(web, 'eleve.html'), fillAll(src('eleve.html')));
fs.copyFileSync(path.join(outDir, 'puissance4.html'), path.join(web, 'puissance4.html'));
console.log('questions', questions.length, 'images', Object.keys(images).join(','));
