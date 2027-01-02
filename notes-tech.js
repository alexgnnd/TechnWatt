// Notes Tech des montres, tablettes et vidéoprojecteurs (version 1, à affiner).
// Les mesures sont dans content/selection-*.json, la pondération aussi (« poids »).
// Chaque critère donne une note sur 100, puis une moyenne pondérée. Une mesure absente (null) est ignorée.
const num = (v) => (v === null || v === undefined || v === '' || isNaN(+v) ? null : +v);
const max = (L, k) => Math.max(...L.map((p) => num((p.mesures || {})[k]) || 0));
// Racine carrée : deux fois plus de lumière, de son ou d'heures ne se perçoit pas comme deux fois mieux
const rac = (v, m) => (v === null || !m ? null : 100 * Math.sqrt(v / m));
const lin = (v, m) => (v === null || !m ? null : 100 * v / m);
const moy = (...L) => { const x = L.filter((v) => v !== null); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };
const borne = (v) => (v === null ? null : Math.max(0, Math.min(100, Math.round(v))));
const CALC = {
  montres: {
    criteres: { autonomie: 'Autonomie', sante: 'Santé', ecran: 'Écran', finition: 'Finition', equipement: 'Équipement' },
    note: (m, L) => ({
      autonomie: rac(num(m.autonomie_h), max(L, 'autonomie_h')),
      sante: num(m.sante) === null ? null : 40 + 10 * num(m.sante),           // fonctions santé, sur 6
      ecran: lin(num(m.nits), max(L, 'nits')),
      finition: num(m.finition) === null ? null : 40 + 12 * num(m.finition),  // points de finition, sur 5
      equipement: num(m.equipement) === null ? null : 40 + 12 * num(m.equipement), // équipements, sur 5
    }),
  },
  tablettes: {
    criteres: { ecran: 'Écran', perf: 'Performances', autonomie: 'Autonomie', os: 'Mises à jour', finition: 'Finition' },
    note: (m, L) => {
      const nits = num(m.nits), fin = Math.min(...L.map((p) => num(p.mesures.epaisseur) || 99)), leg = Math.min(...L.map((p) => num(p.mesures.poids_g) / num(p.mesures.diagonale) || 999));
      return {
        ecran: (m.oled ? 30 : 15) + (num(m.hz) >= 120 ? 30 : 15) + (nits === null ? 20 : 40 * nits / max(L, 'nits')),
        perf: lin(num(m.score_3dmark), max(L, 'score_3dmark')),
        autonomie: moy(lin(num(m.autonomie_h), max(L, 'autonomie_h')), lin(num(m.autonomie_ue_h), max(L, 'autonomie_ue_h'))),
        os: num(m.annees_maj) === null ? null : 100 * Math.min(7, num(m.annees_maj)) / 7, // même échelle que les smartphones
        finition: 50 * fin / num(m.epaisseur) + 30 * leg / (num(m.poids_g) / num(m.diagonale)) + (m.etanche ? 20 : 0),
      };
    },
  },
  videoprojecteurs: {
    criteres: { luminosite: 'Luminosité', image: 'Image', son: 'Son', silence: 'Silence', installation: 'Installation' },
    note: (m, L) => ({
      luminosite: rac(num(m.lumens_iso), max(L, 'lumens_iso')),
      image: (m.definition === '4K' ? 75 : 50) + ({ 'Triple laser': 12, 'Laser': 5 }[m.source] || 0) + (m.dolby_vision ? 5 : 0) + (m.hz120 ? 8 : 0),
      son: rac(num(m.watts), max(L, 'watts')),
      silence: num(m.bruit_db) === null ? null : 100 - 5 * (num(m.bruit_db) - 24),
      installation: 40 + 15 * ['pied_orientable', 'batterie', 'zoom_optique', 'decalage_image', 'sans_recul', 'moins_2kg'].filter((k) => m[k]).length,
    }),
  },
};
function noter(fam) {
  const C = CALC[fam.id];
  const tranches = fam.id === 'videoprojecteurs'
    ? [['videoprojecteurs_moins_1000', 'Vidéoprojecteurs à moins de 1 000 €', (p) => p.prix < 1000], ['videoprojecteurs_plus_1000', 'Vidéoprojecteurs à plus de 1 000 €', (p) => p.prix >= 1000]]
    : [[fam.id, fam.titre, () => true]];
  return tranches.map(([id, titre, f]) => {
    const L = fam.produits.filter(f);
    const produits = L.map((p) => {
      const br = C.note(p.mesures || {}, L), criteres = {}; let s = 0, w = 0;
      for (const k of Object.keys(C.criteres)) { const v = borne(br[k]); criteres[k] = v; const q = num((fam.poids || {})[k]) || 0; if (v !== null) { s += v * q; w += q; } }
      return Object.assign({}, p, { id: p.slug, criteres, note: w ? Math.round(10 * s / w) / 10 : 0 });
    }).sort((a, b) => b.note - a.note || a.prix - b.prix);
    return { id, titre, famille: fam.id, criteres: C.criteres, produits };
  }).filter((c) => c.produits.length);
}
module.exports = { noter, CALC };
