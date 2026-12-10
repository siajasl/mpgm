import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

/**
 * T4.3.31 — `tsc -p tsconfig.build.json` emits even when it reports errors
 * (the default `noEmitOnError: false`), and `package.json`'s `build` script
 * chains with `&&`, so a failing `tsc` skips
 * `scripts/write-build-info.mjs`. Before this task, that left whatever
 * record the *previous* successful build wrote sitting in
 * `dist/build-info.json`, naming a fingerprint that was true before the
 * failing attempt — so moving the checkout's working tree back to a source
 * matching that fingerprint (a revert, a branch switch) made
 * `bin/dist-freshness.mjs` call a `dist/` the failing build had just
 * half-overwritten "fresh". `scripts/invalidate-build-info.mjs` now runs
 * first and deletes the record before `tsc` ever touches `dist/`, so a
 * build that never reaches the recorder leaves no record to be trusted.
 *
 * This drives the real `build` script — read out of `package.json`, not
 * hand-copied here — against a throwaway fixture, so a future edit that
 * drops the invalidation step, or reorders it after `tsc`, fails this test
 * rather than only a wiring assertion that nothing here re-derives.
 */

const REPO_ROOT = resolve(import.meta.dirname, '../..');
const require = createRequire(import.meta.url);
const TSC_BIN = require.resolve('typescript/bin/tsc');

const tempDirs: string[] = [];

/** A fixture laid out like this project: `src/`, `dist/`, both tsconfigs. */
function newFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'mpgm-build-invalidation-'));
  tempDirs.push(dir);
  mkdirSync(join(dir, 'dist'), { recursive: true });
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(
    join(dir, 'tsconfig.json'),
    `${JSON.stringify({ compilerOptions: {} })}\n`,
  );
  writeFileSync(
    join(dir, 'tsconfig.build.json'),
    `${JSON.stringify({ extends: './tsconfig.json', include: ['src/**/*.ts'] })}\n`,
  );
  return dir;
}

function writeSource(root: string, content: string): void {
  writeFileSync(join(root, 'src', 'source.ts'), content);
}

const PASSING_SOURCE = "export const v = 'v1';\n";
// A real type error `tsc` reports while still emitting (default
// `noEmitOnError: false`) — the exact shape this task is about.
const FAILING_SOURCE = "export const v: number = 'not a number';\n";

/** One step of `package.json`'s `build` script, as it is actually written. */
type BuildStep =
  | { readonly kind: 'script'; readonly path: string }
  | { readonly kind: 'tsc'; readonly args: readonly string[] };

/** Parses `package.json`'s `build` script into steps this test can run against a fixture. */
function parseBuildScript(): BuildStep[] {
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
    scripts?: Record<string, string>;
  };
  const build = pkg.scripts?.build;
  if (build === undefined) {
    throw new Error("package.json has no 'build' script");
  }
  return build.split('&&').map((raw) => {
    const step = raw.trim();
    const scriptMatch = /^node\s+(scripts\/\S+\.mjs)$/.exec(step);
    const scriptPath = scriptMatch?.[1];
    if (scriptPath !== undefined) {
      return { kind: 'script', path: scriptPath };
    }
    const tscMatch = /^tsc\s+(.*)$/.exec(step);
    const tscArgs = tscMatch?.[1];
    if (tscArgs !== undefined) {
      return { kind: 'tsc', args: tscArgs.split(/\s+/).filter((a) => a.length > 0) };
    }
    throw new Error(
      `the 'build' script's step '${step}' is not a 'node scripts/*.mjs' or 'tsc ...' ` +
        'this test knows how to run against a fixture; update this parser alongside the script',
    );
  });
}

/**
 * Runs `package.json`'s real `build` script against `root`, stopping at the
 * first failing step the same way the shell's `&&` would. Each `node
 * scripts/*.mjs` step is run with `MPGM_PROJECT_ROOT=root` (the override
 * every such script already honours); `tsc` is run with `cwd: root` instead,
 * since it has no such override and reads whatever `tsconfig.build.json`
 * its own working directory names.
 */
function runBuild(root: string): { ranSteps: string[]; failedAt: string | undefined } {
  const steps = parseBuildScript();
  const ranSteps: string[] = [];
  for (const step of steps) {
    if (step.kind === 'script') {
      const label = step.path;
      ranSteps.push(label);
      const result = spawnSync('node', [join(REPO_ROOT, step.path)], {
        env: { ...process.env, MPGM_PROJECT_ROOT: root },
        encoding: 'utf8',
      });
      if ((result.status ?? 1) !== 0) {
        return { ranSteps, failedAt: label };
      }
    } else {
      const label = `tsc ${step.args.join(' ')}`;
      ranSteps.push(label);
      const result = spawnSync(process.execPath, [TSC_BIN, ...step.args], {
        cwd: root,
        encoding: 'utf8',
      });
      if ((result.status ?? 1) !== 0) {
        return { ranSteps, failedAt: label };
      }
    }
  }
  return { ranSteps, failedAt: undefined };
}

function buildInfoPath(root: string): string {
  return join(root, 'dist', 'build-info.json');
}

/** Installs the guard modules at `root/bin/entry.mjs`, as `dist-freshness.test.ts` does. */
function asDefaultRoot(root: string): () => { code: number; stderr: string } {
  mkdirSync(join(root, 'bin'), { recursive: true });
  for (const name of [
    'dist-freshness.mjs',
    'source-fingerprint.mjs',
    'stderr-writer.mjs',
  ]) {
    execFileSync('cp', [join(REPO_ROOT, 'bin', name), join(root, 'bin', name)]);
  }
  const entry = join(root, 'bin', 'entry.mjs');
  writeFileSync(
    entry,
    `import './dist-freshness.mjs';\nprocess.stdout.write('ran\\n');\n`,
  );
  return () => {
    const env = { ...process.env };
    delete env.MPGM_PROJECT_ROOT;
    const result = spawnSync('node', [entry], { encoding: 'utf8', env });
    return { code: result.status ?? 1, stderr: result.stderr };
  };
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("package.json's build script invalidates the record before it can go stale silently (T4.3.31)", () => {
  it('leaves no build record at all once tsc fails, rather than the previous one', () => {
    const root = newFixture();
    writeSource(root, PASSING_SOURCE);

    const first = runBuild(root);
    expect(first.failedAt, 'the first, passing build should not fail').toBeUndefined();
    expect(existsSync(buildInfoPath(root))).toBe(true);

    writeSource(root, FAILING_SOURCE);
    const second = runBuild(root);

    // Fails against the unmodified script order (`tsc && write-build-info`,
    // no invalidation step first): there, a failing `tsc` simply skips
    // `write-build-info.mjs` and the *previous* build's record is left
    // exactly as it was — this assertion is what catches that.
    expect(second.failedAt, 'tsc must actually fail on FAILING_SOURCE').toBeDefined();
    expect(existsSync(buildInfoPath(root))).toBe(false);
  });

  it(
    'still refuses once the working tree moves back to what the last ' +
      'successful build matched, after a build in between failed',
    () => {
      const root = newFixture();
      const run = asDefaultRoot(root);
      writeSource(root, PASSING_SOURCE);
      expect(runBuild(root).failedAt).toBeUndefined();
      expect(run().code).toBe(0); // Sanity: the guard is live and happy here.

      // The checkout moves on, the build fails, and then — a revert, a
      // branch switch — the working tree is back to exactly what the first
      // build matched.
      writeSource(root, FAILING_SOURCE);
      runBuild(root);
      writeSource(root, PASSING_SOURCE);

      const result = run();

      // The defect this task removes: without invalidation, the record
      // left behind still names PASSING_SOURCE's fingerprint, which once
      // again matches the working tree exactly, so the guard would say
      // fresh — over a `dist/` the failing build in between actually
      // touched. With the record gone, this must refuse instead.
      expect(result.code).not.toBe(0);
      expect(result.stderr).toContain('npm run build');
    },
  );
});
