#!/usr/bin/env node
/**
 * Deletes whatever `dist/build-info.json` currently claims, before `tsc`
 * runs — the first step of `npm run build`, not an afterthought (T4.3.31).
 *
 * `tsc -p tsconfig.build.json` emits even when it reports errors (the
 * default `noEmitOnError: false`), and the `build` script's `&&` means a
 * failing `tsc` is never followed by `scripts/write-build-info.mjs`. Writing
 * the record only *after* a successful build (as T4.3.25 originally did) is
 * right for that build, but leaves the *previous* build's record sitting
 * there once `tsc` fails — naming a fingerprint that was true before this
 * attempt, not true of what `dist/` now half-holds.
 *
 * That is silent exactly when the checkout later moves back to a source
 * tree matching that previous fingerprint — a `git checkout` of an earlier
 * commit, a branch switch back, a revert — because `bin/dist-freshness.mjs`
 * compares the working tree's current fingerprint against the record, finds
 * them equal again, and calls `dist/` fresh. It is not: the failed build in
 * between overwrote some of `dist/` with whatever the broken source
 * compiled to, and nothing rebuilt it back. This is the same fail-open
 * T4.3.25 was filed to remove, reopened through a path that never touches
 * `HEAD` and so `git`-based staleness detection was never going to catch
 * either.
 *
 * Invalidating here, before `tsc` runs rather than only writing after it
 * succeeds, closes that: a build that fails leaves no record at all, so the
 * guard's "no build record" refusal (already in place for a `dist/` nobody
 * has ever built) fires instead, whatever the working tree looks like by
 * the time someone next asks.
 *
 * `force: true` because there is nothing wrong with there being no previous
 * record to delete — the very first build on a fresh checkout is exactly
 * that case, and it must proceed to `tsc` the same as any other.
 *
 * `MPGM_PROJECT_ROOT` overrides the checkout this acts on, for the same
 * reason `scripts/write-build-info.mjs` keeps the same override: a test
 * invalidates a throwaway fixture's record without touching this one.
 */
import { rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root =
  process.env.MPGM_PROJECT_ROOT ?? resolve(dirname(fileURLToPath(import.meta.url)), '..');

rmSync(join(root, 'dist', 'build-info.json'), { force: true });
