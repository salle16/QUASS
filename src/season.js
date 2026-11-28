/* Thème de saison : choisi selon la date (ou ?saison=hiver|printemps|ete|automne pour tester) */
const Season = (() => {
  const d = new Date(), md = (d.getMonth() + 1) * 100 + d.getDate();
  let s = md >= 1221 || md < 320 ? 'hiver' : md < 621 ? 'printemps' : md < 923 ? 'ete' : 'automne';
  try { const q = new URLSearchParams(location.search).get('saison'); if (['hiver', 'printemps', 'ete', 'automne'].includes(q)) s = q; } catch (e) {}
  document.documentElement.dataset.season = s;
  const INFO = { hiver: { name: 'Hiver', deco: ['❄️', '❄', '❅'] }, printemps: { name: 'Printemps', deco: ['🌸', '🌼', '🌱'] },
                 ete: { name: 'Été', deco: ['☀️', '🌊', '🐚'] }, automne: { name: 'Automne', deco: ['🍂', '🍁', '🍂'] } };
  function decorate(el, n = 14) {
    if (!el || el.querySelector('.deco')) return;
    const box = document.createElement('div'); box.className = 'deco';
    for (let i = 0; i < n; i++) {
      const s2 = document.createElement('span'); s2.textContent = INFO[s].deco[i % 3];
      s2.style.left = (Math.random() * 100) + '%'; s2.style.animationDelay = (-Math.random() * 18) + 's';
      s2.style.animationDuration = (14 + Math.random() * 10) + 's'; s2.style.fontSize = (16 + Math.random() * 22) + 'px';
      box.appendChild(s2);
    }
    el.prepend(box);
  }
  return { season: s, name: INFO[s].name, emoji: INFO[s].deco[0], decorate };
})();
