'use strict';

const { DEFAULT_ALGORITHMS } = require('../security/auth/supabase-auth-verifier');

function invalid(detail = null) { const error = new Error(detail ? `Invalid production configuration: ${detail}.` : 'Invalid production configuration.'); error.code = 'INVALID_PRODUCTION_CONFIGURATION'; throw error; }
function text(value) { return typeof value === 'string' && value.trim() === value && value.length > 0; }
function integer(value, fallback, minimum, maximum) { const raw = value === undefined ? fallback : value; if (!/^(0|[1-9]\d*)$/.test(String(raw))) invalid(); const result = Number(raw); if (!Number.isSafeInteger(result) || result < minimum || result > maximum) invalid(); return result; }
function url(value, protocol) { if (!text(value)) invalid(); try { const result = new URL(value); if (result.protocol !== protocol) invalid(); return result.toString(); } catch { invalid(); } }
function databaseUrl(value) { if (!text(value)) invalid(); let result; try { result = new URL(value); } catch { invalid(); } if (!['postgres:', 'postgresql:'].includes(result.protocol) || !result.hostname || result.searchParams.get('sslmode') === 'disable') invalid(); return value; }
function origins(value) { if (!text(value)) invalid(); const items = value.split(','); if (!items.length || new Set(items).size !== items.length) invalid(); for (const origin of items) { let parsed; try { parsed = new URL(origin); } catch { invalid(); } if (parsed.protocol !== 'https:' || parsed.pathname !== '/' || parsed.search || parsed.hash || parsed.username || parsed.password || origin.includes('*')) invalid(); } return Object.freeze(items); }
function algorithms(value) { if (!text(value)) invalid(); const items = value.split(','); if (!items.length || !items.every((item) => DEFAULT_ALGORITHMS.includes(item))) invalid(); return Object.freeze([...new Set(items)]); }
function awsArn(value) { if (!text(value) || !/^arn:aws(?:-[a-z]+)?:kms:[a-z0-9-]+:\d{12}:key\/[0-9a-f-]+$/i.test(value)) invalid(); return value; }
function awsRegion(value) { if (!text(value) || !/^[a-z]{2}(?:-gov)?-[a-z]+-\d+$/.test(value)) invalid(); return value; }
function historicalArns(value, current) { if (value === undefined || value === '') return Object.freeze([]); const items = value.split(',').map(awsArn); if (new Set(items).size !== items.length || items.includes(current)) invalid(); return Object.freeze(items); }
function googlePlay(env) { const productIds = [env.GOOGLE_CAREER_PREMIUM_6_MONTH_PRODUCT_ID, env.GOOGLE_CAREER_PREMIUM_12_MONTH_PRODUCT_ID, env.GOOGLE_CAREER_PREMIUM_ANNUAL_PRODUCT_ID, env.GOOGLE_CAREER_PREMIUM_ADDON_6_MONTH_PRODUCT_ID, env.GOOGLE_CAREER_PREMIUM_ADDON_12_MONTH_PRODUCT_ID]; const values = [env.GOOGLE_PACKAGE_NAME, env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON]; if (values.concat(productIds).every((value) => value === undefined || value === '')) return null; if (!values.every(text) || !productIds.some(text) || !productIds.every((value) => value === undefined || value === '' || text(value))) invalid(); try { const rtdnValues = [env.GOOGLE_RTDN_AUDIENCE, env.GOOGLE_RTDN_ALLOWED_SERVICE_ACCOUNT_EMAIL]; if (!rtdnValues.every((value) => value === undefined || value === '') && (!rtdnValues.every(text) || !text(env.GOOGLE_CAREER_PREMIUM_6_MONTH_PRODUCT_ID) && !text(env.GOOGLE_CAREER_PREMIUM_12_MONTH_PRODUCT_ID))) invalid(); return Object.freeze({ packageName: env.GOOGLE_PACKAGE_NAME, careerPremium6MonthProductId: text(env.GOOGLE_CAREER_PREMIUM_6_MONTH_PRODUCT_ID) ? env.GOOGLE_CAREER_PREMIUM_6_MONTH_PRODUCT_ID : null, careerPremium12MonthProductId: text(env.GOOGLE_CAREER_PREMIUM_12_MONTH_PRODUCT_ID) ? env.GOOGLE_CAREER_PREMIUM_12_MONTH_PRODUCT_ID : null, careerPremiumAnnualProductId: text(env.GOOGLE_CAREER_PREMIUM_ANNUAL_PRODUCT_ID) ? env.GOOGLE_CAREER_PREMIUM_ANNUAL_PRODUCT_ID : null, careerPremiumAddOn6MonthProductId: text(env.GOOGLE_CAREER_PREMIUM_ADDON_6_MONTH_PRODUCT_ID) ? env.GOOGLE_CAREER_PREMIUM_ADDON_6_MONTH_PRODUCT_ID : null, careerPremiumAddOn12MonthProductId: text(env.GOOGLE_CAREER_PREMIUM_ADDON_12_MONTH_PRODUCT_ID) ? env.GOOGLE_CAREER_PREMIUM_ADDON_12_MONTH_PRODUCT_ID : null, serviceAccount: JSON.parse(env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON), rtdn: rtdnValues.every(text) ? Object.freeze({ audience: env.GOOGLE_RTDN_AUDIENCE, allowedServiceAccountEmail: env.GOOGLE_RTDN_ALLOWED_SERVICE_ACCOUNT_EMAIL }) : null }); } catch { invalid(); } }
function razorpay(env) { const values = [env.RAZORPAY_KEY_ID, env.RAZORPAY_KEY_SECRET, env.RAZORPAY_WEBHOOK_SECRET, env.RAZORPAY_PRODUCT_CATALOG_JSON]; if (values.every((value) => value === undefined || value === '')) return null; if (!values.every(text)) invalid(); if (!text(env.RAZORPAY_ENVIRONMENT)) invalid('RAZORPAY_ENVIRONMENT is required when Razorpay is enabled'); if (!['SANDBOX', 'PRODUCTION'].includes(env.RAZORPAY_ENVIRONMENT)) invalid('RAZORPAY_ENVIRONMENT must be SANDBOX or PRODUCTION'); try { const products = JSON.parse(env.RAZORPAY_PRODUCT_CATALOG_JSON); if (!Array.isArray(products)) invalid(); return Object.freeze({ keyId: env.RAZORPAY_KEY_ID, keySecret: env.RAZORPAY_KEY_SECRET, webhookSecret: env.RAZORPAY_WEBHOOK_SECRET, products, environment: env.RAZORPAY_ENVIRONMENT }); } catch { invalid(); } }
function careerChat(env, openai) { if (env.CAREER_CHAT_LLM_ENABLED !== 'true') return Object.freeze({ enabled: false }); if (!text(env.CAREER_CHAT_OPENAI_MODEL)) invalid(); return Object.freeze({ enabled: true, apiKey: openai.apiKey, model: env.CAREER_CHAT_OPENAI_MODEL, timeoutMilliseconds: integer(env.CAREER_CHAT_LLM_TIMEOUT_MS, 8000, 100, 15000) }); }
function apple(env) { const products = [env.APPLE_CAREER_PREMIUM_6_MONTH_PRODUCT_ID, env.APPLE_CAREER_PREMIUM_12_MONTH_PRODUCT_ID, env.APPLE_CAREER_PREMIUM_ANNUAL_PRODUCT_ID, env.APPLE_CAREER_PREMIUM_ADDON_6_MONTH_PRODUCT_ID, env.APPLE_CAREER_PREMIUM_ADDON_12_MONTH_PRODUCT_ID]; const enabled = products.some(text); if (!enabled) return null; if (!text(env.APPLE_CAREER_PREMIUM_6_MONTH_PRODUCT_ID) || !text(env.APPLE_CAREER_PREMIUM_12_MONTH_PRODUCT_ID)) invalid('Both Apple Career Premium subscription products are required when Apple purchasing is enabled'); if (!products.every((value) => value === undefined || value === '' || text(value)) || !text(env.APPLE_BUNDLE_ID) || !text(env.APPLE_APP_ID) || !text(env.APPLE_ROOT_CERTIFICATE_PATHS)) invalid(); const rootCertificatePaths = env.APPLE_ROOT_CERTIFICATE_PATHS.split(','); if (!rootCertificatePaths.length || rootCertificatePaths.some((value) => !text(value)) || new Set(rootCertificatePaths).size !== rootCertificatePaths.length) invalid(); return Object.freeze({ bundleId: env.APPLE_BUNDLE_ID, appAppleId: env.APPLE_APP_ID, rootCertificatePaths: Object.freeze(rootCertificatePaths), careerPremium6MonthProductId: env.APPLE_CAREER_PREMIUM_6_MONTH_PRODUCT_ID, careerPremium12MonthProductId: env.APPLE_CAREER_PREMIUM_12_MONTH_PRODUCT_ID, careerPremiumAnnualProductId: text(env.APPLE_CAREER_PREMIUM_ANNUAL_PRODUCT_ID) ? env.APPLE_CAREER_PREMIUM_ANNUAL_PRODUCT_ID : null, careerPremiumAddOn6MonthProductId: text(env.APPLE_CAREER_PREMIUM_ADDON_6_MONTH_PRODUCT_ID) ? env.APPLE_CAREER_PREMIUM_ADDON_6_MONTH_PRODUCT_ID : null, careerPremiumAddOn12MonthProductId: text(env.APPLE_CAREER_PREMIUM_ADDON_12_MONTH_PRODUCT_ID) ? env.APPLE_CAREER_PREMIUM_ADDON_12_MONTH_PRODUCT_ID : null }); }
function astronomy(env) {
  const authority = env.ASTRONOMY_PRODUCTION_AUTHORITY === undefined ? 'provisional' : env.ASTRONOMY_PRODUCTION_AUTHORITY;
  if (!['provisional', 'swiss'].includes(authority)) invalid('ASTRONOMY_PRODUCTION_AUTHORITY must be provisional or swiss');
  if (authority === 'provisional') return Object.freeze({ authority });
  if (!text(env.SWISS_EPHEMERIS_PATH) || !text(env.SWISS_EPHEMERIS_MANIFEST_JSON) || env.SWISS_EPHEMERIS_PROFESSIONAL_LICENSED !== 'true') invalid('Swiss production astronomy prerequisites are required');
  try {
    const manifest = JSON.parse(env.SWISS_EPHEMERIS_MANIFEST_JSON);
    return Object.freeze({ authority, ephemerisPath: env.SWISS_EPHEMERIS_PATH, manifest, productionLicenseGate: true });
  } catch { invalid('SWISS_EPHEMERIS_MANIFEST_JSON is required'); }
}
function careerAnswers(env) {
  const enabled = env.JOB_FAVOURABILITY_RESEARCH_ENABLED;
  if (enabled === undefined || enabled === 'false') return Object.freeze({ jobFavourabilityResearchEnabled: false });
  if (enabled === 'true') return Object.freeze({ jobFavourabilityResearchEnabled: true });
  invalid('JOB_FAVOURABILITY_RESEARCH_ENABLED must be true or false');
}
function careerTiming(env) {
  const mode = env.CAREER_TIMING_V2_MODE === undefined ? 'OFF' : env.CAREER_TIMING_V2_MODE;
  if (!['OFF', 'SHADOW', 'ON'].includes(mode)) invalid('CAREER_TIMING_V2_MODE must be OFF, SHADOW, or ON');
  const telemetryProvider = env.CAREER_TIMING_V2_TELEMETRY_PROVIDER === undefined ? 'STRUCTURED_LOG' : env.CAREER_TIMING_V2_TELEMETRY_PROVIDER;
  if (!['OFF', 'STRUCTURED_LOG'].includes(telemetryProvider)) invalid('CAREER_TIMING_V2_TELEMETRY_PROVIDER must be OFF or STRUCTURED_LOG');
  const rawQaProfileIds = env.CAREER_TIMING_V2_CANONICAL_QA_PROFILE_IDS;
  let canonicalQaProfileIds = [];
  if (rawQaProfileIds !== undefined && rawQaProfileIds !== '') {
    const values = rawQaProfileIds.split(',');
    if (values.some((value) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value))) invalid('CAREER_TIMING_V2_CANONICAL_QA_PROFILE_IDS must be a comma-separated list of profile UUIDs');
    canonicalQaProfileIds = [...new Set(values.map((value) => value.toLowerCase()))];
  }
  return Object.freeze({ mode, telemetryProvider, canonicalQaProfileIds: Object.freeze(canonicalQaProfileIds) });
}

function loadProductionConfig(env = process.env) {
  if (!env || env.NODE_ENV !== 'production' || !text(env.HOST)) invalid();
  if (env.DB_SSL_REJECT_UNAUTHORIZED !== undefined && env.DB_SSL_REJECT_UNAUTHORIZED !== 'true') invalid();
  const issuer = url(env.SUPABASE_AUTH_ISSUER, 'https:'); const jwksUri = url(env.SUPABASE_AUTH_JWKS_URL, 'https:');
  if (!text(env.SUPABASE_AUTH_AUDIENCE)) invalid();
  const careerModel = text(env.OPENAI_CAREER_MODEL) ? env.OPENAI_CAREER_MODEL : invalid();
  const openai = Object.freeze({ apiKey: text(env.OPENAI_API_KEY) ? env.OPENAI_API_KEY : invalid(), careerModel, tarotModel: text(env.OPENAI_TAROT_MODEL) ? env.OPENAI_TAROT_MODEL : careerModel, timeoutMilliseconds: integer(env.OPENAI_CAREER_TIMEOUT_MS, 15000, 100, 30000), tarotTimeoutMilliseconds: integer(env.OPENAI_TAROT_TIMEOUT_MS, 15000, 100, 30000) }); return Object.freeze({
    nodeEnv: 'production', host: env.HOST, port: integer(env.PORT, 3000, 1, 65535), databaseUrl: databaseUrl(env.DATABASE_URL),
    db: Object.freeze({
      ssl: Object.freeze({
        rejectUnauthorized: true,
        ca: text(env.SUPABASE_DB_CA_BASE64)
          ? Buffer.from(env.SUPABASE_DB_CA_BASE64, 'base64').toString('utf8')
          : invalid('SUPABASE_DB_CA_BASE64 is required'),
      }),
      max: integer(env.DB_POOL_MAX, 10, 1, 50),
      connectionTimeoutMillis: integer(env.DB_CONNECTION_TIMEOUT_MS, 5000, 100, 60000),
      idleTimeoutMillis: integer(env.DB_IDLE_TIMEOUT_MS, 30000, 1000, 300000),
    }),
    auth: Object.freeze({ issuer, jwksUri, audience: env.SUPABASE_AUTH_AUDIENCE, allowedAlgorithms: algorithms(env.SUPABASE_AUTH_ALLOWED_ALGORITHMS), adminBaseUrl: new URL('/auth/v1', issuer).toString(), publicBaseUrl: new URL('/', issuer).toString(), anonKey: text(env.SUPABASE_ANON_KEY) ? env.SUPABASE_ANON_KEY : invalid('SUPABASE_ANON_KEY is required'), serviceRoleKey: text(env.SUPABASE_SERVICE_ROLE_KEY) ? env.SUPABASE_SERVICE_ROLE_KEY : invalid('SUPABASE_SERVICE_ROLE_KEY is required') }), apple: apple(env),
    aws: (() => { const kmsKeyArn = awsArn(env.KUNDLINSIGHTS_KMS_KEY_ARN); return Object.freeze({ region: awsRegion(env.AWS_REGION), kmsKeyArn, historicalKmsKeyArns: historicalArns(env.KUNDLINSIGHTS_HISTORICAL_KMS_KEY_ARNS, kmsKeyArn) }); })(),
    google: Object.freeze({ mapsApiKey: text(env.GOOGLE_MAPS_API_KEY) ? env.GOOGLE_MAPS_API_KEY : invalid(), timeoutMilliseconds: integer(env.GOOGLE_GEOCODING_TIMEOUT_MS, 5000, 100, 15000), play: googlePlay(env) }), razorpay: razorpay(env),
    openai, careerChat: careerChat(env, openai),
    timezoneRuntime: Object.freeze({ manifestPath: text(env.TIMEZONE_RUNTIME_MANIFEST_PATH) ? env.TIMEZONE_RUNTIME_MANIFEST_PATH : invalid(), binaryPath: text(env.TIMEZONE_RUNTIME_BINARY_PATH) ? env.TIMEZONE_RUNTIME_BINARY_PATH : invalid() }), astronomy: astronomy(env), careerAnswers: careerAnswers(env), careerTiming: careerTiming(env),
    accountDeletionReconciliation: Object.freeze({ intervalMilliseconds: integer(env.ACCOUNT_DELETION_RECONCILIATION_INTERVAL_MS, 60000, 10000, 3600000), leaseMilliseconds: integer(env.ACCOUNT_DELETION_RECONCILIATION_LEASE_MS, 30000, 5000, 300000), retryBaseMilliseconds: integer(env.ACCOUNT_DELETION_RECONCILIATION_RETRY_MS, 60000, 1000, 3600000), maxAttempts: integer(env.ACCOUNT_DELETION_RECONCILIATION_MAX_ATTEMPTS, 5, 1, 20), batchSize: integer(env.ACCOUNT_DELETION_RECONCILIATION_BATCH_SIZE, 10, 1, 100) }),
    corsOrigins: origins(env.CORS_ALLOWED_ORIGINS), bodyLimitBytes: integer(env.REQUEST_BODY_LIMIT_BYTES, 16384, 1024, 16384), shutdownTimeoutMilliseconds: integer(env.SHUTDOWN_TIMEOUT_MS, 30000, 1000, 120000), logLevel: env.LOG_LEVEL === undefined ? 'info' : ['fatal', 'error', 'warn', 'info'].includes(env.LOG_LEVEL) ? env.LOG_LEVEL : invalid(),
  });
}

module.exports = { loadProductionConfig };
