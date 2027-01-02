// Construit le site TechnWatt à partir des fiches Markdown de content/
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const { marked } = require('marked');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'public');

const esc = (t = '') => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rel = (p = '') => String(p).replace(/^\/+/, '');
const dateStr = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d || ''));

const I18N = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'i18n-en.json'), 'utf8'));
const T = {
  fr: { plus: 'Les plus', moins: 'Les moins', more: 'Plus de photos', read: "Lire l'article", readA: "Lire l'analyse ›", abord: 'À bord · notre analyse complète', abordD: ' : consommation, conduite, matériaux, places', from: 'À partir de ', photo: 'Photo · ', cmp: 'Comparatif', which: 'Laquelle pour vous ?', fig: 'Les chiffres', gal: 'Galerie ', zoom: 'Agrandir', ad: 'Publicité' },
  en: { plus: 'Pros', moins: 'Cons', more: 'More photos', read: 'Read the article', readA: 'Read the analysis ›', abord: 'On board · our full analysis', abordD: ': consumption, driving, materials, space', from: 'From ', photo: 'Photo · ', cmp: 'Comparisons', which: 'Which one is right for you?', fig: 'Key figures', gal: 'Gallery ', zoom: 'Enlarge', ad: 'Advertisement' },
};
let L = T.fr;
const CFG = fs.existsSync(path.join(ROOT, 'content', 'reglages.yml')) ? (matter('---\n' + fs.readFileSync(path.join(ROOT, 'content', 'reglages.yml'), 'utf8') + '\n---\n').data || {}) : {};
const GUIDE = (() => {
  const read = (name) => {
    const p = path.join(ROOT, 'content', name + '.yml');
    if (!fs.existsSync(p)) return {};
    try { return matter('---\n' + fs.readFileSync(p, 'utf8') + '\n---\n').data || {}; } catch (e) { return {}; }
  };
  const accueil = read('guide-accueil');
  const recharge = read('guide-recharge');
  const reseaux = read('guide-reseaux');
  const comprendre = read('guide-comprendre');
  const batteries = read('guide-batteries');
  const hiver = read('guide-hiver');
  const aides = read('guide-aides');
  const occasion = read('guide-occasion');
  const idees = read('guide-idees');
  const glossaire = read('guide-glossaire');
  return {
    sections: [comprendre, batteries, recharge, hiver, aides, occasion, idees, glossaire].map((x) => x.section).filter(Boolean),
    accueil_tuiles: accueil.tuiles || {},
    pictogrammes_hiver: hiver.pictogrammes || {},
    pictogrammes_reseaux: reseaux.pictogrammes || {},
    idees: idees.idees || [],
    glossaire: glossaire.glossaire || []
  };
})();

const SITE = String(process.env.TW_SITE || CFG.site_url || process.env.URL || 'https://technwatt.com').replace(/\/+$/, '');
const ADS = String(CFG.adsense_client || '').trim();
const GA = String(CFG.ga_id || '').trim();
let BASE = '/', LANG = 'fr';
const pic = (a) => a.image || (a.picto ? `img/pictos/${a.picto}.jpg` : '');
function ad(slot, extra = '') {
  if (!ADS || !slot) return '';
  return `<div class="tw-ad-box ${extra}"><span class="tw-ad-lbl">${L.ad}</span><ins class="tw-ad" style="display:block" data-ad-client="${esc(ADS)}" data-ad-slot="${esc(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins></div>`;
}

function readDir(d) {
  if (!fs.existsSync(d)) return {};
  const out = {};
  for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.md'))) {
    const { data, content } = matter(fs.readFileSync(path.join(d, f), 'utf8'));
    out[f.replace(/\.md$/, '')] = { ...data, body: content };
  }
  return out;
}
// Remet les photos du texte français dans le texte anglais s'il n'en contient pas
function withImages(enBody, frBody) {
  if (/!\[[^\]]*\]\(/.test(enBody)) return enBody;
  const isImg = (b) => /^!\[[^\]]*\]\([^)]+\)\s*$/.test(b.trim());
  const fb = String(frBody).split(/\n\s*\n/).filter((b) => b.trim());
  const imgsAfter = {}; let n = 0;
  for (const b of fb) { if (isImg(b)) (imgsAfter[n] = imgsAfter[n] || []).push(b.trim()); else n++; }
  const eb = String(enBody).split(/\n\s*\n/).filter((b) => b.trim());
  const out = []; (imgsAfter[0] || []).forEach((i) => out.push(i));
  eb.forEach((b, i) => { out.push(b.trim()); (imgsAfter[i + 1] || []).forEach((x) => out.push(x)); });
  return out.join('\n\n');
}
function load(dir, lang) {
  const fr = readDir(path.join(ROOT, 'content', dir, 'fr'));
  const en = lang === 'en' ? readDir(path.join(ROOT, 'content', dir, 'en')) : {};
  return Object.entries(fr).map(([slug, a]) => {
    let x = { slug, ...a };
    const e = en[slug];
    if (e) {
      for (const [k, v] of Object.entries(e)) if (v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length) && k !== 'body') x[k] = v;
      if (e.body && e.body.trim()) x.body = withImages(e.body, a.body);
    }
    x.date = dateStr(x.date);
    return x;
  }).filter((a) => !a.brouillon).sort((a, b) => { const ka = a.date + ' ' + (a.heure || '00:00'), kb = b.date + ' ' + (b.heure || '00:00'); return ka < kb ? 1 : ka > kb ? -1 : 0; });
}

const RUBS_FR = {
  'watt-actualites': { id: 'actualites', label: 'Actualités', cls: 'c-auto', univers: 'Watt' },
  'watt-a-bord': { id: 'a-bord', label: 'À bord', cls: 'c-auto', univers: 'Watt' },
  'watt-temoignages': { id: 'temoignages', label: 'Témoignage', cls: 'c-auto', univers: 'Watt' },
  'tech-smartphones': { id: 'smartphones', label: 'Smartphones', cls: 'c-phone', univers: 'Tech' },
  'tech-objets': { id: 'objets', label: 'Objets connectés', cls: 'c-gadget', univers: 'Tech' },
  'tech-videoprojecteurs': { id: 'videoprojecteurs', label: 'Audio/Vidéo', cls: 'c-proj', univers: 'Tech' },
};
const RUBS_EN = JSON.parse(JSON.stringify(RUBS_FR));
RUBS_EN['watt-actualites'].label = 'News'; RUBS_EN['watt-a-bord'].label = 'On board'; RUBS_EN['watt-temoignages'].label = 'Testimonial'; RUBS_EN['tech-objets'].label = 'Connected devices'; RUBS_EN['tech-videoprojecteurs'].label = 'Projectors';
let RUBS = RUBS_FR;

function figInl(src, cr, alt = '', half = false) {
  cr = String(cr || '').replace(/^\s*©\s*/, '');
  const full = /schema|infographie/i.test(src);
  return `<figure class="inl${full ? ' full' : ''}${half ? ' half' : ''}"><button aria-label="${L.zoom}" class="zoom" data-cap="" data-cr="${esc(cr)}" data-full="${esc(rel(src))}" type="button"><img alt="${esc(alt)}" loading="lazy" src="${esc(rel(src))}"/></button>${cr ? `<figcaption>© ${esc(cr)}</figcaption>` : ''}</figure>`;
}
const AFF_TAG = String(CFG.amazon_tag || '').trim();
const AMZ_IMG_FILE = path.join(ROOT, 'content', 'amazon-images.json');
const AMZ_IMG = fs.existsSync(AMZ_IMG_FILE) ? JSON.parse(fs.readFileSync(AMZ_IMG_FILE, 'utf8')) : {};
function asinOf(url) { const m = String(url || '').match(/amazon\.[a-z.]+\/(?:[^?#]*\/)?dp\/([A-Z0-9]{10})/i); return m ? m[1].toUpperCase() : ''; }
function amzImg(asin) { const id = AMZ_IMG[asin]; return id ? `https://m.media-amazon.com/images/I/${encodeURIComponent(id).replace(/%2B/g, '+')}._AC_SL300_.jpg` : ''; }
function affCards(html) {
  return html.replace(/<p>((?:(?!<\/p>)[\s\S])*?<a class="aff" href="([^"]+)"[\s\S]*?)<\/p>/g, (m, inner, href) => {
    const img = amzImg(asinOf(href.replace(/&amp;/g, '&')));
    if (!img) return m;
    return `<p class="aff-card"><a class="aff-thumb" href="${href}" rel="sponsored nofollow noopener" target="_blank" aria-hidden="true" tabindex="-1"><img alt="" loading="lazy" src="${img}"/></a><span>${inner}</span></p>`;
  });
}
const AFF_HOSTS = /(^|\.)(amazon\.[a-z.]+|fnac\.com|darty\.com|boulanger\.com|cdiscount\.com|ledenicheur\.fr)$/i;
function affLinks(html) {
  let found = false;
  html = html.replace(/<a href="([^"]+)"/g, (m, href) => {
    let u; try { u = new URL(href); } catch (e) { return m; }
    if (!AFF_HOSTS.test(u.hostname)) return m;
    found = true;
    if (AFF_TAG && /amazon\./i.test(u.hostname) && !u.searchParams.get('tag')) u.searchParams.set('tag', AFF_TAG);
    return `<a class="aff" href="${esc(u.toString())}" rel="sponsored nofollow noopener" target="_blank"`;
  });
  return { html, found };
}
function affNote(lang) {
  return `<p class="aff-note">${lang === 'en'
    ? 'Some links in this article are affiliate links. If you buy through them, Tech ⓝ Watt earns a commission, at no extra cost to you. This never influences our editorial choices.'
    : 'Certains liens de cet article sont des liens affiliés. Si vous achetez via ces liens, Tech ⓝ Watt touche une commission, sans surcoût pour vous. Cela n’influence jamais les choix éditoriaux.'}</p>`;
}
function bodyHtml(md, cr, note = true) {
  const pre = String(md || '').replace(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?[^)]*\)\s*$/gm, (_, alt, src, t) => { let half = false; if (t !== undefined && /^droite\s*:?/i.test(t)) { half = true; t = t.replace(/^droite\s*:?\s*/i, ''); if (!t) t = undefined; } else if (/^droite\s*:/i.test(alt)) { half = true; alt = alt.replace(/^droite\s*:\s*/i, ''); } return '\n' + figInl(src, t === undefined ? cr : (t === '-' ? '' : t), alt, half) + '\n'; });
  let out = marked.parse(pre).replace(/<h[123]>/g, '<h2 class="ih">').replace(/<\/h[123]>/g, '</h2>');
  out = out.replace(/<script\b[\s\S]*?<\/script\s*>/gi, '').replace(/<(?:iframe|object|embed)\b(?![^>]*\bsrc="https:\/\/(?:www\.)?(?:youtube(?:-nocookie)?\.com|player\.vimeo\.com)\/)[^>]*>(?:[\s\S]*?<\/(?:iframe|object|embed)>)?/gi, '').replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2');
  out = out.replace(/(<figure class="inl half">[\s\S]*?<\/figure>)\s*((?:<p>[\s\S]*?<\/p>\s*)+)/g, (_, fig, txt) => `<div class="duo duo-half"><div class="duo-txt">${txt}</div>${fig}</div>`);
  out = out.replace(/(<figure class="inl full">[\s\S]*?<\/figure>)\s*((?:<p>[\s\S]*?<\/p>\s*)+)/g, (_, fig, txt) => `<div class="duo"><div class="duo-txt">${txt}</div>${fig}</div>`);
  const a = affLinks(out);
  const h = affCards(a.html);
  return a.found && note ? h + affNote(LANG) : h;
}
function mainFig(a, lazy = true) {
  if (!a.image && a.picto) return `<figure class="photo has-img picto"><img alt="${esc(a.titre)}"${lazy ? ' loading="lazy"' : ''} src="${esc(pic(a))}"/></figure>`;
  if (!a.image) return `<figure class="photo"><span>${L.photo}${esc(a.titre)}</span></figure>`;
  return `<figure class="photo has-img"><img alt="${esc(a.titre)}"${lazy ? ' loading="lazy"' : ''} src="${esc(rel(a.image))}"/>${a.credit ? `<figcaption>© ${esc(a.credit)}</figcaption>` : ''}</figure>`;
}
function gallery(list, cr, label, end = true) {
  if (!list || !list.length) return '';
  const btns = list.map((src) => `<button data-cap="" data-full="${esc(rel(src))}" type="button"><img alt="" loading="lazy" src="${esc(rel(src))}"/>${cr ? `<span class="gcr">© ${esc(cr)}</span>` : ''}</button>`).join('');
  return (end ? '<p class="gal-title">' + L.more + '</p>' : '') + `<div aria-label="${L.gal}${esc(label)}" class="gal${end ? ' gal-end' : ''}" data-cr="${esc(cr || '')}">${btns}</div>`;
}
function verdict(a) {
  if (!a.plus && !a.moins) return '';
  return `<div class="verdict"><div class="plus"><b>${L.plus}</b>${esc(a.plus || '')}</div><div class="moins"><b>${L.moins}</b>${esc(a.moins || '')}</div></div>`;
}
function keys(list, prefix = '') {
  if (!list || !list.length) return '';
  return `<div class="keys">${list.map((k) => `<span>${esc(prefix + k)}</span>`).join('')}</div>`;
}
function readMore(a, all) {
  const others = all.filter((x) => x.slug !== a.slug && x.found !== false);
  const words = (x) => String(x.categorie || '').toLowerCase().split(/[^a-zà-ÿ0-9]+/).filter((w) => w.length > 3);
  const mine = words(a);
  const score = (x) => words(x).filter((w) => mine.includes(w)).length * 2 + (x.rubrique === a.rubrique ? 1 : 0);
  const pick = others.map((x, i) => ({ x, s: score(x), i })).filter((o) => o.s > 0).sort((p, q) => q.s - p.s || p.i - q.i).slice(0, 3).map((o) => o.x);
  for (const x of others) { if (pick.length >= 3) break; if (!pick.includes(x)) pick.push(x); }
  if (!pick.length) return '';
  const cards = pick.map((t) => {
    const R = RUBS[t.rubrique] || {};
    const img = pic(t) ? `<figure aria-hidden="true" class="photo mini-ph has-img"><img alt="" loading="lazy" src="${esc(rel(pic(t)))}"/></figure>` : '<figure aria-hidden="true" class="photo mini-ph"><span></span></figure>';
    return `<a class="mini ${R.cls || 'c-auto'}" href="${BASE}${esc(t.slug)}">${img}<span class="m-txt"><span class="cat">${esc((R.univers || '') + ' · ' + (R.label || ''))}</span><b>${esc(t.titre)}</b><span class="m-date">${fdate(t)}</span></span></a>`;
  }).join('');
  return `<section class="read-more"><h3>À lire aussi</h3><div class="latest">${cards}</div></section>`;
}
function toAbord(a, all) {
  if (!a.lien_abord) return '';
  const t = all.find((x) => x.slug === a.lien_abord);
  if (!t) return '';
  const firstInl = (String(t.body).match(/!\[[^\]]*\]\(([^)\s]+)/) || [])[1] || t.image;
  const nom = t.titre.split(':')[0].trim();
  return `<a class="to-abord" href="${BASE}${esc(t.slug)}"><span class="ta-img"><img alt="" loading="lazy" src="${esc(rel(firstInl))}"/></span><span class="ta-txt"><span class="ta-cat">${L.abord}</span><b>${esc(nom)}${L.abordD}</b><span class="ta-go">${L.readA}</span></span></a>`;
}
function fdate(a) {
  return a.date ? new Date(a.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
}
function headLine(a) {
  if (a.infos) {
    return `<div class="meta"><span class="brand">${esc(a.categorie || '')}</span></div>`;
  }
  return a.categorie ? `<span class="cat">${esc(a.categorie)}</span>` : '';
}

const AMZ_TAG = 'technwatt-21';
function sources(a) {
  const list = Array.isArray(a.sources) ? a.sources.filter((x) => x && (x.nom || x.url)) : [];
  if (!list.length) return '';
  const items = list.map((x) => {
    const nom = esc((x.nom || x.url || '').trim());
    const url = (x.url || '').trim();
    return url ? `<a href="${esc(url)}" rel="nofollow noopener" target="_blank">${nom}</a>` : nom;
  }).join(' \u00b7 ');
  return `<p class="srcs"><span>Sources</span> ${items}</p>`;
}

function amazon(a) {
  const asin = (a.asin || '').trim();
  const url = asin ? `https://www.amazon.fr/dp/${encodeURIComponent(asin)}?tag=${AMZ_TAG}` : (a.lien_amazon || '').trim();
  if (!url) return '';
  const h = esc(url);
  const R = RUBS[a.rubrique] || {};
  const w = R.univers === 'Watt' ? ' affil-watt' : '';
  const img = amzImg(asin || asinOf(url));
  const th = img ? `<a class="affil-thumb" href="${h}" rel="sponsored nofollow noopener" target="_blank" aria-hidden="true" tabindex="-1"><img alt="" loading="lazy" src="${img}"/></a>` : '';
  return `<div class="affil${img ? ' affil-has-img' : ''}" data-affil>${th}<a class="affil-btn${w}" href="${h}" rel="sponsored nofollow noopener" target="_blank">Voir ce produit sur Amazon</a><p class="affil-note">En tant que Partenaire Amazon, Tech ⓝ Watt r\u00e9alise un b\u00e9n\u00e9fice sur les achats remplissant les conditions requises.</p></div>
<a class="affil-float${w}" data-affil-float href="${h}" rel="sponsored nofollow noopener" target="_blank" hidden><span class="affil-float-txt">Voir sur Amazon</span><span class="affil-float-note">Lien affili\u00e9</span></a>`;
}

// Quand le texte cite un site présent dans les sources, la première mention devient un lien vers la source
function linkSources(html, a) {
  const list = Array.isArray(a.sources) ? a.sources.filter((x) => x && x.nom && x.url) : [];
  if (!list.length) return html;
  const done = new Set();
  const names = [];
  list.forEach((s) => {
    const n = String(s.nom).split(/\s+[–—-]\s+/)[0].trim();
    if (n.length >= 3 && !names.some((x) => x.n.toLowerCase() === n.toLowerCase())) names.push({ n, url: s.url });
  });
  names.sort((x, y) => y.n.length - x.n.length);
  const parts = html.split(/(<[^>]+>)/);
  let inA = 0, inH = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.startsWith('<')) {
      if (/^<a[\s>]/i.test(p)) inA++; else if (/^<\/a>/i.test(p)) inA = Math.max(0, inA - 1);
      if (/^<(h\d|figcaption)[\s>]/i.test(p)) inH++; else if (/^<\/(h\d|figcaption)>/i.test(p)) inH = Math.max(0, inH - 1);
      continue;
    }
    if (inA || inH || !p.trim()) continue;
    let t = p;
    names.forEach(({ n, url }) => {
      if (done.has(n)) return;
      const re = new RegExp('(^|[^\\p{L}\\p{N}])(' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[’']/g, "(?:'|’|&#39;|&rsquo;)") + ')(?![\\p{L}\\p{N}])', 'u');
      const m = t.match(re);
      if (m) { done.add(n); t = t.replace(re, `$1<a href="${esc(url)}" rel="nofollow noopener" target="_blank">$2</a>`); }
    });
    parts[i] = t;
  }
  return parts.join('');
}

function renderArticle(a, all) {
  const R = RUBS[a.rubrique] || RUBS['watt-actualites'];
  const fiche = a.chiffres && a.chiffres.length ? `<aside class="fiche"><h4>Fiche technique</h4><dl>${a.chiffres.map((c) => `<div><dt>${esc(c.label)}</dt><dd>${esc(c.valeur)}</dd></div>`).join('')}</dl>${a.prix ? `<div class="price">${esc(a.prix)}<small>${esc(a.prix_note || '')}</small></div>` : ''}${a.encadre_note ? `<p class="mag-note">${esc(a.encadre_note)}</p>` : ''}</aside>` : '';
  const inner = `${headLine(a)}${a.date ? `<time class="a-date" datetime="${esc(a.date)}">${fdate(a)}</time>` : ''}
<h3>${esc(a.titre)}</h3>
${a.chapo ? `<p class="${a.chiffres && a.chiffres.length ? 'chapo' : 'lede'}">${esc(a.chapo)}</p>` : ''}
<!--FULL:${esc(a.slug)}-->
${linkSources(bodyHtml(a.body, a.credit, a.note_affiliation !== false), a)}
${gallery(a.galerie, a.credit, a.titre)}
${verdict(a)}
${fiche}
${sources(a)}
${amazon(a)}
${ad(CFG.pub_article)}
${toAbord(a, all)}
${readMore(a, all)}
<!--/FULL:${esc(a.slug)}-->`;
  if (a.chiffres && a.chiffres.length) {
    const dl = a.chiffres.map((c) => `<div><dt>${esc(c.label)}</dt><dd>${esc(c.valeur)}</dd></div>`).join('');
    const price = a.prix ? `<div class="price">${esc(a.prix)}<small>${esc(a.prix_note || '')}</small></div>` : '';
    const note = a.encadre_note ? `<p class="mag-note">${esc(a.encadre_note)}</p>` : '';
    return `<div class="essais"><div class="essai" id="${esc(a.slug)}">
${mainFig(a)}
<article>
${inner}
</article>
</div></div>`;
  }
  return `<div class="news"><article class="${R.cls}" id="${esc(a.slug)}">
${pic(a) ? mainFig(a) : ''}
${inner}
</article></div>`;
}

function renderComparatif(c) {
  const head = (c.colonnes || []).map((h) => `<th style="position:sticky;top:0;z-index:3;background:#18342b;color:#fff;font-weight:800;">${esc(h)}</th>`).join('');
  const rows = (c.tableau || []).map((r) => `<tr><th>${esc(r.critere).replace(/\n/g, '<br>')}</th>${(r.valeurs || []).map((v) => `<td${v.meilleur ? ' class="best"' : ''}>${esc(v.v)}</td>`).join('')}</tr>`).join('');
  const mods = (c.modeles || []);
  const card = (m, i, alt) => `<article class="cmp-card${alt ? ' cmp-alt' : ''}" id="${esc(c.slug)}-${alt ? 'alt-' : ''}${i + 1}">
${alt ? '' : `<div class="cmp-rank">${i + 1}</div>`}
${m.image ? `<figure class="photo has-img"><img alt="${esc(m.nom)}" loading="lazy" src="${esc(rel(m.image))}"/>${m.credit ? `<figcaption>© ${esc(m.credit)}</figcaption>` : ''}</figure>` : `<figure class="photo"><span>${L.photo}${esc(m.nom)}</span></figure>`}
<div class="cmp-body">
${m.etiquette ? `<span class="cat">${esc(m.etiquette)}</span>` : ''}
<h3>${esc(m.nom)}</h3>
${bodyHtml(m.texte, m.credit)}
${alt ? '' : gallery(m.galerie, m.credit, m.nom, false)}
${verdict(m)}
${m.prix ? keys([m.prix], L.from) : ''}
${m.lien_offre ? `<p class="cmp-offer"><a href="${esc(m.lien_offre)}" target="_blank" rel="noopener noreferrer">Voir l’offre sur le site du constructeur ↗</a></p>` : ''}
</div>
</article>`;
  const cards = mods.filter((m) => !m.alternative).map((m, i) => card(m, i, false)).join('');
  const altm = mods.filter((m) => m.alternative);
  const alts = altm.length ? `<h3 class="cmp-alt-title">${esc(c.alternatives_titre || 'Les alternatives')}</h3>${c.alternatives_intro ? `<p class="cmp-alt-intro">${esc(c.alternatives_intro)}</p>` : ''}<div class="cmp-alts">${altm.map((m, i) => card(m, i, true)).join('')}</div>` : '';
  const picks = (c.conseils || []).length ? `<div class="cmp-pick"><h3>${esc(c.conseils_titre || L.which)}</h3><div class="picks${c.slug === 'familiales-electriques' ? ' picks-familiales' : ''}">${c.conseils.map((p) => `<div><b>${esc(p.profil)}</b><span>${esc(p.conseil)}</span></div>`).join('')}</div></div>` : '';
  return `<section class="alt${c.non_repertorie ? ' cmp-unlisted' : ''}" id="${esc(c.slug)}">
<div class="wrap">
${c.image ? `<figure class="photo has-img cmp-hero" style="margin:0 0 32px;border-radius:18px;overflow:hidden;aspect-ratio:1800/820"><img alt="${esc(c.titre)}" src="${esc(rel(c.image))}" style="width:100%;height:100%;object-fit:cover"/>${c.credit ? `<figcaption>© ${esc(c.credit)}</figcaption>` : ''}</figure>` : ''}
<div class="sec-head"><span class="tag">${L.cmp}</span>${`<div class="cmp-title-row"><h2>${esc(c.titre)}</h2>${c.slug === 'familiales-electriques' ? `<a class="cmp-tbl-jump" href="#${esc(c.slug)}-tableau" onclick="event.preventDefault();document.getElementById(\'${esc(c.slug)}-tableau\')?.scrollIntoView({behavior:\'smooth\',block:\'start\'});">Voir le tableau comparatif</a>` : ''}</div>`}${c.chapo ? `<div class="cmp-chapo">${bodyHtml(c.chapo)}</div>` : ''}${c.note ? `<p class="disclaim">${esc(c.note)}</p>` : ''}</div>
<!--FULL:${esc(c.slug)}-->
${c.intro ? `<div class="cmp-intro">${bodyHtml(c.intro)}</div>` : ''}
<div class="cmp-list">${cards}</div>
${alts}
${picks}
${rows ? `<h3 class="cmp-tbl-title" id="${esc(c.slug)}-tableau">${esc(c.tableau_titre || 'Le récapitulatif')}</h3><div class="tbl-wrap"><table class="cmp-tbl"><thead><tr><th style="position:sticky;top:0;z-index:3;background:#18342b;color:#fff;font-weight:800;"></th>${head}</tr></thead><tbody>${rows}</tbody></table></div>` : ''}
${ad(CFG.pub_article)}
<!--/FULL:${esc(c.slug)}-->
</div>
</section>`;
}

function rubWrap(label, html) {
  return `<section class="alt"><div class="wrap"><div class="sec-head"><span class="tag">${esc(label)}</span></div>
${html}
${ad(CFG.pub_rubrique, 'tw-ad-rub')}
</div></section>`;
}

function translateTemplate(page) {
  for (const [a, b] of I18N.raw) page = page.split(a).join(b);
  const keys = Object.keys(I18N.text).sort((x, y) => y.length - x.length);
  for (const k of keys) page = page.split('>' + k + '<').join('>' + I18N.text[k] + '<');
  for (const [k, v] of Object.entries(I18N.attr)) for (const at of ['aria-label', 'alt', 'placeholder', 'title']) page = page.split(at + '="' + k + '"').join(at + '="' + v + '"');
  return page;
}

function buildLang(lang) {
  BASE = lang === 'en' ? '/en/' : '/';
  L = T[lang]; LANG = lang; RUBS = lang === 'en' ? RUBS_EN : RUBS_FR;
  const arts = load('articles', lang);
  const cmps = load('comparatifs', lang);
  const listedCmps = cmps.filter((c) => !c.non_repertorie);
  let page = fs.readFileSync(path.join(ROOT, 'src', 'template.html'), 'utf8');
  page = applyGuide(page, lang);
  if (lang === 'en') page = translateTemplate(page);

  for (const [key, R] of Object.entries(RUBS)) {
    const list = arts.filter((a) => a.rubrique === key);
    page = page.replace(`<!--RUB:${R.id}-->`, rubWrap(R.label, list.map((a) => renderArticle(a, arts)).join('\n')));
  }
  page = page.replace('<!--RUB:comparatif-->', cmps.map(renderComparatif).join('\n'));

  // À la une : carrousel
  const une = arts.filter((a) => a.une).map((a, i) => [a, i]).sort(([a, i], [b, j]) => { const x = a.une_ordre || 999, y = b.une_ordre || 999; return x - y || i - j; }).map(([a]) => a);
  const slides = une.map((a, i) => {
    const R = RUBS[a.rubrique] || {};
    const img = a.une_image || a.image;
    return `<article aria-label="${i + 1} sur ${une.length}" aria-roledescription="diapositive" class="slide ${R.cls || 'c-auto'}">
<figure class="photo has-img">${a.une_image_ordi ? `<picture><source media="(min-width: 760px)" srcset="${esc(rel(a.une_image_ordi))}"/><img alt="${esc(a.titre)}" src="${esc(rel(img))}" loading="${i === 0 ? 'eager' : 'lazy'}" ${i === 0 ? 'fetchpriority="high"' : ''} decoding="async"/></picture>` : `<img alt="${esc(a.titre)}" src="${esc(rel(img))}" loading="${i === 0 ? 'eager' : 'lazy'}" ${i === 0 ? 'fetchpriority="high"' : ''} decoding="async"/>`}${a.credit ? `<figcaption>© ${esc(a.credit)}</figcaption>` : ''}</figure>
<div class="slide-txt"><span class="slide-cat">${esc((R.univers || '') + ' · ' + (R.label || ''))}</span><h2>${esc(a.une_titre || a.titre)}</h2><p>${esc(a.une_texte || a.chapo || '')}</p><a class="cta" href="${BASE}${esc(a.slug)}">${L.read}</a></div>
</article>`;
  }).join('\n');
  page = page.replace('<!--SLIDES-->', slides);

  // Derniers articles
  const feed = [...arts, ...listedCmps.map((c) => ({ ...c, rubrique: 'watt-actualites', image: c.image || ((c.modeles || [])[0] || {}).image }))].sort((x, y) => String(y.date).localeCompare(String(x.date)));
  const miniOf = (a) => {
    const R = RUBS[a.rubrique] || {};
    const meta = (a.reperes || []).slice(0, 2).join(' · ') || (a.prix ? a.prix : '');
    const img = pic(a) ? `<figure aria-hidden="true" class="photo mini-ph has-img"><img alt="" loading="lazy" src="${esc(rel(pic(a)))}"/></figure>` : '<figure aria-hidden="true" class="photo mini-ph"><span></span></figure>';
    return `<a class="mini ${R.cls || 'c-auto'}" href="${BASE}${esc(a.slug)}">${img}<span class="m-txt"><span class="cat">${esc((R.univers || '') + ' · ' + (R.label || ''))}</span><b>${esc(a.titre)}</b><span class="m-date">${fdate(a)}</span></span></a>`;
  };
  // À côté du slider : articles marqués « a_cote: true », sinon le dernier Watt et le dernier Tech
  const uni = (a) => ((RUBS[a.rubrique] || {}).univers || '');
  let side = arts.filter((a) => a.a_cote).sort((x, y) => String(y.date).localeCompare(String(x.date))).slice(0, 2);
  for (const u of ['Watt', 'Tech']) { if (side.length < 2 && !side.some((a) => uni(a) === u)) { const f = feed.find((a) => uni(a) === u && !side.includes(a)); if (f) side.push(f); } }
  page = page.replace('<!--SIDE-->', side.length ? `<div class="une-side">${side.map(miniOf).join('\n')}</div>` : '');
  // Tuiles à la une : articles « à la une » (par position), puis « à côté du slider », puis les plus récents
  const bentoList = [];
  const pushB = (a) => { if (a && !bentoList.some((x) => x.slug === a.slug)) bentoList.push(a); };
  // Ordre choisi dans l'admin (Accueil › Tuiles à la une) : la première est la grande tuile
  try {
    const up = path.join(ROOT, 'content', 'une.yml');
    if (fs.existsSync(up)) {
      const U = matter('---\n' + fs.readFileSync(up, 'utf8') + '\n---\n').data || {};
      ([1,2,3,4,5,6].some((n) => fs.existsSync(path.join(ROOT, 'content', 'tuile-' + n + '.yml'))) ? [1,2,3,4,5,6].map((n) => { const f = path.join(ROOT, 'content', 'tuile-' + n + '.yml'); if (!fs.existsSync(f)) return null; const D = matter('---\n' + fs.readFileSync(f, 'utf8') + '\n---\n').data || {}; return D.comparatif || D.article; }) : (U.tuiles || ['grande', 'haut', 'petite1', 'petite2', 'bas1', 'bas2'].map((k) => U[k]))).forEach((t) => { const s = typeof t === 'string' ? t : (t && (t.comparatif || t.article)); pushB(arts.find((a) => a.slug === s) || feed.find((a) => a.slug === s)); });
    }
  } catch (e) { console.warn('une.yml illisible :', e.message); }
  une.forEach(pushB); arts.filter((a) => a.a_cote).forEach(pushB); feed.forEach((a) => { if (bentoList.length < 6) pushB(a); });
  const bento = bentoList.slice(0, 6);
  const bCls = ['b-xl', 'b-wide', 'b-sm', 'b-sm', 'b-wide', 'b-wide'];
  const bentoHtml = bento.map((a, i) => {
    const R = RUBS[a.rubrique] || {};
    const img = a.une_image || pic(a) || a.image;
    const t = (R.univers || '') === 'Tech' ? ' t' : '';
    return `<a class="bt ${bCls[i]}${t}" href="${BASE}${esc(a.slug)}">${img ? `<img alt="" ${i ? 'loading="lazy" ' : ''}src="${esc(rel(img))}"/>` : ''}<span class="bt-txt"><span class="bt-cat">${esc((R.univers || '') + ' · ' + (R.label || ''))}</span><b>${esc(i === 0 && a.une_titre ? a.une_titre : a.titre)}</b></span></a>`;
  }).join('\n');
  page = page.replace('<!--BENTO-->', bentoHtml);
  const latest = feed.filter((a) => !bento.some((s) => s.slug === a.slug)).slice(0, 8).map(miniOf).join('\n');
  page = page.replace('<!--LATEST-->', latest);
  page = page.replace('<!--CLASSEMENT-->', (function(){
    if (!HOME_CLASSEMENT_ON || !NOTES_ON || !NOTES.length) return '';
    const PL = { 'Petite citadine': 'Petites citadines', 'SUV familial': 'SUV familiaux' };
    const cards = NOTE_CATS.map((c) => NOTES.filter((n) => n.cat === c)[0]).filter(Boolean).map((n) => {
      const nom = (NOTE_DATA[n.slug] && NOTE_DATA[n.slug].nom) || n.titre || '';
      const img = n.image ? `<img src="/${esc(String(n.image).replace(/^\//,''))}" alt="" loading="lazy">` : '';
      return `<a class="hc-card" href="/${n.slug}"><figure>${img}</figure><div class="hc-b"><span class="hc-cat">${PL[n.cat] || n.cat + 's'}</span><b class="hc-nm">${esc(nom)}</b></div><span class="hc-nt"><small>Note</small>${noteFmt(n.global)}</span></a>`;
    }).join('');
    return `<section class="home-block hc-sec" id="classement-accueil" aria-label="Le classement Tech ⓝ Watt"><style>.hc-sec .hc-row{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(230px,1fr);gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 2px 14px}.hc-card{scroll-snap-align:start;display:flex;flex-direction:column;border-radius:20px;overflow:hidden;background:var(--bg2);color:inherit;text-decoration:none;position:relative;transition:transform .25s}.hc-card:hover{transform:translateY(-3px)}.hc-card figure{margin:0;aspect-ratio:16/10;overflow:hidden;background:var(--line)}.hc-card img{width:100%;height:100%;object-fit:cover;display:block}.hc-b{padding:14px 16px 18px;display:flex;flex-direction:column;gap:6px;padding-right:76px}.hc-cat{align-self:flex-start;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;background:var(--vert);color:#fff}.hc-nm{font-size:16px;line-height:1.25}.hc-nt{position:absolute;right:14px;bottom:16px;display:flex;flex-direction:column;align-items:center;font-weight:800;font-size:22px;line-height:1}.hc-nt small{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;opacity:.7;margin-bottom:3px}.hc-intro{margin:-6px 0 14px;color:var(--muted)}@media (prefers-reduced-motion:reduce){.hc-card{transition:none}}</style><div class="wrap"><div class="block-head sh"><h2>Les mieux notées par catégorie</h2><a class="sh-more" href="/classement">Voir le classement</a></div><p class="hc-intro">Les électriques en tête de chaque catégorie, selon l’algorithme Tech ⓝ Watt.</p><div class="hc-row">${cards}</div></div></section>`;
  })());
  page = page.replace('<!--HCSTRIP-->', (function(){
    if (lang !== 'fr' || !NOTES_ON || !NOTES.length) return '';
    const PL = { 'Petite citadine': 'Petites citadines', 'SUV familial': 'SUV familiaux' };
    const nav = '<span class="gs-nav"><button type="button" class="gs-b" data-d="-1" aria-label="Précédent"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5 8 12l7 7"/></svg></button><button type="button" class="gs-b" data-d="1" aria-label="Suivant"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></button></span>';
    const tiles = NOTE_CATS.map((c) => NOTES.filter((n) => n.cat === c)[0]).filter(Boolean).map((n, i) => {
      const nom = (NOTE_DATA[n.slug] && NOTE_DATA[n.slug].nom) || n.titre || '';
      return `<a class="gs-t${i===0?" gs-feature":""}" href="/classement" data-cl="cl-${String(n.cat).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-')}"><span class="hc-r"><span class="nt-cl" data-r aria-label="Note ${noteFmt(n.global)} sur 100"><svg viewBox="0 0 62 62" aria-hidden="true"><circle cx="31" cy="31" r="26" class="rg"/><circle cx="31" cy="31" r="26" class="rf" stroke-dasharray="${(163.4*parseFloat(String(noteFmt(n.global)).replace(",","."))/100).toFixed(1)} 163.4" transform="rotate(-90 31 31)"/></svg><b>${noteFmt(n.global)}<small>/100</small></b></span></span><span><small>${esc(PL[n.cat] || n.cat + 's')}</small><b>${esc(nom)}</b></span></a>`;
    }).join('') + '<a class="gs-t hc-all" href="/classement"><span class="ca-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span><span><small>Tout le classement</small><b>Voir toutes les notes</b></span></a>';
    const js = "<script>(function(){var s=document.currentScript.closest(\".hc-strip\"),tr=s.querySelector(\".gs-track\");var wrap=tr.closest('.gs-track-wrap');function maxScroll(){return Math.max(0,tr.scrollWidth-tr.clientWidth);}function checkEnd(){if(!wrap)return;var max=maxScroll();wrap.classList.toggle('gs-at-end',max>3&&tr.scrollLeft>=max-3);}function updateActive(){var list=tr.querySelectorAll('.gs-t');if(window.matchMedia('(min-width:900px)').matches){list.forEach(function(card){card.classList.remove('gs-active');});return;}var bounds=tr.getBoundingClientRect(),center=(bounds.left+bounds.right)/2,best=null,bestDist=Infinity;list.forEach(function(card){var r=card.getBoundingClientRect(),left=Math.max(r.left,bounds.left),right=Math.min(r.right,bounds.right);if(right<=left)return;var dist=Math.abs((left+right)/2-center);if(dist<bestDist){best=card;bestDist=dist;}});if(best)list.forEach(function(card){card.classList.toggle('gs-active',card===best);});}var touchActive=false;var cards=tr.querySelectorAll('.gs-t');var activeCard=null;var stateKey='technwatt-classement-slider-state';function saveState(){try{sessionStorage.setItem(stateKey,JSON.stringify({id:activeCard?(activeCard.getAttribute('href').split('#').pop()):'',left:tr.scrollLeft}));}catch(e){}}function activateCard(card){if(!card||!tr.contains(card))return;if(card!==activeCard){activeCard=card;cards.forEach(function(item){item.classList.toggle('gs-active',item===activeCard);});}saveState();}tr.addEventListener('pointerdown',function(e){if(e.pointerType==='touch'||e.pointerType==='pen'){touchActive=true;activateCard(e.target.closest('.gs-t'));}},{passive:true});document.addEventListener('pointermove',function(e){if(!touchActive)return;var el=document.elementFromPoint(e.clientX,e.clientY);var card=el&&el.closest?el.closest('.gs-t'):null;if(card&&tr.contains(card))activateCard(card);},{passive:true});function endTouch(){if(!touchActive)return;touchActive=false;saveState();}document.addEventListener('pointerup',endTouch,{passive:true});document.addEventListener('pointercancel',endTouch,{passive:true});var scT=null;function fromScroll(){if(!window.matchMedia('(max-width:899px)').matches)return;var b=tr.getBoundingClientRect(),best=null,bv=0;cards.forEach(function(c){var r=c.getBoundingClientRect(),v=Math.min(r.right,b.right)-Math.max(r.left,b.left);if(v>bv+1||(best&&Math.abs(v-bv)<=1&&Math.abs(r.left-b.left)<Math.abs(best.getBoundingClientRect().left-b.left))){best=c;bv=v;}});if(best)activateCard(best);}tr.addEventListener('scroll',function(){checkEnd();fromScroll();clearTimeout(scT);scT=setTimeout(fromScroll,120);},{passive:true});window.addEventListener('resize',function(){checkEnd();if(activeCard&&tr.contains(activeCard)){cards.forEach(function(item){item.classList.toggle('gs-active',item===activeCard);});}},{passive:true});var saved=null;try{saved=JSON.parse(sessionStorage.getItem(stateKey)||'null');}catch(e){}if(window.matchMedia('(max-width:899px)').matches){if(saved){tr.scrollLeft=Math.max(0,Math.min(Number(saved.left)||0,maxScroll()));var restored=saved.id&&Array.prototype.find.call(cards,function(card){return card.getAttribute('href').split('#').pop()===saved.id;});if(restored)activateCard(restored);else activateCard(cards[0]);}else activateCard(cards[0]);}else updateActive();checkEnd();s.querySelectorAll('.gs-b').forEach(function(b){b.addEventListener('click',function(){var card=tr.querySelector('.gs-t'),step=card?card.getBoundingClientRect().width+parseFloat(getComputedStyle(tr).columnGap||getComputedStyle(tr).gap||0):240;tr.scrollBy({left:+b.dataset.d*step,behavior:'smooth'});});});})();</script>";
    const watt = `<section class="gstrip hc-strip" id="hc-watt" aria-label="Le classement Watt" hidden><div class="wrap"><div class="gs-head hc-subh"><span></span>${nav}</div><div class="gs-track-wrap"><div class="gs-track">${tiles}</div><span class="gs-swipe-hint" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></span></div>${js}</div></section>`;
    if (!TECH_CL) return watt;
    const ring = (v) => `<span class="hc-r"><span class="nt-cl" data-r aria-label="Note ${v} sur 100"><svg viewBox="0 0 62 62" aria-hidden="true"><circle cx="31" cy="31" r="26" class="rg"/><circle cx="31" cy="31" r="26" class="rf" stroke-dasharray="${(163.4*v/100).toFixed(1)} 163.4" transform="rotate(-90 31 31)"/></svg><b>${v}<small>/100</small></b></span></span>`;
    const ttiles = TECH_CL.categories.map((c, i) => { const n = c.produits[0]; return `<a class="gs-t${i===0?" gs-feature":""}" href="/classement-tech" data-cl="cl-${esc(c.id)}">${ring(Math.round(n.note))}<span><small>${esc(c.titre.replace(/^Smartphones /,'').replace(/^à moins de /,'- de ').replace(/^à plus de /,'+ de ').replace(/^(.*)$/,'Smartphones\n$1')).replace('\n','<br>')}</small><b>${esc(n.nom)}</b></span></a>`; }).join('') + SEL_TECH.map((x) => `<a class="gs-t" href="/classement-tech" data-cl="cl-${esc(x.id)}"><span class="ca-ico">${SEL_ICO[x.id] || ''}</span><span><small>${x.produits.length} modèles</small><b>${esc(x.titre)}</b></span></a>`).join('') + '<a class="gs-t hc-all" href="/classement-tech"><span class="ca-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span><span><small>Tout le classement</small><b>Voir toutes les notes</b></span></a>';
    const tcss = '<style>.hc-tech{--vert:#1d4ed8}.hc-tech .nt-cl .rf{stroke:#1d4ed8!important}.hc-tech .gs-t{outline-color:transparent}.hc-tech .gs-t.gs-active,.hc-tech .gs-t:hover,.hc-tech .gs-t.gs-feature{outline-color:#1d4ed8!important}html body .hc-tech .gs-t.hc-all .ca-ico,.hc-tech .gs-t .ca-ico,.hc-tech .ca-ico b{color:#1d4ed8!important}.hc-tech .gs-t .ca-ico{background:linear-gradient(145deg,#eef3fe,#d6e2fb)!important}</style>';
    const tech = `<section class="gstrip hc-strip hc-tech" id="hc-tech" aria-label="Le classement Tech">${tcss}<div class="wrap"><div class="gs-head hc-subh"><span></span>${nav}</div><div class="gs-track-wrap"><div class="gs-track">${ttiles}</div><span class="gs-swipe-hint" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></span></div>${js.replace('technwatt-classement-slider-state','technwatt-classement-tech-state')}</div></section>`;
    const head = '<section class="gstrip hc-head"><style>.hc-head{padding:40px 0 0!important}.hc-head .gs-title{margin:0 0 14px}.hc-tabs{display:flex;gap:8px}.hc-tabs button{font:inherit;font-weight:700;font-size:15px;padding:8px 20px;border-radius:999px;border:2px solid currentColor;background:none;cursor:pointer}.hc-tabs .w{color:#27b658}.hc-tabs .t{color:#1d4ed8}.hc-tabs .w[aria-selected=true]{background:#27b658;color:#fff;border-color:#27b658}.hc-tabs .t[aria-selected=true]{background:#1d4ed8;color:#fff;border-color:#1d4ed8}.hc-subh{margin-top:-46px;min-height:46px;pointer-events:none}.hc-subh .gs-nav{pointer-events:auto}.hc-strip[hidden]{display:none!important}.hc-strip .gs-track{scroll-padding-left:4px;scroll-padding-right:4px}</style><div class="wrap"><h2 class="gs-title">Le classement Tech <span class="hc-n" style="color:#1d4ed8;transition:color .2s">ⓝ</span> Watt</h2><div class="hc-tabs" role="tablist"><button type="button" role="tab" class="t" aria-selected="true" data-k="hc-tech">Tech</button><button type="button" role="tab" class="w" aria-selected="false" data-k="hc-watt">Watt</button></div></div><script>(function(){var bs=document.currentScript.closest(".hc-head").querySelectorAll(".hc-tabs button");bs.forEach(function(b){b.addEventListener("click",function(){bs.forEach(function(x){var on=x===b;x.setAttribute("aria-selected",on);document.getElementById(x.dataset.k).hidden=!on;});var tk=document.querySelector("#"+b.dataset.k+" .gs-track");if(tk)tk.scrollLeft=0;var n=document.querySelector(".hc-head .hc-n");if(n)n.style.color=b.dataset.k==="hc-tech"?"#1d4ed8":"#27b658";});});})();</script></section>';
    return head + tech + watt;
  })());
  page = page.replace('<!--GSDATA-->', GUIDE && lang === 'fr' ? '<script>window.GSDATA=' + JSON.stringify((GUIDE.sections || []).filter((s) => s.accueil !== false).map((s) => ({ id: s.id, tag: s.tag || '', titre: s.titre || '' }))).replace(/</g, '\\u003c') + ';</script>' : '');
  const allNews = feed.map((a) => {
    const R = RUBS[a.rubrique] || {};
    const img = pic(a) ? `<figure aria-hidden="true" class="photo mini-ph has-img"><img alt="" loading="lazy" src="${esc(rel(pic(a)))}"/></figure>` : '<figure aria-hidden="true" class="photo mini-ph"><span></span></figure>';
    const d = new Date(a.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    return `<a class="mini ${R.cls || 'c-auto'}" href="${BASE}${esc(a.slug)}">${img}<span class="m-txt"><span class="cat">${esc(R.univers || '')}</span><b>${esc(a.titre)}</b><span class="m-date">${d}</span></span></a>`;
  }).join('\n');
  page = page.replace('<div class="view" data-view="guide"', `<div class="view" data-view="actualites" hidden="" id="actualites"><section class="home-block"><div class="wrap"><div class="block-head"><h2>Toutes les actualités</h2></div><div class="latest all-news">${allNews}</div></div></section></div>\n<div class="view" data-view="guide"`);
  page = page.replace('<section class="home-block" id="derniers">', ad(CFG.pub_accueil, 'wrap') + '\n<section class="home-block" id="derniers">');
  page = page.replace('<div class="view" data-view="identite"', legalView(lang) + '\n<div class="view" data-view="identite"');
  const fl = lang === 'en'
    ? '<a href="/#apropos">About</a><a href="/#mentions">Legal notice</a><a href="/#cgu">Terms of use</a><a href="/#confidentialite">Privacy</a><a href="/#contact">Contact</a>'
    : '<a href="/apropos">À propos</a><a href="/mentions">Mentions légales</a><a href="/cgu">CGU</a><a href="/confidentialite">Confidentialité</a><a href="/contact">Contact</a>';
  page = page.replace('<nav class="foot-nav"><a class="ig"', `<nav class="foot-nav">${fl}<a href="#" class="tw-consent" hidden>${lang === 'en' ? 'Cookie settings' : 'Gérer les cookies'}</a><a class="ig"`);

  return { page, arts, cmps, une };
}


function applyGuide(page, lang) {
  if (!GUIDE || lang !== 'fr') return page;
  for (const sec of GUIDE.sections || []) {
    const re = new RegExp('(<section class="[^"]*" id="' + sec.id + '")([^>]*)(>)([\\s\\S]*?)(</section>)');
    page = page.replace(re, (m, open, attrs, gt, body, close) => {
      attrs = ' data-img="' + esc(sec.image || '') + '" data-credit="' + esc(sec.credit || '') + '"';
      body = body.replace(/<span class="tag">[\s\S]*?<\/span>/, '<span class="tag">' + esc(sec.tag || '') + '</span>');
      body = body.replace(/<h2>[\s\S]*?<\/h2>/, '<h2>' + esc(sec.titre || '') + '</h2>');
      if (sec.chapo) body = body.replace(/(<h2>[\s\S]*?<\/h2>\s*)<p>[\s\S]*?<\/p>/, '$1<p>' + esc(sec.chapo) + '</p>');
      return open + attrs + gt + body + close;
    });
  }
  // Réglages individualisés : les pictogrammes et les dimensions sont administrés séparément.
  const iconGroups = {
    hiver: {
      sectionId: 'hiver',
      keys: ['kilometrage', 'chauffage', 'prechauffage', 'sieges', 'recharge', 'batterie_froide'],
      settings: GUIDE.pictogrammes_hiver || {},
      imageSelector: 'ico'
    },
    recharge_rapide: {
      sectionId: 'recharge-rapide',
      keys: ['electra', 'chargemap', 'atlante', 'engie_vianeo', 'electus', 'tesla'],
      settings: GUIDE.pictogrammes_reseaux || {},
      imageSelector: 'brand'
    }
  };
  const tileGroups = GUIDE.dimensions_tuiles_guide || {};
  for (const [groupName, group] of Object.entries(iconGroups)) {
    const tileSettings = tileGroups[groupName] || {};
    const sectionId = group.sectionId;
    const sectionRe = new RegExp('(<section\\b[^>]*id="' + sectionId + '"[^>]*>[\\s\\S]*?<div class="cards">)([\\s\\S]*?)(</div>\\s*</div>\\s*</section>)');
    page = page.replace(sectionRe, (whole, before, cards, after) => {
      const parts = cards.split(/(?=<div class="card">)/);
      let cardIndex = 0;
      const updated = parts.map((part) => {
        if (!/^<div class="card">/.test(part)) return part;
        const key = group.keys[cardIndex++];
        if (!key) return part;
        const icon = group.settings[key] || {};
        const tileSize = tileSettings[key] || 'standard';
        const classes = [];
        if (tileSize === 'wide') classes.push('guide-tile-wide');
        if (tileSize === 'full') classes.push('guide-tile-full');
        if (icon.taille_picto === 'small') classes.push('guide-icon-small');
        if (icon.taille_picto === 'large') classes.push('guide-icon-large');
        if (classes.length) part = part.replace('<div class="card">', '<div class="card ' + classes.join(' ') + '">');
        if (icon.image) {
          const src = '/' + rel(icon.image);
          const title = groupName === 'hiver' ? 'Pictogramme' : 'Logo';
          const alt = esc(title + ' ' + key.replace(/_/g, ' '));
          if (group.imageSelector === 'ico') {
            part = part.replace(/<div class="ico">[\s\S]*?<\/div>/, '<div class="ico"><img src="' + esc(src) + '" alt="' + alt + '"/></div>');
          } else {
            part = part.replace(/(<span class="brand-logo">\s*<img[^>]*src=")[^"]*("[^>]*>)/, (m, a, b) => a + esc(src) + b);
          }
        }
        return part;
      });
      return before + updated.join('') + after;
    });
  }
  if (Array.isArray(GUIDE.idees) && GUIDE.idees.length) {
    const html = GUIDE.idees.map((d, i) => '<details' + (i ? '' : ' open=""') + '><summary>' + esc(d.question || '') + '</summary><p>' + esc(d.reponse || '') + '</p></details>').join('\n');
    page = page.replace(/<details[\s\S]*<\/details>/, html);
  }
  if (Array.isArray(GUIDE.glossaire) && GUIDE.glossaire.length) {
    const g = GUIDE.glossaire, half = Math.ceil(g.length / 2);
    const col = (a) => '<dl>\n' + a.map((d) => '<div><dt>' + esc(d.terme || '') + '</dt><dd>' + esc(d.definition || '') + '</dd></div>').join('\n') + '\n</dl>';
    page = page.replace(/<dl>[\s\S]*<\/dl>/, col(g.slice(0, half)) + '\n' + col(g.slice(half)));
  }
  const homeTiles = GUIDE.accueil_tuiles || {};
  const homeTileCss = '<style>#guide .cards-grid .guide-home-wide{grid-column:span 2}#guide .cards-grid .guide-home-full{grid-column:1/-1}#guide .ca-ico img{width:100%;height:100%;object-fit:contain;display:block}@media(max-width:1000px){#guide .cards-grid .guide-home-wide,#guide .cards-grid .guide-home-full{grid-column:1/-1}}</style>';
  const homeTileScript = '<script>window.GUIDE_TILES=' + JSON.stringify(homeTiles).replace(/</g, '\\u003c') + ';</script>';
  page = page.replace('</head>', homeTileCss + homeTileScript + '</head>');
  return page;
}


// ===== Notation des voitures (sur 20) =====
const NOTE_CRIT = [['autonomie', 'Autonomie'], ['recharge', 'Recharge'], ['espace', 'Espace'], ['confort', 'Confort'], ['conduite', 'Conduite'], ['techno', 'Technologie'], ['prix', 'Prix'], ['securite', 'Sécurité']];
const NOTE_CATS = ['Petite citadine', 'Citadine', 'SUV urbain', 'Compacte', 'SUV compact', 'Familiale', 'SUV familial'];
const NOTE_W = {"Petite citadine": [10, 5, 10, 15, 15, 10, 25, 10], "Citadine": [15, 10, 15, 15, 10, 10, 15, 10], "SUV urbain": [15, 10, 15, 15, 10, 10, 15, 10], "Compacte": [15, 15, 15, 15, 10, 10, 10, 10], "SUV compact": [15, 15, 15, 15, 10, 10, 10, 10], "Familiale": [20, 15, 15, 15, 5, 10, 10, 10], "SUV familial": [20, 15, 15, 15, 5, 10, 10, 10]}; // pondération : utilisée pour le calcul, jamais affichée sur le site
const noteFmt = (n) => String(Math.round(n * 5));  // affichage sur 100 (calcul interne sur 20)
function loadNotes() {
  const AD = path.join(__dirname, 'content', 'articles', 'fr'); const out = [];
  if (!fs.existsSync(AD)) return out;
  for (const f of fs.readdirSync(AD).filter((x) => x.endsWith('.md'))) {
    const d = matter(fs.readFileSync(path.join(AD, f), 'utf8')).data || {};
    if (d.brouillon || !d.note || !NOTE_CATS.includes(d.note.categorie) || !NOTE_W[d.note.categorie]) continue;
    const vals = NOTE_CRIT.map(([k]) => (d.note[k] === undefined || d.note[k] === null || d.note[k] === '' ? null : Number(d.note[k])));
    const w = NOTE_W[d.note.categorie]; const ws = vals.reduce((s, v, i) => s + (v === null ? 0 : w[i]), 0); const g = vals.reduce((s, v, i) => s + (v === null ? 0 : v * w[i]), 0) / ws;
    out.push({ slug: f.replace(/\.md$/, ''), titre: d.titre, image: d.image, cat: d.note.categorie, bat: d.note.batterie, vals, global: Math.round(g * 10) / 10, choix: d.choix === true });
  }
  // À note affichée égale, « Le choix Tech ⓝ Watt » passe devant
  return out.sort((a, b) => (Math.round(b.global * 5) - Math.round(a.global * 5)) || ((b.choix ? 1 : 0) - (a.choix ? 1 : 0)) || (b.global - a.global));
}
const HOME_CLASSEMENT_ON = false; // bloc classement de l'accueil masqué pour le moment
const NOTES_ON = true; // notes masquées sur le site tant que l'algorithme n'est pas au point
const NOTES = NOTES_ON ? loadNotes() : [];
const NOTE_DATA = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'content', 'classement-infos.json'), 'utf8')); } catch (e) { return {}; } })();
// Voitures assemblées en France (usine vérifiée)
const MADE_FR = new Set([]);
const CHOIX = new Set(fs.readdirSync(path.join(__dirname,'content','articles','fr')).filter((f) => f.endsWith('.md') && /^choix:\s*true\s*$/m.test(fs.readFileSync(path.join(__dirname,'content','articles','fr',f),'utf8').split(/^---\s*$/m)[1] || '')).map((f) => f.replace(/\.md$/, '')));
// Rapport qualité-prix : note hors prix rapportée au prix aide déduite, comparée à la catégorie (indicateur affiché, n'entre pas dans la note)
(function(){
  const byCat = {};
  for (const n of NOTES) {
    const p = NOTE_DATA[n.slug] && NOTE_DATA[n.slug].prix; if (!p) continue;
    const w = NOTE_W[n.cat]; let s = 0, ws = 0;
    n.vals.forEach((v, k) => { if (k !== 6 && v !== null) { s += v * w[k]; ws += w[k]; } });
    if (!ws) continue; n._qpv = (s / ws) / p; (byCat[n.cat] = byCat[n.cat] || []).push(n);
  }
  for (const L of Object.values(byCat)) {
    if (L.length < 2) continue;
    const m = L.reduce((a, n) => a + n._qpv, 0) / L.length;
    L.forEach((n) => { n.qp = Math.round(Math.max(8, Math.min(18.5, 14 + (n._qpv - m) / m * 10)) * 10) / 10; });
    L.reduce((a, n) => (n.qp > a.qp ? n : a)).qpBest = true;
  }
})();
const NOTE_HIST_ON = true; // seules les évolutions dues à l'arrivée de nouvelles entrées sont affichées
const NOTE_HIST = !NOTE_HIST_ON ? {} : (() => { try { const R = JSON.parse(fs.readFileSync(path.join(__dirname, 'content', 'notes-historique.json'), 'utf8')), O = {}; for (const [k, h] of Object.entries(R)) { const i = h.findIndex((e) => e.public); if (i < 1) continue; O[k] = [Object.assign({}, h[i - 1], { raison: 'Note de départ' })].concat(h.slice(i).filter((e) => e.public)); } return O; } catch (e) { return {}; } })();
const noteVer = (slug) => (NOTE_DATA[slug] && NOTE_DATA[slug].version) || '';
const noteTrend = (slug) => { const h = NOTE_HIST[slug] || []; if (h.length < 2) return ''; const a = h[h.length - 2].note, b = h[h.length - 1].note; if (a === b) return ''; return `<small class="cl-ev ${b > a ? 'up' : 'dn'}" title="Note précédente : ${noteFmt(a)} (${h[h.length - 2].date.split('-').reverse().join('/')})">${b > a ? '▲' : '▼'} ${noteFmt(a)}</small>`; };
function noteHistBox(slug) {
  const h = NOTE_HIST[slug] || []; if (h.length < 2) return '';
  const mx = 20, pts = h.map((e, i) => [h.length === 1 ? 50 : 8 + i * (84 / (h.length - 1)), 92 - (e.note - 8) / (mx - 8) * 80]);
  const svg = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="nh-svg" aria-hidden="true"><polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke"/>${pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.6"/>`).join('')}</svg>`;
  const rows = h.slice().reverse().map((e, i) => `<li${i === 0 ? ' class="nh-now"' : ''}><b>${noteFmt(e.note)}</b><span>${e.date.split('-').reverse().join('/')}</span><em>${esc(e.raison)}</em></li>`).join('');
  return `<section class="nh-box"><h2>Évolution de la note</h2><p class="nt-sub">Note calculée par l’algorithme Tech ⓝ Watt. Elle compare chaque voiture à ses concurrentes directes et évolue à l’arrivée de nouveaux modèles et de nouvelles mesures.</p>${svg}<ol class="nh-list">${rows}</ol></section>`;
}
const noteRing = (g, cls) => { const v = noteFmt(g), C = 2 * Math.PI * 26, d = (Math.round(g * 5) / 100 * C).toFixed(1); return `<span class="${cls}" data-r aria-label="Note ${v} sur 100"><svg viewBox="0 0 62 62" aria-hidden="true"><circle cx="31" cy="31" r="26" class="rg"/><circle cx="31" cy="31" r="26" class="rf" stroke-dasharray="${d} ${C.toFixed(1)}" transform="rotate(-90 31 31)"/></svg><b>${v}<small>/100</small></b><i hidden></i></span>`; };
const noteTag = (g) => noteRing(g, 'nt-tag');

function clExplain() {
  const G = [['Petite citadine', 'Petites citadines', 'Pour la ville avant tout, le prix et le confort au quotidien comptent le plus.'], ['Citadine', 'Citadines', 'En ville, le prix et l’agilité font la différence.'], ['SUV urbain', 'SUV urbains, compactes et SUV compacts', 'Polyvalentes, elles doivent tout bien faire, à commencer par l’autonomie.'], ['SUV familial', 'Familiales et SUV familiaux', 'En famille, l’espace et le confort passent avant tout.']];
  const D = { autonomie: 'Autonomie réelle mesurée dans les essais, pas le chiffre WLTP', recharge: 'Durée réelle de 10 à 80 % et kilomètres récupérés en 20 minutes', espace: 'Places arrière et volume du coffre', confort: 'Suspension, silence, sièges, ergonomie générale du véhicule, visibilité et équipement', conduite: 'Agilité, direction, tenue de route, freinage, régénération et rayon de braquage', techno: 'Multimédia, planificateur d’itinéraire et aides à la conduite', prix: 'Tarif d’une version de milieu de gamme', securite: 'Résultats Euro NCAP' };
  const crit = NOTE_CRIT.map(([k, l], n) => `<div class="cx-c"><b><i>${n + 1}</i>${l}</b><span>${D[k]}</span></div>`).join('');
  return `<details class="cl-how cx-d"><summary><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg><span>Comment fonctionne la note ?</span><svg class="cl-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg></summary><section class="cx">
<div class="cx-steps"><div><i>1</i><b>Un algorithme maison</b><span>Fruit d’un long travail de recherche, cet algorithme complexe conçu par Tech ⓝ Watt calcule chaque note à partir de données vérifiées.</span></div><div><i>2</i><b>Huit critères notés sur 100</b><span>Chaque voiture est passée au crible, de l’autonomie à la sécurité.</span></div><div><i>3</i><b>Comparée à la concurrence</b><span>Chaque note mêle la valeur réelle du critère et la position de la voiture face à ses concurrentes directes, généralistes ou premium.</span></div><div><i>4</i><b>Une moyenne pondérée</b><span>Chaque critère pèse plus ou moins lourd selon l’usage de la catégorie.</span></div><div><i>5</i><b>Des notes qui évoluent</b><span>L’arrivée d’un nouveau modèle ou d’une nouvelle mesure peut faire bouger les notes. Chaque évolution est datée et justifiée.</span></div></div>

<h4 class="cx-s">Les huit critères</h4><div class="cx-crit">${crit}</div>
<h4 class="cx-s">Une pondération adaptée à chaque catégorie</h4><div class="cx-w"><p class="cx-why">Chaque critère reçoit une pondération qui dépend de l’usage de la catégorie, car l’autonomie ou l’espace ne pèsent pas le même poids pour une petite citadine que pour une familiale. Le détail de cette pondération reste propre à Tech ⓝ Watt.</p>${G.map(([, t, why]) => `<p class="cx-why"><b>${t}</b> · ${why}</p>`).join('')}</div>
<h4 class="cx-s">Nos partis pris</h4><div class="cx-pp"><div><b>L’autonomie réelle, pas la WLTP</b><span>Le chiffre officiel est souvent trop optimiste. La note s’appuie sur l’autonomie mesurée dans les essais, sur route et sur autoroute. Pour les citadines, dont la ville est le terrain de jeu, c’est surtout l’usage mixte qui compte : une petite voiture sobre n’est donc pas pénalisée par l’autoroute.</span></div><div><b>Le prix de milieu de gamme</b><span>Le prix d’appel cache souvent une version dépouillée. La note retient le tarif de la finition centrale, ou la moyenne des deux finitions quand il n’y en a que deux. Exemple : l’ID. Polo démarre à 24 995 €, mais sa version représentative coûte 38 040 €.</span></div><div><b>La durée de recharge, pas la puissance</b><span>Une puissance maximale élevée ne veut rien dire si la courbe s’effondre vite. La note combine, à parts égales, le temps réel pour passer de 10 à 80 % et les kilomètres récupérés en 20 minutes. Exemple : l’ID. Polo n’annonce que 105 kW, mais sa courbe presque plate lui permet de passer de 10 à 80 % en 24 minutes.</span></div><div><b>La sécurité selon Euro NCAP</b><span>La note de sécurité reprend les résultats des crash-tests Euro NCAP. Une voiture pas encore testée est notée sans ce critère, pour ne pas la pénaliser à tort.</span></div></div>
<h4 class="cx-s">Sept catégories</h4><div class="cx-pp cx-cats"><div><b>Petite citadine</b><span>moins de 3,90 m</span></div><div><b>Citadine</b><span>à hayon, moins de 4,10 m</span></div><div><b>SUV urbain</b><span>moins de 4,30 m</span></div><div><b>Compacte</b><span>de 4,10 à 4,50 m</span></div><div><b>SUV compact</b><span>de 4,30 à 4,60 m</span></div><div><b>Familiale</b><span>au-delà de 4,50 m</span></div><div><b>SUV familial</b><span>au-delà de 4,60 m</span></div><div class="cx-full"><b>Des données vérifiées</b><span>Les notes s’appuient sur les essais de la presse spécialisée et sur les données des constructeurs.</span></div></div>
<style>.cx-cats{grid-template-columns:repeat(4,1fr)!important;gap:10px!important}.cx-cats>div{padding:12px 14px!important}.cx-cats .cx-full{grid-column:1/-1}@media (max-width:760px){.cx-cats{grid-template-columns:repeat(2,1fr)!important}}.cx{margin:22px 0 10px}html body .cl-bat{display:inline;margin:0;padding:0;background:none;color:inherit;font-size:1em;font-weight:inherit;white-space:nowrap}.cx-h{font-size:1.4rem!important;margin:0 0 14px!important}.cx-s{font-size:1.05rem!important;margin:26px 0 12px!important}.cx-steps{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}.cx-steps div,.cx-c,.cx-pp div,.cx-w{background:#fff;border-radius:16px;padding:14px 16px;box-shadow:0 1px 3px rgba(0,0,0,.06)}.cx-steps i{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#0a7d3b;color:#fff;font-style:normal;font-weight:800;margin-bottom:8px}.cx-steps b,.cx-pp b{display:block;margin-bottom:4px}.cx-steps span,.cx-c span,.cx-pp span{font-size:.88rem;color:#6e6e73;line-height:1.45}.cx-scale{margin:34px 0 4px}.cx-bar{position:relative;height:12px;border-radius:6px;background:linear-gradient(90deg,#e5484d 0%,#e5484d 40%,#f5a623 55%,#f5a623 65%,#27b658 75%,#0a7d3b 88%);margin:22px 0 10px}.cx-bar span{position:absolute;top:-22px;transform:translateX(-50%);font-weight:800;font-size:.8rem}.cx-lg{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:.8rem;color:#6e6e73}.cx-lg i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:-1px}.cx-crit{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}html body .cx-c{text-align:center}html body .cx-c b{display:flex;flex-direction:column;align-items:center;gap:6px}.cx-c b{display:flex;align-items:center;gap:8px;margin-bottom:4px}.cx-c b i{display:grid;place-items:center;flex:none;width:22px;height:22px;border-radius:7px;background:rgba(39,182,88,.15);color:#0a7d3b;font-style:normal;font-size:.75rem}.cx-w input{position:absolute;opacity:0;pointer-events:none}.cx-w label{display:inline-block;margin:0 6px 12px 0;padding:7px 14px;border-radius:99px;background:#f0f0f3;font-weight:700;font-size:.85rem;cursor:pointer}.cx-p{display:none}#cxw0:checked~.cx-p0,#cxw1:checked~.cx-p1,#cxw2:checked~.cx-p2{display:block}#cxw0:checked+label,#cxw1:checked+label,#cxw2:checked+label{background:#0a7d3b;color:#fff}.cx-why{margin:0 0 12px!important;font-size:.9rem}html body .cl-card .cl-nm .cl-bat{display:block!important;white-space:normal!important;font-size:.78rem!important;font-weight:600!important;margin-top:3px!important}html body .cx-w .cx-why{padding:0!important;max-width:none!important}.cx-b{display:grid;grid-template-columns:110px 1fr 46px;align-items:center;gap:10px;margin:0 0 8px;font-size:.88rem}.cx-b i{height:10px;border-radius:5px;background:linear-gradient(90deg,#27b658 var(--w),rgba(0,0,0,.07) var(--w))}.cx-b em{font-style:normal;font-weight:800;text-align:right}.cx-pp{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}.cx-cat{font-size:.85rem!important;color:#6e6e73;margin:16px 0 6px!important}@media (max-width:760px){.cx-steps,.cx-pp{grid-template-columns:1fr}.cx-crit{grid-template-columns:1fr 1fr}.cx-b{grid-template-columns:92px 1fr 40px}}@media (prefers-color-scheme:dark){.cx-steps div,.cx-c,.cx-pp div,.cx-w{background:#1c1c1e}.cx-steps span,.cx-c span,.cx-pp span,.cx-lg,.cx-cat{color:#a1a1a6!important}.cx-w label{background:#2c2c2e}.cx-b i{background:linear-gradient(90deg,#34d163 var(--w),rgba(255,255,255,.1) var(--w))}.cx-c b i{color:#4ade80}}html body details.cx-d{margin:22px 0 10px;border-radius:20px!important;overflow:hidden;background:#eaf6ee!important;border:1.5px solid #27b658!important;box-shadow:0 2px 10px rgba(10,125,59,.08)!important}html body details.cx-d>summary{border-radius:0}html body details.cx-d[open]>summary{border-bottom:1.5px solid #27b658}.cx-d .cx{margin:0;padding:18px}.cx-d .cx-h{display:none}@media (prefers-color-scheme:dark){html body details.cx-d{background:#132a1c!important}}</style></section></details>`;
}
const CLJUMP = '<script>(function(){function go(c,n){var e=document.getElementById(c);if(e&&e.offsetParent){var k=0;(function f(){var hd=document.querySelector("header.top");var y=e.getBoundingClientRect().top+scrollY-(hd?hd.offsetHeight:0)-16;window.scrollTo({top:y,behavior:"instant"});if(++k<12)requestAnimationFrame(f);})();return;}if(n<60)requestAnimationFrame(function(){go(c,n+1)});}if(!window.__clj){window.__clj=1;document.addEventListener("click",function(ev){var a=ev.target.closest&&ev.target.closest("a[data-cl]");if(!a)return;var c=a.getAttribute("data-cl");try{sessionStorage.setItem("cljump",c)}catch(e){}requestAnimationFrame(function(){go(c,0)});},true);}var c=null;try{c=sessionStorage.getItem("cljump");sessionStorage.removeItem("cljump")}catch(e){}if(c&&/^cl-[a-z0-9_-]+$/.test(c))window.addEventListener("load",function(){go(c,0)});})();</script>';
function classementHtml() {
  if (!NOTES_ON) return `<div class="cl-hero"><span class="cl-kick">Watt · Classement</span><h2>Le classement Watt</h2><p>Le classement est en cours de préparation et revient très bientôt.</p></div>`;
  const clSlug = (c) => 'cl-' + String(c).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
  const nm = (n) => esc(String(n.titre).replace(/^À bord d[eu]s? (la |le |l’|l')?/i, '').split(' : ')[0]);
  const ab = ['Autonomie', 'Recharge', 'Espace', 'Confort', 'Conduite', 'Technologie', 'Prix', 'Sécurité'];
  let h = `<div class="cl-hero"><span class="cl-kick">Watt · Classement</span><h2>Le classement Watt</h2></div>`;
  for (const c of NOTE_CATS) {
    const L = NOTES.filter((n) => n.cat === c); if (!L.length) continue;
    h += `<h3 class="cl-cat" id="${clSlug(c)}">${({ 'Petite citadine': 'Petites citadines', 'SUV familial': 'SUV familiaux' })[c] || c + 's'}<span>${L.length} modèle${L.length > 1 ? 's' : ''}</span></h3><ol class="cl-list">` + L.map((n, i) => `<li><a href="/${n.slug}" class="cl-card${i === 0 ? ' cl-top' : ''}"><figure>${n.image ? `<img src="/${esc(String(n.image).replace(/^\//,""))}" alt="" loading="lazy">` : ''}<span class="cl-rk">${i + 1}</span></figure><div class="cl-body">${CHOIX.has(n.slug) ? '<span class="ch-k"><i>★</i>Le choix Tech ⓝ Watt</span>' : ''}<b class="cl-nm">${(NOTE_DATA[n.slug] && NOTE_DATA[n.slug].nom) ? esc(NOTE_DATA[n.slug].nom) : (({ 'modele-ioniq-3': 'Hyundai ', 'modele-id-polo': 'Volkswagen ', 'modele-id-cross': 'Volkswagen ' })[n.slug] || '') + nm(n)}${noteVer(n.slug) ? `<small class="cl-bat"> ${esc(noteVer(n.slug))}${MADE_FR.has(n.slug) ? '<span class="cl-fr" title="Fabriquée en France" aria-label="Fabriquée en France"></span>' : ''}</small>` : (n.bat ? `<small class="cl-bat"> ${esc(String(n.bat))} kWh</small>` : '')}</b><div class="cl-crit">${n.vals.map((v, k) => `<span><small>${ab[k]}</small><i style="--p:${(v || 0) * 5}%"></i><em>${v === null ? '–' : String(Math.round(v * 5)).replace('.', ',')}</em></span>`).join('')}</div>${noteRing(n.global, 'nt-cl')}</div></a></li>`).join('') + `</ol>`;
  }
  h = h.replace('</div>', '</div>' + clExplain());
  return h + CLJUMP;
}
(() => { try { const F = path.join(__dirname, 'content', 'classement-tech.json'); const J = JSON.parse(fs.readFileSync(F, 'utf8')); let ch = false; for (const c of J.categories) for (const p of c.produits) { if (p.slug !== p.id) continue; const M = path.join(__dirname, 'content', 'articles', 'fr', p.slug + '.md'); if (!fs.existsSync(M)) continue; const fm = (fs.readFileSync(M, 'utf8').split(/^---\s*$/m)[1] || ''); const m = fm.match(/^choix:\s*(true|false)\s*$/m); if (m && (m[1] === 'true') !== !!p.choix) { p.choix = m[1] === 'true'; ch = true; } } if (ch) fs.writeFileSync(F, JSON.stringify(J, null, 1)); } catch (e) { console.warn('choix tech', e.message); } })();
const TECH_CL = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'content', 'classement-tech.json'), 'utf8')); } catch (e) { return null; } })();
const TECH_BY = {}; if (TECH_CL) for (const c of TECH_CL.categories) c.produits.forEach((p, i) => { if (!TECH_BY[p.slug] || p.slug === p.id) TECH_BY[p.slug] = Object.assign({ cat: c.titre, rang: i + 1 }, p); });
const prixFmt = (p) => (Math.round(p * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: p % 1 ? 2 : 0, maximumFractionDigits: 2 }).replace(/\u202f|\u00a0/g, ' ') + ' €';
const HOWT = { smartphones: `<details class="cl-how cx-d cx-t"><summary><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg><span>Comment fonctionne la note ?</span><svg class="cl-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg></summary><section class="cx"><div class="cx-steps"><div><i>1</i><b>Un algorithme maison</b><span>Conçu par Tech ⓝ Watt, il calcule chaque note à partir des mesures des laboratoires de test, de la presse spécialisée et des données des constructeurs.</span></div><div><i>2</i><b>Cinq critères notés sur 100</b><span>Photo et vidéo, autonomie, OS, finition et performances.</span></div><div><i>3</i><b>Comparé à sa gamme de prix</b><span>Chaque critère est noté face aux autres modèles de la même gamme de prix.</span></div><div><i>4</i><b>Une moyenne pondérée</b><span>Chaque critère pèse plus ou moins lourd selon la gamme de prix.</span></div><div><i>5</i><b>Des notes qui évoluent</b><span>L’arrivée d’un nouveau modèle ou d’une nouvelle mesure peut faire bouger les notes.</span></div></div><p class="cx-note">Les prix annoncés sont les prix de lancement en France.</p><style>html body .cx-note{margin:14px 2px 0!important;padding:0!important;max-width:none!important;font-size:.88rem;color:#6e6e73}html body details.cx-d.cx-t{background:#eaf0fd!important;border-color:#1d4ed8!important;box-shadow:0 2px 10px rgba(29,78,216,.08)!important}html body details.cx-d.cx-t[open]>summary{border-bottom-color:#1d4ed8}.cx-t .cx-steps i{background:#1d4ed8!important}.cx-t .cx-c b i{background:rgba(29,78,216,.12)!important;color:#1d4ed8!important}.cx-crit5{grid-template-columns:repeat(5,1fr)!important}@media (max-width:760px){.cx-crit5{grid-template-columns:1fr 1fr!important}}@media (prefers-color-scheme:dark){html body details.cx-d.cx-t{background:#111c33!important}.cx-t .cx-c b i{color:#93b4ff!important}}</style></section></details>` };
const SEL_ICO = {"montres": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"6\" y=\"6.5\" width=\"12\" height=\"11\" rx=\"3\"/><path d=\"M9 6.500 9.500 2.500h5l.5 4M9 17.500l.5 4h5l.5-4M12 9.500V12l1.500 1\"/></svg>", "tablettes": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"4.500\" y=\"2.500\" width=\"15\" height=\"19\" rx=\"2.500\"/><path d=\"M10.500 18.500h3\"/></svg>", "videoprojecteurs": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"2.500\" y=\"7\" width=\"19\" height=\"10\" rx=\"2.500\"/><circle cx=\"15.500\" cy=\"12\" r=\"2.800\"/><path d=\"M6 10.500h3M6 13.500h3M6 17v2M18 17v2\"/></svg>"};
// Sélections Tech sans note (modifiables dans l'admin) : rangées par prix croissant
const SEL_TECH = ['montres', 'tablettes', 'videoprojecteurs'].map((id) => { try { const x = JSON.parse(fs.readFileSync(path.join(__dirname, 'content', 'selection-' + id + '.json'), 'utf8')); return { id, titre: x.titre, produits: (x.produits || []).filter((p) => p.nom && p.slug && (() => { const M = path.join(__dirname, 'content', 'articles', 'fr', p.slug + '.md'); return fs.existsSync(M) && !/^brouillon:\s*true\s*$/m.test(fs.readFileSync(M, 'utf8')); })()).map((p) => Object.assign({}, p, { image: String(p.image || '').replace(/^\//, ''), points: p.points || [] })).sort((a, b) => a.prix - b.prix) }; } catch (e) { console.warn('selection', id, e.message); return null; } }).filter((x) => x && x.produits.length);
const AMZP = (n) => n.asin ? 'https://www.amazon.fr/dp/' + encodeURIComponent(n.asin) + '?tag=technwatt-21' : AMZ(n.nom);
const AMZ = (q) => 'https://www.amazon.fr/s?k=' + encodeURIComponent(q) + '&tag=technwatt-21';
function classementTechHtml() {
  if (!TECH_CL) return '';
  const K = TECH_CL.criteres;
  let h = `<div class="cl-hero cl-tech"><span class="cl-kick">Tech · Classement</span><h2>Le classement Tech</h2><p>Les meilleurs produits tech du moment, classés par catégorie et par gamme de prix, et notés sur 100.</p></div>`;
  const FAM = [{ id: 'smartphones', titre: 'Smartphones', cats: TECH_CL.categories.filter((c) => /^smartphones/.test(c.id)) }].filter((x) => x.cats.length);
  h += '<nav class="tcl-sub" aria-label="Catégories">' + FAM.map((x, i) => `<a href="#cl-${x.id}"${i === 0 ? ' aria-current="true"' : ''}>${x.titre}</a>`).join('') + SEL_TECH.map((x) => `<a href="#cl-${esc(x.id)}" onclick="event.preventDefault();event.stopPropagation();var e=document.getElementById(this.hash.slice(1)),d=document.querySelector(\'header.top\');if(e)window.scrollTo({top:e.getBoundingClientRect().top+scrollY-(d?d.offsetHeight:70)-16,behavior:'instant'})">${esc(x.titre)}</a>`).join('') + '</nav>';
  for (const x of FAM) {
  h += `<section class="tcl-fam" id="cl-${x.id}"><h2 class="tcl-ft">${x.titre}</h2>` + HOWT[x.id];
  for (const c of x.cats) {
    h += `<h3 class="cl-cat" id="cl-${esc(c.id)}">${esc(c.titre)}<span>${c.produits.length} modèles</span></h3><ol class="cl-list">` + c.produits.map((n, i) => `<li><div class="cl-card${i === 0 ? ' cl-top' : ''}" style="cursor:pointer" onclick="if(!event.target.closest('a'))location.href='/${esc(n.slug)}'"><figure><img src="/${esc(n.image)}" alt="" loading="lazy" style="object-fit:contain;background:#fff"><span class="cl-rk">${i + 1}</span></figure><div class="cl-body">${n.choix ? '<span class="ch-k"><i>★</i>Le choix Tech ⓝ Watt</span>' : ''}<b class="cl-nm"><a href="/${esc(n.slug)}" class="cl-nl">${esc(n.nom)}</a><small class="cl-bat cl-px">${prixFmt(n.prix)} · <a class="aff" href="${AMZP(n)}" rel="sponsored nofollow noopener" target="_blank">Voir sur Amazon</a></small></b>${noteRing(n.note / 5, 'nt-cl')}<span class="cl-crit cl-c5">${Object.entries(K).map(([k, l]) => { const v = n.criteres[k]; return `<span>${l}<em>${v === null ? 'n.c.' : v}</em><i style="--p:${v || 0}%"></i></span>`; }).join('')}</span></div></div></li>`).join('') + '</ol>';
  }
  h += '</section>';
  }
  // Familles sans note : présentées par prix croissant
  for (const x of SEL_TECH) h += `<section class="tcl-fam tcl-sel" id="cl-${esc(x.id)}"><h2 class="tcl-ft">${esc(x.titre)}</h2><p class="tcl-sp">Modèles présentés du moins cher au plus cher, au prix de lancement ou constaté en France. Ils ne sont pas encore notés.</p><ul class="cl-list">` + x.produits.map((n) => `<li><div class="cl-card" style="cursor:pointer" onclick="if(!event.target.closest('a'))location.href='/${esc(n.slug)}'"><figure><img src="/${esc(n.image)}" alt="" loading="lazy" style="object-fit:contain;background:#fff"></figure><div class="cl-body">${n.choix ? '<span class="ch-k"><i>★</i>Le choix Tech ⓝ Watt</span>' : ''}<b class="cl-nm"><a href="/${esc(n.slug)}" class="cl-nl">${esc(n.nom)}</a><small class="cl-bat cl-px">${prixFmt(n.prix)} · <a class="aff" href="${AMZP(n)}" rel="sponsored nofollow noopener" target="_blank">Voir sur Amazon</a></small></b><span class="tcl-pts">${n.points.map((z) => `<span>${esc(z)}</span>`).join('')}</span></div></div></li>`).join('') + '</ul></section>';
  if (SEL_TECH.length) h += '<style>html body .tcl .tcl-sp{margin:0 0 14px!important;padding:0!important;max-width:none!important;color:var(--muted,#6e6e73)}.tcl-sel .tcl-pts{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px}.tcl-sel .tcl-pts span{font-size:.82rem;font-weight:600;padding:4px 10px;border-radius:999px;border:1.5px solid #1d4ed8;color:#1d4ed8}html body .tcl-sel .cl-body .cl-nm{grid-column:1/-1;padding-right:0!important}.tcl .tcl-fam{scroll-margin-top:96px}@media (prefers-color-scheme:dark){.tcl-sel .tcl-pts span{border-color:#60a5fa;color:#93c5fd}}</style>';
  h += '<p class="aff-note">Certains liens de cette page sont des liens affiliés. Si vous achetez via ces liens, Tech ⓝ Watt touche une commission, sans surcoût pour vous. Cela n’influence jamais les notes.</p>';
  return '<div class="tcl">' + h + '</div>' + CLJUMP;
}
function legalView(lang) {
  const L = lang === 'en';
  const view = (id, html) => `<div class="view" data-view="infos" hidden="" id="${id}"><section class="alt"><div class="wrap legal">${html}</div></section></div>`;

  const mentions = L ? `<h2>Legal notice</h2>
<h4>Publisher</h4><p>Tech ⓝ Watt is an independent news website about electric cars and new technology, published on a non-commercial basis by a private individual. In line with French law, the publisher's identity is held by the host and can be disclosed to the judicial authorities on request. Any request may be sent through the <a href="#contact">contact form</a>.</p>
<h4>Hosting</h4><p>GitHub Pages, GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, United States · pages.github.com</p>
<h4>Content</h4><p>The texts and page layouts belong to Tech ⓝ Watt and may not be reproduced without permission. Photos remain the property of the brands or photographers named in the credits.</p>
<h4>Liability</h4><p>Figures, prices and availability are given for information only and reflect the sources available when the article was written. They may change at any time.</p>` : `<h2>Mentions légales</h2>
<h4>Éditeur</h4><p>Tech ⓝ Watt est un site d'information indépendant consacré à la voiture électrique et aux nouvelles technologies, édité à titre non professionnel par une personne physique. Conformément à la loi pour la confiance dans l'économie numérique, l'identité de l'éditeur est conservée par l'hébergeur et peut être communiquée à l'autorité judiciaire sur demande. Toute demande peut être adressée via le <a href="#contact">formulaire de contact</a>.</p>
<h4>Hébergement</h4><p>GitHub Pages, GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis · pages.github.com</p>
<h4>Contenus</h4><p>Les textes et la mise en page sont la propriété de Tech ⓝ Watt et ne peuvent être reproduits sans autorisation. Les photos restent la propriété des marques ou des photographes mentionnés en crédit.</p>
<h4>Responsabilité</h4><p>Les chiffres, prix et disponibilités sont donnés à titre indicatif, d'après les sources disponibles au moment de la rédaction. Ils peuvent évoluer à tout moment.</p>`;

  const cgu = L ? `<h2>Terms of use</h2>
<h4>Purpose</h4><p>These terms govern the use of the Tech ⓝ Watt website. Browsing the site implies full acceptance of them.</p>
<h4>Access</h4><p>The site is free to use and requires no account. It is available around the clock, except during maintenance or in the event of a technical failure. Access may be suspended without notice and without any right to compensation.</p>
<h4>Editorial content</h4><p>Articles are written from manufacturers' press releases and official sources. They are informational and never constitute a purchase recommendation or professional advice.</p>
<h4>Affiliate links</h4><p>Some articles contain affiliate links. A purchase made through such a link may earn the site a commission, at no extra cost to the reader. Any article concerned states this clearly.</p>
<h4>Intellectual property</h4><p>Reproducing all or part of the site without written permission is prohibited. Brand names and logos belong to their respective owners.</p>
<h4>Changes</h4><p>These terms may be amended at any time. The version online is the one that applies.</p>
<h4>Applicable law</h4><p>These terms are governed by French law.</p>` : `<h2>Conditions générales d'utilisation</h2>
<h4>Objet</h4><p>Les présentes conditions régissent l'utilisation du site Tech ⓝ Watt. Le fait de naviguer sur le site vaut acceptation pleine et entière de ces conditions.</p>
<h4>Accès</h4><p>Le site est d'accès libre et gratuit et ne nécessite aucun compte. Il est accessible en permanence, sauf pendant les opérations de maintenance ou en cas de panne technique. L'accès peut être suspendu sans préavis et sans ouvrir droit à indemnité.</p>
<h4>Contenu éditorial</h4><p>Les articles sont rédigés à partir des communiqués de presse des constructeurs et de sources officielles. Ils ont une valeur d'information et ne constituent jamais un conseil d'achat ni un avis professionnel.</p>
<h4>Liens affiliés</h4><p>Certains articles contiennent des liens affiliés. Un achat effectué via ces liens peut donner lieu à une commission pour le site, sans surcoût pour le lecteur. Les articles concernés le signalent explicitement.</p>
<h4>Propriété intellectuelle</h4><p>Toute reproduction, totale ou partielle, du site sans autorisation écrite est interdite. Les marques et logos cités appartiennent à leurs propriétaires respectifs.</p>
<h4>Évolution</h4><p>Ces conditions peuvent être modifiées à tout moment. La version en ligne est celle qui fait foi.</p>
<h4>Droit applicable</h4><p>Les présentes conditions sont soumises au droit français.</p>`;

  const conf = L ? `<h2>Privacy policy</h2>
<h4>Principle</h4><p>Tech ⓝ Watt asks for no account and no sign-up. No personal data is collected to read the site.</p>
<h4>Audience measurement</h4><p>The site uses Google Analytics to count visits and see which pages are read. Measurement only starts once you have accepted it in the consent banner; until then no analytics cookie is placed.</p>
<h4>Advertising</h4><p>The site may display ads served by Google AdSense. Google and its partners may use cookies to show ads suited to your interests, again only after you have given consent. You can change your mind at any time through the <a href="#" class="tw-consent">cookie settings</a> link in the footer.</p>
<h4>Contact by email</h4><p>Messages sent to contact@technwatt.com are received in a Zoho Mail mailbox. The name, email address and message are used solely to reply, and are kept for a maximum of twelve months.</p>
<h4>Your rights</h4><p>You may ask to access, correct or erase data about you, or object to its use, through the <a href="#contact">contact form</a>. You may also lodge a complaint with the CNIL, the French data protection authority.</p>
<h4>Hosting</h4><p>The site is hosted by GitHub Pages (GitHub, Inc.), in the United States. GitHub keeps technical connection logs, including IP addresses, for its own security needs.</p>` : `<h2>Politique de confidentialité</h2>
<h4>Principe</h4><p>Tech ⓝ Watt ne demande ni compte ni inscription. Aucune donnée personnelle n'est collectée pour lire le site.</p>
<h4>Mesure d'audience</h4><p>Le site utilise Google Analytics pour compter les visites et savoir quelles pages sont lues. La mesure ne démarre qu'après votre accord dans le bandeau de consentement : tant que vous n'avez pas accepté, aucun cookie de mesure n'est déposé.</p>
<h4>Publicité</h4><p>Le site peut afficher des publicités fournies par Google AdSense. Google et ses partenaires peuvent utiliser des cookies pour proposer des annonces adaptées à vos centres d'intérêt, là encore uniquement après votre consentement. Vous pouvez changer d'avis à tout moment via le lien <a href="#" class="tw-consent">Gérer les cookies</a> en bas de page.</p>
<h4>Contact par e-mail</h4><p>Les messages envoyés à contact@technwatt.com sont reçus dans une messagerie Zoho Mail. Le nom, l'adresse e-mail et le message servent uniquement à vous répondre et sont conservés douze mois au maximum.</p>
<h4>Vos droits</h4><p>Vous pouvez demander l'accès, la rectification ou l'effacement des données vous concernant, ou vous opposer à leur utilisation, via le <a href="#contact">formulaire de contact</a>. Vous pouvez également introduire une réclamation auprès de la CNIL.</p>
<h4>Hébergement</h4><p>Le site est hébergé par GitHub Pages (GitHub, Inc.), aux États-Unis. GitHub conserve des journaux techniques de connexion, dont les adresses IP, pour ses propres besoins de sécurité.</p>`;

  const contact = L ? `<h2>Contact</h2>
<p>A question, a correction, a press release to pass on? Write to Tech&nbsp;ⓝ&nbsp;Watt: every message gets an answer.</p>
<p class="tw-mail" style="margin:26px 0 14px"><a class="cta" style="display:inline-block" href="mailto:contact@technwatt.com">Send an email</a></p><p class="tw-mail-a" style="margin:0;color:var(--muted,#6e6e73)">Or copy the address: <a href="mailto:contact@technwatt.com">contact@technwatt.com</a></p>` : `<h2>Contact</h2>
<p>Une question, une correction à signaler, un communiqué à transmettre ? Écrivez à Tech&nbsp;ⓝ&nbsp;Watt : chaque message reçoit une réponse !</p>
<p class="tw-mail" style="margin:26px 0 14px"><a class="cta" style="display:inline-block" href="mailto:contact@technwatt.com">Écrire un e-mail</a></p><p class="tw-mail-a" style="margin:0;color:var(--muted,#6e6e73)">Ou copiez l’adresse : <a href="mailto:contact@technwatt.com">contact@technwatt.com</a></p>`;


  const apropos = `<h2>À propos</h2>
<p>Tech ⓝ Watt est un média indépendant consacré à la voiture électrique et aux nouvelles technologies. Actualités, essais, analyses et comparatifs : l’objectif est de rendre ces sujets accessibles et concrets.</p>
<h4>Qui écrit</h4><p>Moi, Alex, et personne d'autre. J'ai travaillé huit ans dans la presse automobile, une expérience qui m'a donné quelques bons réflexes que j'essaie d'appliquer ici : vérifier mes sources, croiser les informations et expliquer les choses simplement.</p><p>Tech ⓝ Watt est un projet que je mène pour le plaisir, mais avec sérieux. Chaque article me demande du temps, entre les recherches, l'écriture et la relecture, même avec l'aide de l'intelligence artificielle. Elle me fait gagner du temps, mais le travail de fond reste le même.</p>
<h4>Et l'intelligence artificielle ?</h4><p>Autant le dire franchement : je me fais aider par Claude, l'IA d'Anthropic. Je lui dicte quoi écrire, elle reformule et met en page. Le sujet, les informations et la validation finale viennent de moi : un article n'est jamais mis en ligne sans avoir été relu et corrigé.</p>
<h4>Une question, une remarque ?</h4><p>Une suggestion d'article, une précision ou simplement envie d'échanger : écrivez-moi par le <a href="#contact">formulaire de contact</a>, je lis tous les messages.</p>`;

  return (lang === 'fr' ? view('classement', classementHtml()) + (TECH_CL ? view('classement-tech', classementTechHtml()) : '') : '') + view('apropos', apropos) + view('mentions', mentions) + view('cgu', cgu) + view('confidentialite', conf) + view('contact', contact);
}

const TXT = {
  fr: { home: 'Tech ⓝ Watt – média indépendant sur la voiture électrique et les nouvelles technologies', desc: "Actualités, essais et comparatifs de voitures électriques, guides recharge et autonomie, smartphones et objets connectés. Des conseils clairs pour bien choisir.", loc: 'fr_FR' }, 
  en: { home: 'Tech ⓝ Watt · Electric cars and new technology', desc: 'Tech ⓝ Watt: news on electric cars and new technology: new models, on-board analyses, comparisons, smartphones, connected devices and projectors.', loc: 'en_GB' },
};
const clip = (t, n = 158) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t; };
const abs = (p) => (/^https?:/.test(p) ? p : SITE + '/' + rel(p));
const urlOf = (lang, slug) => SITE + (lang === 'en' ? '/en/' : '/') + (slug || '');

function headTags(lang, o) {
  const alt = (l) => urlOf(l, o.slug);
  const img = abs(o.image || 'img/og-default.jpg');
  const ld = JSON.stringify(o.ld).replace(/</g, '\\u003c');
  return `<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}"/>
<meta name="application-name" content="Tech ⓝ Watt"/>
<meta name="apple-mobile-web-app-title" content="Tech ⓝ Watt"/>
<link rel="manifest" href="/site.webmanifest"/>
<link rel="canonical" href="${alt(lang)}"/>
<meta name="robots" content="${o.noindex ? 'noindex,nofollow' : 'index,follow,max-image-preview:large'}"/>
<meta property="og:site_name" content="Tech ⓝ Watt"/>
<meta property="og:locale" content="${TXT[lang].loc}"/>
<meta property="og:type" content="${o.slug ? 'article' : 'website'}"/>
<meta property="og:title" content="${esc(o.ogTitle || o.title)}"/>
<meta property="og:description" content="${esc(o.desc)}"/>
<meta property="og:url" content="${alt(lang)}"/>
<meta property="og:image" content="${esc(img)}"/>
${o.date ? `<meta property="article:published_time" content="${esc(o.date)}"/>\n` : ''}<meta name="twitter:card" content="summary_large_image"/>
<link rel="icon" href="/favicon.ico" sizes="32x32"/>
<link rel="icon" href="/img/favicon-32.png" type="image/png" sizes="32x32"/>
<link rel="icon" href="/img/icon-192.png" type="image/png" sizes="192x192"/>
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png"/>
<script type="application/ld+json">${ld}</script>
${ADS ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(ADS)}" crossorigin="anonymous"></script><script>window.TW_ADS=1</script>` : ''}
${GA ? `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});gtag('js',new Date());gtag('config','${esc(GA)}');window.TW_GA='${esc(GA)}';window.googlefc=window.googlefc||{};googlefc.callbackQueue=googlefc.callbackQueue||[];(function(){var K='tw_consent',fcSeen=false;function get(){try{return localStorage.getItem(K)}catch(e){return null}}function set(v){try{localStorage.setItem(K,v)}catch(e){}}function load(){if(window.TW_GAL)return;window.TW_GAL=1;var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+window.TW_GA;document.head.appendChild(s);}function apply(v){gtag('consent','update',{analytics_storage:v==='granted'?'granted':'denied'});if(v==='granted')load();}var c=get();if(c)apply(c);function hide(){var b=document.getElementById('tw-cb');if(b)b.remove();}function show(){if(fcSeen||document.getElementById('tw-cb'))return;var d=document.createElement('div');d.id='tw-cb';d.setAttribute('role','dialog');d.setAttribute('aria-label','Cookies');d.style.cssText='position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:560px;margin:0 auto;background:#fff;color:#1d1d1f;border-radius:18px;box-shadow:0 10px 40px rgba(0,0,0,.18);padding:18px 20px;font:15px/1.45 Inter,system-ui,sans-serif';d.innerHTML='<p style=\"margin:0 0 14px\">Tech ⓝ Watt utilise Google Analytics pour mesurer l’audience, uniquement avec votre accord. <a href=\"/#confidentialite\" style=\"color:#0058b8\">En savoir plus</a></p><div style=\"display:flex;gap:10px\"><button type=\"button\" data-v=\"denied\" style=\"flex:1;padding:11px;border-radius:999px;border:1.5px solid #1d1d1f;background:#fff;color:#1d1d1f;font:600 15px Inter,system-ui,sans-serif;cursor:pointer\">Refuser</button><button type=\"button\" data-v=\"granted\" style=\"flex:1;padding:11px;border-radius:999px;border:1.5px solid #1d1d1f;background:#1d1d1f;color:#fff;font:600 15px Inter,system-ui,sans-serif;cursor:pointer\">Accepter</button></div>';d.addEventListener('click',function(e){var v=e.target&&e.target.getAttribute('data-v');if(v){set(v);apply(v);hide();}});document.body.appendChild(d);}new MutationObserver(function(){if(document.querySelector('.fc-consent-root')){fcSeen=true;hide();}}).observe(document.documentElement,{childList:true,subtree:true});document.addEventListener('DOMContentLoaded',function(){document.querySelectorAll('a.tw-consent').forEach(function(a){a.hidden=false;a.addEventListener('click',function(e){e.preventDefault();if(fcSeen&&window.googlefc&&googlefc.showRevocationMessage){googlefc.showRevocationMessage();}else{show();}});});if(!get())setTimeout(show,2500);});})();</script>` : ''}`;
}

const PUB = { '@type': 'Organization', name: 'Tech ⓝ Watt', alternateName: ['Tech ⓝ Watt', 'Tech n Watt', 'TechnWatt', 'Technwatt', 'technwatt', 'Tech\'n\'Watt', 'Tech’n’Watt', 'Tech N Watt', 'Tech-n-Watt', 'Tech & Watt', 'Tech and Watt', 'Tech et Watt', 'Tech en Watt', 'Tech-n Watt', 'Tech nWatt', 'TechN Watt', 'TECHNWATT', 'Tech ⓝ Watt média', 'technwatt.com', 'www.technwatt.com'], description: 'Média indépendant consacré à la voiture électrique et aux nouvelles technologies.', url: SITE + '/', sameAs: ['https://www.instagram.com/technwatt/', 'https://www.facebook.com/profile.php?id=61597009184740', 'https://www.linkedin.com/company/technwatt'], logo: { '@type': 'ImageObject', url: SITE + '/img/logo-512.png' } };

const FOCUS = (() => {
  let out = {};
  try { out = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'image-focus.json'), 'utf8')) || {}; } catch (e) {}
  try {
    const adminFile = path.join(ROOT, 'content', 'image-focus-admin.yml');
    if (fs.existsSync(adminFile)) {
      const admin = matter('---\n' + fs.readFileSync(adminFile, 'utf8') + '\n---\n').data || {};
      (admin.images || []).forEach((item) => {
        const src = String(item.src || '').replace(/^\/+/, '');
        if (!src) return;
        const x = Math.max(0, Math.min(100, Number(item.x == null ? 50 : item.x)));
        const y = Math.max(0, Math.min(100, Number(item.y == null ? 50 : item.y)));
        const zoom = Math.max(100, Math.min(300, Number(item.zoom) || 100));
        if (item.fit === 'contain') out[src] = { ...(out[src] || {}), fit: 'contain', bg: item.bg || (out[src] || {}).bg || '#ffffff', zoom: 100 };
        else out[src] = { ...(out[src] || {}), fit: 'cover', pos: x + '% ' + y + '%', zoom };
        if (item.v && typeof item.v === 'object') out[src].v = item.v;
      });
    }
  } catch (e) { console.warn('Lecture des cadrages administrables impossible :', e.message); }
  return out;
})();
// Cadrages par contexte : accueil / article × PC / mobile (réglés dans l'admin)
const FOCUS_CLS = {};
const FOCUS_CSS = (() => {
  const css = { home_pc: [], home_mobile: [], article_pc: [], article_mobile: [] };
  let n = 0;
  const decl = (v) => {
    if (!v) return '';
    if (v.fit === 'contain') return 'object-fit:contain!important;object-position:50% 50%!important;scale:1!important;background:' + (v.bg || '#ffffff') + '!important';
    const cl = (k, d) => Math.max(0, Math.min(100, Number(v[k] == null ? d : v[k])));
    return 'object-fit:cover!important;object-position:' + cl('x', 50) + '% ' + cl('y', 50) + '%!important;scale:' + (Math.max(100, Math.min(300, Number(v.zoom) || 100)) / 100) + '!important';
  };
  Object.entries(FOCUS).forEach(([src, f]) => {
    if (!f.v) return;
    const c = 'tf' + (++n); FOCUS_CLS[src] = c;
    const base = f.fit === 'contain' ? { fit: 'contain', bg: f.bg } : { fit: 'cover', x: parseFloat(f.pos || '50'), y: parseFloat(String(f.pos || '50% 50%').split(' ')[1] || '50'), zoom: f.zoom };
    const v = Object.assign({}, f.v, { article_pc: f.v.article_pc || base });
    ['home_pc', 'home_mobile', 'article_pc', 'article_mobile'].forEach((k) => { const d = decl(v[k]); if (d) css[k].push('.' + c + '{' + d + '}'); });
  });
  const art = (a) => a.map((r) => '.is-open ' + r).join('');
  return (css.home_pc.join('') + art(css.article_pc) + '@media (max-width:700px){' + css.home_mobile.join('') + art(css.article_mobile) + '}').replace('@media (max-width:700px){}', '');
})();
function focusImgs(html) {
  return html.replace(/<img([^>]*?) src="(\/?)(img\/[^"]+)"([^>]*)>/g, (m, a, sl, src, b) => {
    const f = FOCUS[src];
    if (!f) return m;
    let before = a, after = b, style = '';
    const original = (before + after).match(/\sstyle="([^"]*)"/);
    if (original) {
      style = original[1];
      before = before.replace(/\sstyle="[^"]*"/, '');
      after = after.replace(/\sstyle="[^"]*"/, '');
    }
    const setCss = (name, value) => {
      const re = new RegExp('(^|;)\\s*' + name + '\\s*:[^;]*', 'i');
      if (re.test(style)) style = style.replace(re, '$1' + name + ':' + value);
      else style = (style ? style.replace(/;?$/, ';') : '') + name + ':' + value + ';';
    };
    const zoom = Math.max(100, Math.min(300, Number(f.zoom) || 100));
    setCss('scale', String(zoom / 100));
    if (f.fit === 'contain') {
      setCss('object-fit', 'contain');
      setCss('background', f.bg || '#ffffff');
    } else {
      setCss('object-fit', 'cover');
      if (f.pos) setCss('object-position', f.pos);
    }
    if (f.v && FOCUS_CLS[src]) {
      const cm = (before + after).match(/\sclass="([^"]*)"/);
      if (cm) { before = before.replace(/\sclass="([^"]*)"/, ' class="$1 ' + FOCUS_CLS[src] + '"'); after = after.replace(/\sclass="([^"]*)"/, ' class="$1 ' + FOCUS_CLS[src] + '"'); }
      else after = ' class="' + FOCUS_CLS[src] + '"' + after;
    }
    return '<img' + before + ' src="' + sl + src + '" style="' + esc(style) + '"' + after + '>';
  });
}
function finalize(page, lang, o) {
  if (o && o.slug === 'classement-tech') o = Object.assign({}, o, { title: 'Meilleurs smartphones 2026 : le classement Tech ⓝ Watt' });
  if (o && o.slug === 'classement') o = Object.assign({}, o, { title: 'Meilleures voitures électriques 2026 : le classement Tech ⓝ Watt' });
  if (o && o.title && o.title.length > 65 && / \| Tech ⓝ Watt$/.test(o.title)) o = Object.assign({}, o, { title: o.title.replace(/ \| Tech ⓝ Watt$/, '') });
  page = page.replace(/href="\/#(apropos|mentions|cgu|confidentialite|contact)"/g, 'href="/$1"');
  page = page.replace(/<!--FULL:([^>]+)-->[\s\S]*?<!--\/FULL:\1-->/g, (m, id) => (id === o.slug ? m : `<i class="stub-flag" data-for="${id}" data-ids="${[...m.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]).join(' ')}" hidden></i>`));
  page = page.replace(/<section class="alt cmp-unlisted" id="([^"]+)">[\s\S]*?<\/section>/g, (m, id) => id === o.slug ? m : '');
  page = focusImgs(page);
  if (FOCUS_CSS) page = page.replace('</head>', '<style id="tw-focus">' + FOCUS_CSS + '</style></head>');
  page = page.replace(/<title>[^<]*<\/title>/, headTags(lang, o));
  page = page.replace(/<html lang="(fr|en)"[^>]*>/, `<html lang="${lang}"${o.slug ? ` data-open="${esc(o.slug)}"` : ''} data-base="${lang === 'en' ? '/en/' : '/'}">`);
  page = page.replace(/class="lang-sw" href="[^"]*"/, `class="lang-sw" href="${lang === 'en' ? '/' : '/en/'}${esc(o.slug || '')}"`);
  page = page.replace(/href="(en|index)\.html"/g, (m, w) => `href="${w === 'en' ? '/en/' : '/'}${esc(o.slug || '')}"`);
  page = page.replace(/(src|data-full|href)="img\//g, '$1="/img/');
  return page;
}

function articleLd(lang, a, url, img) {
  const modified = a.dateModified || a.modified || a.updated;
  return { '@context': 'https://schema.org', '@type': a.rubrique === 'watt-actualites' ? 'NewsArticle' : 'Article', headline: clip(a.titre, 110), description: clip(a.chapo), image: [abs(img || 'img/og-default.jpg')], datePublished: a.date, ...(modified ? { dateModified: dateStr(modified) } : {}), inLanguage: lang, mainEntityOfPage: url, author: { '@type': 'Organization', name: 'Tech ⓝ Watt', url: SITE + '/' }, publisher: PUB };
}

function build() {
  const out = { fr: buildLang('fr') };
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const urls = [];
  for (const lang of ['fr']) {
    const b = out[lang], X = TXT[lang];
    const dir = OUT;
    const home = { slug: '', title: X.home, desc: X.desc, ld: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Tech ⓝ Watt', alternateName: ['Tech ⓝ Watt', 'Tech n Watt', 'TechnWatt', 'Technwatt', 'technwatt', 'Tech\'n\'Watt', 'Tech’n’Watt', 'Tech N Watt', 'Tech-n-Watt', 'Tech & Watt', 'Tech and Watt', 'Tech et Watt', 'Tech en Watt', 'Tech-n Watt', 'Tech nWatt', 'TechN Watt', 'TECHNWATT', 'Tech ⓝ Watt média', 'technwatt.com', 'www.technwatt.com'], url: urlOf(lang, ''), inLanguage: lang, publisher: PUB } };
    fs.writeFileSync(path.join(dir, 'index.html'), finalize(b.page, lang, home));
    fs.writeFileSync(path.join(dir, 'actualites.html'), finalize(b.page, lang, { slug: 'actualites', title: 'Toutes les actualités tech et watt | Tech ⓝ Watt', ogTitle: 'Toutes les actualités', desc: 'Toutes les actualités Tech ⓝ Watt, voiture électrique et nouvelles technologies, de la plus récente à la plus ancienne.', ld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Toutes les actualités', url: urlOf(lang, 'actualites'), inLanguage: lang } }));
    urls.push({ slug: 'actualites', titre: 'Toutes les actualités' });
    if (lang === 'fr') urls.push({ slug: '', titre: 'Tech ⓝ Watt, accueil' });
    for (const a of b.arts) {
      const img = pic(a);
      const o = { slug: a.slug, title: `${a.titre} | Tech ⓝ Watt`, ogTitle: a.titre, desc: a.seo_description || clip(a.chapo || a.titre), image: img, date: a.date, ld: articleLd(lang, a, urlOf(lang, a.slug), img) };
      fs.writeFileSync(path.join(dir, a.slug + '.html'), finalize(b.page, lang, o));
      if (lang === 'fr') urls.push({ slug: a.slug, lastmod: a.dateModified || a.modified || a.updated || '', titre: a.titre });
    }
    for (const [slug, t, d] of [['guide', "Le guide de l'électrique", "Recharge, autonomie, aides, entretien : le guide pratique de Tech ⓝ Watt pour bien vivre avec une voiture électrique."],
      ['recharge', 'Simulateur de recharge électrique', "Estimez le temps et le coût de recharge de votre voiture électrique selon la prise ou la borne utilisée."], ['classement-tech', 'Le classement Tech', "Smartphones notés sur 100 par gamme de prix, montres connectées, tablettes et vidéoprojecteurs : le classement et les sélections Tech."], ['classement', 'Le classement Watt', "Le classement Watt des voitures électriques par catégorie, avec une note sur 100 pour chaque modèle."], ['apropos', 'À propos', "Qui est derrière Tech ⓝ Watt, le média indépendant de la voiture électrique et des nouvelles technologies."], ['contact', 'Contact', 'Écrire à la rédaction de Tech ⓝ Watt : questions, informations, partenariats.'], ['mentions', 'Mentions légales', 'Mentions légales du site Tech ⓝ Watt : éditeur, hébergement, propriété intellectuelle.'], ['cgu', "Conditions générales d'utilisation", "Conditions générales d'utilisation du site Tech ⓝ Watt."], ['confidentialite', 'Politique de confidentialité', 'Données personnelles, cookies et mesure d’audience sur Tech ⓝ Watt.']]) {
      fs.writeFileSync(path.join(dir, slug + '.html'), finalize(b.page, lang, { slug, title: `${t} | Tech ⓝ Watt`, ogTitle: t, desc: d, ld: { '@context': 'https://schema.org', '@type': 'WebPage', name: t, url: urlOf(lang, slug), inLanguage: lang } }));
      urls.push({ slug, titre: t });
    }
    for (const c of b.cmps) {
      const img = ((c.modeles || [])[0] || {}).image;
      const o = { slug: c.slug, title: `${c.titre} | Tech ⓝ Watt`, ogTitle: c.titre, desc: c.seo_description || clip(c.chapo || c.titre), image: img, date: c.date, noindex: !!c.non_repertorie, ld: articleLd(lang, c, urlOf(lang, c.slug), img) };
      fs.writeFileSync(path.join(dir, c.slug + '.html'), finalize(b.page, lang, o));
      if (lang === 'fr' && !c.non_repertorie) urls.push({ slug: c.slug, lastmod: c.dateModified || c.modified || c.updated || '', titre: c.titre });
    }
  }
  fs.writeFileSync(path.join(OUT, 'site.webmanifest'), JSON.stringify({ name: 'Tech ⓝ Watt', short_name: 'Tech ⓝ Watt', start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#0a7d3b', icons: [{ src: '/img/icon-192.png', sizes: '192x192', type: 'image/png' }] }, null, 2) + '\n');
  // Ancienne adresse de la version anglaise
  { const EN = path.join(OUT, 'en'); fs.mkdirSync(EN, { recursive: true }); const red = u => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Tech ⓝ Watt</title><link rel="canonical" href="${SITE}${u}"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${u}"><script>location.replace(${JSON.stringify(u)})</script></head><body><a href="${u}">Tech ⓝ Watt</a></body></html>\n`;
    for (const f of fs.readdirSync(OUT)) if (f.endsWith('.html') && f !== '404.html') { const sl = f.replace(/\.html$/, ''); fs.writeFileSync(path.join(EN, f), red(sl === 'index' ? '/' : '/' + sl)); }
    fs.writeFileSync(path.join(OUT, 'en.html'), red('/')); }
  fs.writeFileSync(path.join(OUT, '_redirects'), '/en.html / 301\n/en/* /:splat 301\n/index.html / 301\n');
  const ia = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'CCBot', 'meta-externalagent'].map((b) => `User-agent: ${b}\nAllow: /\n`).join('\n');
  fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin/\n\n${ia}\nSitemap: ${SITE}/sitemap.xml\n`);
  // llms.txt : resume du site pour les IA
  const llmsList = urls.slice(0, 40).map((u) => `- [${u.titre || u.slug}](${urlOf('fr', u.slug)})`).join('\n');
  fs.writeFileSync(path.join(OUT, 'llms.txt'), `# Tech ⓝ Watt

> Site éditorial français indépendant sur la voiture électrique et les nouvelles technologies. Auteur unique : Alex. Chaque chiffre est vérifié auprès des communiqués constructeurs et de la presse spécialisée avant publication.

## Rubriques
- Watt : actualité de la voiture électrique, essais à bord, nouveautés, prix et autonomies
- Tech : smartphones, objets connectés, audio et vidéo
- Le guide de l'électrique : batterie, recharge, aides à l'achat, idées reçues, glossaire

## Pages
${llmsList}

## Contact
${SITE}/#contact
`);
  // Flux RSS (Feedly, Flipboard, Google Actualités, outils de partage)
  const x = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rssItems = out.fr.arts.slice(0, 30).map((a) => {
    const im = a.image ? `${SITE}/${String(a.image).replace(/^\//, '')}` : '';
    const d = new Date(`${a.date}T${a.heure || '12:00'}:00+01:00`).toUTCString();
    return `<item><title>${x(a.titre)}</title><link>${urlOf('fr', a.slug)}</link><guid>${urlOf('fr', a.slug)}</guid><pubDate>${d}</pubDate><description>${x(a.chapo)}</description>${im ? `<enclosure url="${x(im)}" type="image/jpeg" length="0"/>` : ''}</item>`;
  }).join('\n');
  fs.writeFileSync(path.join(OUT, 'rss.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Tech ⓝ Watt</title><link>${SITE}/</link><description>La tech et l'électrique, en toute simplicité.</description><language>fr-FR</language>\n${rssItems}\n</channel></rss>\n`);
  const sm = urls.map((u) => `<url><loc>${urlOf('fr', u.slug)}</loc>${u.lastmod ? `<lastmod>${dateStr(u.lastmod)}</lastmod>` : ''}</url>`).join('\n');
  fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sm}\n</urlset>\n`);
  if (ADS) fs.writeFileSync(path.join(OUT, 'ads.txt'), `google.com, ${ADS.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n`);
  for (const file of ['favicon.ico', 'robots.txt', '_headers', '_redirects']) {
    if (fs.existsSync(path.join(ROOT, file))) fs.copyFileSync(path.join(ROOT, file), path.join(OUT, file));
  }
  // Images WebP : les pages pointent vers webp/ quand une version existe
  try {
    const WD = path.join(ROOT, 'webp');
    if (fs.existsSync(WD)) {
      const have = new Set(fs.readdirSync(WD));
      const hs = new Set(fs.existsSync(path.join(WD, 's')) ? fs.readdirSync(path.join(WD, 's')) : []);
      const hm = new Set(fs.existsSync(path.join(WD, 'm')) ? fs.readdirSync(path.join(WD, 'm')) : []);
      const SZ = '(max-width: 760px) 100vw, 60vw';
      const set = (pre, n) => { const w = n + '.webp'; const parts = []; if (hs.has(w)) parts.push(`${pre}webp/s/${w} 640w`); if (hm.has(w)) parts.push(`${pre}webp/m/${w} 1080w`); if (!parts.length) return ''; parts.push(`${pre}webp/${w} 1600w`); return parts.join(', '); };
      let first = '';
      const sw = (html) => html.replace(/<img\b[^>]*>/gi, (tag) => tag.replace(/(\bsrc=")((?:\.\.\/|\/)?)img\/([^"\/]+)\.(?:jpe?g|png)"/i, (m, a, pre, n) => { if (!have.has(n + '.webp')) return m; const ss = /\bsrcset=/.test(tag) ? '' : set(pre, n); return `${a}${pre}webp/${n}.webp"` + (ss ? ` srcset="${ss}" sizes="${SZ}"` : ''); }))
        .replace(/(<source\b[^>]*?\bsrcset=")((?:\.\.\/|\/)?)img\/([^"\/]+)\.(?:jpe?g|png)"/gi, (m, a, pre, n) => have.has(n + '.webp') ? `${a}${pre}webp/${n}.webp"` : m);
      const walkH = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const fp = path.join(d, e.name); if (e.isDirectory()) { if (!['img', 'webp', 'admin'].includes(e.name)) walkH(fp); } else if (e.name.endsWith('.html')) { let h = sw(fs.readFileSync(fp, 'utf8'));
        h = h.replace('<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300..800&amp;display=swap" rel="stylesheet"/>', '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300..800&amp;display=swap" rel="stylesheet" media="print" onload="this.media=\'all\'"/><noscript><link href="https://fonts.googleapis.com/css2?family=Inter:wght@300..800&amp;display=swap" rel="stylesheet"/></noscript>');
        const fi = h.match(/<main[\s\S]*?<img\b[^>]*\bsrc="([^"]+\.webp)"(?:\s+srcset="([^"]+)")?/i);
        if (fi && !h.includes('rel="preload" as="image"')) h = h.replace('</head>', `<link rel="preload" as="image" href="${fi[1]}"${fi[2] ? ` imagesrcset="${fi[2]}" imagesizes="${SZ}"` : ''} fetchpriority="high"/></head>`);
        fs.writeFileSync(fp, h); } });
      walkH(OUT);
    }
  } catch (e) { console.warn('webp', e.message); }
  // Test neumorphism : boutons de l'accueil uniquement (supprimer src/neumorphism.css pour revenir en arrière)
  try {
    const NF = path.join(ROOT, 'src', 'neumorphism.css'), IX = path.join(OUT, 'index.html');
    if (fs.existsSync(NF) && fs.existsSync(IX)) fs.writeFileSync(IX, fs.readFileSync(IX, 'utf8').replace('</head>', '<style id="neu">' + fs.readFileSync(NF, 'utf8') + '</style></head>'));
  } catch (e) { console.warn('neu', e.message); }
  // Notes : étiquettes sur les tuiles, encadré dans les articles, styles
  try {
    const NCSS = '<style id="ntcss">.ch-k{display:flex;align-items:center;gap:6px;margin:0 0 4px;font-size:13px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#2e7d3e}.ch-k i{font-style:normal;font-size:14px}.cl-body .ch-k{padding-right:64px}@media (max-width:700px){html body .cl-body .cl-nm{min-height:52px;padding-right:56px!important}html body .cl-body .ch-k+.cl-nm{min-height:36px}}@media (max-width:700px){.ch-k{font-size:11px;letter-spacing:.08em;gap:5px}.ch-k i{font-size:12px}.cl-body .ch-k{padding-right:50px}}@media (prefers-color-scheme:dark){.ch-k{color:#4ade80}}@media (max-width:700px){html body span.nt-cl{width:40px!important;height:40px!important;top:12px!important;right:12px!important}html body span.nt-cl b{font-size:13px!important}html body span.nt-cl b small{font-size:7px!important}}.nt-100{font-size:.5em;font-weight:700;opacity:.8}html body .cl-nm .cl-bat{color:#6e6e73;font-weight:600}@media (prefers-color-scheme:dark){html body .cl-nm .cl-bat{color:#a1a1a6}}.cl-nm .cl-qp{display:block;width:max-content}.cl-nm .cl-fr{margin:0 0 0 6px;vertical-align:baseline}.cl-nm .cl-fr::before{display:inline-block;vertical-align:baseline}.cl-fr{display:inline-block;margin:2px 0 0 6px;font-size:10px;line-height:1;color:var(--muted,#666)}.cl-fr::before{content:"";display:inline-block;width:13px;height:9px;margin-right:0;vertical-align:0;border-radius:1px;background:linear-gradient(90deg,#1e40af 33%,#fff 33% 66%,#dc2626 66%)}.cl-nm .cl-qp,.cl-nm .cl-fr{font-weight:400}.cl-qp{display:inline-block;margin:4px 0 0;font-size:12px;color:var(--muted,#666)}html body .cl-card .cl-qp b{color:#15803d!important;font-weight:700}@media (prefers-color-scheme:dark){html body .cl-card .cl-qp b{color:#4ade80!important}}.cl-qp.best{font-weight:600}.nt-tag{position:absolute;top:10px;right:10px;z-index:4;display:inline-block;min-width:54px;padding:6px 9px 6px;border-radius:12px;background:rgba(20,20,22,.72);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#fff;text-align:center;border:1px solid rgba(255,255,255,.18);line-height:1;font-family:inherit}.nt-tag small{display:block;font-size:.55rem;letter-spacing:.08em;text-transform:uppercase;opacity:.8;font-weight:700}.nt-tag b{display:block;font-size:1.1rem;font-weight:800;margin-top:2px;color:#fff}.nt-tag i{display:block;height:3px;border-radius:2px;margin-top:5px;background:linear-gradient(90deg,#34d163 var(--p),rgba(255,255,255,.25) var(--p))}.nt-list{list-style:none;padding:0;margin:0 0 26px}.nt-list li{margin:0 0 10px}.nt-list a{position:relative;display:flex;align-items:center;gap:14px;padding:12px 82px 12px 14px;border-radius:16px;background:#f5f5f7;color:inherit;text-decoration:none;min-height:56px}.nt-list a:hover{background:#e8e8ed}.nt-list .nt-tag{top:50%;transform:translateY(-50%)}.nt-rk{flex:none;width:30px;height:30px;border-radius:50%;background:#0a7d3b;color:#fff;display:grid;place-items:center;font-weight:800}.nt-nm{font-weight:700}.nt-cat{margin-top:26px}.nt-wt{overflow-x:auto;margin:10px 0 14px}.nt-wt table{border-collapse:collapse;font-size:.8rem;min-width:520px}.nt-wt th,.nt-wt td{padding:6px 8px;text-align:center;border-bottom:1px solid #dcdce0;white-space:nowrap}.nt-wt tbody th{text-align:left}.cl-px{display:block!important;margin-top:3px!important;font-size:.8rem!important}@media (min-width:900px){html body .cl-crit.cl-c5{grid-template-columns:1.35fr 1.3fr .8fr 1.1fr 1.4fr;gap:8px 14px}html body .cl-c5>span{white-space:nowrap;font-size:.82rem!important}}html body .tcl .cl-cat{border-color:#1d4ed8!important}html body .tcl .cl-crit i,html body .nt-t .nt-row i{background:linear-gradient(90deg,#2563eb var(--p),#dcdce0 var(--p))!important}html body .tcl span.nt-cl .rf,html body .nt-t span[data-r] .rf{stroke:#1d4ed8!important}html body .tcl .cl-top .cl-rk{background:rgba(29,78,216,.85)!important}html body .tcl .ch-k,html body .ch-k.t{color:#1d4ed8!important}html body .tcl .cl-how summary{background:linear-gradient(135deg,#2563eb,#1e3a8a)!important}html body .nt-t .nt-glob a{color:#1d4ed8!important}@media (prefers-color-scheme:dark){html body .tcl .cl-cat{border-color:#60a5fa!important}html body .tcl .cl-crit i,html body .nt-t .nt-row i{background:linear-gradient(90deg,#60a5fa var(--p),#3a3a3c var(--p))!important}html body .tcl span.nt-cl .rf,html body .nt-t span[data-r] .rf{stroke:#60a5fa!important}html body .tcl .ch-k,html body .ch-k.t,html body .nt-t .nt-glob a{color:#93c5fd!important}}.tcl-sub{display:flex;gap:8px;flex-wrap:wrap;margin:22px 0 6px}.tcl-sub a{font-weight:700;font-size:15px;padding:8px 18px;border-radius:999px;border:2px solid #1d4ed8;color:#1d4ed8;text-decoration:none}.tcl-sub a[aria-current]{background:#1d4ed8;color:#fff}.tcl .tcl-fam{margin:0!important;padding:0!important}.tcl .tcl-ft{font-size:1.6rem;margin:22px 0 12px!important;padding:0!important}.tcl-fam>.cl-how{margin:0 0 8px}.cl-amzw{display:flex;justify-content:flex-end;margin:8px 4px 6px}.cl-amz{display:inline-block;font-weight:700;font-size:13.5px;color:#1d4ed8!important;text-decoration:none;padding:6px 14px;border:1.5px solid #1d4ed8;border-radius:999px;background:#fff}.cl-amz:hover{background:#1d4ed8;color:#fff!important}.nt-amz{margin:12px 0 0;display:flex;flex-direction:column;align-items:flex-start;gap:6px}.nt-amz small{font-size:11.5px;color:var(--muted,#6b7280)}@media (prefers-color-scheme:dark){.cl-amz{background:transparent;color:#93b4ff!important;border-color:#93b4ff}}.cl-nl{color:inherit!important;text-decoration:none}.tcl .aff,.nt-t .aff{color:#1d4ed8!important}.nt-amz{margin:10px 0 0!important}html body .nt-t .nt-amz .aff{font-size:15px!important;font-weight:600!important;line-height:1.4!important}html body .cl-px .aff{font-weight:600;font-size:.82em!important}.cl-cat{scroll-margin-top:96px}.cl-hero.cl-tech{background:linear-gradient(135deg,#1d4ed8,#1e3a8a)}.cl-hero{margin:0 0 8px;padding:26px 22px;border-radius:22px;background:linear-gradient(135deg,#0a7d3b,#14532d);color:#fff}.cl-hero h2{margin:4px 0 8px!important;color:#fff!important}.cl-hero p{margin:0;opacity:.9}.cl-kick{font-size:.72rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;opacity:.85}.cl-cat{display:flex;align-items:baseline;justify-content:space-between;margin:30px 0 12px!important;padding-bottom:8px;border-bottom:2px solid #0a7d3b}.cl-cat span{font-size:.78rem;font-weight:600;color:#6e6e73}.cl-list{list-style:none;padding:0;margin:0}.cl-list li{margin:0 0 12px}.cl-card{display:grid;grid-template-columns:96px 1fr auto;gap:14px;align-items:center;padding:10px 14px 10px 10px;border-radius:18px;background:#f5f5f7;color:inherit!important;text-decoration:none!important;border:1.5px solid transparent;transition:transform .2s,background .2s}.cl-card:hover{transform:translateY(-2px);background:#ececf0}.cl-card figure{position:relative;margin:0;width:96px;height:72px;border-radius:12px;overflow:hidden;background:#dcdce0}.cl-card img{width:100%;height:100%;object-fit:cover;display:block}.cl-rk{position:absolute;top:5px;left:5px;width:24px;height:24px;border-radius:50%;background:rgba(20,20,22,.78);color:#fff;display:grid;place-items:center;font-weight:800;font-size:.8rem}.cl-top .cl-rk{background:rgba(52,209,99,.8);color:#06240f}html body .cl-card.cl-top .cl-rk{width:27px;height:27px;font-size:.92rem;top:4px;left:4px}.cl-nm{display:block;font-size:1rem;line-height:1.25;margin-bottom:7px}.cl-crit{display:grid;grid-template-columns:repeat(3,1fr);gap:4px 10px}.cl-crit span{display:grid;grid-template-columns:1fr auto;align-items:center;gap:0 4px;font-size:.62rem;color:#6e6e73}.cl-crit em{font-style:normal;font-weight:800;color:inherit}.cl-crit i{grid-column:1/3;order:3;height:3px;border-radius:2px;background:linear-gradient(90deg,#27b658 var(--p),#dcdce0 var(--p))}.cl-note{min-width:58px;padding:8px 10px;border-radius:14px;background:rgba(20,20,22,.85);color:#fff;text-align:center;line-height:1}.cl-note small{display:block;font-size:.55rem;letter-spacing:.08em;text-transform:uppercase;opacity:.8;font-weight:700}.cl-note b{display:block;font-size:1.25rem;font-weight:800;margin-top:3px}.cl-note i{display:block;height:3px;border-radius:2px;margin-top:6px;background:linear-gradient(90deg,#34d163 var(--p),rgba(255,255,255,.25) var(--p))}.cl-how{margin:34px 0 10px;border-radius:18px;background:#f5f5f7;overflow:hidden}.cl-how summary{list-style:none;display:flex;align-items:center;gap:10px;padding:14px 18px;cursor:pointer;font-weight:800;color:#fff;background:linear-gradient(135deg,#27b658,#0a7d3b)}.cl-how summary::-webkit-details-marker{display:none}html body .cl-how>summary{padding:14px 18px!important;margin:0!important}html body .cl-how>summary::before{display:none!important}.cl-card>.nt-tag{display:none!important}html body .cl-hero p{color:#fff!important}html body .cl-card{grid-template-columns:96px 1fr}html body .cl-body{display:grid;grid-template-columns:1fr auto;gap:0 10px;align-items:stretch}html body .cl-nm{grid-column:1/3}html body .cl-note{align-self:stretch;display:flex;flex-direction:column;justify-content:center;min-width:44px;padding:2px 8px;border-radius:10px}html body .cl-note b{font-size:.95rem;margin-top:2px}@media (max-width:600px){html body .cl-card{grid-template-columns:72px 1fr}}html body a>.nt-tag,html body .photo .nt-tag,html body .photo>.nt-hero{background:rgba(0,0,0,.42)!important;-webkit-backdrop-filter:blur(6px)!important;backdrop-filter:blur(6px)!important;border:0!important;box-sizing:border-box!important;width:56px!important;height:56px!important;min-width:0!important;padding:0 8px!important;display:flex!important;flex-direction:column;justify-content:center;align-items:stretch}html body a>.nt-tag i,html body .photo .nt-tag i,html body .nt-glob .nt-tag i{width:100%}html body .nt-glob .nt-tag{box-sizing:border-box;width:56px;height:56px;min-width:0;padding:0 8px;display:flex;flex-direction:column;justify-content:center}.photo>.nt-hero{top:14px;right:14px;transform:scale(1.15);transform-origin:top right}@media (max-width:600px){html body .photo>.nt-hero{top:10px;right:10px;transform:scale(.85)}}html body .cl-note{min-width:46px;padding:6px 8px;border-radius:11px}html body .cl-note small{font-size:.5rem}html body .cl-note b{font-size:1rem}html body .cl-note i{margin-top:4px}html body .cl-rk{width:19px;height:19px;font-size:.66rem;top:4px;left:4px;color:#fff!important}html body .cl-top .cl-rk{background:rgba(10,125,59,.8)}@media (prefers-color-scheme:light){html body .cl-note{background:#0a7d3b}html body .cl-note i{background:linear-gradient(90deg,#fff var(--p),rgba(255,255,255,.3) var(--p))}}html body details.cl-how{padding:0!important;border:0!important}html body .cl-in{padding:8px 18px 14px!important}html body .cl-in p{padding:0!important;margin:10px 0!important}html body .cl-card,html body .cl-how{background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.06)}html body .cl-card:hover{background:#fafafa}html body #classement .wrap.legal,html body #classement-tech .wrap.legal{max-width:1080px}@media (min-width:900px){html body .cl-crit{grid-template-columns:repeat(4,1fr)}}@media (min-width:900px){html body .cl-card{grid-template-columns:170px 1fr;gap:20px;padding:14px 18px 14px 14px}html body .cl-card figure{width:170px;height:120px}html body .cl-nm{font-size:1.25rem;margin-bottom:10px}html body .cl-crit{gap:8px 18px}html body .cl-crit span{font-size:.95rem}html body .cl-crit i{height:5px}html body .cl-note{min-width:70px;padding:10px 12px}html body .cl-note small{font-size:.65rem}html body .cl-note b{font-size:1.5rem}html body .cl-rk{width:28px;height:28px;font-size:.9rem}html body .cl-cat{font-size:1.5rem}html body .cl-in p{font-size:1rem}}.cx-steps>div:last-child:nth-child(odd){grid-column:1/-1}.cl-how summary span{flex:1}.cl-chev{transition:transform .3s}.cl-how[open] .cl-chev{transform:rotate(180deg)}.cl-in{padding:6px 18px 12px}.cl-in p{font-size:.92rem}@media (max-width:600px){.cl-card{grid-template-columns:72px 1fr auto;gap:10px}.cl-card figure{width:72px;height:60px}.cl-nm{font-size:.92rem}}@media (prefers-color-scheme:dark){html body .cl-card,html body .cl-how{background:#1c1c1e}html body .cl-card:hover{background:#2c2c2e}html body .cl-crit i{background:linear-gradient(90deg,#34d163 var(--p),#3a3a3c var(--p))}html body .cl-crit span,html body .cl-cat span{color:#a1a1a6}html body .cl-cat{border-color:#34d163}html body .cl-card figure{background:#2c2c2e}}@media (max-width:600px){html body .cl-card{grid-template-columns:72px 1fr;align-items:start;padding-bottom:16px}html body .cl-body{grid-template-columns:minmax(0,1fr) auto;gap:6px 10px}html body .cl-nm{grid-column:1/2;align-self:center;margin:0;font-size:.95rem}html body .cl-nm .cl-bat{display:block;white-space:normal;font-size:.78rem;font-weight:600;color:#6e6e73;margin-top:2px}html body .cl-note{grid-column:2/3;grid-row:1/2;align-self:start;flex-direction:row;align-items:baseline;gap:6px;min-width:0;padding:6px 10px}html body .cl-note small{font-size:.55rem}html body .cl-note b{font-size:1.05rem;margin:0}html body .cl-crit{grid-column:1/3;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 14px}html body .cl-crit span{font-size:.72rem}}.cl-ev{display:block;margin-top:4px;font-size:.55rem;font-weight:700;opacity:.85}.nh-box{margin:-14px 0 30px;padding:18px 20px 12px;border-radius:18px;background:#f5f5f7}.nh-box h2{margin:0 0 4px!important;font-size:1.05rem!important}.nh-svg{width:100%;height:70px;color:#0a7d3b;fill:#0a7d3b;margin:6px 0 8px}.nh-list{list-style:none;margin:0;padding:0}.nh-list li{display:grid;grid-template-columns:44px 82px 1fr;gap:8px;align-items:baseline;padding:7px 0;border-top:1px solid #e3e3e8;font-size:.82rem;color:#6e6e73}.nh-list b{color:#1d1d1f;font-size:.95rem}.nh-now b{color:#0a7d3b}@media (max-width:600px){.nh-list li{grid-template-columns:40px 1fr}.nh-list em{grid-column:1/3}}@media (prefers-color-scheme:dark){.nh-box{background:#1c1c1e;border-color:#3a3a3c}.nh-list li{border-color:#2c2c2e}.nh-list b{color:#f5f5f7}.nh-svg{color:#34d163;fill:#34d163}}.nt-box{margin:30px 0;padding:20px 20px 16px;border-radius:18px;background:#f5f5f7}.nt-box h2{margin:0 0 4px!important;font-size:1.25rem!important}.nt-box .nt-sub{margin:0 0 14px;color:#6e6e73;font-size:.85rem}.nt-row{display:grid;grid-template-columns:1fr 44px;gap:4px 10px;align-items:center;margin:0 0 10px;font-size:.9rem}.nt-row span{font-weight:600}.nt-row em{font-style:normal;font-weight:800;text-align:right}.nt-row i{grid-column:1/3;height:6px;border-radius:3px;background:linear-gradient(90deg,#27b658 var(--p),#dcdce0 var(--p))}.nt-glob{display:flex;align-items:center;justify-content:space-between;margin-top:14px;padding-top:14px;border-top:1px solid #dcdce0;font-weight:800}.nt-glob .nt-tag{position:static}.nt-glob a{font-weight:600;font-size:.85rem;color:#0a7d3b}@media (prefers-color-scheme:dark){html body .nt-list a,html body .nt-box{background:#1c1c1e}html body .nt-list a:hover{background:#2c2c2e}html body .nt-row i{background:linear-gradient(90deg,#34d163 var(--p),#3a3a3c var(--p))}html body .nt-glob{border-color:#3a3a3c}html body .nt-glob a{color:#4ade80}}html body span[data-r]{position:relative!important;display:inline-grid!important;place-items:center!important;width:62px!important;height:62px!important;min-width:0!important;padding:0!important;margin:0!important;border:0!important;border-radius:50%!important;background:rgba(0,0,0,.45)!important;-webkit-backdrop-filter:blur(6px)!important;backdrop-filter:blur(6px)!important;box-shadow:none!important;transform:none!important;line-height:1!important;flex:none}html body span[data-r]::before,html body span[data-r]::after{content:none!important;display:none!important}html body span[data-r] svg{position:absolute;inset:0;width:100%;height:100%}html body span[data-r] circle{fill:none;stroke-width:5}html body span[data-r] .rg{stroke:rgba(255,255,255,.28)}html body span[data-r] .rf{stroke:#34d163;stroke-linecap:round}html body span[data-r] b{position:relative!important;display:flex!important;flex-direction:column;align-items:center;margin:0!important;font-size:20px!important;font-weight:800!important;color:#fff!important;line-height:1!important}html body span[data-r] b small{display:block!important;font-size:9px!important;font-weight:600!important;letter-spacing:.04em!important;opacity:.85;margin-top:1px;text-transform:none!important}html body span[data-r] i{display:none!important}html body .photo>span[data-r],html body a>span[data-r]{position:absolute!important;top:12px!important;right:12px!important;z-index:4}html body .nt-glob span[data-r],html body span.nt-cl{background:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}html body .nt-glob span[data-r] .rg,html body span.nt-cl .rg{stroke:#e3e3e8}html body .nt-glob span[data-r] .rf,html body span.nt-cl .rf{stroke:#0a7d3b}html body .nt-glob span[data-r] b,html body span.nt-cl b{color:#1d1d1f!important}html body .nt-glob span[data-r] b small,html body span.nt-cl b small{color:#6e6e73}html body .cl-card{position:relative}html body .cl-body{grid-template-columns:1fr!important}html body span.nt-cl{position:absolute!important;top:10px;right:14px;width:54px!important;height:54px!important}html body span[data-r]:not(.nt-cl) b{font-size:17px!important}@media (max-width:700px){html body span.nt-cl{width:42px!important;height:42px!important;top:12px!important;right:12px!important}html body span.nt-cl b{font-size:12px!important}html body span.nt-cl b small{font-size:6px!important}}html body span.nt-cl b{font-size:15px!important}html body span.nt-cl b small{font-size:7px!important}@media (max-width:700px){html body .cl-card span.nt-cl b{font-size:12px!important}html body .cl-card span.nt-cl b small{font-size:6px!important}}html body span.nt-cl b{font-size:15px}html body .cl-nm{padding-right:64px}@media (prefers-color-scheme:dark){html body .nt-glob span[data-r] .rg,html body span.nt-cl .rg{stroke:#3a3a3c}html body .nt-glob span[data-r] .rf,html body span.nt-cl .rf{stroke:#34d163}html body .nt-glob span[data-r] b,html body span.nt-cl b{color:#f5f5f7!important}html body .nt-glob span[data-r] b small,html body span.nt-cl b small{color:#a1a1a6}}</style>';
    const BY = Object.fromEntries(NOTES.map((n) => [n.slug, n]));
    const walkN = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => { const F = path.join(dir, e.name); if (e.isDirectory()) { if (!['img', 'webp', 'admin', 'en'].includes(e.name)) walkN(F); return; } if (!e.name.endsWith('.html')) return; let h = fs.readFileSync(F, 'utf8'); const o = h;
      const TG = (s) => BY[s] ? noteTag(BY[s].global) : (TECH_BY[s] ? noteTag(TECH_BY[s].note / 5).replace('data-r', 'data-r data-tech') : '');
      h = h.replace(/(<a\b[^>]*href="\/([a-z0-9-]+)"[^>]*>)(?=(?:(?!<\/a>)[\s\S]){0,600}?<img)/g, (m, tag, s) => TG(s) && !/class="[^"]*(na-i|nx)/.test(tag) ? tag + TG(s) : m);
      h = h.replace(/(<article class="[^"]*" id="([a-z0-9-]+)">\s*<figure class="photo has-img">)(?![\s\S]{0,40}nt-tag)/g, (m, t, s) => TECH_BY[s] && s !== e.name.replace(/\.html$/, '') ? t + TG(s) : m);
      h = h.replace(/(<a class="mini[^"]*"[^>]*>)<span class="nt-tag" data-r( data-tech)? aria-label="Note ([\d,]+) sur 100">[\s\S]*?<\/i><\/span>([\s\S]*?<span class="m-date">[^<]*)<\/span>/g, (m, a1, t, n, rest) => a1 + rest + '<span class="nt-pill' + (t ? ' nt-pt' : '') + '">Note ' + n + '/100</span></span>');
      h = h.replace(/(<div class="essai" id="([a-z0-9-]+)">\s*<figure class="photo has-img">)(?![\s\S]{0,40}nt-tag)/g, (m, t, s) => BY[s] && s !== e.name.replace(/\.html$/, '') ? t + noteTag(BY[s].global) : m);
      const slug = e.name.replace(/\.html$/, ''); const N = BY[slug]; if (CHOIX.has(slug) && !TECH_BY[slug] && !h.includes('class="ch-k"')) h = h.replace(/<h1\b/, '<span class="ch-k"><i>★</i>Le choix Tech ⓝ Watt</span><h1');
      const TN = TECH_BY[slug]; if (TN && !h.includes('class="nt-box"')) { const K = TECH_CL.criteres; const box = '<section class="nt-box nt-t"><h2>La note Tech ⓝ Watt</h2><p class="nt-sub">' + esc(TN.cat) + ' · ' + TN.rang + '<sup>' + (TN.rang === 1 ? 'er' : 'e') + '</sup> sur ' + (TECH_CL.categories.find((c) => c.titre === TN.cat) || { produits: [] }).produits.length + '</p>' + Object.entries(K).map(([k, l]) => { const v = TN.criteres[k]; return '<div class="nt-row"><span>' + l + '</span><em>' + (v === null ? 'n.c.' : v) + '</em><i style="--p:' + (v || 0) + '%"></i></div>'; }).join('') + '<div class="nt-glob"><span>Note globale</span>' + noteTag(TN.note / 5) + '</div><div class="nt-glob" style="border:0;padding-top:4px;margin-top:4px"><a href="/classement-tech">Voir le classement complet ›</a></div><p class="nt-amz"><a class="aff" href="' + AMZP(TN) + '" rel="sponsored nofollow noopener" target="_blank">Voir ' + (/^[AEIOUH]/i.test(TN.nom) ? 'l’' : 'le ') + esc(TN.nom) + ' sur Amazon</a></p></section>'; h = h.includes('<aside class="fiche">') ? h.replace('<aside class="fiche">', box + '<aside class="fiche">') : h.replace('<p class="srcs">', box + '<p class="srcs">'); { const _si = h.indexOf('<p class="srcs">'), _ai = h.lastIndexOf('<p class="aff-note">', _si); if (_si > -1 && (_ai < 0 || _si - _ai > 3000)) h = h.replace('<p class="srcs">', '<p class="aff-note">Certains liens de cet article sont des liens affiliés. Si vous achetez via ces liens, Tech ⓝ Watt touche une commission, sans surcoût pour vous. Cela n’influence jamais les notes.</p>\n<p class="srcs">'); } }
      if (N && !h.includes('class="nt-box"')) { const box = '<section class="nt-box"><h2>La note Tech ⓝ Watt</h2><p class="nt-sub">Notes sur 100</p>' + NOTE_CRIT.map(([, l], i) => '<div class="nt-row"><span>' + l + '</span><em>' + (N.vals[i] === null ? 'Non testé' : String(Math.round(N.vals[i] * 5))) + '</em><i style="--p:' + ((N.vals[i] || 0) / 20 * 100) + '%"></i></div>').join('') + '<div class="nt-glob"><span>Note globale</span>' + noteTag(N.global) + '</div>' + (MADE_FR.has(slug) ? '<div class="nt-glob" style="border:0;padding-top:6px"><span class="cl-fr" title="Fabriquée en France" aria-label="Fabriquée en France"></span></div>' : '') + '<div class="nt-glob" style="border:0;padding-top:4px;margin-top:4px"><a href="/classement">Voir le classement complet ›</a></div></section>' + noteHistBox(slug); h = h.includes('<aside class="fiche">') ? h.replace('<aside class="fiche">', box + '<aside class="fiche">') : h.replace('<p class="srcs">', box + '<p class="srcs">'); h = h.replace(new RegExp('(id="' + slug + '">\\s*<figure class="photo has-img">)'), '$1' + noteTag(N.global)); }
      if (h !== o || slug === 'classement' || slug === 'classement-tech') { if (!h.includes('id="ntcss"')) h = h.replace('</head>', NCSS + '</head>'); fs.writeFileSync(F, h); } });
    walkN(OUT);
    // la tuile doit servir de repère
    for (const f of fs.readdirSync(OUT).filter((x) => x.endsWith('.html'))) { const F = path.join(OUT, f); let h = fs.readFileSync(F, 'utf8'); if (h.includes('nt-tag') && !h.includes('id="ntpos"')) { h = h.replace('</head>', '<style id="ntpos">a:has(>.nt-tag){position:relative}.m-date:has(.nt-pill){display:flex!important;align-items:center;justify-content:space-between;gap:8px}.nt-pill{display:inline-flex;align-items:center;gap:5px;margin-left:auto;padding:2px 8px 2px 7px;border-radius:999px;background:rgba(20,20,22,.78);color:#fff;font-weight:800;font-size:.72rem;line-height:1.5;border:1px solid rgba(255,255,255,.18);vertical-align:1px}.nt-pill::before{content:"";width:6px;height:6px;border-radius:50%;background:#34d163}.nt-pt::before{background:#3b82f6}html body span.nt-tag[data-tech] .rf{stroke:#3b82f6!important}html body .ca-img{position:relative}html body .ca-img>span.nt-tag{position:absolute!important;top:12px!important;right:12px!important;left:auto!important;bottom:auto!important;margin:0!important}html body .ca-img>span.nt-tag[data-tech]{background:#fff!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;border-radius:50%!important;box-shadow:0 2px 10px rgba(0,0,0,.18)!important}html body .ca-img>span.nt-tag[data-tech] b,html body .ca-img>span.nt-tag[data-tech] b small{color:#1d1d1f!important}html body .ca-img>span.nt-tag[data-tech] .rg{stroke:#e5e5ea!important}@media (prefers-color-scheme:dark){html body .ca-img>span.nt-tag[data-tech]{background:#1c1c1e!important}html body .ca-img>span.nt-tag[data-tech] b,html body .ca-img>span.nt-tag[data-tech] b small{color:#f5f5f7!important}html body .ca-img>span.nt-tag[data-tech] .rg{stroke:#3a3a3c!important}}.nt-tag[data-tech] i{background:linear-gradient(90deg,#3b82f6 var(--p),rgba(255,255,255,.25) var(--p))!important}html body .photo .nt-tag{display:inline-block;width:auto;height:auto;padding:6px 9px;border-radius:12px;font-size:16px;background:rgba(20,20,22,.78);box-shadow:none;transition:none;z-index:5;place-items:initial}html body .photo .nt-tag::before{content:none;display:none}.mini figure>.nt-tag{top:-6px;left:-6px;right:auto;transform:scale(.55);transform-origin:top left}.b-sm>.nt-tag{transform:scale(.62);transform-origin:top right;top:8px;right:8px}html body .b-wide>.nt-tag{transform:scale(.8)!important;transform-origin:top right!important}@media(max-width:760px){html body .b-wide>.nt-tag{transform:scale(.72)!important}}</style></head>'); fs.writeFileSync(F, h); } }
  } catch (e) { console.warn('notes', e.message); }
  // Typographie : espace insécable avant : ; ! ? (jamais de ponctuation en début de ligne)
  try {
    const walkT = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => { const F = path.join(dir, e.name); if (e.isDirectory()) { if (!['img', 'webp', 'admin'].includes(e.name)) walkT(F); return; } if (!e.name.endsWith('.html')) return; const h = fs.readFileSync(F, 'utf8');
      const n = h.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)/).map((part, i) => (i % 2 ? part : part.replace(/(\S) ([:;!?»])/g, '$1\u00a0$2').replace(/« /g, '«\u00a0'))).join('');
      if (n !== h) fs.writeFileSync(F, n); });
    walkT(OUT);
  } catch (e) { console.warn('typo', e.message); }
  // Liens du menu absolus hors accueil (évite article#accueil)
  try {
    const walkH = (dir, pre) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => { const F = path.join(dir, e.name); if (e.isDirectory()) { if (!['img', 'webp', 'admin'].includes(e.name)) walkH(F, pre + e.name + '/'); } else if (e.name.endsWith('.html') && !(e.name === 'index.html' && (pre === '' || pre === 'en/'))) { let h = fs.readFileSync(F, 'utf8'); const home = pre.startsWith('en/') ? '/en/' : '/'; const n = h.replace(/<header[\s\S]*?<\/header>/, (H) => H.replace(/href="#accueil"/g, 'href="' + home + '"').replace(/href="#([a-z][\w-]*)"/g, 'href="' + home + '#$1"')); if (n !== h) fs.writeFileSync(F, n); } });
    walkH(OUT, '');
  } catch (e) { console.warn('navabs', e.message); }
  // Encadré « L'essentiel en 30 secondes »
  try {
    const TLCSS = '<style id="tldr">html body details.tldr{padding:0!important;box-shadow:0 6px 18px rgba(10,125,59,.18)!important;background:transparent!important;border:0!important}.tldr{margin:24px 0 30px;border-radius:16px;overflow:hidden}.tldr summary::before{display:none!important;content:none!important}.tldr summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:10px;padding:9px 12px!important;background:linear-gradient(135deg,#0a7d3b,#27b658);color:#fff}.tldr summary::-webkit-details-marker{display:none}.tl-i{flex:none;width:30px;height:30px;border-radius:10px;background:rgba(255,255,255,.18);display:grid;place-items:center}.tldr summary span{flex:1;min-width:0}.tldr summary b{display:block;font-size:.84rem;line-height:1.25;letter-spacing:-.01em;color:#fff!important}.tldr summary small{display:block;font-size:.7rem;opacity:.85;margin-top:2px;color:#fff}.tldr summary::after{content:"";flex:none;width:24px;height:24px;border-radius:50%;background:#fff url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%230a7d3b%27 stroke-width=%273%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M6 9l6 6 6-6%27/%3E%3C/svg%3E") center/13px no-repeat;transition:transform .25s}.tldr[open] summary::after{transform:rotate(180deg)}.tldr ul{margin:0!important;padding:14px 18px 20px 34px!important;background:#eef8f1}html.sec-tech .tldr ul{background:#eef4fd}.tldr li{margin:0 0 8px;line-height:1.45}.tldr li:last-child{margin-bottom:0}.tl-x{display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:9px 12px;border:0;border-radius:0;background:linear-gradient(135deg,#27b658,#0a7d3b);color:#fff;font:inherit;font-size:.84rem;font-weight:700;line-height:1.25;letter-spacing:-.01em;text-align:left;cursor:pointer}.tl-x span{flex:1}.tl-x::after{content:"";flex:none;width:24px;height:24px;border-radius:50%;background:#fff url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%230a7d3b%27 stroke-width=%273%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M6 15l6-6 6 6%27/%3E%3C/svg%3E") center/13px no-repeat}.tl-x:hover{filter:brightness(.95)}.tldr summary,.tl-x{-webkit-tap-highlight-color:transparent;outline:none}.tldr summary:focus-visible,.tl-x:focus-visible{outline:3px solid #34d163;outline-offset:-3px;border-radius:16px}.tldr summary{border-radius:16px 16px 0 0}.tldr:not([open]) summary{border-radius:16px}.tl-x{border-radius:0 0 16px 16px}.tl-ov{position:absolute;z-index:5;pointer-events:none;border-radius:12px;background:#dff3e6;mix-blend-mode:multiply;opacity:0;transition:opacity .8s}.tl-ov.on{opacity:1}html.sec-tech .tl-ov{background:#e1edfc}@media (prefers-color-scheme:dark){html body .tl-ov{background:rgba(52,209,99,.14);mix-blend-mode:normal}html.sec-tech body .tl-ov{background:rgba(61,155,255,.16)}}article p,.tl-hlw{transition:background-color .8s,box-shadow .8s;border-radius:6px}.tl-hlw{display:flow-root}.tl-hl{background-color:#dff3e6;box-shadow:0 0 0 8px #dff3e6}html.sec-tech .tl-hl{background-color:#e1edfc;box-shadow:0 0 0 8px #e1edfc}@media (prefers-color-scheme:dark){html body .tl-hl{background-color:#12301d;box-shadow:0 0 0 8px #12301d}html.sec-tech body .tl-hl{background-color:#0f2440;box-shadow:0 0 0 8px #0f2440}}html.sec-tech .tl-x{background:linear-gradient(135deg,#3d9bff,#0058b8)}html.sec-tech .tldr summary{background:linear-gradient(135deg,#0058b8,#3d9bff)}html.sec-tech details.tldr{background:transparent!important;box-shadow:0 6px 18px rgba(0,88,184,.18)!important}@media (prefers-color-scheme:dark){html body details.tldr{background:transparent!important;box-shadow:none!important}html body details.tldr ul,html body details.tldr li,html body details.tldr li *{color:#f2f2f7!important;-webkit-text-fill-color:#f2f2f7!important;opacity:1!important}html body details.tldr ul{background:#16241b!important}html.sec-tech body details.tldr ul{background:#141d2b!important}}</style>';
    fs.readdirSync(OUT).filter((f) => f.endsWith('.html')).forEach((f) => {
      const F = path.join(OUT, f); let h = fs.readFileSync(F, 'utf8');
      const re = /(<h[24][^>]*>L(?:’|')essentiel en 30 secondes<\/h[24]>)\s*(<ul>[\s\S]*?<\/ul>)/;
      if (re.test(h)) { h = h.replace(re, '<details class="tldr"><summary><i class="tl-i"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6M12 2v3"/></svg></i><span><b>Pas le temps de tout lire maintenant : voici l’essentiel en 5 points !</b></span></summary>' + (function(){ const N = NOTES.find((n) => n.slug === f.replace(/\.html$/, '')); const m = h.match(re); let ul = m ? m[2] : ''; if (N) ul = ul.replace(/<\/ul>\s*$/, '<li><strong>La note Tech ⓝ Watt : ' + noteFmt(N.global) + '/100</strong> avec ' + NOTE_CRIT.map(([, l], k) => l.toLowerCase() + ' ' + (N.vals[k] === null ? 'non testée' : noteFmt(N.vals[k]) + '/100')).join(', ') + '.</li></ul>'); return ul; })() + '<button type="button" class="tl-x" onclick="twTl(this)"><i class="tl-i"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z"/></svg></i><span>Finalement, je vais prendre le temps de tout lire !</span></button></details>').replace('</head>', TLCSS + '<script>function twTl(b){var d=b.closest("details"),s=d.querySelector("summary").offsetHeight;d.style.height=d.offsetHeight+"px";d.offsetHeight;d.style.transition="height .5s cubic-bezier(.4,0,.2,1)";d.style.height=s+"px";setTimeout(function(){d.open=false;d.style.height="";d.style.transition="";var e=d.nextElementSibling,h=null;while(e&&e.tagName!=="P"){if(/^(DIV|SECTION)$/.test(e.tagName)){var q=e.querySelector("h2,h3,p");if(q){if(q.tagName==="P"){e=q;break}h=q;var qp=e.querySelector("p");if(qp){e=qp;break}}}if(/^H[1-6]$/.test(e.tagName))h=e;else if(h&&!/^(FIGURE|DIV|ASIDE)$/.test(e.tagName))h=null;e=e.nextElementSibling}if(!e)return;var t=h||e,o=0;document.querySelectorAll("header.top,.subnav,.back-bar").forEach(function(x){var r=x.getBoundingClientRect(),st=getComputedStyle(x).position;if((st=="sticky"||st=="fixed")&&r.bottom>o&&r.top<5+o)o=r.bottom});window.scrollTo({top:t.getBoundingClientRect().top+scrollY-o-16,behavior:"smooth"});if(!h){requestAnimationFrame(function(){e.classList.add("tl-hl")});setTimeout(function(){e.classList.remove("tl-hl")},1800);return}var a=h.getBoundingClientRect(),z=e.getBoundingClientRect(),v=document.createElement("div");v.className="tl-ov";v.style.cssText="top:"+(a.top+scrollY-8)+"px;left:"+(Math.min(a.left,z.left)+scrollX-8)+"px;width:"+(Math.max(a.right,z.right)-Math.min(a.left,z.left)+16)+"px;height:"+(z.bottom-a.top+16)+"px";document.body.appendChild(v);requestAnimationFrame(function(){requestAnimationFrame(function(){v.classList.add("on")})});setTimeout(function(){v.classList.remove("on");setTimeout(function(){v.remove()},850)},1800)},520)}</script></head>'); fs.writeFileSync(F, h); }
    });
  } catch (e) { console.warn('tldr', e.message); }
  // Bandeau « Dernières actus » sur l'accueil FR
  try {
    const IXF = path.join(OUT, 'index.html');
    if (fs.existsSync(IXF)) {
      const AD = path.join(ROOT, 'content', 'articles', 'fr');
      let arts = fs.readdirSync(AD).filter((f) => f.endsWith('.md')).map((f) => { const d = matter(fs.readFileSync(path.join(AD, f), 'utf8')).data || {}; return { slug: f.replace(/\.md$/, ''), ...d }; }).concat(fs.existsSync(path.join(ROOT, 'content', 'comparatifs', 'fr')) ? fs.readdirSync(path.join(ROOT, 'content', 'comparatifs', 'fr')).filter((f) => f.endsWith('.md')).map((f) => { const d = matter(fs.readFileSync(path.join(path.join(ROOT, 'content', 'comparatifs', 'fr'), f), 'utf8')).data || {}; return { slug: f.replace(/\.md$/, ''), rubrique: 'watt-comparatif', ...d }; }) : [])
        .filter((a) => !a.brouillon && a.titre && a.date)
        .map((a) => ({ ...a, ts: new Date(String(a.date instanceof Date ? a.date.toISOString().slice(0, 10) : a.date).slice(0, 10) + 'T' + (a.heure || '08:00') + ':00+01:00').getTime() }))
        .filter((a) => a.ts <= Date.now() + 36e5)
        .sort((x, y) => y.ts - x.ts);
      { const H0 = fs.readFileSync(IXF, 'utf8'), m0 = H0.indexOf('<main'), d0 = H0.indexOf('id="derniers"'); const TU = new Set(m0 > -1 && d0 > m0 ? [...H0.slice(m0, d0).matchAll(/href="\/([a-z0-9-]+)"/g)].map((x) => x[1]) : []); arts = arts.filter((a) => !TU.has(a.slug)); }
      { const T = arts.filter((a) => /^tech/.test(a.rubrique || '')).slice(0, 2), W = arts.filter((a) => !/^tech/.test(a.rubrique || '')).slice(0, 2); arts.length = 0; arts.push(...[...T, ...W].sort((x, y) => y.ts - x.ts)); }
      const ago = (ts) => { const m = Math.max(1, Math.round((Date.now() - ts) / 6e4)); if (m < 60) return 'il y a ' + m + ' min'; const h = Math.round(m / 60); if (h < 24) return 'il y a ' + h + ' h'; const j = Math.round(h / 24); return j === 1 ? 'hier' : 'il y a ' + j + ' j'; };
      const items = arts.map((a) => { const tech = /^tech/.test(a.rubrique || ''); return '<a class="na-i" href="/' + esc(a.slug) + '" data-ts="' + a.ts + '"><span class="na-u ' + (tech ? 'na-t' : 'na-w') + '">' + (tech ? 'Tech' : 'Watt') + '</span><span class="na-h">' + ago(a.ts) + '</span><span class="na-x">' + esc(a.titre) + '</span></a>'; }).join('');
      const css = '<style id="na">section.na{padding:0!important;margin:0!important}.na{border-bottom:1px solid rgba(0,0,0,.06);background:#fff}.na .wrap{display:flex;align-items:center;gap:14px;padding-top:10px;padding-bottom:10px}.na-l{text-decoration:none;flex:none;display:flex;align-items:center;gap:8px;font-size:.72rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#1d1d1f;position:relative;z-index:2;background:inherit;padding-right:6px}.na-l i{width:8px;height:8px;border-radius:50%;background:#ff9500;transition:background .3s}.na-l i.w{background:#27b658}.na-l i.t{background:#3d9bff}.na-s{flex:1;min-width:0;overflow:hidden;-webkit-mask:linear-gradient(90deg,transparent,#000 4%,#000 96%,transparent);mask:linear-gradient(90deg,transparent,#000 4%,#000 96%,transparent)}.na-tr{display:flex;gap:0;width:max-content;will-change:transform;transform:translate3d(0,0,0);backface-visibility:hidden}.na-i{flex:0 0 auto;margin-right:10px;display:flex;align-items:baseline;gap:8px;padding:8px 14px;border-radius:12px;background:#f5f5f7;text-decoration:none;color:#1d1d1f;font-size:.86rem;line-height:1.3}.na-i:hover{background:#e8e8ed}.na-u{font-size:.66rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase}.na-w{color:#0a7d3b}.na-t{color:#0058b8}.na-h{font-size:.72rem;color:#6e6e73;white-space:nowrap}.na-x{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:520px}@media(max-width:899px){.na-x{max-width:75vw}}@media(min-width:900px){.na{border-bottom:0}.na .wrap{padding-top:21px;padding-bottom:0}}@media(max-width:899px){.na{position:sticky;top:var(--na-top,0px);z-index:40;margin-top:-1px!important;border-top:0!important;transition:opacity .3s,transform .3s}.na.na-off{opacity:0;transform:translateY(-100%);pointer-events:none}}@media(max-width:899px){.na .wrap{gap:10px;padding-top:8px;padding-bottom:8px}.na-l span{display:none}}@media (prefers-color-scheme:dark){.na-l{color:#f5f5f7}.na{background:#000;border-color:#1c1c1e}.na-i{background:#1c1c1e;color:#f5f5f7}.na-i:hover{background:#2c2c2e}.na-w{color:#4ade80}.na-t{color:#5aa9ff}.na-h{color:#a1a1a6}}</style>';
      const js = '<script>(function(){var n=Date.now();document.querySelectorAll(".na-i").forEach(function(a){var t=+a.dataset.ts,m=Math.max(1,Math.round((n-t)/6e4)),s;if(m<60)s="il y a "+m+" min";else{var h=Math.round(m/60);if(h<24)s="il y a "+h+" h";else{var j=Math.round(h/24);s=j===1?"hier":"il y a "+j+" j"}}a.querySelector(".na-h").textContent=s;});var t=document.querySelector(".na-tr");addEventListener("DOMContentLoaded",function(){var N=document.querySelector(".na"),H=document.querySelector("header.top"),D=document.getElementById("derniers");if(!N||!D)return;function u(){if(innerWidth>899){N.classList.remove("na-off");return}var h=H?H.getBoundingClientRect().bottom:0;N.style.setProperty("--na-top",Math.max(0,Math.floor(h)-1)+"px");var G=document.querySelector(".gstrip")||D;N.classList.toggle("na-off",G.getBoundingClientRect().top<=h+N.offsetHeight)}addEventListener("scroll",u,{passive:true});addEventListener("resize",u);u()});var L=document.querySelector(".na-l i");if(t&&L){var it=t.querySelectorAll(".na-i");(function f(){var x=L.parentNode.getBoundingClientRect().right+4,c="";for(var k=0;k<it.length;k++){var r=it[k].getBoundingClientRect();if(r.left<=x+12&&r.right>x){c=it[k].querySelector(".na-u").classList.contains("na-t")?"t":"w";break}}if(L.className!==c)L.className=c;requestAnimationFrame(f)})()}if(t){var it2=t.querySelectorAll(".na-i"),n2=it2.length/2,P=0,pos=0,last=0,hov=false,sp=matchMedia("(prefers-reduced-motion:reduce)").matches?25:100;function per(){P=it2[n2].offsetLeft-it2[0].offsetLeft}per();addEventListener("resize",per);var S=t.parentNode;S.addEventListener("mouseenter",function(){hov=true});S.addEventListener("mouseleave",function(){hov=false});(function g(ts){if(last&&!hov&&P>0){pos=(pos+sp*Math.min(50,ts-last)/1000)%P;t.style.transform="translate3d("+(-pos)+"px,0,0)"}last=ts;requestAnimationFrame(g)})(0)}})();</script>';
      const band = '<section class="na" aria-label="Dernières actualités"><div class="wrap"><span class="na-l"><i></i><span>Dernières actus</span></span><div class="na-s"><div class="na-tr">' + items + items.replace(/<a class="na-i"/g, '<a class="na-i" aria-hidden="true" tabindex="-1"') + '</div></div></div></section>' + '<script>(function(){var N=document.currentScript.previousElementSibling;while(N&&!N.classList.contains("na"))N=N.previousElementSibling;if(!N)return;if(location.hash&&!/^#(accueil|derniers)?$/.test(location.hash))N.hidden=true;function f(){var v=document.querySelector(".view");if(v)N.hidden=!!v.hidden}addEventListener("DOMContentLoaded",function(){f();setTimeout(f,0)});addEventListener("hashchange",function(){setTimeout(f,0)})})()</script>' + js;
      let h = fs.readFileSync(IXF, 'utf8');
      if (items && !h.includes('class="na"')) { h = h.replace('</header>', '</header>' + band).replace('</head>', css + '</head>'); fs.writeFileSync(IXF, h); }
    }
  } catch (e) { console.warn('na', e.message); }
  for (const dir of ['img', 'webp', 'admin']) {
    if (fs.existsSync(path.join(ROOT, dir))) fs.cpSync(path.join(ROOT, dir), path.join(OUT, dir), { recursive: true });
  }
  // Données de l'accueil de l'administration (compteurs, articles, photos)
  try {
    const adir = path.join(ROOT, 'content', 'articles', 'fr');
    const all = fs.readdirSync(adir).filter((f) => f.endsWith('.md')).map((f) => {
      const d = matter(fs.readFileSync(path.join(adir, f), 'utf8')).data || {};
      const R = RUBS[d.rubrique] || {};
      return { slug: f.replace(/\.md$/, ''), titre: d.titre || '', univers: R.univers || '', rubrique: R.label || '', date: dateStr(d.date), image: d.image || '', une_image: d.une_image || '', credit: d.credit || '', brouillon: !!d.brouillon };
    }).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const used = {};
    all.forEach((a) => {
      const md = fs.readFileSync(path.join(adir, a.slug + '.md'), 'utf8');
      (md.match(/img\/[A-Za-z0-9._\-\/]+\.(?:jpe?g|png|webp|svg|gif|avif)/gi) || []).forEach((src) => { (used[src] = used[src] || []).includes(a.slug) || used[src].push(a.slug); });
    });
    const images = [];
    const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).forEach((e) => {
      const rp = dir + '/' + e.name;
      if (e.isDirectory()) return walk(rp);
      if (/\.(jpe?g|png|webp|svg|gif|avif)$/i.test(e.name)) images.push({ src: rp, size: fs.statSync(path.join(ROOT, rp)).size, used: used[rp] || [] });
    });
    walk('img');
    const icons = {};
    fs.readdirSync(OUT).filter((f) => f.endsWith('.html')).forEach((f) => {
      const html = fs.readFileSync(path.join(OUT, f), 'utf8');
      (html.match(/<svg[\s\S]*?<\/svg>/g) || []).forEach((svg) => {
        if (svg.length > 6000) return;
        const k = svg.replace(/\s+/g, ' ');
        const it = icons[k] || (icons[k] = { svg: k, pages: [] });
        const pg = f.replace(/\.html$/, '');
        if (!it.pages.includes(pg)) it.pages.push(pg);
      });
    });
    const data = {
      icons: Object.values(icons).sort((a, b) => b.pages.length - a.pages.length),
      generated: new Date().toISOString(),
      counts: { articles: all.filter((a) => !a.brouillon).length, brouillons: all.filter((a) => a.brouillon).length, comparatifs: out.fr.cmps.length, fiches: ((GUIDE && GUIDE.sections) || []).length, photos: images.length },
      articles: all,
      images,
    };
    fs.mkdirSync(path.join(OUT, 'admin'), { recursive: true });
    fs.writeFileSync(path.join(OUT, 'admin', 'data.json'), JSON.stringify(data));
    const st = path.join(ROOT, 'content', 'stats.json');
    if (fs.existsSync(st)) fs.copyFileSync(st, path.join(OUT, 'admin', 'stats.json'));
    const rs = path.join(ROOT, 'content', 'reseaux.json');
    if (fs.existsSync(rs)) fs.copyFileSync(rs, path.join(OUT, 'admin', 'reseaux.json'));
  } catch (e) { console.warn('Données de l’administration impossibles :', e.message); }
  console.log(`Tech ⓝ Watt : ${out.fr.arts.length} articles, ${out.fr.cmps.length} comparatif(s), ${urls.length} pages, pub ${ADS ? 'active' : 'en attente'}, GA ${GA ? 'actif' : 'en attente'}.`);
}
build();
require('./seo.js');
