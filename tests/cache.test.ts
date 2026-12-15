import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isHttpUrl,
  parseCacheControl,
  readSeconds,
  readUrlList,
  summarizeHeaders,
} from '../src/cache.ts';

test('parses cache-control directives', () => {
  const directives = parseCacheControl('public, max-age=60, s-maxage=120, no-cache');
  assert.equal(directives.get('max-age'), '60');
  assert.equal(directives.get('s-maxage'), '120');
  assert.equal(directives.get('no-cache'), true);
});

test('reads non-negative integer seconds', () => {
  const directives = parseCacheControl('max-age=90, stale-while-revalidate=30');
  assert.equal(readSeconds(directives, 'max-age'), 90);
  assert.equal(readSeconds(directives, 'stale-while-revalidate'), 30);
  assert.equal(readSeconds(directives, 'missing'), undefined);
});

test('summarizes cache validators and age', () => {
  const headers = new Headers({
    'cache-control': 'public, max-age=300, s-maxage=600',
    etag: 'abc123',
    'last-modified': 'Wed, 21 Oct 2015 07:28:00 GMT',
    age: '12',
  });
  const info = summarizeHeaders(headers);
  assert.equal(info.cacheControl, 'public, max-age=300, s-maxage=600');
  assert.equal(info.maxAge, 300);
  assert.equal(info.sMaxAge, 600);
  assert.equal(info.etag, 'abc123');
  assert.equal(info.lastModified, 'Wed, 21 Oct 2015 07:28:00 GMT');
  assert.equal(info.age, 12);
});

test('handles responses without cache metadata', () => {
  const info = summarizeHeaders(new Headers());
  assert.deepEqual(info, {});
});

test('ignores blank lines and comments in URL lists', () => {
  const urls = readUrlList('# inventory\n\nhttps://www.iana.org/\nhttps://www.rfc-editor.org/rfc/rfc9111.html\n');
  assert.deepEqual(urls, [
    'https://www.iana.org/',
    'https://www.rfc-editor.org/rfc/rfc9111.html',
  ]);
});

test('accepts only http and https URLs', () => {
  assert.equal(isHttpUrl('https://www.iana.org/'), true);
  assert.equal(isHttpUrl('http://www.rfc-editor.org/rfc/rfc9111.html'), true);
  assert.equal(isHttpUrl('ftp://cache.invalid/file'), false);
  assert.equal(isHttpUrl('not a URL'), false);
});
