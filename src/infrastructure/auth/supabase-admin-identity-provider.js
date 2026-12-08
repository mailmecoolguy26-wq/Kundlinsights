'use strict';

class SupabaseAdminIdentityProvider {
  constructor({ baseUrl, serviceRoleKey, fetchImpl = globalThis.fetch, timeoutMilliseconds = 10000 } = {}) {
    let parsed;
    try { parsed = new URL(baseUrl); } catch { throw new TypeError('INVALID_SUPABASE_ADMIN_CONFIG'); }
    if (parsed.protocol !== 'https:' || typeof serviceRoleKey !== 'string' || !serviceRoleKey || typeof fetchImpl !== 'function' || !Number.isInteger(timeoutMilliseconds) || timeoutMilliseconds < 1000 || timeoutMilliseconds > 30000) throw new TypeError('INVALID_SUPABASE_ADMIN_CONFIG');
    this.baseUrl = parsed.toString().replace(/\/$/, ''); this.serviceRoleKey = serviceRoleKey; this.fetchImpl = fetchImpl; this.timeoutMilliseconds = timeoutMilliseconds;
  }
  async deleteUser(subject) {
    if (typeof subject !== 'string' || !subject || !/^[A-Za-z0-9._:-]+$/.test(subject)) throw Object.assign(new Error(), { code: 'INVALID_AUTH_SUBJECT' });
    const response = await this.fetchImpl(`${this.baseUrl}/admin/users/${encodeURIComponent(subject)}`, { method: 'DELETE', headers: { apikey: this.serviceRoleKey, authorization: `Bearer ${this.serviceRoleKey}` }, signal: AbortSignal.timeout(this.timeoutMilliseconds) });
    if (response.status === 404 || response.ok) return;
    throw Object.assign(new Error(), { code: response.status >= 500 ? 'IDENTITY_PROVIDER_RETRYABLE' : 'IDENTITY_PROVIDER_REJECTED' });
  }
}

module.exports = { SupabaseAdminIdentityProvider };
