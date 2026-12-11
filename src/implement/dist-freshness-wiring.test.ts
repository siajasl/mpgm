import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * T4.3.25 review (round on ff1b7c8), finding 1: `dist-freshness.test.ts`
 * drives the guard's decision logic through a synthetic `entry.mjs` the
 * suite itself writes, whose only statement is `import
 * './dist-freshness.mjs'` — it loads no `dist/` at all. That leaves the
 * actual wiring unasserted: the 20-odd `import './dist-freshness.mjs'` /
 * `import '../bin/dist-freshness.mjs'` lines placed above a `dist/` import
 * in every real entry point, and the `build` script's `&& node
 * scripts/write-build-info.mjs` step that produces the record the guard
 * reads. Removing the guard import from `bin/mpgm.mjs` made every case in
 * that suite still pass while `mpgm implement` went back to running the
 * code a merge just replaced — exactly the defect T4.3.25 was filed
 * against. This suite asserts the wiring statically instead (precedent:
 * `dependency-audit-trunk-workflow.test.ts` asserts over a workflow file
 * rather than a copy of its logic), so it fails the moment a future script
 * is added unguarded, or an existing guard import is removed, without
 * needing to run that script for real.
 *
 * `DIST_IMPORT` (T4.3.31) matches a dynamic `import('../dist/...')` or
 * `require('../dist/...')` specifier the same way it matches a static
 * `from '../dist/...'` one — both are just text at this point, so both are
 * found by the same regex over the same file content. What this still
 * cannot assert for a dynamic form is the *ordering* check's premise: a
 * dynamic `import()`/`require()` can sit inside a function, called
 * conditionally, long after the module's own top-level guard import already
 * ran — so a dynamic specifier found below the guard import on *this* file
 * is not necessarily evidence of anything wrong, the way a static one below
 * it is. No entry point does this today (confirmed by this suite's own
 * `found at least one dist/-loading entry point` case staying true either
 * way), so there is nothing yet to special-case; a future dynamic load
 * would still be *found* by this suite — `distImportingEntryPoints` would
 * list it — and would still need its own, hand-checked guard, which this
 * suite's line-ordering assertion does not substitute for.
 *
 * The fd-2 writer is wired here too, for the same reason the guard import
 * is (T4.3.31 review, round 1, finding 1): `stderr-writer.test.ts` drives
 * `writeStderr`'s retry loop directly with `node:fs` mocked, which says
 * nothing about whether `bin/dist-freshness.mjs` still *calls* it —
 * restoring a raw `writeSync(2, ...)` at either of its two call sites left
 * all 46 behaviour cases green while putting back the uncaught `EAGAIN`
 * that kills the very invocation the HIL-3 exemption exists to let
 * through. No behaviour test can see that: the throw depends on a
 * non-blocking pipe no suite can force. So it is asserted statically, over
 * the file's text, exactly as the guard import above is.
 */

const ROOT = resolve(import.meta.dirname, '../..');

/** Everything `scripts/write-build-info.mjs` and the guard itself ignore: vitest fixtures. */
const EXCLUDED_DIR_NAMES = new Set(['__fixtures__', 'node_modules']);

/** Every `.mjs` file under `dir`, recursively, skipping vitest fixture directories. */
function listMjsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (EXCLUDED_DIR_NAMES.has(name)) {
      continue;
    }
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...listMjsFiles(full));
    } else if (name.endsWith('.mjs')) {
      out.push(full);
    }
  }
  return out;
}

/** The 1-based line number of the first line matching `pattern`, or `undefined`. */
function firstMatchingLine(content: string, pattern: RegExp): number | undefined {
  const lines = content.split('\n');
  const index = lines.findIndex((line) => pattern.test(line));
  return index === -1 ? undefined : index + 1;
}

const DIST_IMPORT =
  /(?:from\s+['"][^'"]*\/dist\/|\b(?:import|require)\(\s*['"][^'"]*\/dist\/)/;
const GUARD_IMPORT = /dist-freshness\.mjs['"]/;
const STDERR_WRITER_IMPORT = /stderr-writer\.mjs['"]/;

/** A synchronous write straight to fd 2 — what `writeStderr` exists to wrap. */
const FD2_WRITE = /\bwriteSync\(\s*2\b/g;

/**
 * The one `.mjs` allowed to write fd 2 directly: it is the wrapper, and
 * something has to make the call (T4.3.31).
 */
const FD2_WRITER = join(ROOT, 'bin', 'stderr-writer.mjs');

/**
 * Lines of `content` that call `writeSync(2, ...)` rather than merely
 * mentioning it.
 *
 * A match whose preceding character is a quote or a backtick is prose
 * quoting the call, not making it — `scripts/mpgm-plan.mjs` embeds this
 * task's own text, which names `` `writeSync(2, ...)` `` verbatim, and a
 * suite that read that as a call would be unfixable except by rewording the
 * plan. Nothing else is excused: a mention written without a delimiter is
 * reported, which errs toward a human reading the line rather than toward
 * missing a real call (CONV-4).
 */
function directFd2WriteLines(content: string): number[] {
  const out: number[] = [];
  for (const match of content.matchAll(FD2_WRITE)) {
    const before = match.index === 0 ? '' : content.charAt(match.index - 1);
    if (before === '`' || before === "'" || before === '"') {
      continue;
    }
    // Matched over the whole file, not line by line, because prettier wraps
    // a long call as `writeSync(\n  2,\n  …)` — a per-line scan would miss
    // exactly the formatting a reintroduced call would arrive in.
    out.push(content.slice(0, match.index).split('\n').length);
  }
  return out;
}

const ENTRY_POINTS = [
  ...listMjsFiles(join(ROOT, 'bin')),
  ...listMjsFiles(join(ROOT, 'scripts')),
];

/**
 * Every `.mjs` file that itself imports from `dist/` — `bin/dist-freshness.mjs`
 * and `bin/source-fingerprint.mjs` do not, so they are excluded the same way
 * `write-build-info.mjs`, `sample-project.mjs` and `mpgm-plan.mjs` are: by
 * having no `dist/` import to guard in the first place. This is what makes
 * the list CI-reproducible, measured against the checkout, not hand-kept.
 */
function distImportingEntryPoints(): string[] {
  return ENTRY_POINTS.filter((path) => DIST_IMPORT.test(readFileSync(path, 'utf8')));
}

describe('DIST_IMPORT also finds a dynamic import()/require() specifier (T4.3.31)', () => {
  it.each([
    ["import { x } from '../dist/index.js';", true],
    ["import('../dist/index.js')", true],
    ["require('../dist/index.js')", true],
    ["await import('../dist/index.js')", true],
    ["import { x } from '../src/index.ts';", false],
    ["import('../src/index.ts')", false],
  ])('%s -> %s', (line, expected) => {
    // Fails against the pre-T4.3.31 pattern (`from\s+['"][^'"]*\/dist\/`
    // alone), which never matched any of the three dynamic cases here.
    expect(DIST_IMPORT.test(line)).toBe(expected);
  });
});

describe('the fd-2 writer is wired, not only unit-tested (T4.3.31)', () => {
  it('bin/dist-freshness.mjs writes its warning and its refusal through bin/stderr-writer.mjs', () => {
    const content = readFileSync(join(ROOT, 'bin', 'dist-freshness.mjs'), 'utf8');

    // Fails the moment either call site goes back to a raw `writeSync(2,
    // ...)`: the import disappears with the last call through the wrapper.
    expect(
      STDERR_WRITER_IMPORT.test(content),
      'bin/dist-freshness.mjs does not import bin/stderr-writer.mjs, so an EAGAIN on a ' +
        'non-blocking stderr pipe can again kill the exempt verb the HIL-3 exemption exists ' +
        'to let through',
    ).toBe(true);
  });

  it.each(
    ENTRY_POINTS.filter((path) => path !== FD2_WRITER).map(
      (path) => [relative(ROOT, path), path] as const,
    ),
  )('%s writes fd 2 through writeStderr, never with writeSync(2, ...)', (label, path) => {
    const lines = directFd2WriteLines(readFileSync(path, 'utf8'));

    // The call site the unit suite cannot see: `writeStderr`'s retry loop
    // being correct is worth nothing if the module that needs it stops
    // calling it, and no behaviour test can tell the difference because the
    // throw needs a non-blocking pipe no suite can force (T4.3.31 review,
    // round 1, finding 1 — the same gap T4.3.25's review found for the
    // guard import, which is why this suite exists at all).
    expect(
      lines,
      `${label} calls writeSync(2, ...) directly on line(s) ${lines.join(', ')} — an uncaught ` +
        'EAGAIN there kills the process; write through writeStderr (bin/stderr-writer.mjs) ' +
        'instead',
    ).toEqual([]);
  });
});

describe('every dist/-loading entry point carries the freshness guard (T4.3.25)', () => {
  const files = distImportingEntryPoints();

  it('found at least one dist/-loading entry point to check', () => {
    // Guards the guard: an empty list would make every case below
    // vacuously true (CONV-6), which is exactly what a refactor that moved
    // every dist/ import elsewhere would produce silently.
    expect(files.length).toBeGreaterThan(15);
  });

  it.each(files.map((path) => [relative(ROOT, path), path] as const))(
    '%s imports the freshness guard before it imports from dist/',
    (_label, path) => {
      const content = readFileSync(path, 'utf8');
      const guardLine = firstMatchingLine(content, GUARD_IMPORT);
      const distLine = firstMatchingLine(content, DIST_IMPORT);
      const label = relative(ROOT, path);

      // Fails the moment either import is missing, naming which: this is
      // the case that fails against `bin/mpgm.mjs` with its guard import
      // deleted, which is the defect T4.3.25 was filed against and which
      // `dist-freshness.test.ts`'s synthetic entry point never exercised.
      // Thrown rather than asserted so the lines below can rely on both
      // being numbers without a forbidden non-null assertion.
      if (guardLine === undefined) {
        throw new Error(`${label} does not import the dist/ freshness guard at all`);
      }
      if (distLine === undefined) {
        throw new Error(
          `${label} matched the dist/ import pattern but firstMatchingLine found no line`,
        );
      }

      expect(
        guardLine,
        `${label} imports the freshness guard on line ${String(guardLine)}, at or after its ` +
          `dist/ import on line ${String(distLine)} — the guard must run first`,
      ).toBeLessThan(distLine);
    },
  );

  it("package.json's build script runs scripts/write-build-info.mjs", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
    };
    const build = pkg.scripts?.build;
    expect(build, 'package.json has no "build" script to check').toBeDefined();
    expect(
      build,
      `package.json's "build" script ("${String(build)}") does not run ` +
        'scripts/write-build-info.mjs, so a build would stop recording what dist/ was built from',
    ).toContain('scripts/write-build-info.mjs');
  });

  it(
    "package.json's build script invalidates the previous build record " +
      'before tsc runs, not only writes a new one after (T4.3.31)',
    () => {
      const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
        scripts?: Record<string, string>;
      };
      const build = pkg.scripts?.build;
      expect(build, 'package.json has no "build" script to check').toBeDefined();
      const script = build ?? '';
      const onItsOwnLine = script.replaceAll('&&', '&&\n');
      const invalidateLine = firstMatchingLine(
        onItsOwnLine,
        /scripts\/invalidate-build-info\.mjs/,
      );
      const tscLine = firstMatchingLine(onItsOwnLine, /^\s*tsc\b/);

      // Thrown rather than asserted so the comparison below can rely on
      // both being numbers without a forbidden non-null assertion — the
      // same reasoning the ordering case above gives for its own guard/dist
      // line numbers.
      if (invalidateLine === undefined) {
        throw new Error(
          `package.json's "build" script ("${script}") does not run ` +
            'scripts/invalidate-build-info.mjs, so a failing tsc would leave the previous ' +
            'build record in place, naming a dist/ a failed build has since changed',
        );
      }
      if (tscLine === undefined) {
        throw new Error(
          `package.json's "build" script ("${script}") does not run tsc at all`,
        );
      }

      expect(
        invalidateLine,
        `scripts/invalidate-build-info.mjs must run before tsc in package.json's "build" ` +
          `script ("${script}"), or a failing tsc leaves the previous record believed`,
      ).toBeLessThan(tscLine);
    },
  );
});
