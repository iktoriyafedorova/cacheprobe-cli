# cacheprobe-cli

`cacheprobe` reads a file of HTTP URLs, issues a HEAD or GET request to each one, and prints the cache directives and validators observed in the response headers. It is intended for quick audits of cache policy across a small URL inventory.

## Quick start

```sh
node --experimental-strip-types src/cli.ts urls.txt --method HEAD
```

The same entry point is available through npm:

```sh
npm start -- urls.txt --method HEAD --timeout 5000
```

## Input format

Each non-empty line is treated as one URL. Lines beginning with `#` are ignored.

```text
# public documentation endpoints
https://www.iana.org/
https://www.rfc-editor.org/rfc/rfc9111.html
```

## Flags

| Flag | Default | Description |
| --- | --- | --- |
| `--method` | `HEAD` | Request method, either `HEAD` or `GET`. |
| `--timeout` | `10000` | Per-request timeout in milliseconds, from 100 to 120000. |
| `--json` | `false` | Emit one JSON array instead of one line per URL. |
| `-h`, `--help` | `false` | Print usage and exit without probing. |

Positional argument: the path to the URL list file. Exactly one file is accepted.

## Output

Plain output starts with `OK` or `FAIL`, followed by the URL, status, cache lifetime, and any validators.

```text
OK https://www.iana.org/ status=200 max-age=86400 etag="abc123"
OK https://www.rfc-editor.org/rfc/rfc9111.html status=200 max-age=3600 last-modified=Wed, 21 Oct 2015 07:28:00 GMT
FAIL ftp://cache.invalid/file error="unsupported URL"
```

JSON output preserves the same fields in an array and is suitable for later comparison.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Every URL was reachable and returned a successful status. |
| `1` | At least one probe failed or returned a non-success status. |
| `2` | Arguments, input file, or URL list were invalid. |

## Development and tests

The project uses Node 22 built-ins and erasable TypeScript only. No package installation step is required.

```sh
npm test
npm run check
```

Source and issue tracker: https://github.com/iktoriyafedorova/cacheprobe-cli
