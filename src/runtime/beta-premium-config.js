'use strict';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function loadBetaPremiumConfig(env = process.env) {
  if (env.BETA_PREMIUM_ENABLED !== 'true') return Object.freeze([]);
  const invalid = () => { throw Object.assign(new Error('Invalid Beta Premium configuration.'), { code: 'INVALID_BETA_PREMIUM_CONFIG' }); };
  if (env.RAILWAY_ENVIRONMENT_NAME !== 'staging' || env.SUPABASE_AUTH_ISSUER !== 'https://rdnqlqcagmrszuldjene.supabase.co/auth/v1') invalid();
  let grants; try { grants = JSON.parse(env.BETA_PREMIUM_GRANTS_JSON); } catch { invalid(); }
  if (!Array.isArray(grants)) invalid();
  const seen = new Set();
  return Object.freeze(grants.map((g) => {
    if (!g || !UUID.test(g.userId) || !UUID.test(g.birthProfileId) || typeof g.startsAt !== 'string') invalid();
    const start = Date.parse(g.startsAt);
    if (!Number.isFinite(start) || new Date(start).toISOString() !== g.startsAt) invalid();
    const userId = g.userId.toLowerCase(), birthProfileId = g.birthProfileId.toLowerCase(), key = `${userId}:${birthProfileId}`;
    if (seen.has(key)) invalid(); seen.add(key);
    return Object.freeze({ userId, birthProfileId, startsAt: g.startsAt, expiresAt: new Date(start + 14 * 86400000).toISOString() });
  }));
}
module.exports = { loadBetaPremiumConfig };
