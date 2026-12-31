#!/usr/bin/env node
// T4.3.25: refuses before this script loads a stale dist/.
import '../bin/dist-freshness.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defaultValueRules } from '../dist/index.js';
import { TRUNK_REF, TRUNK_RESOLUTION_REASON, git, resolveBase } from './trunk-ref.mjs';

/**
 * Secret scanning for the `scan` merge check (SAF-5).
 *
 * The patterns are the *same* ones the kernel redacts with at log-write time
 * (SAF-6). That is the whole reason this is a script in this repository rather
 * than an off-the-shelf scanner: one definition of what a credential looks
 * like, used both to keep secrets out of the log and to keep them out of the
 * repository. A pattern added for one is a pattern added for the other.
 *
 * A line ending in `mpgm-secret-scan: allow` is skipped, which is how the
 * rules themselves and their tests survive being scanned. The marker has to be
 * written deliberately on the offending line, so nothing is exempted quietly.
 *
 * **T4.3.19 — attributed, but never exempted.** This walks `git ls-files` —
 * every tracked file, not a diff — so a credential committed once on the
 * trunk fails the scan on every branch cut after it, none of which
 * introduced it. That is drift, same shape as the dependency audit's
 * (`scripts/audit-drift.mjs`, T4.3.16): a finding this branch's own diff
 * never caused. The *answer* is deliberately the opposite of that leg's,
 * though, and REQUIREMENTS SAF-5 is why: a project "MAY declare a standing
 * check over the trunk to answer for findings a change did not introduce",
 * and the dependency audit has one
 * (`.github/workflows/dependency-audit-trunk.yml`) — "where no such check is
 * declared, every finding the scan reports MUST block the merge." No
 * standing check over the trunk's own secrets exists or is added here, so
 * every finding below still blocks, old or new, whoever's diff it is. An
 * unpatched advisory on the trunk is a known risk a scheduled job can keep
 * tracking; a committed credential is already disclosed the moment it is
 * pushed, and the remedy is rotating it, not filing a ticket to rotate it
 * later — granting this leg the dependency audit's exemption would make the
 * worst leg the most permissive, which is exactly backwards.
 *
 * What changes is only what the refusal *says*. Each finding is checked
 * against the branch's own diff (`resolveBase`/`touchedPaths` below, the
 * same fork-point machinery `scripts/audit-drift.mjs` uses, moved to
 * `trunk-ref.mjs` rather than copied): a finding in a file this branch's
 * diff never touched predates the branch, and is reported as inherited from
 * the trunk — still blocking, but naming the trunk as its source, so the
 * session reading the refusal knows the fix is rotation, not "find what I
 * added". A finding in a file the branch's own diff *does* touch gets no
 * such attribution, whether or not that diff happens to leave the matched
 * line itself unchanged (CONV-4 — fail closed on the side that treats it as
 * this branch's own, never on the side that excuses it). If the comparison
 * cannot be made at all (an unresolvable trunk, a shallow checkout with no
 * `origin/main`, any `resolveBase` failure — the same conditions
 * `scripts/audit-drift.mjs` fails closed on), no finding is attributed to
 * the trunk; every finding still blocks exactly as it always did, which was
 * already correct before this change and stays correct.
 */

const ALLOW = 'mpgm-secret-scan: allow';

// Mirrors `scripts/audit-drift.mjs`'s `AUDIT_BASE_REF`: an override for the
// test suite to point the fork-point candidate at a throwaway repo's own
// trunk branch, since a fixture repo has no real `origin` remote to fetch.
// No legitimate workflow sets this — `TRUNK_REF` itself stays a hardcoded
// constant, never read from `process.env` (`trunk-ref.mjs`'s own doc).
const MERGE_BASE_CANDIDATE = process.env.SECRET_SCAN_BASE_REF ?? TRUNK_REF;

/**
 * The set of paths this branch's own diff touches, relative to `baseSha`.
 *
 * This leg scans the working tree (`readFileSync`, below), not `HEAD` — the
 * whole point of running it from `npm run check`/`check:fast` before a
 * commit exists at all — so "touched" has to mean the same thing: unlike
 * `scripts/audit-drift.mjs`'s `manifestChanged`, which only ever runs
 * against a committed `HEAD` in CI, a single three-dot `baseSha...HEAD` diff
 * here answers "what does the committed branch touch" and silently leaves
 * out "what does the dirty tree touch" — a staged or unstaged edit, or a
 * newly staged file with no trunk history at all, would then read as
 * identical to `baseSha` and get attributed to the trunk, which is false:
 * nothing about it has ever reached `HEAD`, let alone the trunk. Unioning in
 * `git diff --name-only HEAD` (which, unlike a three-dot diff, reads the
 * working tree and the index, not just commits) closes that gap: a path
 * only has identical content at `HEAD` and at `baseSha` *and* in the working
 * tree — a real, `TRUNK_REF`-contained trunk commit, `resolveBase` already
 * checked that — when it is absent from both sets, which is the only
 * condition under which a finding there can honestly be said to predate
 * this branch.
 *
 * Both diffs run with `-z` and are split on `\0`, not `\n` (review round 4):
 * without `-z`, git quotes a path containing a non-ASCII byte under the
 * default `core.quotePath=true` (`"caf\303\251.ts"`, say), which never equals
 * the raw UTF-8 path `ls-files -z` hands `main()` below for the same file —
 * a finding there would compare as "untouched" and get attributed to the
 * trunk regardless of which branch actually added it, naming rotation as
 * the remedy for a credential this branch itself just committed. `-z` does
 * not quote, the same reason `main()`'s own `ls-files -z` call does not.
 * `--relative` keeps the output relative to the current working directory,
 * matching `ls-files`'s own cwd-relative, cwd-scoped default (both are
 * invoked with no explicit `cwd`): without it, `--name-only` reports paths
 * relative to the repository root regardless of where this process runs,
 * which would compare root-relative diff paths against cwd-relative
 * `ls-files` paths — silently wrong rather than merely unmatched — were this
 * ever invoked from a subdirectory. `npm run scan:secrets` and `ci.yml` both
 * invoke it at the repository root, where the two already coincide, so this
 * closes a gap rather than fixing an observed failure.
 */
function touchedPaths(baseSha) {
  const diffArgs = (ref) => ['diff', '--name-only', '-z', '--relative', ref];
  const committed = execFileSync('git', diffArgs(`${baseSha}...HEAD`), {
    encoding: 'utf8',
  });
  const uncommitted = execFileSync('git', diffArgs('HEAD'), { encoding: 'utf8' });
  const paths = new Set();
  for (const diff of [committed, uncommitted]) {
    for (const path of diff.split('\0')) {
      if (path !== '') {
        paths.add(path);
      }
    }
  }
  return paths;
}

/**
 * Which paths this branch's own diff did *not* touch, or `undefined` when
 * that cannot be established at all.
 *
 * An `unavailable` answer — rather than an empty touched set, which would
 * read as "nothing was inherited" — is the fail-closed one (CONV-4): every
 * caller here treats "cannot tell" as "attribute nothing to the trunk", the
 * same direction `scripts/audit-drift.mjs` treats an unmakeable comparison
 * as "exempt nothing". Nothing about whether a finding *blocks* depends on
 * this leg — every finding blocks either way — only the reason given does,
 * which is why the inability is *returned* rather than printed here: a
 * `push` to the trunk itself makes the comparison ineligible on every run,
 * and a clean run has no findings to say it about. The caller prints it only
 * alongside the findings it qualifies.
 *
 * `reason` names *why*, as one of `TRUNK_RESOLUTION_REASON`'s fixed codes —
 * never `error.message` (CONV-3, review round 4 / 9ec2f68): `message` on a
 * `TrunkResolutionError` can quote `MERGE_BASE_CANDIDATE`
 * (`SECRET_SCAN_BASE_REF`, environment-derived), and the plain `git` failure
 * underneath an `UNRESOLVABLE` can quote whatever ref it was asked to
 * resolve — exactly the clear-text-logging shape CodeQL flagged in this same
 * fallback once already. A fixed code lets the caller print a cause without
 * printing anything that came from the environment, the same way
 * `scripts/audit-drift.mjs`'s refusal names its cause, just not by
 * interpolating one. That guarantee covers this function's own output only;
 * it held regardless of what `git()` itself did with the failing `git`
 * process's stderr underneath it, which is why `trunk-ref.mjs`'s `git()`
 * pipes rather than inherits it (T4.3.40) — a caller logging `code` instead
 * of `message` was defeated by the candidate ref reaching the real log
 * through the child process directly, never through this function's own
 * choice of what to print.
 */
function resolveInheritedPaths() {
  try {
    const headSha = git(['rev-parse', 'HEAD']);
    const baseSha = resolveBase(MERGE_BASE_CANDIDATE, headSha);
    const touched = touchedPaths(baseSha);
    return { baseSha, isInherited: (path) => !touched.has(path) };
  } catch (error) {
    const reason =
      error instanceof Error && 'code' in error && typeof error.code === 'string'
        ? error.code
        : TRUNK_RESOLUTION_REASON.UNRESOLVABLE;
    return { baseSha: undefined, isInherited: () => false, reason };
  }
}

/**
 * A fixed, non-interpolating description per `TRUNK_RESOLUTION_REASON` code
 * — nothing here ever carries a ref, a path or any other environment-derived
 * value (CONV-3/CONV-4, review round 4). An unrecognised code (there is
 * none today; defensive against a future one) gets the same description as
 * `UNRESOLVABLE`, the safest of the three to default to.
 */
function describeTrunkResolutionFailure(reason) {
  switch (reason) {
    case TRUNK_RESOLUTION_REASON.HEAD_IS_TRUNK:
      return 'the fork point is HEAD itself (this run is the trunk, not a branch reviewed against it)';
    case TRUNK_RESOLUTION_REASON.NOT_CONTAINED:
      return `the fork point is not contained in '${TRUNK_REF}'s history`;
    default:
      return 'git could not resolve the trunk';
  }
}

function main() {
  const { baseSha, isInherited, reason } = resolveInheritedPaths();

  const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter((path) => path !== '');

  const findings = [];

  for (const path of tracked) {
    if (path === 'scripts/scan-secrets.mjs') {
      continue;
    }
    let content;
    try {
      content = readFileSync(path, 'utf8');
    } catch {
      continue; // unreadable or binary; nothing to match against
    }
    if (content.includes('\0')) {
      continue;
    }
    const lines = content.split('\n');
    for (const [index, line] of lines.entries()) {
      if (line.includes(ALLOW)) {
        continue;
      }
      for (const rule of defaultValueRules) {
        // The rules are global regexes and therefore stateful; reset before use.
        rule.pattern.lastIndex = 0;
        if (rule.pattern.test(line)) {
          findings.push({
            path,
            line: index + 1,
            rule: rule.name,
            inherited: isInherited(path),
          });
        }
      }
    }
  }

  if (findings.length > 0) {
    console.error(`secret scan found ${findings.length} match(es):\n`);
    console.error(
      baseSha === undefined
        ? `could not attribute secret-scan findings against the trunk: ` +
            `${describeTrunkResolutionFailure(reason)}.\n` +
            `Every finding below still blocks regardless — this only affects whether ` +
            `a finding inherited from the trunk is reported as such.\n`
        : `compared against the trunk fork point ${baseSha}: a finding in a path ` +
            `this branch's diff never touched is labelled below.\n`,
    );
    for (const finding of findings) {
      const attribution = finding.inherited
        ? ` — already on the trunk (${baseSha}), not this branch's diff; blocking anyway, because a committed credential is already disclosed and the remedy is rotation, not a scheduled exemption`
        : '';
      console.error(`  ${finding.path}:${finding.line}  ${finding.rule}${attribution}`);
    }
    console.error(
      `\nIf a match is a deliberate example, end the line with '${ALLOW}'.\n` +
        `If it is a real credential, rotate it — it is in the repository history.`,
    );
    process.exit(1);
  }

  console.log(
    `secret scan clean (${tracked.length} tracked files, ${defaultValueRules.length} rules)`,
  );
}

main();
