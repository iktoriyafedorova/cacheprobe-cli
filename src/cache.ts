export type HttpMethod = 'HEAD' | 'GET';

export type CacheInfo = {
  maxAge?: number;
  sMaxAge?: number;
  etag?: string;
  lastModified?: string;
  age?: number;
  cacheControl?: string;
};

export type ProbeResult = CacheInfo & {
  url: string;
  ok: boolean;
  status?: number;
  error?: string;
};

export type ProbeOptions = {
  method: HttpMethod;
  timeoutMs: number;
};

export function parseCacheControl(value: string | null): Map<string, string | true> {
  const directives = new Map<string, string | true>();
  if (!value) {
    return directives;
  }
  for (const part of value.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) {
      continue;
    }
    const equals = trimmed.indexOf('=');
    if (equals === -1) {
      directives.set(trimmed.toLowerCase(), true);
      continue;
    }
    const name = trimmed.slice(0, equals).trim().toLowerCase();
    let raw = trimmed.slice(equals + 1).trim();
    if (raw.startsWith('"') && raw.endsWith('"')) {
      raw = raw.slice(1, -1);
    }
    directives.set(name, raw);
  }
  return directives;
}

export function readSeconds(directives: Map<string, string | true>, name: string): number | undefined {
  const value = directives.get(name);
  if (typeof value !== 'string' || value === '') {
    return undefined;
  }
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds < 0) {
    return undefined;
  }
  return Math.floor(seconds);
}

export function readHeader(headers: Headers, name: string): string | undefined {
  const value = headers.get(name);
  if (value === null || value.trim() === '') {
    return undefined;
  }
  return value.trim();
}

export function summarizeHeaders(headers: Headers): CacheInfo {
  const info: CacheInfo = {};
  const cacheControl = readHeader(headers, 'cache-control');
  if (cacheControl) {
    info.cacheControl = cacheControl;
  }
  const directives = parseCacheControl(cacheControl ?? null);
  const maxAge = readSeconds(directives, 'max-age');
  if (maxAge !== undefined) {
    info.maxAge = maxAge;
  }
  const sMaxAge = readSeconds(directives, 's-maxage');
  if (sMaxAge !== undefined) {
    info.sMaxAge = sMaxAge;
  }
  const etag = readHeader(headers, 'etag');
  if (etag) {
    info.etag = etag;
  }
  const lastModified = readHeader(headers, 'last-modified');
  if (lastModified) {
    info.lastModified = lastModified;
  }
  const age = readHeader(headers, 'age');
  if (age) {
    const parsed = Number(age);
    if (Number.isFinite(parsed) && parsed >= 0) {
      info.age = Math.floor(parsed);
    }
  }
  return info;
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function readUrlList(text: string): string[] {
  const urls: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    urls.push(trimmed);
  }
  return urls;
}

export async function probeUrl(url: string, options: ProbeOptions): Promise<ProbeResult> {
  if (!isHttpUrl(url)) {
    return { url, ok: false, error: 'unsupported URL' };
  }
  try {
    const response = await fetch(url, {
      method: options.method,
      redirect: 'follow',
      signal: AbortSignal.timeout(options.timeoutMs),
      headers: { 'user-agent': 'cacheprobe/0.1' },
    });
    return {
      url,
      ok: response.ok,
      status: response.status,
      ...summarizeHeaders(response.headers),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'request failed';
    return { url, ok: false, error: message };
  }
}
