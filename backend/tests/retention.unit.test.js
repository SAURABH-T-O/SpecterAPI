jest.mock('../src/config/database', () => ({
  project: { findMany: jest.fn() },
  requestStat: { deleteMany: jest.fn() },
  parameterStat: { deleteMany: jest.fn() },
  ingestedBatch: { deleteMany: jest.fn() },
  $transaction: jest.fn(),
}));

const prisma = require('../src/config/database');
const { cleanup } = require('../src/services/retention');

test('retention deletes only buckets/receipts older than each project policy', async () => {
  prisma.project.findMany.mockResolvedValue([
    { id: 'p1', settings: { retentionDays: 10 } },
  ]);
  prisma.$transaction.mockImplementation(async (ops) => Promise.all(ops));
  prisma.requestStat.deleteMany.mockResolvedValue({ count: 2 });
  prisma.parameterStat.deleteMany.mockResolvedValue({ count: 1 });
  prisma.ingestedBatch.deleteMany.mockResolvedValue({ count: 4 });

  const now = new Date('2026-01-11T00:00:00Z');
  await expect(cleanup(now)).resolves.toEqual({
    requestStats: 2,
    parameterStats: 1,
    batches: 4,
    projects: 1,
  });
  expect(prisma.requestStat.deleteMany.mock.calls[0][0].where.bucket.lt.toISOString()).toBe(
    '2026-01-01T00:00:00.000Z'
  );
});
