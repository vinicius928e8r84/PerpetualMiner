'use strict';

module.exports = {
  testDir: __dirname,
  testMatch: '*.spec.js',
  timeout: 360_000,
  workers: 1,
  retries: 0,
  reporter: 'list',
  outputDir: process.env.PM_EVIDENCE_DIR ? `${process.env.PM_EVIDENCE_DIR}/playwright` : undefined,
};
