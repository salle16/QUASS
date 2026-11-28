/* Avatars Quass : 12 monstres (m1…m12) et 12 super-héros (h1…h12), dessinés en SVG */
const Avatars = (() => {
  const INK = '#1f2430';
  // [couleur, forme, yeux, extra, bouche, nom]
  const M = [
    ['#7bc950', 'round', 1, 'horns', 'teeth', 'Grumo'], ['#ff7a59', 'tall', 2, 'antenna', 'smile', 'Zibo'],
    ['#8e7cf0', 'square', 3, 'spikes', 'fang', 'Kraku'], ['#3bbfd1', 'round', 2, 'ears', 'teeth', 'Blop'],
    ['#f4c430', 'tall', 1, 'antenna', 'fang', 'Pikou'], ['#e85d9b', 'square', 2, 'horns', 'smile', 'Rosa'],
    ['#4f8ef7', 'round', 3, 'horns', 'smile', 'Glouk'], ['#ff9f1c', 'square', 1, 'ears', 'teeth', 'Mandarin'],
    ['#2ec4b6', 'tall', 3, 'spikes', 'teeth', 'Splash'], ['#a3d977', 'square', 2, 'antenna', 'fang', 'Brokko'],
    ['#c06c84', 'round', 2, 'spikes', 'fang', 'Ronchon'], ['#6c757d', 'tall', 2, 'horns', 'teeth', 'Caillou']];
  // [peau, cheveux, masque, costume, emblème, coiffure, nom]
  const H = [
    ['#f2c9a0', '#3b2a20', '#d62839', '#1d4ed8', 'star', 'short', 'Comète'], ['#8d5a3b', '#111', '#f4c430', '#7c3aed', 'bolt', 'spiky', 'Éclair'],
    ['#f6d5b8', '#e0a43a', '#0f766e', '#db2777', 'heart', 'long', 'Aurore'], ['#c68b59', '#2b1d14', '#1f2430', '#ea580c', 'moon', 'bun', 'Nova'],
    ['#ffe0c2', '#b23a1d', '#2563eb', '#16a34a', 'bolt', 'short', 'Turbo'], ['#5b3a29', '#111', '#e11d48', '#0ea5e9', 'star', 'long', 'Vega'],
    ['#eebb99', '#6b4226', '#7c3aed', '#f59e0b', 'moon', 'spiky', 'Orbite'], ['#a8714a', '#1a1a1a', '#16a34a', '#be185d', 'heart', 'bun', 'Rubis'],
    ['#f2c9a0', '#d9d9d9', '#0284c7', '#dc2626', 'bolt', 'spiky', 'Givre'], ['#7a4b33', '#3b2a20', '#f97316', '#0f766e', 'star', 'short', 'Volt'],
    ['#ffd9b8', '#5a3825', '#be185d', '#4338ca', 'moon', 'long', 'Lune'], ['#d19a6a', '#111', '#facc15', '#b91c1c', 'heart', 'short', 'Magma']];
  const ids = [...M.map((_, i) => 'm' + (i + 1)), ...H.map((_, i) => 'h' + (i + 1))];
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f))); return `rgb(${c(16)},${c(8)},${c(0)})`; };
  const eye = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="${x + r * .2}" cy="${y + r * .15}" r="${r * .45}" fill="${INK}"/><circle cx="${x + r * .35}" cy="${y - r * .1}" r="${r * .15}" fill="#fff"/>`;
  function monster([col, shape, ne, extra, mouth]) {
    const dk = shade(col, .7); let s = '';
    if (extra === 'horns') s += `<path d="M30 34 L24 10 L42 28Z M70 34 L76 10 L58 28Z" fill="#fff4d6" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    if (extra === 'antenna') s += `<path d="M40 30 L32 10 M60 30 L68 10" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="10" r="5" fill="${dk}" stroke="${INK}" stroke-width="2"/><circle cx="68" cy="10" r="5" fill="${dk}" stroke="${INK}" stroke-width="2"/>`;
    if (extra === 'ears') s += `<circle cx="20" cy="36" r="11" fill="${dk}" stroke="${INK}" stroke-width="2.5"/><circle cx="80" cy="36" r="11" fill="${dk}" stroke="${INK}" stroke-width="2.5"/>`;
    if (extra === 'spikes') s += `<path d="M26 34 L32 16 L40 30 L50 12 L60 30 L68 16 L74 34Z" fill="${dk}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    const body = shape === 'round' ? `<ellipse cx="50" cy="60" rx="34" ry="32"/>` : shape === 'tall' ? `<rect x="24" y="24" width="52" height="70" rx="26"/>` : `<rect x="16" y="30" width="68" height="60" rx="16"/>`;
    s += body.replace('/>', ` fill="${col}" stroke="${INK}" stroke-width="3"/>`);
    s += `<ellipse cx="50" cy="80" rx="18" ry="9" fill="${shade(col, 1.18)}" opacity=".7"/>`;
    s += ne === 1 ? eye(50, 50, 13) : ne === 2 ? eye(38, 50, 9) + eye(62, 50, 9) : eye(32, 53, 7) + eye(50, 44, 8) + eye(68, 53, 7);
    if (mouth === 'teeth') s += `<path d="M34 68 Q50 82 66 68 Z" fill="${INK}"/><path d="M38 69.5 L42 75 L46 71 M54 71 L58 75 L62 69.5" fill="#fff"/>`;
    if (mouth === 'smile') s += `<path d="M36 68 Q50 80 64 68" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><ellipse cx="30" cy="66" rx="5" ry="3" fill="#ff8fab" opacity=".7"/><ellipse cx="70" cy="66" rx="5" ry="3" fill="#ff8fab" opacity=".7"/>`;
    if (mouth === 'fang') s += `<path d="M38 70 Q50 76 62 70" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M42 71.5 L45 78 L48 73 M52 73 L55 78 L58 71.5" fill="#fff" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`;
    return s;
  }
  const EMB = {
    star: '<path d="M50 80 L53 87 L60 87 L54.5 91.5 L56.5 98 L50 94 L43.5 98 L45.5 91.5 L40 87 L47 87Z" fill="#ffd400" stroke="#1f2430" stroke-width="1.2"/>',
    bolt: '<path d="M53 80 L43 92 L50 92 L46 100 L57 87 L50 87Z" fill="#ffd400" stroke="#1f2430" stroke-width="1.2" stroke-linejoin="round"/>',
    heart: '<path d="M50 98 L41 89 A5 5 0 0 1 50 83 A5 5 0 0 1 59 89Z" fill="#ffd400" stroke="#1f2430" stroke-width="1.2"/>',
    moon: '<path d="M54 81 A9 9 0 1 0 54 99 A7 7 0 1 1 54 81Z" fill="#ffd400" stroke="#1f2430" stroke-width="1.2"/>'};
  function hero([skin, hair, mask, suit, emb, style]) {
    let s = `<path d="M22 100 L28 66 Q50 58 72 66 L78 100Z" fill="${shade(suit, .65)}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    s += `<path d="M26 100 Q28 74 50 72 Q72 74 74 100Z" fill="${suit}" stroke="${INK}" stroke-width="2.5"/>`;
    s += `<circle cx="50" cy="90" r="11" fill="#fff" stroke="${INK}" stroke-width="1.5"/>` + EMB[emb];
    if (style === 'long') s += `<path d="M26 44 Q26 20 50 20 Q74 20 74 44 L76 72 Q66 66 64 56 L36 56 Q34 66 24 72Z" fill="${hair}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    s += `<rect x="44" y="60" width="12" height="10" fill="${skin}" stroke="${INK}" stroke-width="2"/>`;
    s += `<circle cx="50" cy="44" r="22" fill="${skin}" stroke="${INK}" stroke-width="2.5"/>`;
    s += `<path d="M28 38 Q50 30 72 38 L72 48 Q61 54 50 47 Q39 54 28 48Z" fill="${mask}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    s += `<ellipse cx="40" cy="43" rx="5" ry="3.6" fill="#fff"/><ellipse cx="60" cy="43" rx="5" ry="3.6" fill="#fff"/><circle cx="41" cy="43.3" r="2" fill="${INK}"/><circle cx="61" cy="43.3" r="2" fill="${INK}"/>`;
    s += `<path d="M43 55 Q50 60 57 55" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`;
    if (style === 'short' || style === 'bun') s += `<path d="M28 38 Q28 20 50 20 Q72 20 72 38 Q62 28 50 30 Q38 28 28 38Z" fill="${hair}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    if (style === 'bun') s += `<circle cx="50" cy="15" r="8" fill="${hair}" stroke="${INK}" stroke-width="2.5"/>`;
    if (style === 'spiky') s += `<path d="M28 38 L26 22 L36 28 L38 12 L46 24 L52 8 L56 24 L66 12 L64 28 L74 22 L72 38 Q62 30 50 31 Q38 30 28 38Z" fill="${hair}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    if (style === 'long') s += `<path d="M28 38 Q34 22 50 22 Q66 22 72 38 Q60 30 50 34 Q40 30 28 38Z" fill="${hair}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    return s;
  }
  const cache = {};
  function svg(id) {
    if (cache[id]) return cache[id];
    const m = /^([mh])(\d+)$/.exec(id || ''); if (!m) return null;
    const spec = (m[1] === 'm' ? M : H)[+m[2] - 1]; if (!spec) return null;
    const bg = m[1] === 'm' ? '#fff7e6' : '#eaf2ff';
    return cache[id] = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><clipPath id="c${id}"><circle cx="50" cy="50" r="50"/></clipPath></defs><g clip-path="url(#c${id})"><circle cx="50" cy="50" r="50" fill="${bg}"/>${m[1] === 'm' ? monster(spec) : hero(spec)}</g></svg>`;
  }
  const name = id => { const m = /^([mh])(\d+)$/.exec(id || ''); const sp = m && (m[1] === 'm' ? M : H)[+m[2] - 1]; return sp ? sp[sp.length - 1] : ''; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // HTML à placer dans un élément .av (repli : texte, pour les anciens smileys)
  const html = id => svg(id) || esc(id || '🙂');
  const random = () => ids[Math.floor(Math.random() * ids.length)];
  return { ids, svg, html, name, random };
})();
if (typeof module !== 'undefined') module.exports = Avatars;
