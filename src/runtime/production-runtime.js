'use strict';

const crypto = require('node:crypto');
const { Pool } = require('pg');
const { KMSClient } = require('@aws-sdk/client-kms');
const { createSupabaseAuthVerifier } = require('../security/auth');
const { AwsKmsProvider } = require('../security/crypto');
const { createApiComposition } = require('../api');
const { GoogleGeocodingProvider, BirthPlaceResolver, TimezoneRuntimeArtifactResolver } = require('../place');
const { loadProductionConfig } = require('./production-config');
const { loadBetaPremiumConfig } = require('./beta-premium-config');
const { AppleRootCertificateProvider } = require('../payment/apple/apple-root-certificate-provider');
const { StructuredLogAnalyticsProvider } = require('../infrastructure/analytics');
const { SupabaseAdminIdentityProvider } = require('../infrastructure/auth/supabase-admin-identity-provider');
const { publicAccountDeletionPage } = require('../api/public-account-deletion-page');

function requestLogValue(request) { const url = typeof request.url === 'string' ? request.url : request.raw && request.raw.url; const path = typeof url === 'string' ? url.split('?', 1)[0] : undefined; return { method: request.method, url: path, version: request.headers && request.headers['accept-version'], host: request.host, remoteAddress: request.ip, remotePort: request.socket ? request.socket.remotePort : undefined }; }
function productionLogger(level) { return { level, serializers: { req: requestLogValue }, redact: { paths: ['authorization', 'headers.authorization', 'req.headers.authorization', 'req.headers.cookie', 'request.headers.authorization', 'request.headers.cookie', 'DATABASE_URL', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'auth.serviceRoleKey', 'GOOGLE_MAPS_API_KEY', 'OPENAI_API_KEY', 'openai.apiKey', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET', 'razorpay.keySecret', 'razorpay.webhookSecret'], remove: true } }; }
function poolOptions(config) {
  return {
    connectionString: config.databaseUrl,
    max: config.db.max,
    connectionTimeoutMillis: config.db.connectionTimeoutMillis,
    idleTimeoutMillis: config.db.idleTimeoutMillis,
    ssl: config.db.ssl,
    application_name: 'kundlinsights-api',
  };
}
function bounded(operation, milliseconds) { let timer; return Promise.race([operation, new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(new Error('Shutdown timed out.'), { code: 'PRODUCTION_SHUTDOWN_TIMEOUT' })), milliseconds); })]).finally(() => clearTimeout(timer)); }

function createProductionRuntime({ env = process.env, astronomicalEngine, canonicalSiderealSunSampler, idGenerator = crypto.randomUUID, clock = () => new Date().toISOString(), dependencies = {} } = {}) {
  const config = loadProductionConfig(env); const PoolClass = dependencies.Pool || Pool; const KmsClientClass = dependencies.KMSClient || KMSClient; const KmsProviderClass = dependencies.AwsKmsProvider || AwsKmsProvider; const authFactory = dependencies.createSupabaseAuthVerifier || createSupabaseAuthVerifier; const compositionFactory = dependencies.createApiComposition || createApiComposition; const GoogleGeocodingProviderClass = dependencies.GoogleGeocodingProvider || GoogleGeocodingProvider; const BirthPlaceResolverClass = dependencies.BirthPlaceResolver || BirthPlaceResolver; const TimezoneRuntimeArtifactResolverClass = dependencies.TimezoneRuntimeArtifactResolver || TimezoneRuntimeArtifactResolver; const StructuredLogAnalyticsProviderClass = dependencies.StructuredLogAnalyticsProvider || StructuredLogAnalyticsProvider;
  const db = new PoolClass(poolOptions(config)); const kmsClient = new KmsClientClass({ region: config.aws.region, maxAttempts: 3, retryMode: 'standard' }); const kms = new KmsProviderClass({ client: kmsClient, kmsKeyArn: config.aws.kmsKeyArn, historicalKmsKeyArns: config.aws.historicalKmsKeyArns }); const authVerifier = authFactory(config.auth); const accountDeletionIdentityProvider = new (dependencies.SupabaseAdminIdentityProvider || SupabaseAdminIdentityProvider)({ baseUrl: config.auth.adminBaseUrl, serviceRoleKey: config.auth.serviceRoleKey });
  let ready = false; let initialized = false; let shuttingDown = null; let accountDeletionTimer = null;
  const timezoneResolver = new TimezoneRuntimeArtifactResolverClass(config.timezoneRuntime); const placeResolver = new BirthPlaceResolverClass({ placeProvider: new GoogleGeocodingProviderClass({ apiKey: config.google.mapsApiKey, timeoutMilliseconds: config.google.timeoutMilliseconds }), timezoneResolver });
  const apple = config.apple && { ...config.apple, rootCertificateProvider: new AppleRootCertificateProvider({ paths: config.apple.rootCertificatePaths }) };
  const careerTimingAnalytics = config.careerTiming.telemetryProvider === 'STRUCTURED_LOG' ? new StructuredLogAnalyticsProviderClass({ write: dependencies.telemetryWrite, clock }) : null;
  const publicAccountDeletionHtml = publicAccountDeletionPage({ supabaseUrl: config.auth.publicBaseUrl, supabaseAnonKey: config.auth.anonKey });
  const accountDeletionReconciliationObserver = (entry) => (dependencies.telemetryWrite || console.log)(JSON.stringify({ level: entry.state === 'RECONCILIATION_REQUIRED' ? 'error' : 'info', event: entry.event, state: entry.state, attempt: entry.attempt, errorCode: entry.errorCode }));
  const composition = compositionFactory({ db, authVerifier, kms, astronomicalEngine, canonicalSiderealSunSampler, placeResolver, openai: config.openai, careerChat: config.careerChat, careerAnswerPolicy: config.careerAnswers, careerTimingPolicy: config.careerTiming, betaPremiumGrants: loadBetaPremiumConfig(env), accountDeletionIdentityProvider, accountDeletionReconciliationPolicy: { ...config.accountDeletionReconciliation, workerId: `account-deletion:${idGenerator()}` }, accountDeletionReconciliationObserver, publicAccountDeletionHtml, careerTimingAnalytics, apple, google: config.google.play, razorpay: config.razorpay, idGenerator, clock, corsAllowlist: config.corsOrigins, isReady: () => ready, logger: productionLogger(config.logLevel), bodyLimit: config.bodyLimitBytes });
  const api = composition.api;
  async function initialize() { if (initialized) return; try { await db.query('select 1'); await kms.validateStartupKey(); ready = true; initialized = true; } catch (error) { ready = false; await Promise.allSettled([typeof db.end === 'function' ? db.end() : undefined, typeof kmsClient.destroy === 'function' ? kmsClient.destroy() : undefined]); const failure = new Error('Production startup validation failed.'); failure.code = 'PRODUCTION_STARTUP_FAILED'; throw failure; } }
  function startAccountDeletionReconciliation() { const worker = composition.services && composition.services.accountDeletionReconciliationWorker; if (!worker || accountDeletionTimer) return; const run = () => { Promise.resolve(worker.runOnce()).catch(() => accountDeletionReconciliationObserver({ event: 'account_deletion_reconciliation', state: 'WORKER_FAILED', attempt: 0, errorCode: 'ACCOUNT_DELETION_RECONCILIATION_FAILED' })); }; run(); accountDeletionTimer = (dependencies.setInterval || setInterval)(run, config.accountDeletionReconciliation.intervalMilliseconds); if (accountDeletionTimer && typeof accountDeletionTimer.unref === 'function') accountDeletionTimer.unref(); }
  async function start() { await initialize(); const address = await api.listen({ host: config.host, port: config.port }); startAccountDeletionReconciliation(); return address; }
  function shutdown() { if (shuttingDown) return shuttingDown; shuttingDown = (async () => { ready = false; if (accountDeletionTimer) { (dependencies.clearInterval || clearInterval)(accountDeletionTimer); accountDeletionTimer = null; } await bounded(Promise.resolve(api.close()), config.shutdownTimeoutMilliseconds); if (typeof timezoneResolver.close === 'function') timezoneResolver.close(); await Promise.all([typeof db.end === 'function' ? db.end() : undefined, typeof kmsClient.destroy === 'function' ? Promise.resolve(kmsClient.destroy()) : undefined]); })(); return shuttingDown; }
  function installSignalHandlers() { const handler = () => { shutdown().finally(() => process.exitCode = 0); }; process.once('SIGTERM', handler); process.once('SIGINT', handler); return handler; }
  return Object.freeze({ config, db, kms, kmsClient, authVerifier, api, services: composition.services, initialize, start, shutdown, installSignalHandlers, isReady: () => ready });
}

module.exports = { createProductionRuntime, poolOptions, productionLogger, requestLogValue };
