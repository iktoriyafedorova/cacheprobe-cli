import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import type { HttpMethod, ProbeResult } from './cache.ts';
import { probeUrl, readUrlList } from './cache.ts';

export type CliOptions = {
  file: string;
  method: HttpMethod;
  timeoutMs: number;
  json: boolean;
};

export type ParsedCli =
  | { kind: 'help' }
  | { kind: 'run'; options: CliOptions };

const HELP = `Usage: cacheprobe <urls.txt> [options]

Probe HTTP cache headers for each URL in a text file.

Options:
  --method <HEAD|GET>   request method (default: HEAD)
  --timeout <ms>        per-request timeout (default: 10000)
  --json                print a JSON array
  -h, --help            show this help
`;

export function parseCliArgs(argv: string[]): ParsedCli {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      method: { type: 'string', default: 'HEAD' },
      timeout: { type: 'string', default: '10000' },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    return { kind: 'help' };
  }
  if (positionals.length === 0) {
    throw new Error('missing URL list file');
  }
  if (positionals.length > 1) {
    throw new Error('expected exactly one URL list file');
  }
  const method = String(values.method).toUpperCase();
  if (method !== 'HEAD' && method !== 'GET') {
    throw new Error('method must be HEAD or GET');
  }
  const timeoutMs = Number(values.timeout);
  if (!Number.isFinite(timeoutMs) || timeoutMs < 100 || timeoutMs > 120000) {
    throw new Error('timeout must be between 100 and 120000 ms');
  }
  return {
    kind: 'run',
    options: {
      file: positionals[0],
      method,
      timeoutMs: Math.floor(timeoutMs),
      json: Boolean(values.json),
    },
  };
}

export function formatResult(result: ProbeResult): string {
  const parts = [result.ok ? 'OK' : 'FAIL', result.url];
  if (result.status !== undefined) {
    parts.push(`status=${result.status}`);
  }
  if (result.maxAge !== undefined) {
    parts.push(`max-age=${result.maxAge}`);
  }
  if (result.sMaxAge !== undefined) {
    parts.push(`s-maxage=${result.sMaxAge}`);
  }
  if (result.etag) {
    parts.push(`etag=${result.etag}`);
  }
  if (result.lastModified) {
    parts.push(`last-modified=${result.lastModified}`);
  }
  if (result.age !== undefined) {
    parts.push(`age=${result.age}`);
  }
  if (result.error) {
    parts.push(`error=${JSON.stringify(result.error)}`);
  }
  return parts.join(' ');
}

export async function runCli(argv: string[]): Promise<number> {
  let parsed: ParsedCli;
  try {
    parsed = parseCliArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'invalid arguments';
    console.error(message);
    return 2;
  }
  if (parsed.kind === 'help') {
    console.log(HELP);
    return 0;
  }
  const { file, method, timeoutMs, json } = parsed.options;
  let text: string;
  try {
    text = await readFile(resolve(file), 'utf8');
  } catch {
    console.error(`cannot read ${file}`);
    return 2;
  }
  const urls = readUrlList(text);
  if (urls.length === 0) {
    console.error('no URLs found');
    return 2;
  }
  const results: ProbeResult[] = [];
  for (const url of urls) {
    results.push(await probeUrl(url, { method, timeoutMs }));
  }
  if (json) {
    console.log(JSON.stringify(results, null, 2));
  } else {
    for (const result of results) {
      console.log(formatResult(result));
    }
  }
  return results.every((result) => result.ok) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const code = await runCli(process.argv.slice(2));
  process.exitCode = code;
}
