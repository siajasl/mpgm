import { z } from 'zod';
import type { ContractSpec } from '../contract/capability.js';

/**
 * The `ci.checks` capability (DESIGN §4.7, IMP-2, SAF-5).
 *
 * The kernel treats CI as an oracle: it does not run builds, it asks. What it
 * owns is the *decision* — whether what CI reported is enough to merge — and
 * that decision is made here, from data, with no model involved.
 *
 * The rule the whole file exists to enforce: **absence is not success.** A
 * required check that never ran, was skipped, or is still running blocks the
 * merge exactly as a failing one does. The dangerous version of this component
 * is the one that merges because it found nothing wrong.
 */

/** The checks IMP-2 requires before any merge. `scan` is SAF-5. */
export const CHECK_KINDS = ['build', 'lint', 'typecheck', 'test', 'scan'] as const;

export type CheckKind = (typeof CHECK_KINDS)[number];

export const checkKindSchema = z.enum(CHECK_KINDS);

/**
 * Every kind must pass before a merge (IMP-2). Exposed as a constant rather
 * than as configuration: a project that can switch off its own security scan
 * has a merge gate in name only.
 */
export const REQUIRED_CHECK_KINDS: readonly CheckKind[] = CHECK_KINDS;

export const checkRunSchema = z.object({
  /** The check's name as CI reports it, e.g. `test (node 24.x)`. */
  name: z.string().min(1),
  status: z.enum(['queued', 'in_progress', 'completed']),
  /**
   * Null while the check is still running. `neutral` and `skipped` are results
   * that are neither pass nor fail — a skipped scan is not a scan — so they
   * satisfy nothing.
   */
  conclusion: z
    .enum([
      'success',
      'failure',
      'neutral',
      'cancelled',
      'timed_out',
      'action_required',
      'skipped',
      'stale',
    ])
    .nullable(),
  url: z.string().default(''),
});

export type CheckRun = z.infer<typeof checkRunSchema>;

/**
 * Which check names cover which kinds.
 *
 * The mapping, not the contract, is what knows how a project's CI is laid out
 * — that is what lets the same kernel code sit in front of a workflow whose
 * jobs are named after the kinds and one whose single job does everything
 * (EXT-2/3). `pattern` is an anchored regular expression over the check name.
 */
export const checkMappingSchema = z.object({
  pattern: z.string().min(1),
  covers: z.array(checkKindSchema).min(1),
});

export type CheckMapping = z.infer<typeof checkMappingSchema>;

/**
 * The mapping for a workflow whose jobs are named after the kinds — which is
 * how mpgm's own CI is laid out, and the arrangement worth defaulting to,
 * since it makes the workflow say out loud which obligation each job serves.
 *
 * `scan` has two entries (T4.3.40, SAF-5): `scan` itself, mpgm's own job, and
 * `^CodeQL$`, GitHub's native check-run for the `codeql` job's static
 * analysis (DESIGN §9 decision 17). `scan (codeql)` — what `^scan\b` already
 * matches — succeeds or fails on whether the step *ran*, never on what it
 * found; `CodeQL` is the one GitHub creates from the same job's upload that
 * fails on a new high-severity alert the pull request's diff introduces. A
 * kind mapped by more than one entry is satisfied only when every entry is,
 * so a `CodeQL` that is pending or never appears blocks `scan` instead of
 * being outvoted by the other entry passing — `mergeVerdict` below is where
 * that rule lives.
 */
export const DEFAULT_CHECK_MAPPING: readonly CheckMapping[] = [
  { pattern: '^build\\b', covers: ['build'] },
  { pattern: '^lint\\b', covers: ['lint'] },
  { pattern: '^typecheck\\b', covers: ['typecheck'] },
  { pattern: '^test\\b', covers: ['test'] },
  { pattern: '^scan\\b', covers: ['scan'] },
  { pattern: '^CodeQL$', covers: ['scan'] },
];

function covers(
  mapping: readonly CheckMapping[],
  run: CheckRun,
  kind: CheckKind,
): boolean {
  return mapping.some(
    (entry) => entry.covers.includes(kind) && new RegExp(entry.pattern).test(run.name),
  );
}

/** Runs matching one mapping entry's own pattern. */
function entryRuns(entry: CheckMapping, runs: readonly CheckRun[]): readonly CheckRun[] {
  const pattern = new RegExp(entry.pattern);
  return runs.filter((run) => pattern.test(run.name));
}

export type EntryStatus = 'failing' | 'pending' | 'uncovered' | 'ok';

/**
 * One mapping entry's own verdict, by the same rule a single-entry kind has
 * always used: a failing covering run wins over a pending one, which wins
 * over there being no passing run at all (whether nothing covers the entry,
 * or everything that does was skipped or neutral — both mean nobody checked).
 */
function entryStatus(covering: readonly CheckRun[]): EntryStatus {
  if (covering.some(failed)) {
    return 'failing';
  }
  if (covering.some(pending)) {
    return 'pending';
  }
  if (covering.some(passed)) {
    return 'ok';
  }
  return 'uncovered';
}

export function passed(run: CheckRun): boolean {
  return run.status === 'completed' && run.conclusion === 'success';
}

export function failed(run: CheckRun): boolean {
  return (
    run.status === 'completed' &&
    run.conclusion !== null &&
    ['failure', 'cancelled', 'timed_out', 'action_required', 'stale'].includes(
      run.conclusion,
    )
  );
}

export function pending(run: CheckRun): boolean {
  return run.status !== 'completed';
}

/** Why a required kind is not satisfied. */
export type KindProblem = 'failing' | 'pending' | 'uncovered';

/**
 * One mapping entry's own verdict for a kind, kept on the `KindVerdict` so a
 * report can say *which* entry is the problem (T4.3.40 review round 1): a
 * kind's `runs` alone cannot tell "`CodeQL` never matched anything" apart
 * from "`CodeQL` matched and passed", once another entry of the same kind
 * also has runs in that list.
 */
export interface EntryVerdict {
  readonly pattern: string;
  readonly status: EntryStatus;
  /** Runs that matched this entry's own pattern, whatever they concluded. */
  readonly runs: readonly string[];
}

export interface KindVerdict {
  readonly kind: CheckKind;
  readonly satisfied: boolean;
  readonly problem?: KindProblem;
  /** The runs consulted, so a report can name them. */
  readonly runs: readonly string[];
  /** This kind's mapping entries, each with its own verdict (T4.3.40). */
  readonly entries: readonly EntryVerdict[];
}

export interface MergeVerdict {
  readonly ref: string;
  readonly mergeable: boolean;
  readonly kinds: readonly KindVerdict[];
  /** Names of every run that concluded badly, required or not. */
  readonly failing: readonly string[];
  readonly summary: string;
}

export interface MergeVerdictInput {
  readonly ref: string;
  readonly runs: readonly CheckRun[];
  readonly mapping?: readonly CheckMapping[];
  readonly required?: readonly CheckKind[];
}

/**
 * Decide whether a ref may merge.
 *
 * Pure. Given the same reported checks it always returns the same verdict,
 * which is what lets the decision be replayed from the log rather than
 * re-asked of CI (ORC-3).
 */
export function mergeVerdict(input: MergeVerdictInput): MergeVerdict {
  const mapping = input.mapping ?? DEFAULT_CHECK_MAPPING;
  const required = input.required ?? REQUIRED_CHECK_KINDS;
  const failing = input.runs.filter(failed).map((run) => run.name);

  const kinds = required.map<KindVerdict>((kind) => {
    const covering = input.runs.filter((run) => covers(mapping, run, kind));
    const names = covering.map((run) => run.name);
    const mappingEntries = mapping.filter((entry) => entry.covers.includes(kind));
    if (mappingEntries.length === 0) {
      // No entry claims this kind at all.
      return { kind, satisfied: false, problem: 'uncovered', runs: names, entries: [] };
    }
    const entries: EntryVerdict[] = mappingEntries.map((entry) => {
      const entryCovering = entryRuns(entry, input.runs);
      return {
        pattern: entry.pattern,
        status: entryStatus(entryCovering),
        runs: entryCovering.map((run) => run.name),
      };
    });
    // A kind with one entry behaves exactly as a single covering set always
    // did; a kind with several (`scan`'s `scan`/`CodeQL` pair, T4.3.40) is
    // satisfied only when every one of them is — an entry nothing matched
    // leaves the kind blocked rather than being outvoted by the others.
    const statuses = entries.map((entry) => entry.status);
    if (statuses.includes('failing')) {
      return { kind, satisfied: false, problem: 'failing', runs: names, entries };
    }
    if (statuses.includes('pending')) {
      return { kind, satisfied: false, problem: 'pending', runs: names, entries };
    }
    if (statuses.every((status) => status === 'ok')) {
      return { kind, satisfied: true, runs: names, entries };
    }
    // At least one entry had nothing covering it with a passing result —
    // either no check claims it, or the ones that do were skipped. Both mean
    // nobody checked that entry.
    return { kind, satisfied: false, problem: 'uncovered', runs: names, entries };
  });

  const unsatisfied = kinds.filter((verdict) => !verdict.satisfied);
  // A failing check nobody mapped still blocks. It is red, and merging over a
  // red check because the mapping did not mention it is how a gate becomes
  // decorative.
  const mergeable = unsatisfied.length === 0 && failing.length === 0;

  return {
    ref: input.ref,
    mergeable,
    kinds,
    failing,
    summary: summarize(mergeable, unsatisfied, failing),
  };
}

function summarize(
  mergeable: boolean,
  unsatisfied: readonly KindVerdict[],
  failing: readonly string[],
): string {
  if (mergeable) {
    return 'all required checks passed';
  }
  const parts: string[] = [];
  for (const problem of ['failing', 'pending', 'uncovered'] as const) {
    const kinds = unsatisfied
      .filter((verdict) => verdict.problem === problem)
      .map((verdict) => verdict.kind);
    if (kinds.length > 0) {
      parts.push(`${problem}: ${kinds.join(', ')}`);
    }
  }
  const unmapped = failing.filter((name) =>
    unsatisfied.every((verdict) => !verdict.runs.includes(name)),
  );
  if (unmapped.length > 0) {
    parts.push(`other failing checks: ${unmapped.join(', ')}`);
  }
  return parts.join('; ');
}

/**
 * Describe an `uncovered` kind that still has a passing entry alongside the
 * one that is not (`scan`'s `scan`/`CodeQL` pair, T4.3.40). `kind.runs`
 * alone cannot be trusted here — it is every run matching *any* entry of the
 * kind, so a message built only from it reads as total silence even while
 * another entry's runs passed (review round 1 caught this reading `scan` and
 * `scan (codeql)` passed while `CodeQL` was absent as "no check reported a
 * result", which is false: a run covering `scan`'s other entry had passed).
 * Naming the entry that is not ok, and the runs that did pass on the other
 * entry, keeps the message true of what CI actually reported.
 */
function describeUncovered(kind: KindVerdict): string {
  const ok = kind.entries.filter((entry) => entry.status === 'ok');
  const bad = kind.entries.filter((entry) => entry.status !== 'ok');
  if (ok.length === 0 || bad.length === 0) {
    // Either nothing at all passed for this kind, or (single-entry kinds,
    // and the no-mapping-entry-at-all case) there is only one entry to name
    // — the original, unqualified message is already accurate.
    return `${kind.kind}: no check reported a result`;
  }
  const badDescriptions = bad.map((entry) =>
    entry.runs.length > 0
      ? `${entry.runs.join(', ')} did not pass`
      : `no check matched '${entry.pattern}'`,
  );
  const passed = ok.flatMap((entry) => entry.runs);
  return `${kind.kind}: ${badDescriptions.join('; ')} (${passed.join(', ')} passed)`;
}

/** Reasons a merge was refused, one line each, for the log and the operator. */
export function blockingReasons(verdict: MergeVerdict): string[] {
  const reasons = verdict.kinds
    .filter((kind) => !kind.satisfied)
    .map((kind) =>
      kind.problem === 'uncovered'
        ? describeUncovered(kind)
        : `${kind.kind}: ${String(kind.problem)}${kind.runs.length > 0 ? ` (${kind.runs.join(', ')})` : ''}`,
    );
  for (const name of verdict.failing) {
    if (!verdict.kinds.some((kind) => !kind.satisfied && kind.runs.includes(name))) {
      reasons.push(`${name}: failing`);
    }
  }
  return reasons;
}

export class MergeBlockedError extends Error {
  readonly verdict: MergeVerdict;

  constructor(verdict: MergeVerdict) {
    super(
      `merge of ${verdict.ref} blocked by CI (IMP-2): ${blockingReasons(verdict).join('; ')}`,
    );
    this.verdict = verdict;
  }
}

/**
 * Refuse to go on unless every required check passed.
 *
 * Callers that want to decide for themselves read {@link mergeVerdict}; this
 * exists so the merge path cannot be written as an `if` somebody later
 * inverts.
 */
export function requireMergeable(verdict: MergeVerdict): void {
  if (!verdict.mergeable) {
    throw new MergeBlockedError(verdict);
  }
}

/**
 * Wait for CI to finish, or give up.
 *
 * A verdict read while checks are still running is not an answer, and acting
 * on one is how a bounded retry budget evaporates: the repair loop would spend
 * an attempt fixing a build that had not failed yet. Nothing is "settled"
 * until at least one check has reported and none is still pending — an empty
 * report right after a push means CI has not started, not that CI is happy.
 */
export interface AwaitChecksOptions {
  readonly poll: () => Promise<MergeVerdict>;
  readonly timeoutMs?: number;
  readonly intervalMs?: number;
  /**
   * How long to allow before deciding that nothing is going to report at all
   * (see {@link DEFAULT_CHECKS_GRACE_MS}).
   */
  readonly graceMs?: number;
  /**
   * Consecutive `poll` rejections tolerated before giving up (T4.3.14,
   * NFR-1; see {@link DEFAULT_CHECKS_POLL_RETRIES}).
   */
  readonly pollRetries?: number;
  /** Injectable so tests need no real time. */
  readonly sleep?: (ms: number) => Promise<void>;
  readonly now?: () => number;
}

/**
 * Why a wait ended.
 *
 * `no-checks` is not `timed-out` with a shorter fuse. A ref with checks still
 * running is a ref CI is working on; a ref that has reported nothing at all
 * after the grace period is one CI was never asked about — a branch outside
 * the workflow's triggers, a pull request never opened, a disabled workflow.
 * Waiting the full timeout on that spends half an hour to learn something the
 * first minute already knew, and reports it as if CI had been slow.
 */
export type ChecksOutcome = 'settled' | 'timed-out' | 'no-checks';

export interface SettledChecks {
  readonly verdict: MergeVerdict;
  /** False when the wait ended with no usable answer. */
  readonly settled: boolean;
  readonly polls: number;
  readonly outcome: ChecksOutcome;
}

export const DEFAULT_CHECKS_TIMEOUT_MS = 30 * 60 * 1000;
export const DEFAULT_CHECKS_INTERVAL_MS = 15 * 1000;
/**
 * Long enough for a queued workflow to register a check run, short enough
 * that a ref nothing watches is reported in minutes rather than in half an
 * hour. GitHub creates check runs when a workflow starts, not when the push
 * lands, so a busy runner queue is exactly what this grace is for.
 */
export const DEFAULT_CHECKS_GRACE_MS = 3 * 60 * 1000;
/**
 * Consecutive transport failures `awaitChecks` rides out before giving up
 * (T4.3.14). Five polls at the default fifteen-second interval is a little
 * over a minute of an oracle that answers nothing at all, which is long
 * enough for one dropped TLS handshake or a GitHub blip to clear and short
 * enough that a poll provider that is actually broken is reported this
 * attempt, not after the full thirty-minute deadline has quietly ticked
 * away retrying it.
 */
export const DEFAULT_CHECKS_POLL_RETRIES = 5;

/**
 * Thrown when `awaitChecks` could not get an answer out of `poll` at all:
 * every attempt in a row rejected, or the deadline arrived while they were
 * still failing.
 *
 * This is deliberately not a `MergeVerdict`, red or otherwise, and nothing
 * on this path reads a rejected call's stdout as one — the observed failure
 * this task was filed from exits non-zero with `stdout: '[]'`, which parses
 * as "no checks have run" and would read as a clean ref if it were ever
 * taken as an answer, when it is actually TLS failing before anything ran.
 * A transport failure is an absent *answer*, not an absent *check*, and
 * IMP-2's "absence is not success" is about the second: it must not be
 * stretched to cover the first by quietly treating a rejection as a verdict.
 * The caller that catches this is the one that knows the branch and the
 * worktree a refusal needs to name — this function was only ever given a
 * `ref`-less `poll` callback, not either of those.
 */
export class ChecksPollError extends Error {
  /** Consecutive rejections immediately before this was thrown. */
  readonly attempts: number;

  constructor(attempts: number, cause: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(
      `asking CI for a verdict failed ${String(attempts)} ` +
        `time${attempts === 1 ? '' : 's'} in a row: ${detail}`,
      { cause },
    );
    this.attempts = attempts;
  }
}

/**
 * Retried here, with backoff, rather than inside the poll provider or only
 * at `implementTask` (T4.3.14, NFR-1):
 *
 * - a provider-level retry (inside `ghCli`/`fetchCheckRuns`) would have to
 *   reinvent this same bound once per provider a project adds (EXT-2/3),
 *   and would have no view of the deadline a *wait* is already keeping —
 *   only this loop knows how much of that budget is left to spend retrying.
 * - catching only at `implementTask`, with no retry here at all, is what
 *   today's bug already is in miniature: it would turn the one-second blip
 *   this task was filed over into an abandoned task every single time,
 *   which is the outcome NFR-1 and this change exist to stop, not a
 *   fallback worth keeping on its own.
 *
 * So the retry happens here, bounded by `pollRetries` consecutive failures
 * and by this wait's own `deadline` — no separate budget — and exhaustion
 * is a thrown {@link ChecksPollError}, not a returned `SettledChecks`:
 * returning one would hand the repair loop something that *looks* like a
 * verdict to act on, when no verdict was ever received. A caller still has
 * to decide what a never-answered poll means for the task, which is exactly
 * what `implementTask` does with this (`loop.ts`), naming the branch and the
 * worktree in a `blocked` result and logging it as `TaskBlocked` (OBS-1)
 * rather than letting the rejection escape to the top of the process.
 */
export async function awaitChecks(options: AwaitChecksOptions): Promise<SettledChecks> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_CHECKS_TIMEOUT_MS;
  const intervalMs = options.intervalMs ?? DEFAULT_CHECKS_INTERVAL_MS;
  const pollRetries = options.pollRetries ?? DEFAULT_CHECKS_POLL_RETRIES;
  const now = options.now ?? Date.now;
  const sleep =
    options.sleep ??
    ((ms: number) =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, ms);
      }));

  const started = now();
  const deadline = started + timeoutMs;
  const graceEnds = started + (options.graceMs ?? DEFAULT_CHECKS_GRACE_MS);
  let polls = 0;
  let consecutiveFailures = 0;
  for (;;) {
    let verdict: MergeVerdict;
    try {
      verdict = await options.poll();
    } catch (cause) {
      consecutiveFailures += 1;
      if (consecutiveFailures > pollRetries || now() >= deadline) {
        throw new ChecksPollError(consecutiveFailures, cause);
      }
      // Exponential backoff, capped at the interval the happy path already
      // polls on: a TLS handshake timeout is worth a short wait before
      // trying again, not the full interval, and never longer than it.
      await sleep(Math.min(intervalMs, 1000 * 2 ** (consecutiveFailures - 1)));
      continue;
    }
    consecutiveFailures = 0;
    polls += 1;
    const reported = verdict.kinds.some((kind) => kind.runs.length > 0);
    const stillRunning = verdict.kinds.some((kind) => kind.problem === 'pending');
    if (reported && !stillRunning) {
      return { verdict, settled: true, polls, outcome: 'settled' };
    }
    // Nothing has reported, and the grace period is over: CI is not slow, it
    // was never asked. Said now rather than in twenty-seven minutes' time.
    if (!reported && now() >= graceEnds) {
      return { verdict, settled: false, polls, outcome: 'no-checks' };
    }
    if (now() >= deadline) {
      return { verdict, settled: false, polls, outcome: 'timed-out' };
    }
    await sleep(intervalMs);
  }
}

export const checksStatusInput = z.object({
  /** `owner/repo`. */
  repo: z.string().min(1),
  /** Commit sha, branch or tag whose checks are wanted. */
  ref: z.string().min(1),
});

export const checksStatusOutput = z.object({
  ref: z.string().min(1),
  runs: z.array(checkRunSchema),
});

export const checksLogsInput = z.object({
  repo: z.string().min(1),
  ref: z.string().min(1),
  /** Check run name, exactly as `status` reported it. */
  check: z.string().min(1),
});

export const checksLogsOutput = z.object({
  check: z.string().min(1),
  /**
   * What the check printed, or empty when the provider cannot supply it. Empty
   * is a legitimate answer — not every CI exposes logs through an API — and
   * the repair loop then feeds back the verdict alone rather than pretending
   * it has more.
   */
  text: z.string(),
});

/**
 * The contract specification. `contracts/ci.checks.md` is the prose half;
 * this is the half the kernel validates against.
 */
export const ciChecksContract: ContractSpec = {
  name: 'ci.checks',
  summary: 'Report the merge checks a provider has run for a ref (IMP-2, SAF-5).',
  operations: [
    {
      name: 'status',
      summary: 'Every check run reported for the ref, however it concluded.',
      input: checksStatusInput,
      output: checksStatusOutput,
      // Asking costs nothing and changes nothing, so no intent needs recording
      // before it (DESIGN §6).
      effects: 'read-only',
    },
    {
      name: 'logs',
      summary:
        'What a failing check printed, for feeding back to the agent that broke it.',
      input: checksLogsInput,
      output: checksLogsOutput,
      effects: 'read-only',
    },
  ],
};
