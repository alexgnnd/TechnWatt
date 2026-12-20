// Récupère chaque jour les statistiques du site (Google Analytics) et des réseaux (Meta)
// et les enregistre dans content/stats.json pour l'accueil de l'administration.
// Secrets GitHub utilisés : GA_KEY (clé JSON du compte de service), GA_PROPERTY (numéro de propriété),
// META_TOKEN (jeton de la page), FB_PAGE_ID, IG_USER_ID.
import fs from 'node:fs';
import crypto from 'node:crypto';

const FILE = 'content/stats.json';
const old = (() => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } })();
const out = { maj: new Date().toISOString(), historique: Array.isArray(old.historique) ? old.historique : [] };
const env = process.env;

async function gaToken(key) {
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/analytics.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const sig = crypto.sign('RSA-SHA256', Buffer.from(unsigned), key.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + sig }) });
  const j = await r.json();
  if (!j.access_token) throw new Error('Jeton Google refusé : ' + JSON.stringify(j));
  return j.access_token;
}
async function gaReport(token, body) {
  const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${env.GA_PROPERTY}:runReport`, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (j.error) throw new Error('Analytics : ' + j.error.message);
  return j;
}
if (env.GA_KEY && env.GA_PROPERTY) {
  try {
    const t = await gaToken(JSON.parse(env.GA_KEY));
    const metrics = [{ name: 'screenPageViews' }, { name: 'activeUsers' }];
    const tot = await gaReport(t, { dateRanges: [{ startDate: '7daysAgo', endDate: 'yesterday', name: 'cur' }, { startDate: '14daysAgo', endDate: '8daysAgo', name: 'prev' }], metrics });
    const val = (name, i) => { const row = (tot.rows || []).find((r) => (r.dimensionValues || []).some((d) => d.value === name)); return row ? Number(row.metricValues[i].value) : 0; };
    const days = await gaReport(t, { dateRanges: [{ startDate: '7daysAgo', endDate: 'yesterday' }], dimensions: [{ name: 'date' }], metrics, orderBys: [{ dimension: { dimensionName: 'date' } }] });
    out.ga = {
      vues: val('cur', 0), visiteurs: val('cur', 1), vues_prec: val('prev', 0), visiteurs_prec: val('prev', 1),
      jours: (days.rows || []).map((r) => ({ date: r.dimensionValues[0].value.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'), vues: Number(r.metricValues[0].value) })),
    };
  } catch (e) { console.warn(e.message); if (old.ga) out.ga = old.ga; }
} else if (old.ga) out.ga = old.ga;

const graph = async (id, fields) => {
  const r = await fetch(`https://graph.facebook.com/v21.0/${id}?fields=${fields}&access_token=${encodeURIComponent(env.META_TOKEN)}`);
  const j = await r.json();
  if (j.error) throw new Error('Meta : ' + j.error.message);
  return j;
};
const weekAgo = (key) => { const h = out.historique.filter((x) => Date.now() - Date.parse(x.date) >= 6.5 * 864e5); const x = h[h.length - 1]; return x ? x[key] : null; };
if (env.META_TOKEN) {
  // Jeton utilisateur (on passe par /me/accounts) ou jeton de Page (on lit /me)
  const F = 'id,name,followers_count,fan_count,instagram_business_account{followers_count}';
  let page = null;
  try { const l = await graph('me/accounts', F); console.log('Pages :', (l.data || []).map((x) => x.name).join(' | ')); if (l.data && l.data.length) page = l.data.find((x) => /tech/i.test(x.name)) || l.data[0]; } catch (e) { console.warn(e.message); }
  if (!page) try { page = await graph('me', F); } catch (e) { console.warn(e.message); }
  if (page) console.log('Page Meta :', page.name, page.id, 'followers', page.followers_count, 'fans', page.fan_count, 'IG', JSON.stringify(page.instagram_business_account || null));
  const fb = page?.fan_count ?? page?.followers_count;
  if (fb != null) { const p = weekAgo('facebook'); out.facebook = { abonnes: fb, evol: p == null ? null : fb - p }; } else if (old.facebook) out.facebook = old.facebook;
  const ig = page?.instagram_business_account?.followers_count;
  if (ig != null) { const p = weekAgo('instagram'); out.instagram = { abonnes: ig, evol: p == null ? null : ig - p }; } else if (old.instagram) out.instagram = old.instagram;
} else { if (old.instagram) out.instagram = old.instagram; if (old.facebook) out.facebook = old.facebook; }

out.historique = (out.historique || []).filter((x) => x.date !== out.maj.slice(0, 10));
out.historique.push({ date: out.maj.slice(0, 10), vues: out.ga?.vues ?? null, instagram: out.instagram?.abonnes ?? null, facebook: out.facebook?.abonnes ?? null });
out.historique = out.historique.filter((x, i, a) => a.findIndex((y) => y.date === x.date) === i).slice(-120);
fs.writeFileSync(FILE, JSON.stringify(out, null, 1) + '\n');
console.log('Statistiques mises à jour :', JSON.stringify({ ga: out.ga && { vues: out.ga.vues, visiteurs: out.ga.visiteurs }, instagram: out.instagram, facebook: out.facebook }));
