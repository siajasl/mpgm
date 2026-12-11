import type { StoredEvent } from '../event/envelope.js';
import { conventionIdOf } from '../context/conventions.js';
import type { SessionKind } from './progress.js';

/**
 * A task's review budget, read back off the event log it already wrote
 * (T4.3.17).
 *
 * `implementTask` (`loop.ts`) used to initialise its round count, its
 * declared-deviations set and its one-time declaration extension
 * (`late-deviation.ts`) as locals at the top of the review loop, next to a
 * comment claiming "both live outside the loop because both are facts about
 * the task, not about a round" — true of where they lived, not of what reset
 * them, because they lived inside the *invocation*, which starts over every
 * time this function is called again. A task re-invoked after it blocked — a
 * crash, an accidental kill, an operator simply running `mpgm implement`
 * again — got a fresh three rounds every time: T4.3.16 merged only because
 * three successive invocations each granted and exhausted one on its own, and
 * a re-invocation made a final round's escalation guard (T4.3.8) see a round
 * that was not final at all, because nothing it read said otherwise.
 *
 * None of the three needs a second store (ADR-4). `ChangeReviewed` is
 * appended once per round, keyed by the task id, and already carries
 * everything a round decided: whether the reviewer approved, which
 * conventions it found broken, and — the part that matters here — the full
 * declared set as it stood *after* that round (`declaredDeviations`), not
 * merely what that round added to it. Replaying every such event in order
 * answers how many rounds the task has already spent, what it has already
 * declared, and whether the once-per-task declaration grace has already been
 * granted — the same answers `implementTask` itself would give if it had
 * never stopped.
 *
 * Scoped twice over, deliberately, because "re-invocation" means a specific
 * thing (T4.3.17 review): the same run picking the same task back up, not
 * every run that ever dispatched it. First, by `runId` — a `ChangeReviewed`
 * from a different run is about a different attempt, possibly on a branch an
 * operator has since reset and rebuilt from scratch, and carrying its rounds
 * in would make a deliberately restarted task look like a continuation of
 * one. Second, per declaration, by whether the commit its round reviewed is
 * still reachable from the branch tip the caller hands in — an ancestor of it
 * or equal to it, the same ancestry `lastReviewOf` (`prior-review.ts`) checks
 * before carrying a review's findings forward, generalised from equality
 * (lastReviewOf only ever carries the *last* round, which should name the
 * tip exactly) to ancestry (this carries every round, most of which name a
 * commit the tip has since grown past rather than one it still equals). A
 * declaration whose commit the branch no longer contains is about work this
 * run may have rewritten; carrying it forward would let a convention
 * declared against discarded code satisfy `decideMerge`'s undeclared-
 * deviation refusal for code nobody in this invocation ever declared
 * anything about.
 */

export interface PriorReviewBudget {
  /** Review rounds already recorded for this task, across every invocation. */
  readonly roundsSoFar: number;
  /**
   * Convention ids ever declared against this task, keyed by id and valued
   * by the label they were first declared under — the same shape
   * `implementTask`'s own `declaredSoFar` accumulates round by round.
   */
  readonly declared: ReadonlyMap<string, string>;
  /** Whether the one-time declaration extension has already been granted. */
  readonly extensionSpent: boolean;
  /**
   * How many rounds this task may take in total, the extension already
   * folded in if it was granted.
   */
  readonly attempts: number;
  /**
   * Whether the *last* recorded round was approved with nothing left
   * undeclared — the one shape `decideMerge` (`merge.ts`) would have allowed,
   * given the other three refusals it can report are already excluded by
   * construction here (see below). This is what tells a caller apart a task
   * whose budget is genuinely exhausted from one whose last round actually
   * cleared the gate, so that a checkout left behind after a merge (`cleanUp:
   * false`, or a merge `mergeChange` itself went on to refuse for some
   * reason unrelated to the review) is not reported as out of budget merely
   * because it has no round left to spend.
   */
  readonly lastRoundAllowed: boolean;
  /**
   * The log sequence number of the last recorded round, so a caller can tell
   * an operator redirect recorded *after* the budget was exhausted apart from
   * one left over from while it was still running (T4.3.17). `undefined`
   * exactly when `roundsSoFar` is `0`, since there is no round to be after.
   */
  readonly lastRoundSeq: number | undefined;
}

/** `ChangeReviewed`'s payload shape, the fields this reads. */
interface ChangeReviewedPayload {
  readonly taskId: string;
  readonly ref: string;
  readonly approved: boolean;
  readonly declaredDeviations?: readonly string[];
  readonly undeclaredDeviations?: readonly string[];
}

/**
 * Replay every `ChangeReviewed` this task has ever recorded, in order, and
 * answer where it actually stands — not where a fresh invocation would guess.
 *
 * `maxReviewAttempts` is this invocation's own configured bound, used as the
 * baseline every earlier round's grant is measured against — the same bound
 * the round that first ran would have used. This assumes every earlier
 * invocation of this task ran under the same bound: nothing recorded on the
 * log says whether an operator changed `--max-review-attempts` between two
 * invocations, and nothing here tries to detect it. The scenario this exists
 * for is a crash or a kill, not a deliberately reconfigured retry; if the
 * bound genuinely changed, the round this answers with may disagree with what
 * actually happened, same as it would for any fact this harness infers rather
 * than stores.
 *
 * An approved round reporting something undeclared is read as exactly
 * `earnsDeclarationRound` (`late-deviation.ts`)'s condition, and the stored
 * `undeclaredDeviations` — already computed once, at append time
 * (`changeReviewed`, `merge.ts`) — is read back rather than recomputed.
 *
 * `reviewer-not-independent` is excluded here by construction, not by
 * re-deriving `decideMerge`: it is refused once for the whole task before
 * any round runs (`implementTask`'s own check at the top of that function),
 * so it can never be the refusal a logged round's `decideMerge` call made.
 *
 * The other three refusals `decideMerge` can report besides an undeclared
 * deviation are *not* excluded by construction, an earlier version of this
 * doc claimed otherwise. `ChangeReviewed` is appended once CI is green for
 * that round (`checks-not-green` cannot be the refusal), but it is appended
 * *before* `decideMerge` runs (`implementTask`, `loop.ts`) and `review.ref`
 * is `reconcileRef(parsed.data.ref, tip)`, which leaves a ref naming some
 * other commit exactly as the reviewer wrote it when it does not name the
 * tip — so a round can be logged as approved, with nothing left undeclared,
 * and still have been refused `review-is-stale` (or, if CI's own verdict
 * named a different ref than this round's tip, `checks-are-stale`) by the
 * very `decideMerge` call this round's own `ChangeReviewed` preceded. Such a
 * round is not reworkable (`isReworkable`, `rework.ts`), so the loop stops
 * right there without ever granting a grace or moving `lastRoundAllowed` —
 * but this replay has no way to tell that round apart from one `decideMerge`
 * actually allowed, from the stored payload alone. It is read as if it had
 * been allowed: `lastRoundAllowed` can answer `true` for a round the loop
 * itself stopped on, and if that round also reported an undeclared
 * deviation, `earnsDeclarationRound`'s condition below can grant a
 * declaration round — or spend the one-time extension — that the loop never
 * granted. An exact fix needs the tip `decideMerge` compared against at that
 * historical moment, which nothing on the log stores (`tip` is read fresh
 * from git each round, never itself logged) and this module has no second
 * store to keep it in (ADR-4); CONV-3 is better served by stating the gap
 * than by pretending to close it with a heuristic this cannot verify.
 *
 * `isDeclarationReachable` decides, for a round's own `ref`, whether that
 * commit is still an ancestor of (or equal to) the branch this invocation is
 * resuming onto — the caller's job, not this function's, since answering it
 * means asking git something a pure replay of the log cannot (`WorktreeManager
 * .mergeBase`). A round that fails it still counts toward `roundsSoFar`,
 * `attempts` and `extensionSpent`: the session ran and the budget it spent is
 * real regardless of what later happened to its commit. Only what it
 * declared is at risk, for the reason above the type.
 */
export function priorReviewBudgetOf(
  events: readonly StoredEvent[],
  runId: string,
  taskId: string,
  maxReviewAttempts: number,
  isDeclarationReachable: (ref: string) => boolean,
): PriorReviewBudget {
  const declared = new Map<string, string>();
  let attempts = maxReviewAttempts;
  let extensionSpent = false;
  let round = 0;
  let lastRoundAllowed = false;
  let lastRoundSeq: number | undefined;

  for (const event of events) {
    if (event.type !== 'ChangeReviewed' || event.runId !== runId) {
      continue;
    }
    const payload = event.payload as ChangeReviewedPayload;
    if (payload.taskId !== taskId) {
      continue;
    }

    round += 1;
    lastRoundSeq = event.seq;
    if (isDeclarationReachable(payload.ref)) {
      for (const entry of payload.declaredDeviations ?? []) {
        declared.set(conventionIdOf(entry) ?? entry.trim(), entry);
      }
    }

    const undeclaredCount = (payload.undeclaredDeviations ?? []).length;
    lastRoundAllowed = payload.approved && undeclaredCount === 0;

    // The same test `implementTask`'s own loop applies, replayed rather than
    // re-dispatched: an approved round reporting something undeclared earns a
    // declaration round, which is a grant rather than ordinary rework only
    // once per task, spent at the cap and never refunded.
    const earnsDeclaration = payload.approved && undeclaredCount > 0;
    const declarationRound = earnsDeclaration && (round < attempts || !extensionSpent);
    if (declarationRound && round === attempts) {
      extensionSpent = true;
      attempts += 1;
    }
  }

  return {
    roundsSoFar: round,
    declared,
    extensionSpent,
    attempts,
    lastRoundAllowed,
    lastRoundSeq,
  };
}

/** `OperatorIntervened`'s payload shape, the fields this reads. */
interface OperatorIntervenedPayload {
  readonly action: string;
  readonly taskId?: string;
}

/** `TaskDispatched`'s payload shape, the field this reads. */
interface TaskDispatchedPayload {
  readonly taskId: string;
}

/**
 * The log sequence number of the most recent `TaskDispatched` this run
 * recorded under `taskId` itself *or* under one of its session-only
 * suffixes — `${taskId}-catchup`, `${taskId}-catchup-2`,
 * `${taskId}-review[-n]` — or `undefined` if none has.
 *
 * What a redirect's authorization is consumed against (below): a dispatch,
 * not a completed round, because a granted round can block before it ever
 * reaches `ChangeReviewed` (CI not green, the session itself blocked, a
 * conflict refused), and the redirect that authorized it must not still read
 * as fresh on the invocation after that.
 *
 * The suffixed ids matter here for exactly the same reason: the trunk
 * catch-up `implementTask` runs before the round loop (`catchUpAndResolve`,
 * `loop.ts`) dispatches its conflict resolver under `${taskId}-catchup`, not
 * under `taskId` itself, and can itself refuse or block without ever
 * reaching a dispatch under the bare id. Counting only the bare id left that
 * path able to re-authorize the same old redirect on every later
 * invocation — a paid resolver session each time, from one redirect,
 * forever (the leak a review of this task found). Matched by prefix plus a
 * literal hyphen, not by substring, so `taskId` `'T1'` does not also match a
 * dispatch for the unrelated task `'T10'`.
 */
function lastTaskDispatchedSeq(
  events: readonly StoredEvent[],
  runId: string,
  taskId: string,
): number | undefined {
  let last: number | undefined;
  for (const event of events) {
    if (event.type !== 'TaskDispatched' || event.runId !== runId) {
      continue;
    }
    const dispatchedId = (event.payload as TaskDispatchedPayload).taskId;
    if (dispatchedId === taskId || dispatchedId.startsWith(`${taskId}-`)) {
      last = event.seq;
    }
  }
  return last;
}

/**
 * Whether an operator redirected this task after its budget's last recorded
 * activity, authorising exactly one more round (T4.3.17).
 *
 * A task whose review budget is exhausted is not permanently unstartable
 * (ORC-5): an operator who judges the outstanding finding settled can say so
 * with `mpgm redirect <task> --note <why> --run <runId>` and re-run, and the
 * pre-dispatch refusal in `implementTask` (`loop.ts`) reads this back before
 * refusing again, rather than promising a lever (`mpgm redirect`) that a
 * refusal before any dispatch could never actually reach — the regression a
 * review of this task caught: the guard returned before `track` ever read a
 * redirect note, so the two existing at-the-cap messages that tell an
 * operator to redirect and re-run (`loop.ts`, the "held for want of a
 * declaration" and "still refuses the change" refusals) dead-ended on a
 * resumed invocation that reached this guard first.
 *
 * Scoped to the redirect's own `runId`, the same scope `OperatorIntervened`
 * itself is folded under (`reduce.ts`) — a redirect is an instruction to a
 * run, not to a task across every run that might ever dispatch it.
 *
 * "After its budget's last recorded activity" is `afterSeq` —
 * `PriorReviewBudget.lastRoundSeq`, the last completed round — joined with
 * {@link lastTaskDispatchedSeq}, the later of the two. The join is what makes
 * the authorization genuinely single-use: without it, a redirect that
 * granted a round which then blocked before completing (`ChangeReviewed`
 * never appended) would still read as "after" `lastRoundSeq` on every later
 * re-invocation, handing out the same one grant again each time — a paid
 * session per invocation, from one redirect, forever (the review finding
 * this closes). A dispatch under the task's own id, or one of its
 * session-only suffixes (`lastTaskDispatchedSeq` above — the trunk catch-up
 * this guard runs ahead of the round loop dispatches its conflict resolver
 * under `${taskId}-catchup`, not under `taskId` itself), always happens the
 * moment the granted round actually starts, whatever becomes of it
 * afterwards, so consuming the grant there bounds it to the one round it was
 * for. `undefined` when neither has happened, since nothing can be "after"
 * what has not occurred.
 */
export function redirectAuthorizesContinuation(
  events: readonly StoredEvent[],
  runId: string,
  taskId: string,
  afterSeq: number | undefined,
): boolean {
  const dispatchSeq = lastTaskDispatchedSeq(events, runId, taskId);
  const boundary =
    afterSeq === undefined
      ? dispatchSeq
      : dispatchSeq === undefined
        ? afterSeq
        : Math.max(afterSeq, dispatchSeq);
  if (boundary === undefined) {
    return false;
  }
  return events.some((event) => {
    if (
      event.type !== 'OperatorIntervened' ||
      event.runId !== runId ||
      event.seq <= boundary
    ) {
      return false;
    }
    const payload = event.payload as OperatorIntervenedPayload;
    return payload.action === 'redirect' && payload.taskId === taskId;
  });
}

/**
 * Whether `dispatchedId` is a review session's id for `taskId` — `${taskId}
 * -review` or `${taskId}-review-<n>` (`track`, `loop.ts`, round `> 1`) —
 * rather than the task's own bare id or one of its other session-only
 * suffixes (`${taskId}-catchup[-n]`).
 *
 * Exported for {@link redirectNoteIsLive} below, and for any other caller
 * that needs to tell a review dispatch apart from every other kind `track`
 * dispatches under a task.
 */
export function isReviewDispatchId(taskId: string, dispatchedId: string): boolean {
  return (
    dispatchedId === `${taskId}-review` || dispatchedId.startsWith(`${taskId}-review-`)
  );
}

/**
 * Whether `dispatchedId` is the trunk catch-up conflict resolver's id for
 * `taskId` — `${taskId}-catchup` or `${taskId}-catchup-2`
 * (`catchUpAndResolve`, `loop.ts`), the two literal suffixes that function's
 * two call sites pass — rather than the task's own bare id or an
 * implementer/repair/rework dispatch under it.
 *
 * Exported for the same reason {@link isReviewDispatchId} is: `redirectNoteIsLive`
 * below treats a resolve-conflict dispatch as never reading an implementer's
 * note, for the same reason it treats a review dispatch that way (T4.3.29),
 * and {@link redirectNoteReader} needs the same predicate `mpgm status` relies
 * on to name which dispatch actually spent a note, rather than a second rule
 * that could drift from this one.
 */
export function isResolveConflictDispatchId(
  taskId: string,
  dispatchedId: string,
): boolean {
  return dispatchedId === `${taskId}-catchup` || dispatchedId === `${taskId}-catchup-2`;
}

/**
 * The first dispatch, if any, that has already spent `taskId`'s redirect
 * note recorded at log sequence `redirectSeq` — the single rule
 * {@link redirectNoteIsLive} below is built from, and the rule `mpgm status`
 * (`cli/commands.ts`, T4.3.29) reads back to name the dispatch that read a
 * note rather than only whether one did, so the two surfaces cannot disagree
 * about what counts as a read.
 *
 * "Spent it" means: the first `TaskDispatched` after `redirectSeq`, for this
 * run and this task (by bare id or a non-review, non-resolve-conflict
 * session-only suffix — `lastTaskDispatchedSeq`'s own matching, repeated
 * here rather than shared with it because that function answers a different
 * question, "when did this task last move at all", for `redirectAuthorizesContinuation`'s
 * unrelated "one redirect buys one round" accounting, which still counts a
 * catch-up dispatch as activity). `undefined` when nothing has.
 */
export function redirectNoteReader(
  events: readonly StoredEvent[],
  runId: string,
  taskId: string,
  redirectSeq: number,
): { readonly dispatchedId: string; readonly seq: number } | undefined {
  for (const event of events) {
    if (
      event.type !== 'TaskDispatched' ||
      event.runId !== runId ||
      event.seq <= redirectSeq
    ) {
      continue;
    }
    const dispatchedId = (event.payload as TaskDispatchedPayload).taskId;
    if (
      (dispatchedId === taskId || dispatchedId.startsWith(`${taskId}-`)) &&
      !isReviewDispatchId(taskId, dispatchedId) &&
      !isResolveConflictDispatchId(taskId, dispatchedId)
    ) {
      return { dispatchedId, seq: event.seq };
    }
  }
  return undefined;
}

/**
 * Whether an operator's redirect note for `taskId`, recorded at log sequence
 * `redirectSeq`, is still the note the session about to be dispatched as
 * `kind` should read (T4.3.27).
 *
 * A note is addressed to the implementer, never to the review that later
 * judges what the implementer produced — the finding this closes: on
 * 2026-11-23, a note written "for the next implementing session" reached
 * both reviewers of T4.3.22 too, as an instruction neither of their roles was
 * named in. So `kind === 'review'` answers `false` unconditionally below,
 * not merely "not yet" — a review dispatched the moment after the redirect
 * landed gets nothing either, the same as one dispatched an hour later.
 *
 * `kind === 'resolve-conflict'` answers `false` the same way, since T4.3.29:
 * the trunk catch-up conflict resolver (`catchUpAndResolve`, `loop.ts`) runs
 * under the implementer's role but on a prompt `renderConflict` builds from
 * the conflicted files alone, reconciling two sides of a merge rather than
 * doing the work the operator's note is about. Until this, it counted as an
 * ordinary read by nothing more deliberate than matching dispatch ids the
 * same way {@link lastTaskDispatchedSeq} does, so a resolver dispatched ahead
 * of the round loop on a re-run (`implementTask`, `loop.ts` — the catch-up
 * merge runs before any session) could read a note the operator wrote for
 * the implementer, off a prompt that never mentions the task's own feature
 * work, and leave it already spent by the time the implementing session that
 * was actually meant to see it ran — with no signal anywhere that this had
 * happened. The audience mismatch is the same shape the 2026-11-23 incident
 * above closed for review; this closes it for the other session kind that
 * can land between a redirect and the session it was written for.
 *
 * For every other kind, the note lives only until the first *other* such
 * session dispatched since the redirect landed. That is deliberately not
 * "the very next dispatch of any kind": a review or a resolve-conflict
 * dispatch in between does not count as having read the note (neither was
 * ever shown it), so the note is still there, unread, for the next
 * implement/repair/rework session that can actually act on it — which is
 * what let a rework round re-read "make no other change" after a review had
 * already rejected the commit the note was written for, with no implementer
 * session in between to have spent it on. Once a non-review,
 * non-resolve-conflict session *has* run since the redirect, though, the
 * note does not resurface for the round's later rework or any later round —
 * the single read it buys (T4.3.17 binds the same redirect's *continuation*
 * to one round; this binds its *content* to one session) is already spent,
 * and only a fresh redirect writes a new one.
 *
 * Built from {@link redirectNoteReader} rather than its own scan, so `mpgm
 * status` can ask the identical question this answers without a second rule
 * that could drift from it (T4.3.29).
 *
 * A note scoped by the operator to a particular session kind, or to the next
 * `N` dispatches rather than the next one, was not built instead: either
 * needs a new flag on `mpgm redirect` (`--kind`, `--count`) that is more to
 * type, more to get wrong (a kind an operator misspells, or a count that
 * outlives the session it was meant for exactly the way the unbounded note
 * T4.3.27 replaced did), and more surface for `intervene` to validate, for a
 * problem the kernel can already decide correctly on its own — which session
 * kinds are not the implementer is a fact about the loop's own session
 * shapes, not something every redirecting operator should have to know and
 * state by hand. The refusal stands on record beside the choice actually
 * made, the same as T4.3.27 recorded its refusal of a standing, unbounded
 * note in `intervene`'s own doc (`cli/commands.ts`).
 */
export function redirectNoteIsLive(
  events: readonly StoredEvent[],
  runId: string,
  taskId: string,
  redirectSeq: number,
  kind: SessionKind,
): boolean {
  if (kind === 'review' || kind === 'resolve-conflict') {
    return false;
  }
  return redirectNoteReader(events, runId, taskId, redirectSeq) === undefined;
}
