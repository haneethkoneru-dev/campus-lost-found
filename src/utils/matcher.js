// CUSTOM FEATURE: Duplicate-item alerts / smart match suggestions.
// Compares a new report against open listings in the same category using title similarity,
// same campus location and date proximity. Same type => "possible duplicate";
// opposite type (lost vs found) => "possible match".
const Item = require('../models/Item');
const { serializeItem } = require('./serialize');

const STOP = new Set(['the', 'and', 'with', 'for', 'near', 'from', 'item', 'lost', 'found', 'has', 'have']);

function tokens(text) {
  return new Set(
    String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w))
  );
}

function similarity(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  const jaccard = inter / (a.size + b.size - inter);
  const overlap = inter / Math.min(a.size, b.size);
  return 0.5 * jaccard + 0.5 * overlap;
}

async function findMatches({ title, category, location, type, date, excludeId }) {
  const query = { category, status: 'open' };
  if (excludeId) query._id = { $ne: excludeId };
  const candidates = await Item.find(query).sort({ createdAt: -1 }).limit(200).populate('reporter', 'name').lean();
  const wanted = tokens(title);
  const results = [];
  for (const c of candidates) {
    const sim = similarity(wanted, tokens(c.title));
    if (sim < 0.3) continue;
    let score = 0.55 * sim + 0.1;
    const reasons = [`Similar item name (${Math.round(sim * 100)}%)`, 'Same category'];
    if (c.location === location) { score += 0.2; reasons.push('Same location'); }
    if (date && Math.abs(new Date(c.date) - new Date(date)) <= 14 * 86400000) { score += 0.15; reasons.push('Dates within 14 days'); }
    if (score >= 0.45) {
      results.push({
        item: serializeItem(c),
        score: Math.round(Math.min(1, score) * 100),
        relation: c.type === type ? 'possible_duplicate' : 'possible_match',
        reasons
      });
    }
  }
  return results.sort((a, b) => b.score - a.score).slice(0, 5);
}

module.exports = { findMatches };
