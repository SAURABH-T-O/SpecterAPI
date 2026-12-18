const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('node:crypto');

const prisma = require('./config/database');
const env = require('./config/env');
const { requireAuth, requireProject, requireApiKey } = require('./middleware/auth');
const { ok, fail } = require('./utils/response');
const { createKey, hashKey } = require('./utils/keys');

const app = express();

app.use(helmet());
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));
app.use(express.json({ limit: '256kb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }));
app.use('/api/monitoring', rateLimit({ windowMs: 60 * 1000, limit: 120 }));

app.get('/health', (q, s) => ok(s, { status: 'ok' }));

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const register = z.object({
  email: z.string().email().max(320),
  password: z.string().min(10).max(128),
});

const projectInput = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).optional(),
  framework: z.literal('express').default('express'),
  environment: z.enum(['development', 'staging', 'production']).default('development'),
});

app.post(
  '/api/auth/register',
  wrap(async (req, res) => {
    const b = register.parse(req.body);
    const passwordHash = await bcrypt.hash(b.password, env.BCRYPT_SALT_ROUNDS);
    const user = await prisma.user.create({
      data: { email: b.email.toLowerCase(), passwordHash },
    });
    ok(
      res,
      {
        user: { id: user.id, email: user.email },
        token: jwt.sign({ sub: user.id }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN }),
      },
      201
    );
  })
);

app.post(
  '/api/auth/login',
  wrap(async (req, res) => {
    const b = register.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: b.email.toLowerCase() } });
    if (!user || !(await bcrypt.compare(b.password, user.passwordHash))) {
      return fail(res, 401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
    }
    ok(res, {
      user: { id: user.id, email: user.email },
      token: jwt.sign({ sub: user.id }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN }),
    });
  })
);

app.post('/api/auth/logout', requireAuth, (q, s) => ok(s, { loggedOut: true }));
app.get('/api/auth/me', requireAuth, (q, s) => ok(s, { user: q.user }));

app.put(
  '/api/auth/change-password',
  requireAuth,
  wrap(async (q, s) => {
    const b = z
      .object({
        currentPassword: z.string(),
        newPassword: z.string().min(10).max(128),
      })
      .parse(q.body);
    const u = await prisma.user.findUnique({ where: { id: q.user.id } });
    if (!(await bcrypt.compare(b.currentPassword, u.passwordHash))) {
      return fail(s, 400, 'INVALID_PASSWORD', 'Current password is incorrect');
    }
    await prisma.user.update({
      where: { id: u.id },
      data: { passwordHash: await bcrypt.hash(b.newPassword, env.BCRYPT_SALT_ROUNDS) },
    });
    ok(s, { changed: true });
  })
);

const projects = express.Router();
projects.use(requireAuth);

projects.get(
  '/',
  wrap(async (q, s) => {
    const rows = await prisma.project.findMany({
      where: { ownerId: q.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { endpoints: true, keys: true } },
        settings: true,
      },
    });
    return ok(s, { projects: rows });
  })
);

projects.post(
  '/',
  wrap(async (q, s) => {
    const b = projectInput.parse(q.body);
    const key = createKey();
    const project = await prisma.project.create({
      data: {
        ...b,
        ownerId: q.user.id,
        settings: { create: {} },
        keys: { create: { keyHash: key.hash, prefix: key.prefix } },
      },
    });
    return ok(s, { project, apiKey: key.secret }, 201);
  })
);

projects.get(
  '/:projectId',
  requireProject,
  wrap(async (q, s) => {
    const project = await prisma.project.findUnique({
      where: { id: q.project.id },
      include: {
        settings: true,
        _count: { select: { endpoints: true } },
      },
    });
    return ok(s, { project });
  })
);

projects.put(
  '/:projectId',
  requireProject,
  wrap(async (q, s) => {
    const b = projectInput.partial().parse(q.body);
    const project = await prisma.project.update({
      where: { id: q.project.id },
      data: b,
    });
    return ok(s, { project });
  })
);

projects.delete(
  '/:projectId',
  requireProject,
  wrap(async (q, s) => {
    await prisma.project.delete({ where: { id: q.project.id } });
    return ok(s, { deleted: true });
  })
);

projects.get(
  '/:projectId/keys',
  requireProject,
  wrap(async (q, s) =>
    ok(s, {
      keys: await prisma.apiKey.findMany({
        where: { projectId: q.project.id },
        select: {
          id: true,
          prefix: true,
          name: true,
          createdAt: true,
          lastUsedAt: true,
          revokedAt: true,
        },
      }),
    })
  )
);

projects.post(
  '/:projectId/keys',
  requireProject,
  wrap(async (q, s) => {
    const k = createKey();
    await prisma.apiKey.create({
      data: {
        projectId: q.project.id,
        keyHash: k.hash,
        prefix: k.prefix,
        name: z.object({ name: z.string().max(80) }).parse(q.body).name,
      },
    });
    ok(s, { apiKey: k.secret }, 201);
  })
);

projects.delete(
  '/:projectId/keys/:keyId',
  requireProject,
  wrap(async (q, s) => {
    await prisma.apiKey.updateMany({
      where: { id: q.params.keyId, projectId: q.project.id },
      data: { revokedAt: new Date() },
    });
    ok(s, { revoked: true });
  })
);

projects.post(
  '/:projectId/keys/:keyId/regenerate',
  requireProject,
  wrap(async (q, s) => {
    const k = createKey();
    const result = await prisma.apiKey.updateMany({
      where: { id: q.params.keyId, projectId: q.project.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (!result.count) {
      return fail(s, 404, 'KEY_NOT_FOUND', 'Active key not found');
    }
    await prisma.apiKey.create({
      data: { projectId: q.project.id, keyHash: k.hash, prefix: k.prefix },
    });
    ok(s, { apiKey: k.secret }, 201);
  })
);

app.use('/api/projects', projects);

const monitored = express.Router({ mergeParams: true });
monitored.use(requireAuth, requireProject);

monitored.get(
  '/endpoints',
  wrap(async (q, s) => {
    const page = Math.max(1, Number(q.query.page) || 1);
    const limit = Math.min(100, Number(q.query.limit) || 50);
    const where = {
      projectId: q.project.id,
      ...(q.query.search
        ? { path: { contains: String(q.query.search), mode: 'insensitive' } }
        : {}),
      ...(q.query.method ? { method: String(q.query.method).toUpperCase() } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.endpoint.findMany({
        where,
        orderBy: { lastSeenAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.endpoint.count({ where }),
    ]);
    ok(s, {
      items: items.map((item) => ({ ...item, totalRequests: Number(item.totalRequests) })),
      total,
      page,
      limit,
    });
  })
);

monitored.get(
  '/endpoints/:endpointId',
  wrap(async (q, s) => {
    const endpoint = await prisma.endpoint.findFirst({
      where: { id: q.params.endpointId, projectId: q.project.id },
      include: { parameters: true },
    });
    endpoint ? ok(s, { endpoint }) : fail(s, 404, 'NOT_FOUND', 'Endpoint not found');
  })
);

monitored.get(
  '/endpoints/:endpointId/history',
  wrap(async (q, s) =>
    ok(s, {
      history: await prisma.requestStat.findMany({
        where: {
          endpointId: q.params.endpointId,
          endpoint: { projectId: q.project.id },
        },
        orderBy: { bucket: 'asc' },
      }),
    })
  )
);

monitored.get(
  '/analytics/overview',
  wrap(async (q, s) => {
    const [
      totalEndpoints,
      activeEndpoints,
      potentialZombies,
      potentialGhosts,
      reqAgg,
      projectCount,
    ] = await Promise.all([
      prisma.endpoint.count({ where: { projectId: q.project.id } }),
      prisma.endpoint.count({ where: { projectId: q.project.id, status: 'active' } }),
      prisma.detectionResult.count({
        where: { projectId: q.project.id, kind: 'zombie', status: 'potential_zombie' },
      }),
      prisma.detectionResult.count({
        where: { projectId: q.project.id, kind: 'ghost', status: 'potential_ghost' },
      }),
      prisma.requestStat.aggregate({
        where: { endpoint: { projectId: q.project.id } },
        _sum: { requestCount: true },
      }),
      prisma.project.count({ where: { ownerId: q.user.id } }),
    ]);
    ok(s, {
      projects: projectCount,
      totalEndpoints,
      activeEndpoints,
      potentialZombies,
      potentialGhosts,
      totalRequests: reqAgg._sum.requestCount || 0,
      lastActivityAt: q.project.lastActivityAt,
    });
  })
);

monitored.get(
  '/detections',
  wrap(async (q, s) =>
    ok(s, {
      detections: await prisma.detectionResult.findMany({
        where: { projectId: q.project.id },
        orderBy: { calculatedAt: 'desc' },
        take: 100,
        include: { endpoint: true, parameter: true },
      }),
    })
  )
);

monitored.get(
  '/detections/zombies',
  wrap(async (q, s) =>
    ok(s, {
      detections: await prisma.detectionResult.findMany({
        where: { projectId: q.project.id, kind: 'zombie' },
        orderBy: { calculatedAt: 'desc' },
        take: 100,
        include: { endpoint: true },
      }),
    })
  )
);

monitored.get(
  '/detections/ghosts',
  wrap(async (q, s) =>
    ok(s, {
      detections: await prisma.detectionResult.findMany({
        where: { projectId: q.project.id, kind: 'ghost' },
        orderBy: { calculatedAt: 'desc' },
        take: 100,
        include: { parameter: true, endpoint: true },
      }),
    })
  )
);

monitored.get(
  '/settings',
  wrap(async (q, s) =>
    ok(s, {
      settings: await prisma.projectSettings.findUnique({
        where: { projectId: q.project.id },
      }),
    })
  )
);

monitored.put(
  '/settings',
  wrap(async (q, s) => {
    const b = z
      .object({
        zombieInactivityDays: z.number().int().min(1).max(3650).optional(),
        ghostInactivityDays: z.number().int().min(1).max(3650).optional(),
        minimumMonitoringDays: z.number().int().min(1).max(3650).optional(),
        monitoringEnabled: z.boolean().optional(),
        excludedRoutes: z.array(z.string().max(500)).max(100).optional(),
        excludedParameterNames: z.array(z.string().max(160)).max(100).optional(),
        excludedHeaders: z.array(z.string().max(100)).max(100).optional(),
        retentionDays: z.number().int().min(1).max(3650).optional(),
        detectionFrequencyHours: z.number().int().min(1).max(720).optional(),
      })
      .strict()
      .parse(q.body);

    ok(s, {
      settings: await prisma.projectSettings.update({
        where: { projectId: q.project.id },
        data: b,
      }),
    });
  })
);

projects.use('/:projectId', monitored);

const ingestSchema = z
  .object({
    batchId: z.string().uuid(),
    events: z
      .array(
        z
          .object({
            method: z.string().regex(/^[A-Z]{3,10}$/),
            path: z.string().min(1).max(500),
            count: z.number().int().positive().max(100000),
            timestamp: z.string().datetime(),
            responseTimeMs: z.number().nonnegative().max(300000).optional(),
            statusCode: z.number().int().min(100).max(599).optional(),
            parameters: z
              .array(
                z
                  .object({
                    name: z.string().min(1).max(160),
                    location: z.enum(['query', 'body', 'route', 'header']),
                  })
                  .strict()
              )
              .max(100)
              .default([]),
          })
          .strict()
      )
      .max(1000),
  })
  .strict();

app.post(
  '/api/monitoring/endpoints/discovery',
  requireApiKey,
  wrap(async (q, s) => {
    const b = z
      .object({
        batchId: z.string().uuid().optional(),
        endpoints: z
          .array(
            z
              .object({
                method: z.string().regex(/^[A-Z]{3,10}$/),
                path: z.string().min(1).max(500),
              })
              .strict()
          )
          .max(1000),
      })
      .strict()
      .parse(q.body);

    const eligible = b.endpoints.filter(
      (e) => !q.project.settings?.excludedRoutes.includes(e.path)
    );
    if (eligible.length) {
      await prisma.endpoint.createMany({
        data: eligible.map((e) => ({ projectId: q.project.id, ...e })),
        skipDuplicates: true,
      });
    }
    ok(s, { discovered: eligible.length });
  })
);

app.post(
  '/api/monitoring/events',
  requireApiKey,
  wrap(async (q, s) => {
    const b = ingestSchema.parse(q.body);
    const settings = q.project.settings;
    if (!settings?.monitoringEnabled) {
      return fail(s, 403, 'MONITORING_DISABLED', 'Monitoring is disabled');
    }

    const accepted = await prisma.$transaction(async (tx) => {
      const inserted = await tx.ingestedBatch.createMany({
        data: { projectId: q.project.id, batchId: b.batchId },
        skipDuplicates: true,
      });
      if (!inserted.count) {
        return false;
      }

      for (const e of b.events) {
        if (settings.excludedRoutes.includes(e.path)) {
          continue;
        }

        const endpointKey = { projectId: q.project.id, method: e.method, path: e.path };
        await tx.endpoint.createMany({
          data: endpointKey,
          skipDuplicates: true,
        });

        const endpoint = await tx.endpoint.findUnique({
          where: { projectId_method_path: endpointKey },
        });
        await tx.$queryRaw`SELECT id FROM "Endpoint" WHERE id = ${endpoint.id}::uuid FOR UPDATE`;

        const time = new Date(e.timestamp);
        const bucket = new Date(time);
        bucket.setUTCHours(0, 0, 0, 0);

        const seen = await tx.requestStat.findUnique({
          where: { endpointId_bucket: { endpointId: endpoint.id, bucket } },
        });

        const priorCount = seen?.requestCount || 0;
        const count = priorCount + e.count;
        const responseMs = e.responseTimeMs ?? null;
        const code = String(e.statusCode || 0);
        const statusCodes = {
          ...(seen?.statusCodes || {}),
          [code]: ((seen?.statusCodes || {})[code] || 0) + e.count,
        };

        await tx.requestStat.upsert({
          where: { endpointId_bucket: { endpointId: endpoint.id, bucket } },
          create: {
            endpointId: endpoint.id,
            bucket,
            requestCount: e.count,
            avgResponseMs: responseMs,
            statusCodes: { [code]: e.count },
          },
          update: {
            requestCount: { increment: e.count },
            avgResponseMs:
              responseMs === null
                ? undefined
                : ((seen?.avgResponseMs || 0) * priorCount + responseMs * e.count) / count,
            statusCodes,
          },
        });

        await tx.endpoint.update({
          where: { id: endpoint.id },
          data: {
            totalRequests: { increment: e.count },
            lastSeenAt: time,
            status: 'active',
            avgResponseMs: responseMs ?? undefined,
          },
        });

        for (const p of e.parameters) {
          if (
            settings.excludedParameterNames.includes(p.name) ||
            (p.location === 'header' && settings.excludedHeaders.includes(p.name.toLowerCase()))
          ) {
            continue;
          }

          const param = await tx.parameter.upsert({
            where: {
              endpointId_name_location: {
                endpointId: endpoint.id,
                name: p.name,
                location: p.location,
              },
            },
            create: {
              endpointId: endpoint.id,
              name: p.name,
              location: p.location,
            },
            update: {},
          });

          await tx.parameter.update({
            where: { id: param.id },
            data: {
              totalObservations: { increment: e.count },
              lastObservedAt: time,
            },
          });

          await tx.parameterStat.upsert({
            where: { parameterId_bucket: { parameterId: param.id, bucket } },
            create: {
              parameterId: param.id,
              bucket,
              observations: e.count,
            },
            update: {
              observations: { increment: e.count },
            },
          });
        }
      }

      await tx.project.update({
        where: { id: q.project.id },
        data: { lastActivityAt: new Date(), connectionStatus: 'connected' },
      });

      return true;
    });

    ok(s, { accepted: accepted ? b.events.length : 0, duplicate: !accepted });
  })
);

app.use('/api', require('./routes/analytics.routes'));
app.use((req, res) => fail(res, 404, 'NOT_FOUND', 'Route not found'));
app.use(require('./middleware/errors').error);

module.exports = app;
