// Medians from perf/run.py. Columns: name, kind (2 Pluma, 1 other Ligero, 0 other), overall req/s, startup ms.
// Keep in sync with the table in docs/reference/benchmarks.md.
export const RUNS = {
  dev: {
    label: '4-core development machine',
    rows: [
      ['Ligero (Pluma)', 2, 161628, 369],
      ['Javalin 6 (Jetty)', 0, 54891, 637],
      ['Ligero (Jetty)', 1, 41196, 593],
      ['Ligero (JDK)', 1, 36525, 478],
      ['Ligero (JDK, typed)', 1, 36097, 493],
      ['Spring Boot 4.2 (VT)', 0, 31734, 1901],
      ['Spring Boot 4.2', 0, 30512, 1842],
      ['Spring Boot 3.5', 0, 27988, 1892],
    ],
  },
  ci: {
    label: 'GitHub-hosted runner (29 Nov 2026)',
    rows: [
      ['Ligero (Pluma)', 2, 68504, 428],
      ['Javalin 6 (Jetty)', 0, 45610, 661],
      ['Ligero (Jetty)', 1, 35458, 663],
      ['Ligero (JDK, typed)', 1, 32261, 465],
      ['Ligero (JDK)', 1, 32097, 469],
      ['Spring Boot 3.4', 0, 21358, 1976],
    ],
  },
};

export const MODES = {
  startup: {
    label: 'Startup race',
    note: 'Process exec to first HTTP 200, shown 3× slower.',
    seconds: (row) => (row[3] * 3) / 1000,
    value: (row, p) => `${Math.round(row[3] * p)} ms`,
  },
  throughput: {
    label: 'Requests per second',
    note: 'Each ball is 5,000 requests. Six seconds at each measured overall rate, in real time.',
    seconds: () => 6,
    value: (row, p) =>
      `${Math.round(row[2]).toLocaleString('en-US')} req/s · ${Math.round(row[2] * 6 * p).toLocaleString('en-US')} served`,
  },
};

export const REQUESTS_PER_BALL = 5000;
