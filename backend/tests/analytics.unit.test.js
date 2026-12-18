const { summarize, range } = require('../src/services/analytics');

describe('analytics calculations', () => {
  test('weights average response time and combines status codes', () => {
    expect(
      summarize([
        { requestCount: 10, avgResponseMs: 100, statusCodes: { '200': 8, '500': 2 } },
        { requestCount: 30, avgResponseMs: 200, statusCodes: { '200': 29, '503': 1 } },
      ])
    ).toMatchObject({
      requests: 40,
      averageResponseMs: 175,
      errorCount: 3,
      errorRate: 0.075,
      statusCodes: [
        { statusCode: 200, count: 37 },
        { statusCode: 500, count: 2 },
        { statusCode: 503, count: 1 },
      ],
    });
  });

  test('empty aggregates return safe zeros', () => {
    expect(summarize([])).toMatchObject({
      requests: 0,
      averageResponseMs: null,
      errorRate: 0,
      statusCodes: [],
    });
  });

  test('date range rejects invalid and reversed dates', () => {
    expect(() => range({ from: 'bad' })).toThrow('Invalid date range');
    expect(() => range({ from: '2025-02-02', to: '2025-02-01' })).toThrow('Invalid date range');
  });
});
