import test from 'node:test';
import assert from 'node:assert/strict';
import type { ProbeResult } from '../src/cache.ts';
import { formatResult, parseCliArgs } from '../src/cli.ts';

test('parses method, timeout, and json flag', () => {
  const parsed = parseCliArgs(['urls.txt', '--method', 'get', '--timeout', '2500', '--json']);
  assert.equal(parsed.kind, 'run');
  if (parsed.kind !== 'run') {
    return;
  }
  assert.equal(parsed.options.file, 'urls.txt');
  assert.equal(parsed.options.method, 'GET');
  assert.equal(parsed.options.timeoutMs, 2500);
  assert.equal(parsed.options.json, true);
});

test('returns help without requiring a file', () => {
  const parsed = parseCliArgs(['--help']);
  assert.equal(parsed.kind, 'help');
});

test('rejects unsupported methods and missing files', () => {
  assert.throws(() => parseCliArgs(['urls.txt', '--method', 'POST']), /HEAD or GET/);
  assert.throws(() => parseCliArgs([]), /missing URL list file/);
});

test('formats successful cache evidence', () => {
  const result: ProbeResult = {
    url: 'https://www.iana.org/',
    ok: true,
    status: 200,
    maxAge: 86400,
    etag: 'abc123',
  };
  assert.equal(
    formatResult(result),
    'OK https://www.iana.org/ status=200 max-age=86400 etag=abc123',
  );
});

test('formats failures with error text', () => {
  const result: ProbeResult = {
    url: 'ftp://cache.invalid/file',
    ok: false,
    error: 'unsupported URL',
  };
  const formatted = formatResult(result);
  assert.equal(formatted.startsWith('FAIL ftp://cache.invalid/file error='), true);
  assert.equal(formatted.includes('unsupported URL'), true);
});
