// Passe SEO/GEO après la construction du site : un H1 par page, pages article allégées, auteur, alt des images.
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, 'public'), ART = path.join(__dirname, 'content', 'articles', 'fr');
const fm = (t) => { const m = t.match(/^---\n([\s\S]*?)\n---/); return m ? m[1] : ''; };
const val = (f, k) => { const m = f.match(new RegExp('^' + k + ":\\s*['\"]?(.*?)['\"]?\\s*$", 'm')); return m ? m[1] : ''; };
const slugs = new Map();
for (const f of fs.readdirSync(ART).filter((x) => x.endsWith('.md'))) {
  const F = fm(fs.readFileSync(path.join(ART, f), 'utf8'));
  if (/^brouillon:\s*true/m.test(F)) continue;
  slugs.set(f.replace(/\.md$/, ''), { choix: /^choix:\s*true/m.test(F), titre: val(F, 'titre').replace(/\\'/g, "'"), chapo: val(F, 'chapo') });
}
const escA = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const H1CSS = (h) => {
  const css = [...h.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('');
  const out = [];
  for (const m of css.matchAll(/([^{}]*\bh3\b[^{}]*)\{([^{}]*)\}/g)) {
    const sel = m[1].split(',').filter((s) => /\bh3\b/.test(s) && !/@/.test(s)).map((s) => s.replace(/\bh3\b/g, 'h1.a-h1')).join(',');
    if (sel.trim()) out.push(sel + '{' + m[2] + '}');
  }
  return '<style id="seo-h1">' + out.join('') + '</style>';
};

// Repère l'élément qui porte id="slug" et renvoie [début, fin] en équilibrant ses balises.
function block(h, id) {
  const m = new RegExp('<(article|div|section)\\b[^>]*\\bid="' + id + '"[^>]*>').exec(h); if (!m) return null;
  const tag = m[1], re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'g'); re.lastIndex = m.index; let d = 0, x;
  while ((x = re.exec(h))) { d += x[1] ? -1 : 1; if (d === 0) return [m.index, re.lastIndex]; }
  return null;
}
function dropEssais(h, keep) {
  const ids = [...h.matchAll(/<div class="essai" id="([^"]+)"/g)].map((x) => x[1]).filter((i) => i !== keep);
  for (const i of ids) { const b = block(h, i); if (b) h = h.slice(0, b[0]) + h.slice(b[1]); }
  return h;
}
let n = 0, gain = 0;
for (const f of fs.readdirSync(OUT).filter((x) => x.endsWith('.html'))) {
  const F = path.join(OUT, f), slug = f.replace(/\.html$/, '');
  let h = fs.readFileSync(F, 'utf8'); const before = h.length;
  h = h.replace(/querySelector\('h3'\)/g, "querySelector('h1,h3')");
  const a = slugs.get(slug);
  if (a && h.includes(`id="${slug}"`)) {
    // 1. Pages article : on retire les autres articles complets (le lien vers eux recharge leur propre page).
    h = h.replace(/<article\b[^>]*\bid="([^"]+)"[^>]*>[\s\S]*?<\/article>/g, (m, id) => (id === slug ? m : ''));
    // 2. Le titre de l'article devient le H1 (actualités : <article id>, À bord : <div class="essai" id>).
    const blk = block(h, slug);
    if (blk) {
      let inner = h.slice(blk[0], blk[1]);
      inner = inner.replace(/<h3>([\s\S]*?)<\/h3>/, (a.choix && !inner.includes('class="ch-k"') ? '<span class="ch-k"><i>★</i>Le choix Tech ⓝ Watt</span>' : '') + '<h1 class="a-h1">$1</h1>');
      // 3. Images de l'article sans texte descriptif : on reprend le titre.
      inner = inner.replace(/<img alt=""/g, `<img alt="${escA(a.titre)}"`);
      h = h.slice(0, blk[0]) + inner + h.slice(blk[1]);
      // Pages À bord : on retire les autres fiches complètes.
      h = dropEssais(h, slug);
    }
    // 4. Auteur identifié dans les données structurées.
    h = h.replace(/"author":\{"@type":"Organization","name":"Tech ⓝ Watt","url":"https:\/\/technwatt\.com\/"\}/, '"author":{"@type":"Person","name":"Alex","url":"https://technwatt.com/apropos","worksFor":{"@type":"Organization","name":"Tech ⓝ Watt","url":"https://technwatt.com/"}}');
    if (h.includes('class="a-h1"')) { h = h.replace('</head>', H1CSS(h) + '</head>'); n++; }
    // Navigation : depuis une page article allégée, les listes et rubriques s'ouvrent sur l'accueil complet.
    h = h.replace('</body>', `<script>document.addEventListener('click',function(e){var a=e.target.closest('a[href]');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||a.target==='_blank')return;var art=document.getElementById(${JSON.stringify(slug)});if(art&&art.contains(a))return;var u=new URL(a.href,location.href);if(u.origin!==location.origin)return;var self=location.pathname.replace(/\\.html$/,'');var p=u.pathname.replace(/\\.html$/,'');if(p===self&&!u.hash)return;e.preventDefault();e.stopImmediatePropagation();location.href=(p===self?'/':u.pathname)+u.hash;},true);</script></body>`);
  } else if (!/<h1\b/.test(h)) {
    // Autres pages : un H1 lisible par Google, discret à l'écran.
    const t = (h.match(/<title>([^<|]*)/) || [, 'Tech ⓝ Watt'])[1].trim();
    h = h.replace(/<main\b[^>]*>|<body\b[^>]*>/, (m) => m + `<h1 class="sr-h1" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap">${t === 'Tech ⓝ Watt' ? 'Tech ⓝ Watt : la voiture électrique et les nouvelles technologies' : t}</h1>`);
  }
  // Vignettes : chaque image d'une carte reçoit le titre de l'article auquel elle mène.
  h = h.replace(/(<a\b[^>]*\bhref="\/([^"#?]+?)(?:\.html)?"[^>]*>)([\s\S]*?)(<\/a>)/g, (m, o, sl, inner, c) => { const t = slugs.get(sl); return t && inner.includes('<img alt=""') ? o + inner.replace(/<img alt=""/g, `<img alt="${escA(t.titre)}"`) + c : m; });
  h = h.replace(/(<(article|div)\b[^>]*\bid="([^"]+)"[^>]*>)([\s\S]*?<\/\2>)/g, (m, o, tg, id, rest) => { const t = slugs.get(id); return t && rest.includes('<img alt=""') ? o + rest.replace(/<img alt=""/g, `<img alt="${escA(t.titre)}"`) : m; });
  gain += before - h.length;
  fs.writeFileSync(F, h);
}
// 5. Sitemap : date de dernière modification (date de publication à défaut).
const SM = path.join(OUT, 'sitemap.xml');
if (fs.existsSync(SM)) {
  let s = fs.readFileSync(SM, 'utf8');
  s = s.replace(/<url><loc>https:\/\/technwatt\.com\/([^<]+)<\/loc><\/url>/g, (m, sl) => {
    const p = path.join(ART, sl + '.md'); if (!fs.existsSync(p)) return m;
    const d = val(fm(fs.readFileSync(p, 'utf8')), 'date'); return d ? m.replace('</url>', `<lastmod>${d.slice(0, 10)}</lastmod></url>`) : m;
  });
  fs.writeFileSync(SM, s);
}
// 6. llms.txt : une phrase de résumé par article.
const LL = path.join(OUT, 'llms.txt');
if (fs.existsSync(LL)) {
  let l = fs.readFileSync(LL, 'utf8');
  l = l.replace(/^- \[([^\]]+)\]\(https:\/\/technwatt\.com\/([^)]+)\)$/gm, (m, t, sl) => { const a = slugs.get(sl); return a && a.chapo ? `${m} : ${a.chapo.replace(/\s+/g, ' ').slice(0, 220)}` : m; });
  fs.writeFileSync(LL, l);
}
console.log(`SEO : ${n} pages article avec H1, ${Math.round(gain / 1024)} Ko retirés au total.`);

// Tuiles de l'accueil : liste déroulante de tous les articles publiés, À bord compris
// (Sveltia retire des « Articles » les fiches À bord déclarées dans « Classement »).
try {
  const fsT = require('fs'), pT = require('path'), mT = require('gray-matter');
  const dir = pT.join(__dirname, 'content', 'articles', 'fr'), cfg = pT.join(__dirname, 'public', 'admin', 'config.yml');
  if (fsT.existsSync(cfg)) {
    const L = fsT.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => { const d = mT(fsT.readFileSync(pT.join(dir, f), 'utf8')).data || {}; return { s: f.replace(/\.md$/, ''), t: String(d.titre || f), d: String(d.date || ''), b: d.brouillon === true }; })
      .filter((a) => !a.b).sort((a, b) => b.d.localeCompare(a.d));
    const q = (x) => JSON.stringify(x);
    const opts = '[' + L.map((a) => `{ label: ${q(a.t)}, value: ${q(a.s)} }`).join(', ') + ']';
    let c = fsT.readFileSync(cfg, 'utf8'), n = 0;
    c = c.replace(/\{ label: "Article affiché", name: article, widget: relation, collection: articles, value_field: "\{\{slug\}\}", search_fields: \[titre\], display_fields: \[titre\], options_length: 300, /g, () => { n++; return `{ label: "Article affiché", name: article, widget: select, options: ${opts}, `; });
    fsT.writeFileSync(cfg, c);
    console.log('Admin : ' + n + ' tuiles avec ' + L.length + ' articles au choix.');
  }
} catch (e) { console.warn('Liste des tuiles non générée :', e.message); }

// Label « Le choix Tech ⓝ Watt » : ⓝ et étoile dessinés (rendu identique sur tous les navigateurs)
try {
  const fsC = require('fs'), pC = require('path'), out = pC.join(__dirname, 'public');
  const STAR = '<svg class="ch-s" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" fill="currentColor"/></svg>';
  const NEW = '<span class="ch-k">' + STAR + '<span>Le choix Tech <span class="ch-n">n</span> Watt</span></span>';
  const CSS = '<style id="ch-k2">.ch-k .ch-s{width:1.15em;height:1.15em;flex:none;display:block}.ch-k>span{display:inline-flex;align-items:center;gap:.35em;line-height:1}.ch-k .ch-n{display:inline-grid;place-items:center;width:1.45em;height:1.45em;border:1.5px solid currentColor;border-radius:50%;font-size:.85em;letter-spacing:0;text-transform:none;line-height:1;padding-bottom:.08em;box-sizing:border-box}</style>';
  let n = 0;
  const walk = (d) => fsC.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const f = pC.join(d, e.name);
    if (e.isDirectory()) { if (!['img', 'webp', 'admin'].includes(e.name)) walk(f); return; }
    if (!e.name.endsWith('.html')) return;
    let h = fsC.readFileSync(f, 'utf8');
    if (!h.includes('class="ch-k"')) return;
    const h2 = h.replace(/<span class="ch-k"><i>★<\/i>Le choix Tech ⓝ Watt<\/span>/g, NEW);
    if (h2 !== h) { fsC.writeFileSync(f, h2.replace('</head>', CSS + '</head>')); n++; }
  });
  walk(out);
  console.log('Label choix redessiné sur ' + n + ' pages.');
} catch (e) { console.warn('Label choix :', e.message); }
