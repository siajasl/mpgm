#!/usr/bin/env node
import { execFileSync } from 'node:child_process';

/**
 * Resolving "the trunk" for a `scan` leg that needs to tell a finding this
 * branch introduced apart from one it merely inherited (SAF-5, T4.3.16,
 * T4.3.19).
 *
 * `scripts/audit-drift.mjs` (T4.3.16) worked this out first, for the
 * dependency audit alone: `TRUNK_REF`, `git()`, `isContainedIn` and
 * `resolveBase` below are that script's own helpers, moved here rather than
 * copied, because T4.3.19 needs the identical fork-point resolution for
 * secret scanning — same ref, same containment check, same fail-closed
 * errors — and a second hand-written copy of `resolveBase` is a second place
 * review has to re-derive why `AUDIT_BASE_REF=HEAD~1` is not a bypass
 * (T4.3.16's second round). Static analysis does not import this module: as
 * measured in `.github/workflows/ci.yml`'s `codeql` job comment and
 * `contracts/ci.checks.md`, the check that job reports never fails because
 * of a finding at all, so there is no refusal for it to attribute.
 *
 * Every export here is pure plumbing — it runs real `git` commands and
 * decides nothing about what a finding means. What counts as drift, and
 * whether a leg exempts it or merely reports it, stays in the script that
 * owns that leg's own policy (`scripts/audit-drift.mjs`,
 * `scripts/scan-secrets.mjs`).
 */

/**
 * The one ref every leg treats as ground truth for "the trunk" — a constant,
 * never read from `process.env`, because the only thing able to set an
 * environment variable in a CI step is `.github/workflows/ci.yml`, itself
 * part of the branch under review's own diff. No diff on this branch can
 * move what commit `origin/main` resolves to on the real remote, which is
 * exactly why it is safe to hardcode rather than configure.
 */
export const TRUNK_REF = 'origin/main';

/**
 * `stdio` is explicit rather than left to `execFileSync`'s own default
 * (T4.3.40, review round 4 of T4.3.19): without it, `execFileSync` inherits
 * the child's stderr, so a failing `git` call (`fatal: Not a valid object
 * name <ref>`, say) prints straight to this process's own stderr the moment
 * it fails — before any caller's `catch` runs, and regardless of which of
 * `code` or `message` that caller chooses to log afterwards. That defeated
 * `scripts/scan-secrets.mjs`'s own fallback, which was written to log only
 * `TRUNK_RESOLUTION_REASON`'s fixed `code` so the environment-derived
 * `SECRET_SCAN_BASE_REF`/`AUDIT_BASE_REF` candidate never reaches the log —
 * the candidate reached it anyway, through `git`'s own inherited stderr,
 * never through the caller's choice of what to print. Piping all three
 * streams captures it on `error.stderr`/within `error.message` instead,
 * where a caller already has to decide what is safe to log.
 */
export function git(args, options = {}) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options,
  }).trim();
}

/**
 * Why `resolveBase` refused eligibility, as a fixed code rather than a
 * message — so a caller that must not log `error.message` (CONV-3,
 * `scripts/scan-secrets.mjs`'s attribution fallback, review round 4) can
 * still print *something* that names the cause, without risking the
 * environment-derived ref text `error.message` can carry (`candidateRef` is
 * `SECRET_SCAN_BASE_REF`/`AUDIT_BASE_REF`-settable, and the `git` failure
 * text underneath `UNRESOLVABLE` can itself quote whatever ref the caller
 * handed it). `message` on the thrown `TrunkResolutionError` keeps the
 * detailed, ref-naming text for the caller that already prints
 * `error.message` safely enough for its own purposes
 * (`scripts/audit-drift.mjs`, unchanged by this) and for test assertions;
 * `code` is what a caller that cannot log that text switches on instead.
 */
export const TRUNK_RESOLUTION_REASON = Object.freeze({
  HEAD_IS_TRUNK: 'HEAD_IS_TRUNK',
  NOT_CONTAINED: 'NOT_CONTAINED',
  UNRESOLVABLE: 'UNRESOLVABLE',
});

export class TrunkResolutionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'TrunkResolutionError';
    this.code = code;
  }
}

/**
 * Whether `commitSha` is reachable from `ref`'s history — an ancestor of it,
 * or the same commit (git's own `--is-ancestor` already treats the two refs
 * resolving to the same commit as true, which is exactly what is wanted
 * here: an ordinary PR cut right at the trunk's current tip has a fork point
 * that *is* that tip, not merely an ancestor of it).
 */
export function isContainedIn(commitSha, ref) {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', commitSha, ref], {
      stdio: 'ignore',
    });
    return true;
  } catch (error) {
    // `--is-ancestor` exits 1 for a plain "no" — not a failure of the
    // command. Anything else (e.g. a ref `merge-base` cannot even look up)
    // is a real error and must propagate, so the caller's fail-closed catch
    // treats it the same as any other unreadable-trunk condition.
    if (error.status === 1) {
      return false;
    }
    throw error;
  }
}

/**
 * Resolves the fork point between `candidateRef` and `headSha`, and decides
 * whether comparing against it can grant anything at all (T4.3.16 review,
 * two rounds).
 *
 * The fork point is derived with `git merge-base`, not a direct
 * `rev-parse` of `candidateRef` followed by an ancestor check against
 * `headSha`: `merge-base` always finds the real common ancestor of the two,
 * however far `trunkRef` has advanced since this branch was cut, rather than
 * throwing the moment a stale ref fails a direct ancestor check (T4.3.16
 * review round 2 — the trunk moves constantly in this project's own loop,
 * and a finding inherited from it must not start blocking again merely
 * because something unrelated landed on `main` first).
 *
 * Two cases refuse eligibility even though every git call here succeeds
 * (CONV-4):
 *
 * - the fork point is `headSha` itself. Every `push: branches: [main]` run
 *   of `ci.yml` is exactly this (`origin/main` *is* `HEAD` there), and so is
 *   an override naming `HEAD` directly: comparing a commit against itself
 *   makes every finding look like "the trunk's", which is not a comparison,
 *   it is the trunk auditing itself. There is no other branch to blame a
 *   finding on, so this run gets nothing.
 * - the fork point is not contained in `TRUNK_REF`'s own history. T4.3.16
 *   review round 1's blocker: an override pointing at an earlier commit on
 *   this same branch (`HEAD~1`, say) passed a plain "is the fork point an
 *   ancestor of `headSha`" check trivially, because every commit on this
 *   branch already is one — the check that mattered was never against
 *   `headSha`, it was against the trunk this branch is actually being
 *   compared to, which an override handed to `git merge-base` cannot move.
 *
 * `trunkRef` is not a parameter here — review round 4 found one with no
 * caller (both `scripts/scan-secrets.mjs` and `scripts/audit-drift.mjs`
 * relied on the default). `TRUNK_REF` must stay the one constant nothing in
 * a branch's own diff can move (its own doc, above); a parameter re-opens
 * exactly that as an in-code override while nothing needs it to exist, so
 * this reads `TRUNK_REF` directly instead.
 */
export function resolveBase(candidateRef, headSha) {
  let baseSha;
  try {
    baseSha = git(['merge-base', candidateRef, headSha]);
  } catch (error) {
    throw new TrunkResolutionError(
      TRUNK_RESOLUTION_REASON.UNRESOLVABLE,
      `could not resolve a fork point between '${candidateRef}' and HEAD ` +
        `(${headSha}): ${error.message}`,
    );
  }
  if (baseSha === headSha) {
    throw new TrunkResolutionError(
      TRUNK_RESOLUTION_REASON.HEAD_IS_TRUNK,
      `'${candidateRef}' resolves to HEAD itself (${headSha}) — there is ` +
        `no other branch to blame a finding on, so this run is the trunk, not a ` +
        `branch reviewed against it`,
    );
  }
  let contained;
  try {
    contained = isContainedIn(baseSha, TRUNK_REF);
  } catch (error) {
    throw new TrunkResolutionError(
      TRUNK_RESOLUTION_REASON.UNRESOLVABLE,
      `could not check whether the fork point (${baseSha}) is contained in ` +
        `'${TRUNK_REF}': ${error.message}`,
    );
  }
  if (!contained) {
    throw new TrunkResolutionError(
      TRUNK_RESOLUTION_REASON.NOT_CONTAINED,
      `the fork point with '${candidateRef}' (${baseSha}) is not contained in ` +
        `'${TRUNK_REF}'s own history — not a real trunk commit this branch can be ` +
        `compared against, so there is nothing to compare`,
    );
  }
  return baseSha;
}
