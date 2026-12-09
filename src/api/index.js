'use strict';
const Fastify = require('fastify'); const cors = require('@fastify/cors'); const crypto = require('node:crypto'); const { mapApiError } = require('./api-error');
const { publicHistoricalContext } = require('../application/life-event-calibration');
function required(value, name) { if (!value || typeof value !== 'object') throw new TypeError(`INVALID_${name}`); return value; }
function id(value, name) { if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(value)) { const e = new Error(); e.code = `INVALID_${name}`; throw e; } return value; }
function careerReadingDomain(value) { const domain = id(value, 'READING_DOMAIN'); if (domain !== 'CAREER') { const e = new Error(); e.code = 'INVALID_READING_DOMAIN'; throw e; } return domain; }
function careerReadingDiagnosticMessage(entry) {
  const allowed = ['event', 'step', 'state', 'status', 'safeErrorCode', 'errorClass', 'extractionReasonCode', 'validationReasonCode', 'responseStatus', 'incompleteReason'];
  const parts = allowed.flatMap((key) => typeof entry[key] === 'string' && /^[A-Za-z0-9_.:-]{1,80}$/.test(entry[key]) ? [`${key}=${entry[key]}`] : []);
  return `CAREER_READING_DIAGNOSTIC ${parts.join(' ')}`;
}
function dtoProfile(p) { return { id: p.id, displayLabel: p.displayLabel, birthData: p.birthData, status: p.status, createdAt: p.createdAt, updatedAt: p.updatedAt }; }
function dtoReading(r) { return { readingId: r.readingId, domain: r.domain || r.record && r.record.domain, engineProfileId: r.engineProfileId || r.record && r.record.engineProfileId, createdAt: r.createdAt || r.record && r.record.createdAt, status: r.status }; }
function dtoReadingSummary(reading) { return { readingId: reading.readingId, birthProfileId: reading.birthProfileId, domain: reading.domain, status: reading.status, createdAt: reading.createdAt, readingInstant: reading.readingInstant, locale: reading.locale }; }

function dtoReadingDetail(reading) {
  return {
    ...dtoReadingSummary(reading),
    content: reading.content === undefined ? null : reading.content,
    ...(reading.calibratedContent === undefined ? {} : {
      calibratedContent: reading.calibratedContent,
    }),
    ...(reading.careerAshtakavargaStructure === undefined ? {} : {
      careerAshtakavargaStructure: reading.careerAshtakavargaStructure,
    }),
    ...(reading.careerD10Structure === undefined ? {} : {
      careerD10Structure: reading.careerD10Structure,
    }),
    ...(reading.careerD10Corroboration === undefined ? {} : {
      careerD10Corroboration: reading.careerD10Corroboration,
    }),
    ...(reading.careerAshtakavargaCorroboration === undefined ? {} : {
      careerAshtakavargaCorroboration: reading.careerAshtakavargaCorroboration,
    }),
    ...(reading.careerEvidenceSynthesis === undefined ? {} : {
      careerEvidenceSynthesis: reading.careerEvidenceSynthesis,
    }),
    ...(reading.careerTimingPeriods === undefined ? {} : {
      careerTimingPeriods: reading.careerTimingPeriods,
    }),
    ...(reading.careerTiming === undefined ? {} : {
      careerTiming: reading.careerTiming,
    }),
    ...(reading.insights === undefined ? {} : {
      insights: reading.insights,
    }),
  };
}

// Domain services may retain internal calibration while calculating an answer.
// This is the only API boundary that projects it into the deliberately tiny,
// customer-safe historical context.  The internal object is never serialized.
function publicDomainAnswer(answer, domain) {
  if (!answer || typeof answer !== 'object') return answer;
  const { internalCalibration, ...publicAnswer } = answer;
  const historicalContext = publicHistoricalContext({ domain, calibration: internalCalibration });
  return historicalContext ? { ...publicAnswer, historicalContext } : publicAnswer;
}

// The payload intentionally contains timing metadata only. It is safe to emit
// in production logs because it never includes user, profile, chart, request
// body, or result data.
function careerAnswerTiming(request, reply) {
  const startedAt = Date.now();
  const stages = [];
  let outcome = null;
  const report = (nextOutcome) => {
    if (outcome) return;
    outcome = nextOutcome;
    request.log.info({
      event: 'CAREER_ANSWER_TIMING',
      requestId: request.id,
      outcome,
      totalDurationMs: Date.now() - startedAt,
      stages,
    });
  };
  const record = ({ stage, durationMs, extra } = {}) => {
    if (typeof stage !== 'string' || !Number.isFinite(durationMs) || durationMs < 0) return;
    stages.push({ stage, durationMs: Math.round(durationMs), ...(typeof extra === 'string' ? { detail: extra } : {}) });
  };
  request.raw.once('aborted', () => report('CONNECTION_ABORTED_BEFORE_RESPONSE'));
  reply.raw.once('finish', () => report('COMPLETED'));
  reply.raw.once('close', () => {
    if (!reply.raw.writableEnded) report('CONNECTION_CLOSED_BEFORE_RESPONSE');
  });
  return Object.freeze({ record, failed: () => report('HANDLER_ERROR_RESPONSE') });
}

function createApi({ authVerifier, userResolver, birthProfileService, careerEventService = null, lifeEventService = null, careerEventAstrologyService = null, natalSummaryService = null, divisionalChartService = null, vimshottariService = null, transitSnapshotService = null, ashtakavargaService = null, secureReadingService, tarotService = null, careerAnswerService = null, careerDecisionService = null, propertyAnswerService = null, vehicleAnswerService = null, wealthAnswerService = null, relationshipAnswerService = null, familyExpansionAnswerService = null, favourableTimeService = null, careerChatOrchestrator = null, taraConversationService = null, purchaseService = null, razorpayPaymentService = null, appleNotificationService = null, googleRtdnService = null, notificationSelfService = null, accountDeletionService = null, publicAccountDeletionHtml = null, placeResolutionService = null, entitlementService, requestIdGenerator = crypto.randomUUID, corsAllowlist = [], isReady = () => true, logger = false, bodyLimit = 16 * 1024 } = {}) {
  required(authVerifier, 'AUTH_VERIFIER'); if (typeof authVerifier.verifyRequest !== 'function') throw new TypeError('INVALID_AUTH_VERIFIER'); required(userResolver, 'USER_RESOLVER'); required(birthProfileService, 'BIRTH_PROFILE_SERVICE'); required(secureReadingService, 'SECURE_READING_SERVICE');
  if (!Array.isArray(corsAllowlist) || !corsAllowlist.every((origin) => typeof origin === 'string' && origin.startsWith('https://') && !origin.includes('*')) || typeof isReady !== 'function' || !Number.isInteger(bodyLimit) || bodyLimit < 1024 || bodyLimit > 16 * 1024) throw new TypeError('INVALID_API_RUNTIME_OPTIONS');
  const app = Fastify({ logger, bodyLimit, requestIdHeader: 'x-request-id', genReqId: () => requestIdGenerator() });
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (request, body, done) => {
    if (request.url.split('?', 1)[0] === '/v1/payments/razorpay/webhook') return done(null, body);
    try { done(null, JSON.parse(body.toString('utf8'))); } catch (error) { done(error); }
  });
  app.register(cors, { origin: (origin, callback) => callback(null, !!origin && corsAllowlist.includes(origin)), methods: ['GET', 'POST', 'PATCH', 'DELETE'], allowedHeaders: ['authorization', 'content-type', 'idempotency-key'], exposedHeaders: ['x-request-id', 'x-tara-request-id'], credentials: false, strictPreflight: true, logLevel: 'silent' });
  app.addHook('preHandler', async (request) => { const pathname = request.url.split('?', 1)[0]; if (pathname === '/health' || pathname === '/ready' || pathname === '/account-deletion' || pathname === '/v1/webhooks/apple' || pathname === '/v1/webhooks/google' || pathname === '/v1/payments/razorpay/webhook') return; request.principal = await authVerifier.verifyRequest(request); });
  app.setErrorHandler((error, request, reply) => { const out = mapApiError(error); reply.code(out.statusCode).send({ ...out.body, requestId: request.id }); });
  app.get('/health', async () => ({ status: 'ok' })); app.get('/ready', async (request, reply) => { if (!isReady()) { reply.code(503); return { status: 'not-ready' }; } return { status: 'ready' }; });
  if (publicAccountDeletionHtml) app.get('/account-deletion', async (request, reply) => reply.header('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self' https:; form-action 'none'; frame-ancestors 'none'; base-uri 'none'").header('x-content-type-options', 'nosniff').type('text/html; charset=utf-8').send(publicAccountDeletionHtml));
  app.get('/v1/me', async (request) => { const user = await userResolver.resolve(request.principal); return { user: { id: user.id, status: user.status }, requestId: request.id }; });
  if (accountDeletionService) {
    if (typeof accountDeletionService.deleteAccount !== 'function') throw new TypeError('INVALID_ACCOUNT_DELETION_SERVICE');
    app.delete('/v1/me', async (request) => ({ deletion: await accountDeletionService.deleteAccount({ principal: request.principal, confirmation: request.body && request.body.confirmation }), requestId: request.id }));
  }
  app.get('/v1/me/entitlements', async (request) => {
    if (typeof secureReadingService.getReadingEntitlementStatus !== 'function') throw new TypeError('INVALID_SECURE_READING_SERVICE');
    return { entitlements: await secureReadingService.getReadingEntitlementStatus({ principal: request.principal, birthProfileId: id(request.query && request.query.birthProfileId, 'BIRTH_PROFILE_ID') }), requestId: request.id };
  });
  if (notificationSelfService) {
    const publicDevice = (device) => ({ id: device.id, deviceId: device.deviceId, platform: device.platform, pushProvider: device.pushProvider, notificationsEnabled: device.notificationsEnabled, revokedAt: device.revokedAt });
    app.post('/v1/me/devices', async (request) => ({ device: publicDevice(await notificationSelfService.register({ principal: request.principal, body: request.body || {} })), requestId: request.id }));
    app.post('/v1/me/devices/revoke', async (request) => ({ device: publicDevice(await notificationSelfService.revoke({ principal: request.principal, deviceId: id((request.body || {}).deviceId, 'DEVICE_ID') })), requestId: request.id }));
    app.get('/v1/me/notification-preferences', async (request) => ({ preferences: await notificationSelfService.preferences({ principal: request.principal }), requestId: request.id }));
    app.patch('/v1/me/notification-preferences', async (request) => ({ preferences: await notificationSelfService.preferences({ principal: request.principal, patch: request.body || {} }), requestId: request.id }));
    app.post('/v1/me/notification-activity', async (request) => { await notificationSelfService.activity({ principal: request.principal, kind: 'active' }); return { requestId: request.id }; });
    app.post('/v1/readings/:id/viewed', async (request) => { await notificationSelfService.activity({ principal: request.principal, kind: 'reading', resourceId: id(request.params.id, 'READING_ID') }); return { requestId: request.id }; });
    app.post('/v1/birth-profiles/:id/career-paywall-viewed', async (request) => { await notificationSelfService.activity({ principal: request.principal, kind: 'paywall', resourceId: id(request.params.id, 'BIRTH_PROFILE_ID') }); return { requestId: request.id }; });
  }
  if (tarotService) {
    for (const method of ['create','select','get','list','retry','entitlement']) if (typeof tarotService[method] !== 'function') throw new TypeError('INVALID_TAROT_SERVICE');
    const idempotencyKey = (request) => id(request.headers['idempotency-key'], 'IDEMPOTENCY_KEY');
    app.post('/v1/tarot/readings', async (request, reply) => { const result = await tarotService.create({ principal: request.principal, body: request.body || {}, idempotencyKey: idempotencyKey(request) }); if (result.state === 'READING_READY' && !result.idempotentReplay) reply.code(201); return { ...result, requestId: request.id }; });
    app.post('/v1/tarot/readings/:readingId/select-card', async (request) => ({ ...await tarotService.select({ principal: request.principal, readingId: id(request.params.readingId, 'TAROT_READING_ID'), body: request.body || {}, idempotencyKey: idempotencyKey(request) }), requestId: request.id }));
    app.post('/v1/tarot/readings/:readingId/retry-interpretation', async (request) => ({ ...await tarotService.retry({ principal: request.principal, readingId: id(request.params.readingId, 'TAROT_READING_ID') }), requestId: request.id }));
    app.get('/v1/tarot/readings', async (request) => ({ ...await tarotService.list({ principal: request.principal, limit: request.query && request.query.limit ? Number(request.query.limit) : 20, cursor: request.query && request.query.cursor || null }), requestId: request.id }));
    app.get('/v1/tarot/readings/:readingId', async (request) => ({ ...await tarotService.get({ principal: request.principal, readingId: id(request.params.readingId, 'TAROT_READING_ID') }), requestId: request.id }));
    app.get('/v1/tarot/entitlement', async (request) => ({ entitlement: await tarotService.entitlement({ principal: request.principal }), requestId: request.id }));
  }
  if (purchaseService) {
    app.post('/v1/purchases/verify', async (request) => ({ ...await purchaseService.verify({ principal: request.principal, body: request.body || {} }), requestId: request.id }));
    app.post('/v1/purchases/restore', async (request) => ({ ...await purchaseService.restore({ principal: request.principal, body: request.body || {} }), requestId: request.id }));
    app.get('/v1/me/purchases', async (request) => ({ purchases: await purchaseService.list({ principal: request.principal }), requestId: request.id }));
  }
  if (razorpayPaymentService) {
    app.post('/v1/payments/razorpay/orders', async (request, reply) => { const body = request.body || {}; const order = await razorpayPaymentService.createOrder({ principal: request.principal, logicalSku: body.logicalSku, birthProfileId: body.birthProfileId || null }); reply.code(201); return { order, requestId: request.id }; });
    app.post('/v1/payments/razorpay/verify', async (request) => { const body = request.body || {}; return { ...await razorpayPaymentService.verifyAndFinalize({ principal: request.principal, orderId: body.razorpayOrderId, paymentId: body.razorpayPaymentId, signature: body.razorpaySignature }), requestId: request.id }; });
    app.get('/v1/payments/razorpay/orders/:id', async (request) => ({ order: await razorpayPaymentService.getOrderStatus({ principal: request.principal, orderId: id(request.params.id, 'RAZORPAY_ORDER_ID') }), requestId: request.id }));
    app.get('/v1/payments/razorpay/unresolved-order', async (request) => ({ order: await razorpayPaymentService.getLatestUnresolvedForProfile({ principal: request.principal, birthProfileId: id(request.query && request.query.birthProfileId, 'BIRTH_PROFILE_ID'), logicalSku: request.query && request.query.logicalSku }), requestId: request.id }));
    app.post('/v1/payments/razorpay/webhook', async (request) => razorpayPaymentService.handleWebhook({ rawBody: request.body, signature: request.headers['x-razorpay-signature'] }));
  }
  if (appleNotificationService) {
    if (typeof appleNotificationService.handle !== 'function') throw new TypeError('INVALID_APPLE_NOTIFICATION_SERVICE');
    app.post('/v1/webhooks/apple', async (request) => appleNotificationService.handle({ signedPayload: request.body && request.body.signedPayload }));
  }
  if (googleRtdnService) {
    if (typeof googleRtdnService.handle !== 'function') throw new TypeError('INVALID_GOOGLE_RTND_SERVICE');
    app.post('/v1/webhooks/google', async (request) => googleRtdnService.handle({ request, envelope: request.body }));
  }
  if (placeResolutionService) {
    if (typeof placeResolutionService.search !== 'function' || typeof placeResolutionService.resolveBirthTime !== 'function') throw new TypeError('INVALID_PLACE_RESOLUTION_SERVICE');
    app.get('/v1/places/search', async (request) => ({ results: await placeResolutionService.search({ query: request.query && request.query.q }), requestId: request.id }));
    app.post('/v1/places/resolve-birth-time', async (request) => { const body = request.body || {}; const place = body.place || {}; return { birthData: await placeResolutionService.resolveBirthTime({ placeId: place.id, localDate: body.localDate, localTime: body.localTime }), requestId: request.id }; });
  }
  app.post('/v1/birth-profiles', async (request, reply) => { const body = request.body || {}; if (!body.birthData || typeof body !== 'object') { const e = new Error(); e.code = 'INVALID_BIRTH_PROFILE_INPUT'; throw e; } const created = await birthProfileService.create({ principal: request.principal, birthData: body.birthData, displayLabel: body.displayLabel == null ? null : String(body.displayLabel) }); reply.code(201); return { birthProfile: dtoProfile(created), requestId: request.id }; });
  app.get('/v1/birth-profiles', async (request) => ({ birthProfiles: (await birthProfileService.list({ principal: request.principal, requestId: request.id, diagnosticLog: (entry) => request.log.info(entry) })).map(dtoProfile), requestId: request.id }));
  if (lifeEventService) {
    for (const method of ['create', 'list', 'update', 'remove']) if (typeof lifeEventService[method] !== 'function') throw new TypeError('INVALID_LIFE_EVENT_SERVICE');
    const filters = (request) => ({ categories: request.query && request.query.category ? String(request.query.category).split(',') : null, eventTypes: request.query && request.query.eventType ? String(request.query.eventType).split(',') : null });
    const lifeEventDiagnostic = (request, birthProfileId) => (entry) => request.log.info({ ...entry, birthProfileId });
    app.post('/v1/birth-profiles/:id/life-events', async (request, reply) => {
      const birthProfileId = id(request.params.id, 'BIRTH_PROFILE_ID');
      const diagnosticLog = lifeEventDiagnostic(request, birthProfileId);
      diagnosticLog({ event: 'LIFE_EVENT_BACKEND_ROUTE', stage: 'ROUTE', state: 'REACHED', routeReached: true });
      try {
        const lifeEvent = await lifeEventService.create({ principal: request.principal, birthProfileId, body: request.body || {}, diagnosticLog });
        diagnosticLog({ event: 'LIFE_EVENT_RESPONSE', stage: 'RESPONSE', state: 'CREATED' });
        reply.code(201);
        return { lifeEvent, requestId: request.id };
      } catch (error) {
        diagnosticLog({ event: 'LIFE_EVENT_RESPONSE', stage: 'RESPONSE', state: 'FAILED', safeErrorCode: error && typeof error.code === 'string' ? error.code : 'UNKNOWN_ERROR' });
        throw error;
      }
    });
    app.get('/v1/birth-profiles/:id/life-events', async (request) => {
      const birthProfileId = id(request.params.id, 'BIRTH_PROFILE_ID');
      const diagnosticLog = lifeEventDiagnostic(request, birthProfileId);
      diagnosticLog({ event: 'LIFE_EVENT_BACKEND_ROUTE', stage: 'ROUTE', state: 'REACHED', routeReached: true });
      try {
        const lifeEvents = await lifeEventService.list({ principal: request.principal, birthProfileId, ...filters(request), diagnosticLog });
        diagnosticLog({ event: 'LIFE_EVENT_RESPONSE', stage: 'RESPONSE', state: 'LISTED' });
        return { lifeEvents, requestId: request.id };
      } catch (error) {
        diagnosticLog({ event: 'LIFE_EVENT_RESPONSE', stage: 'RESPONSE', state: 'FAILED', safeErrorCode: error && typeof error.code === 'string' ? error.code : 'UNKNOWN_ERROR' });
        throw error;
      }
    });
    app.patch('/v1/birth-profiles/:id/life-events/:eventId', async (request) => ({ lifeEvent: await lifeEventService.update({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), eventId: id(request.params.eventId, 'LIFE_EVENT_ID'), body: request.body || {} }), requestId: request.id }));
    app.delete('/v1/birth-profiles/:id/life-events/:eventId', async (request) => ({ lifeEvent: await lifeEventService.remove({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), eventId: id(request.params.eventId, 'LIFE_EVENT_ID') }), requestId: request.id }));
  }
  if (careerEventService) {
    for (const method of ['create', 'list', 'update', 'remove']) if (typeof careerEventService[method] !== 'function') throw new TypeError('INVALID_CAREER_EVENT_SERVICE');
    app.post('/v1/birth-profiles/:id/career-events', async (request, reply) => { const careerEvent = await careerEventService.create({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), body: request.body || {} }); reply.code(201); return { careerEvent, requestId: request.id }; });
    app.get('/v1/birth-profiles/:id/career-events', async (request) => ({ careerEvents: await careerEventService.list({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID') }), requestId: request.id }));
    app.patch('/v1/birth-profiles/:id/career-events/:eventId', async (request) => ({ careerEvent: await careerEventService.update({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), eventId: id(request.params.eventId, 'CAREER_EVENT_ID'), body: request.body || {} }), requestId: request.id }));
    app.delete('/v1/birth-profiles/:id/career-events/:eventId', async (request) => ({ careerEvent: await careerEventService.remove({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), eventId: id(request.params.eventId, 'CAREER_EVENT_ID') }), requestId: request.id }));
    if (careerEventAstrologyService) app.get('/v1/birth-profiles/:id/career-events/:eventId/astrology', async (request) => ({ careerEvent: await careerEventService.get({ principal:request.principal,birthProfileId:id(request.params.id,'BIRTH_PROFILE_ID'),eventId:id(request.params.eventId,'CAREER_EVENT_ID') }), astrologySnapshot: await careerEventAstrologyService.get({ principal:request.principal,birthProfileId:id(request.params.id,'BIRTH_PROFILE_ID'),eventId:id(request.params.eventId,'CAREER_EVENT_ID') }), requestId:request.id }));
  }
  if (careerChatOrchestrator) {
    if (typeof careerChatOrchestrator.respond !== 'function') throw new TypeError('INVALID_CAREER_CHAT_ORCHESTRATOR');
    app.post('/v1/birth-profiles/:id/career-chat/messages', async (request) => ({ careerChat: await careerChatOrchestrator.respond({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), ...(request.body || {}) }), requestId: request.id }));
  }
  if (taraConversationService) {
    for (const method of ['create', 'list', 'get', 'message']) if (typeof taraConversationService[method] !== 'function') throw new TypeError('INVALID_TARA_CONVERSATION_SERVICE');
    app.post('/v1/birth-profiles/:id/tara/conversations', async (request, reply) => { const conversation = await taraConversationService.create({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), title: request.body && request.body.title }); reply.code(201); return { conversation, requestId: request.id }; });
    app.get('/v1/birth-profiles/:id/tara/conversations', async (request) => ({ conversations: await taraConversationService.list({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID') }), requestId: request.id }));
    app.get('/v1/birth-profiles/:id/tara/conversations/:conversationId', async (request) => ({ ...await taraConversationService.get({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), conversationId: id(request.params.conversationId, 'TARA_CONVERSATION_ID') }), requestId: request.id }));
    app.post('/v1/birth-profiles/:id/tara/conversations/:conversationId/messages', async (request, reply) => {
      const birthProfileId = id(request.params.id, 'BIRTH_PROFILE_ID');
      const deploymentIdentity = {
        deploymentId: process.env.RAILWAY_DEPLOYMENT_ID || null,
        deploymentCommit: process.env.RAILWAY_GIT_COMMIT_SHA || process.env.GIT_COMMIT_SHA || null,
        environmentName: process.env.RAILWAY_ENVIRONMENT_NAME || process.env.NODE_ENV || null,
        serviceName: process.env.RAILWAY_SERVICE_NAME || null,
      };
      const diagnosticLog = (entry) => request.log.info({ ...entry, ...(entry && /^tara_/.test(entry.event) ? deploymentIdentity : {}) });
      reply.header('X-Tara-Request-Id', request.id);
      const result = await taraConversationService.message({ principal: request.principal, birthProfileId, conversationId: id(request.params.conversationId, 'TARA_CONVERSATION_ID'), body: request.body || {}, diagnosticLog, requestId: request.id });
      request.log.info({ event: 'TARA_BACKEND_RESPONSE', state: result.tara && ((result.tara.career && result.tara.career.state) || (result.tara.property && result.tara.property.state) || (result.tara.vehicle && result.tara.vehicle.state)) || null, actionType: result.assistantMessage.action && result.assistantMessage.action.type || null, messageId: result.assistantMessage.messageId, requestId: request.id });
      reply.code(201);
      return { ...result, requestId: request.id };
    });
  }
  if (careerAnswerService) {
    if (typeof careerAnswerService.answer !== 'function') throw new TypeError('INVALID_CAREER_ANSWER_SERVICE');
    app.post('/v1/birth-profiles/:id/career-answers', async (request, reply) => {
      const timing = careerAnswerTiming(request, reply);
      try {
        return {
          careerAnswer: await careerAnswerService.answer({
            principal: request.principal,
            birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'),
            body: request.body || {},
            timing: timing.record,
          }),
          requestId: request.id,
        };
      } catch (error) {
        timing.failed();
        throw error;
      }
    });
  }
  if (careerDecisionService) {
    if (typeof careerDecisionService.decide !== 'function' || typeof careerDecisionService.list !== 'function' || typeof careerDecisionService.get !== 'function') throw new TypeError('INVALID_CAREER_DECISION_SERVICE');
    app.post('/v1/birth-profiles/:id/career-decisions', async (request, reply) => {
      const careerDecision = await careerDecisionService.decide({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), body: request.body || {} });
      reply.code(201);
      return { careerDecision, requestId: request.id };
    });
    app.get('/v1/birth-profiles/:id/career-decisions', async (request) => ({
      careerDecisions: await careerDecisionService.list({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID') }),
      requestId: request.id,
    }));
    app.get('/v1/birth-profiles/:id/career-decisions/:decisionId', async (request) => ({
      careerDecision: await careerDecisionService.get({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), decisionId: id(request.params.decisionId, 'CAREER_DECISION_ID') }),
      requestId: request.id,
    }));
  }
  if (propertyAnswerService) {
    if (typeof propertyAnswerService.answer !== 'function') throw new TypeError('INVALID_PROPERTY_ANSWER_SERVICE');
    app.post('/v1/birth-profiles/:id/property-answers', async (request) => ({
      propertyAnswer: publicDomainAnswer(await propertyAnswerService.answer({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), intent: request.body && request.body.intent, diagnosticLog: (entry) => request.log.info(entry), includeInternalCalibration: true }), 'PROPERTY'),
      requestId: request.id,
    }));
  }
  if (vehicleAnswerService) {
    if (typeof vehicleAnswerService.answer !== 'function') throw new TypeError('INVALID_VEHICLE_ANSWER_SERVICE');
    app.post('/v1/birth-profiles/:id/vehicle-answers', async (request) => ({
      vehicleAnswer: publicDomainAnswer(await vehicleAnswerService.answer({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), intent: request.body && request.body.intent, diagnosticLog: (entry) => request.log.info(entry), includeInternalCalibration: true }), 'VEHICLE'),
      requestId: request.id,
    }));
  }
  if (wealthAnswerService) {
    if (typeof wealthAnswerService.answer !== 'function') throw new TypeError('INVALID_WEALTH_ANSWER_SERVICE');
    app.post('/v1/birth-profiles/:id/wealth-answers', async (request) => ({
      wealthAnswer: await wealthAnswerService.answer({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), intent: request.body && request.body.intent }),
      requestId: request.id,
    }));
  }
  if (relationshipAnswerService) {
    if (typeof relationshipAnswerService.answer !== 'function') throw new TypeError('INVALID_RELATIONSHIP_ANSWER_SERVICE');
    app.post('/v1/birth-profiles/:id/relationship-answers', async (request) => ({
      relationshipAnswer: publicDomainAnswer(await relationshipAnswerService.answer({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), intent: request.body && request.body.intent, includeInternalCalibration: true }), 'RELATIONSHIP'),
      requestId: request.id,
    }));
  }
  if (familyExpansionAnswerService) {
    if (typeof familyExpansionAnswerService.answer !== 'function') throw new TypeError('INVALID_FAMILY_EXPANSION_ANSWER_SERVICE');
    app.post('/v1/birth-profiles/:id/family-expansion-answers', async (request) => ({
      familyExpansionAnswer: publicDomainAnswer(await familyExpansionAnswerService.answer({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), intent: request.body && request.body.intent, includeInternalCalibration: true }), 'FAMILY_EXPANSION'),
      requestId: request.id,
    }));
  }
  if (favourableTimeService) {
    if (typeof favourableTimeService.get !== 'function') throw new TypeError('INVALID_FAVOURABLE_TIME_SERVICE');
    app.get('/v1/birth-profiles/:id/favourable-time', async (request) => ({ favourableTime: await favourableTimeService.get({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID') }), requestId: request.id }));
  }
  if (natalSummaryService) {
    if (typeof natalSummaryService.get !== 'function') throw new TypeError('INVALID_NATAL_SUMMARY_SERVICE');
    app.get('/v1/birth-profiles/:id/natal-summary', async (request) => ({ natalSummary: await natalSummaryService.get({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID') }), requestId: request.id }));
  }
  if (divisionalChartService) {
    if (typeof divisionalChartService.get !== 'function') throw new TypeError('INVALID_DIVISIONAL_CHART_SERVICE');
    for (const chartType of ['d9', 'd10']) {
      app.get(`/v1/birth-profiles/:id/divisional-charts/${chartType}`, async (request) => ({
        divisionalChart: await divisionalChartService.get({
          principal: request.principal,
          birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'),
          chartType,
        }),
        requestId: request.id,
      }));
    }
  }
  if (vimshottariService) {
    if (typeof vimshottariService.current !== 'function' || typeof vimshottariService.timeline !== 'function') throw new TypeError('INVALID_VIMSHOTTARI_SERVICE');
    app.get('/v1/birth-profiles/:id/vimshottari', async (request) => ({ vimshottari: await vimshottariService.current({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), at: request.query.at }), requestId: request.id }));
    app.get('/v1/birth-profiles/:id/vimshottari/timeline', async (request) => {
      const scoped = request.query.mahadashaStart !== undefined || request.query.antardashaStart !== undefined;
      const timeline = scoped
        ? await vimshottariService.parentTimeline({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), level: request.query.level, mahadashaStart: request.query.mahadashaStart, antardashaStart: request.query.antardashaStart })
        : await vimshottariService.timeline({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), from: request.query.from, to: request.query.to, level: request.query.level, root: request.query.root === 'true' });
      return { vimshottariTimeline: timeline, requestId: request.id };
    });
    if (typeof vimshottariService.periodInsight === 'function') {
      app.get('/v1/birth-profiles/:id/vimshottari/period-insight', async (request) => ({ periodInsight: await vimshottariService.periodInsight({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'), pratyantarStart: request.query.pratyantarStart }), requestId: request.id }));
    }
  }
  if (transitSnapshotService) {
    if (typeof transitSnapshotService.get !== 'function') throw new TypeError('INVALID_TRANSIT_SNAPSHOT_SERVICE');
    app.get('/v1/birth-profiles/:id/transits', async (request) => ({
      transitSnapshot: await transitSnapshotService.get({
        principal: request.principal,
        birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID'),
        at: request.query.at,
      }),
      requestId: request.id,
    }));
  }
  if (ashtakavargaService) { if (typeof ashtakavargaService.get !== 'function') throw new TypeError('INVALID_ASHTAKAVARGA_SERVICE'); app.get('/v1/birth-profiles/:id/ashtakavarga', async (request) => ({ ashtakavarga: await ashtakavargaService.get({ principal:request.principal,birthProfileId:id(request.params.id,'BIRTH_PROFILE_ID') }), requestId:request.id })); }
  app.get('/v1/birth-profiles/:id', async (request) => ({ birthProfile: dtoProfile(await birthProfileService.get({ principal: request.principal, birthProfileId: id(request.params.id, 'BIRTH_PROFILE_ID') })), requestId: request.id }));
  app.post('/v1/readings', async (request, reply) => { const body = request.body || {}; const key = request.headers['idempotency-key']; if (typeof key !== 'string' || !/^[A-Za-z0-9._:-]{1,128}$/.test(key)) { const e = new Error(); e.code = 'INVALID_IDEMPOTENCY_KEY'; throw e; } const diagnosticLog = (entry) => request.log.info({ ...entry, requestId: request.id }, careerReadingDiagnosticMessage(entry)); request.log.info({ event: 'CAREER_READING_REQUEST', requestId: request.id, domain: body.domain }); try { const reading = await secureReadingService.generateSecureReading({ principal: request.principal, birthProfileId: id(body.birthProfileId, 'BIRTH_PROFILE_ID'), domain: careerReadingDomain(body.domain), idempotencyKey: key, diagnosticLog }); request.log.info({ event: 'CAREER_READING_RESPONSE', requestId: request.id, state: 'CREATED' }); reply.code(201); return { reading: dtoReading(reading), requestId: request.id }; } catch (error) { request.log.info({ event: 'CAREER_READING_RESPONSE', requestId: request.id, state: 'FAILED', safeErrorCode: typeof error.code === 'string' ? error.code : 'UNKNOWN_ERROR', errorClass: typeof error.name === 'string' ? error.name : 'Error' }); throw error; } });
  app.get('/v1/readings', async (request) => ({ readings: (await secureReadingService.listSecureReadings({ principal: request.principal, birthProfileId: request.query.birthProfileId })).map(dtoReadingSummary), requestId: request.id }));
  app.get('/v1/readings/:id', async (request) => {
    if (typeof secureReadingService.getSecureReadingDetail !== 'function') throw new TypeError('INVALID_SECURE_READING_SERVICE');
    return { reading: dtoReadingDetail(await secureReadingService.getSecureReadingDetail({ principal: request.principal, readingId: id(request.params.id, 'READING_ID') })), requestId: request.id };
  });
  app.post('/v1/readings/:id/replay', async (request) => ({ replay: await secureReadingService.replaySecureReading({ principal: request.principal, readingId: id(request.params.id, 'READING_ID'), astronomicalRuntime: request.server.apiRuntime }), requestId: request.id }));
  if (entitlementService && typeof entitlementService.list === 'function') app.get('/v1/entitlements', async (request) => ({ entitlements: await entitlementService.list({ principal: request.principal }), requestId: request.id }));
  app.decorate('apiRuntime', null); return app;
}
module.exports = { createApi, createApiComposition: require('./create-api-composition').createApiComposition, careerReadingDiagnosticMessage };
