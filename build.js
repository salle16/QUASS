// node build.js <dossier banque> <sortie dir>
//   Lit chaque fichier banque/Banque_questions_<classe>_….xlsx (une banque par classe : 3e, 4e, 5e…)
//   avec ses images dans banque/schemas_<classe>/ (ou banque/schemas/ pour la 3e).
// Ancienne forme, toujours acceptée : node build.js <banque.xlsx> <dossier schemas> <sortie dir>
const fs = require('fs'), path = require('path');
const XLSX = require(path.join(__dirname, 'src/xlsx.mini.min.js'));
global.XLSX = XLSX;
const QCore = require(path.join(__dirname, 'src/core.js'));
const args = process.argv.slice(2);
let sources, outDir;
if (/\.xlsx$/i.test(args[0])) { sources = [[args[0], args[1]]]; outDir = args[2]; }
else {
  const dir = args[0]; outDir = args[1];
  sources = fs.readdirSync(dir).filter(f => /^Banque_questions_.*\.xlsx$/i.test(f)).sort().map(f => {
    const lv = (f.match(/^Banque_questions_([^_]+)_/i) || [])[1] || '';
    const sch = [path.join(dir, 'schemas_' + lv), path.join(dir, 'schemas')].find(d => fs.existsSync(d));
    return [path.join(dir, f), sch];
  });
}
const banks = sources.map(([xlsxPath, schDir]) => {
  const wb = XLSX.read(fs.readFileSync(xlsxPath), { type: 'buffer' });
  const name = wb.SheetNames.find(n => QCore.plain(n).startsWith('question')) || wb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { defval: '', raw: false });
  const questions = rows.map(QCore.fromRow).filter(Boolean);
  const images = {};
  if (schDir) for (const f of fs.readdirSync(schDir)) if (/\.png$/i.test(f)) images[f.replace(/\.png$/i, '')] = 'data:image/png;base64,' + fs.readFileSync(path.join(schDir, f)).toString('base64');
  const base = path.basename(xlsxPath, '.xlsx');
  const level = (base.match(/^Banque_questions_([^_]+)_/i) || [])[1] || base;
  console.log(level, 'questions', questions.length, 'images', Object.keys(images).join(','));
  return { name: base, level, questions, images };
});
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'banks.json'), JSON.stringify(banks));
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const fill = (html) => html.split('/*CORE_CSS*/').join(src('core.css')).split('/*CORE_JS*/').join(src('core.js'))
  .split('/*XLSX*/').join(src('xlsx.mini.min.js').replace(/<\/script/gi, '<\\/script')).split('/*DATA*/null').join(JSON.stringify(banks).replace(/<\//g, '<\\/'));
fs.writeFileSync(path.join(outDir, 'puissance4.html'), fill(src('p4.html')));
const fillAll = h => fill(h).split('/*QRCODE*/').join(src('qrcode.js')).split('<!--ICONS-->').join(src('icons.html'))
  .split('/*ICONSVG*/').join(src('icon_svg.txt').trim()).split('/*SEASON_CSS*/').join(src('season.css')).split('/*SEASON_JS*/').join(src('season.js')).split('/*AVATARS_JS*/').join(src('avatars.js'));
const web = path.join(__dirname, 'server/web'); fs.mkdirSync(web, { recursive: true });
fs.writeFileSync(path.join(web, 'prof.html'), fillAll(src('prof.html')));
fs.writeFileSync(path.join(web, 'eleve.html'), fillAll(src('eleve.html')));
fs.copyFileSync(path.join(outDir, 'puissance4.html'), path.join(web, 'puissance4.html'));
