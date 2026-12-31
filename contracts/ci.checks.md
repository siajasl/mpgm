# `ci.checks`

**Purpose.** Report the merge checks a CI provider has run for a ref.
Satisfies IMP-2 (build, lint, type check, tests, security scan before every
merge) and SAF-5 (the security scan among them).

**Definition.** `ciChecksContract` in [`src/implement/checks.ts`](../src/implement/checks.ts).
**Reference provider.** GitHub Actions, [`src/implement/github-checks.ts`](../src/implement/github-checks.ts) (DESIGN §9 — Actions is the v1 CI).

## What the contract does not do

It does not run checks, decide what a check means, or merge anything. CI is an
oracle: the kernel asks what happened and decides for itself whether that is
enough (`mergeVerdict`). The decision is a pure function of the reported runs,
so it can be replayed from the log rather than re-asked of a provider whose
answer may since have changed (ORC-3).

## Operations

### `status`

| | |
|---|---|
| Input | `{ repo: string, ref: string }` — `owner/repo`, and a commit sha, branch or tag |
| Output | `{ ref: string, runs: CheckRun[] }` |
| Effects | `read-only` |

`CheckRun` is `{ name, status, conclusion, url }`, where `status` is
`queued | in_progress | completed` and `conclusion` is null until the run
completes.

A provider MUST:

- report **every** check run for the ref, however it concluded — including
  ones it considers unimportant. What is required is the kernel's decision, and
  a provider that filters makes that decision for it;
- report a check that has not finished as `queued` or `in_progress` with a null
  conclusion, rather than omitting it. An omitted pending check is
  indistinguishable from one that was never configured, and the two have
  opposite consequences;
- never invent a run. Silence about a check means the check did not report,
  which blocks the merge — that is the intended outcome, not a failure of the
  provider.

### `logs`

| | |
|---|---|
| Input | `{ repo: string, ref: string, check: string }` — the check name exactly as `status` reported it |
| Output | `{ check: string, text: string }` |
| Effects | `read-only` |

What the check printed, for feeding back to the agent that broke it (IMP-2).

Empty text is a legitimate answer: not every CI exposes logs through an API,
and a log may have expired or been redacted. The repair loop then feeds back
the verdict alone — worse feedback, but honest. A provider MUST NOT fail the
call because a log is unavailable; an unreadable log is not a reason to abandon
a repair that still knows what failed.

## How the verdict is decided

Kinds required before any merge: `build`, `lint`, `typecheck`, `test`, `scan`.

A **mapping** — supplied by the project, not by the contract — says which check
names cover which kinds. mpgm's own workflow names its jobs after the kinds, so
the default mapping applies; a project with one job that does everything maps
that one name to all five.

A kind mapped by exactly one entry is satisfied when at least one run covering
that entry passed and none failed. `scan` is mapped by two (T4.3.40): `^scan\b`
(mpgm's own `scan` job) and `^CodeQL$` (GitHub's own native check-run for
static analysis, §9 decision 17). A kind with more than one entry is satisfied
only when *every* entry is — an entry nothing matched leaves the kind blocked
rather than being outvoted by the others passing, which is what a `CodeQL`
that is pending or never appears needs: without this, the loop could read
`scan` and `scan (codeql)` green and merge before `CodeQL` ever reported, or
without it ever reporting at all. Everything else blocks:

| Situation | Verdict |
|---|---|
| A covering run on some entry failed, cancelled, timed out, went stale, or needs action | blocked — `failing` |
| A covering run on some entry still queued or running | blocked — `pending` |
| Some entry has no run covering it | blocked — `uncovered` |
| An entry's covering runs are all `skipped` or `neutral` | blocked — `uncovered`: a skipped scan is not a scan |
| A failing run that covers no required kind | blocked: it is red, and a gate that merges past red checks is decorative |

**Absence is not success.** The dangerous version of this component is the one
that merges because it found nothing wrong.

`blockingReasons` names which entry is the problem rather than reporting the
kind as unseen when it is not: `scan` and `scan (codeql)` passing while
`CodeQL` never matched anything reads as `scan: no check matched '^CodeQL$'
(scan passed)`, not as "no check reported a result" — the latter would be
false, since runs covering `scan`'s other entry did report, and an operator
or a repair session told that would look at the wrong thing. The unqualified
"no check reported a result" is kept only for true silence: no entry of the
kind has any passing run to name instead.

## Failing closed

The GitHub provider maps a status it does not recognise to "no result yet", and
a *conclusion* it does not recognise to `failure`. The asymmetry is deliberate:
an unfamiliar status means CI has not spoken yet, while an unfamiliar
conclusion means CI has spoken in words this code cannot read — and deciding a
merge on a value nobody understood is the failure worth preventing.

## A transport failure is not a verdict

Asking CI can fail before CI ever answers — a dropped TLS handshake, a DNS
blip — and that is not a check that failed, is pending, or was never
configured; it is the absence of an *answer*, not the absence of a *check*
(T4.3.14). `awaitChecks` retries a rejected poll with backoff, bounded by
`pollRetries` consecutive failures (`DEFAULT_CHECKS_POLL_RETRIES`) and by the
wait's own deadline — no second budget. Exhaustion throws `ChecksPollError`
rather than returning a `SettledChecks`: a provider's own failed call is never
read as an empty or clean report, however its output looked on the wire, so
"absence is not success" is never stretched to cover a transport failure the
way it already covers a red or missing check. The caller decides what an
unanswered poll means for the task — `implementTask` (`src/implement/loop.ts`)
turns it into a `blocked` result naming the branch and the worktree, logged
as `TaskBlocked` (OBS-1), rather than letting it escape uncaught.

## Dependency drift is not a `scan` regression (T4.3.16)

`scan` covers `npm audit`, which answers one question — does the resolved
tree carry a known advisory at or above a severity — with no regard for when
the advisory was published or whether this change is what the tree looks the
way it does. An advisory published after a branch was cut, against a package
the branch never touched, read exactly like one the branch's own diff
introduced: the `^scan\b` mapping above sees one refusal either way, and two
real repair sessions (T4.3.14's hono/ip-address/proxy-addr/qs/source-map-js
round; a second against `@modelcontextprotocol/sdk`, GHSA-6qxp-vccf-f47h)
spent real money and time fixing drift neither task had asked for.

`scripts/audit-drift.mjs`, the `scan` job's dependency-audit step, separates
the two before deciding whether to block (`classifyAudit`,
[`src/implement/audit-drift.ts`](../src/implement/audit-drift.ts)):

- if this branch's own diff touches `package.json` or `package-lock.json`
  against the trunk, it gets **no exemption at all** — every advisory the
  audit reports blocks it, same as `--audit-level=high` always did. Editing
  the manifest is exactly the diff that can introduce a finding, so there is
  no partial exemption for a branch to widen;
- otherwise, an advisory present at *both* the branch's fork point with
  `origin/main` and `origin/main`'s own live tip, read fresh at comparison
  time (never from a file this branch's diff could edit — there is no
  baseline committed in this repository for a pull request to tamper with),
  is the trunk's problem, not this branch's, and does not block it. Requiring
  both, rather than the fork point alone, is T4.3.18: an advisory the tip has
  already fixed is not the trunk's problem any more, and exempting it as
  drift would leave it answered by neither this branch nor the scheduled
  trunk-only job below, which audits the tip and finds nothing there. A
  branch blocked for that reason is told so by name, with the remedy —
  merging the trunk picks the fix up, where a manifest bump of this branch's
  own would be hand-fixing something already fixed.

The floor is read from `AUDIT_MIN_SEVERITY`, which *is* settable by
`.github/workflows/ci.yml`'s own `env:` — part of the branch's own diff, not
outside it. What stops a branch widening it is that `clampSeverityCeiling`
caps the floor so it can only be lowered, never raised past `high`, whatever
a workflow sets it to.

The comparison commit is a different shape of risk, and took review two
rounds to pin down. `scripts/audit-drift.mjs` hardcodes a constant,
`TRUNK_REF` (`origin/main`), that is never read from the environment — no
diff on this branch can move what commit `origin/main` resolves to on the
real remote, however `ci.yml` is edited, which is exactly why it is safe to
hardcode. `AUDIT_BASE_REF`, read from the environment, feeds only the
*candidate* `resolveBase` hands to `git merge-base` to find the fork point
with `HEAD` — it exists so the test suite can point that candidate at a
throwaway repo's own trunk branch, since a fixture repo has no real `origin`
remote to fetch, and no legitimate workflow sets it. The candidate grants no
exemption by itself: `resolveBase` additionally requires the fork point it
computes to be *contained in `TRUNK_REF`'s own history*, not merely in
`HEAD`'s. The first round fixed only "is the fork point a proper ancestor of
`HEAD` and distinct from it" (refusing `AUDIT_BASE_REF=HEAD` and the `push:
branches: [main]` shape where `origin/main` already *is* `HEAD`) — review's
second round reproduced a full bypass of that alone: `AUDIT_BASE_REF=HEAD~1`
(any earlier commit on the branch's own history) is a proper ancestor of
`HEAD` too, because every commit on this branch already is one. Requiring
containment in `TRUNK_REF` instead closes it, since a branch's own commit is
never reachable from the trunk it branched off. Deriving the fork point with
`git merge-base` rather than a direct ancestor check of `TRUNK_REF` itself is
also what keeps this working once the trunk has advanced past the commit
this branch was actually cut from — this project's own loop merges to `main`
continuously, so a branch's inherited advisory must not start blocking again
merely because something unrelated landed on the trunk first. The fixes are
`resolveBase`/`isContainedIn` and `clampSeverityCeiling` in
`scripts/audit-drift.mjs`/`src/implement/audit-drift.ts`.

This does not weaken SAF-5: the full tree is still audited at the same
`high` floor, and nothing here makes an advisory disappear — it moves who
answers for it. A drift advisory let through unblocked is handed to
[`.github/workflows/dependency-audit-trunk.yml`](../.github/workflows/dependency-audit-trunk.yml),
which audits the trunk alone, on a schedule, with no other branch to blame
anything on and so no exemption available there either; a failing run there
files or updates a tracking issue naming the advisory, so the thing this
script let through is not left for nobody to notice (the state both measured
instances started from). Until PLAN's T5.1.3/T5.1.4 give mpgm its own signal
ingestion for dependency advisories, a human reading that issue or that run
is who closes it.

## The other two `scan` legs (T4.3.19)

SAF-5 names three legs — static analysis, dependency audit, secret scanning
— and T4.3.16 attributed only the second. This measured the other two rather
than assuming either needed the same fix, and found they need different
ones, because they are not the same shape of problem.

**Static analysis needs no attribution, because it cannot refuse a branch
for a finding at all today.** The `codeql` job's `analyze` step
(`github/codeql-action/analyze`) has no input that fails the job on a
finding — its own `action.yml` takes no `fail-on` or equivalent, it only
uploads a SARIF report — so the `scan (codeql)` check-run `checks.ts`'s
`^scan\b` mapping actually reads succeeds or fails on whether the step ran,
never on what it found. Confirmed against this repository's own history, not
supposed: alert #6 (`js/unnecessary-use-of-cat`,
`src/role/freeze.test.ts:239`) has been open on `refs/heads/main` since
2026-08-24, and every `scan (codeql)` run since reports `success`, including
every one of the 26 CI runs across four months that failed on some *other*
kind in the same period. GitHub's own native `CodeQL` check — a different
check-run than `scan (codeql)`, not named to match `^scan\b` — does restrict
itself to alerts the pull request's own diff introduces; at the time this was
written the merge gate here never read it, so that restriction was not
load-bearing for SAF-5 as this repository enforced it, and there was
therefore nothing for this leg to attribute. That the required kind was not
actually gated by analysis results was named as a real gap against SAF-5, a
different gap than drift attribution, and left for its own task.

**T4.3.40 closes that gap rather than leaving it filed.** `^CodeQL$` is now a
second `DEFAULT_CHECK_MAPPING` entry covering `scan`, alongside `^scan\b`
(`checks.ts`), and a kind mapped by more than one entry is satisfied only when
every entry is (see above) — so the native check this section found the merge
gate never read is now one it waits for, and a `CodeQL` that is pending or
never appears blocks `scan` instead of being outvoted by `scan (codeql)` and
`scan` itself passing. This attributes nothing and needs no attribution of its
own, unlike secret scanning below: GitHub's own check already restricts
itself to alerts the pull request's diff introduces, which is exactly what
decision 16's attribution gives the dependency audit by other means, so
wiring the native check in reads an answer GitHub already computes rather
than reimplementing it. It also closes nothing for an alert already on the
trunk — `scan (codeql)` does not fail on one (confirmed above, unchanged by
this), and `CodeQL` by the same GitHub restriction does not either, so alert
#6 needs no attribution of its own and this leaves none open against it.
The severity at which `CodeQL` fails — today, a new high-severity alert —
is a setting in this repository's GitHub code-scanning configuration, not a
value this repository's files hold: nothing in `checks.ts`, `ci.yml` or this
contract sets or reads it, so the floor is not reviewable from a diff and
raising or lowering it leaves no trace here for this document to describe
beyond naming where it lives.

**Secret scanning is the opposite shape, and keeps blocking on purpose.**
`scripts/scan-secrets.mjs` walks `git ls-files` — every tracked file, not a
diff — so a credential committed once on the trunk fails every branch cut
after it, none of which introduced it: drift with no attribution at all,
unlike the dependency audit, which at least compared against nothing.
REQUIREMENTS SAF-5 is why the fix is not the dependency audit's exemption:
a project *may* declare a standing trunk check to answer for what a branch
only inherits, and the dependency audit has one
(`dependency-audit-trunk.yml`); secret scanning has none, so "every finding
the scan reports MUST block the merge" applies in full, and nothing here
adds a standing check to change that. An unpatched advisory on the trunk is
a known risk a scheduled job can keep tracking across many runs; a committed
credential is already disclosed the moment it is pushed, and the remedy is
rotating it, not filing a ticket to rotate it later — exempting it the way
the dependency audit exempts a shared advisory would make the worst leg the
most permissive.

What changed is only what the refusal says. `scripts/scan-secrets.mjs` now
resolves the same fork point `scripts/audit-drift.mjs` does — moved to
`scripts/trunk-ref.mjs` rather than copied, since both legs need the
identical `TRUNK_REF`/`resolveBase`/`isContainedIn` machinery and a second
hand-written copy is a second place review has to re-derive why
`AUDIT_BASE_REF=HEAD~1` is not a bypass — and checks whether the branch's
own diff touches the path a finding lives in. The touched set is the
committed three-dot diff `git diff --name-only -z --relative
baseSha...HEAD` **unioned with `git diff --name-only -z --relative HEAD`**,
so a path counts as inherited only when its content is identical at the
fork point, at `HEAD` *and* in the working tree. Both diffs run with `-z`
and are split on NUL, the same way `git ls-files -z` already is, rather than
on newline: without it, git quotes a path containing a non-ASCII byte under
the default `core.quotePath=true`, which never equals the raw path
`ls-files -z` reports for the same file, so a credential this branch itself
just added in such a path was labelled as already on the trunk (review
round 4). `--relative` keeps both at the same cwd-relative convention
`ls-files` already uses, rather than `--name-only`'s own repository-root
convention, which would otherwise mismatch were this ever run from a
subdirectory (it is not, today — both `npm run scan:secrets` and `ci.yml`
invoke it at the repository root, so this closes a gap rather than fixing
an observed failure). The three-dot diff alone — the comparison
`manifestChanged` uses, and
the right one there — is not sufficient for this leg, because this leg reads
its findings from the working tree (`readFileSync` over `git ls-files`, so
it can run from `npm run check` before a commit exists) rather than from
`HEAD`: a staged or unstaged edit, or a newly added file with no trunk
history at all, is invisible to `baseSha...HEAD` and would otherwise be
reported as already on the trunk — naming rotation as the remedy for a
credential that has never reached `HEAD`, let alone been pushed.
`manifestChanged` has no such gap because the dependency audit only ever
runs against a committed `HEAD` in CI. A finding in an untouched path is
reported as already on the trunk, naming the fork point commit, while still
exiting 1 exactly as before; a finding in a touched path gets no such label,
whether or not the branch's own edits happen to leave the matched line
itself unchanged — ambiguity here defaults to treating the finding as this
branch's own, never to excusing it (CONV-4), the same "no partial exemption
to widen" rule the dependency audit applies to a manifest edit. When the
comparison cannot be made at all — an unresolvable trunk, a fork point
outside `TRUNK_REF`'s history, a `push` to the trunk itself — no finding is
attributed to the trunk, and every finding still blocks exactly as it always
did, which was already correct and stays correct. Both the fork point and
the inability to find one are printed with the findings they qualify, never
on their own: a run that reports no finding says nothing about attribution,
because there is nothing for the attribution to be about.

## What it does not cover yet

- Legacy commit statuses (the pre-check-runs API). Actions reports check runs.
- Triggering or re-running checks. A repair pushes a commit, which re-triggers
  CI on its own; explicit re-runs would be for infrastructure failures, and are
  not needed until something needs them.

## Consumers

- [`src/implement/repair.ts`](../src/implement/repair.ts) — the bounded repair
  loop (IMP-2, NFR-1). It requires a *settled* verdict: `awaitChecks` polls
  until nothing is still running, because a verdict read mid-run is not an
  answer and repairing against one spends an attempt on a build that had not
  failed yet.
