import { describe, expect, it } from 'vitest';
import type { StoredEvent } from '../event/envelope.js';
import {
  isReviewDispatchId,
  isResolveConflictDispatchId,
  priorReviewBudgetOf,
  redirectAuthorizesContinuation,
  redirectNoteIsLive,
  redirectNoteReader,
} from './review-budget.js';

const ALWAYS_REACHABLE = () => true;
const NEVER_REACHABLE = () => false;

/** A minimal `TaskDispatched` event, the only type `redirectNoteIsLive` and
 * `redirectAuthorizesContinuation` read besides `OperatorIntervened`. */
function dispatched(seq: number, taskId = 'T1', runId = 'r'): StoredEvent {
  return {
    seq,
    ts: new Date().toISOString(),
    runId,
    type: 'TaskDispatched',
    schemaVersion: 1,
    payload: { taskId, role: 'implementer', model: 'claude' },
  };
}

/** A minimal `ChangeReviewed` event, the only type this reads. */
function changeReviewed(
  payload: {
    readonly taskId: string;
    readonly ref?: string;
    readonly approved: boolean;
    readonly declaredDeviations?: readonly string[];
    readonly undeclaredDeviations?: readonly string[];
  },
  options: { readonly seq?: number; readonly runId?: string } = {},
): StoredEvent {
  return {
    seq: options.seq ?? 0,
    ts: new Date().toISOString(),
    runId: options.runId ?? 'r',
    type: 'ChangeReviewed',
    schemaVersion: 1,
    payload: { ref: 'deadbeef', ...payload },
  };
}

describe('priorReviewBudgetOf', () => {
  it('answers a fresh task as having spent nothing', () => {
    const budget = priorReviewBudgetOf([], 'r', 'T1', 1, ALWAYS_REACHABLE);
    expect(budget.roundsSoFar).toBe(0);
    expect(budget.declared.size).toBe(0);
    expect(budget.extensionSpent).toBe(false);
    expect(budget.attempts).toBe(1);
    expect(budget.lastRoundAllowed).toBe(false);
  });

  it('ignores another task’s rounds entirely', () => {
    const events = [
      changeReviewed({ taskId: 'T2', approved: false, undeclaredDeviations: ['CONV-1'] }),
    ];
    const budget = priorReviewBudgetOf(events, 'r', 'T1', 1, ALWAYS_REACHABLE);
    expect(budget.roundsSoFar).toBe(0);
  });

  it('ignores another run’s rounds entirely, even for the same task (T4.3.17)', () => {
    const events = [
      changeReviewed({ taskId: 'T1', approved: false }, { runId: 'abandoned-run' }),
    ];
    const budget = priorReviewBudgetOf(events, 'r', 'T1', 1, ALWAYS_REACHABLE);
    expect(budget.roundsSoFar).toBe(0);
    expect(budget.declared.size).toBe(0);
  });

  it('counts a plain rejection as a spent round, nothing more', () => {
    const events = [changeReviewed({ taskId: 'T1', approved: false })];
    const budget = priorReviewBudgetOf(events, 'r', 'T1', 2, ALWAYS_REACHABLE);
    expect(budget.roundsSoFar).toBe(1);
    expect(budget.extensionSpent).toBe(false);
    expect(budget.attempts).toBe(2);
  });

  it(
    'replays the once-per-task declaration grace exactly as the loop would ' +
      'have granted it (T4.3.17)',
    () => {
      // Round 1 of a budget of 1: approved, with CONV-1 undeclared — the
      // shape that earns the grace at the cap.
      const round1 = changeReviewed({
        taskId: 'T1',
        approved: true,
        declaredDeviations: [],
        undeclaredDeviations: ['CONV-1'],
      });
      // The grace round: the author declares CONV-1. Round 2 (the new cap)
      // approves again, reporting CONV-1 (now declared) and a fresh CONV-6
      // (not), so only CONV-6 is undeclared.
      const round2 = changeReviewed({
        taskId: 'T1',
        approved: true,
        declaredDeviations: ['CONV-1'],
        undeclaredDeviations: ['CONV-6'],
      });

      const budget = priorReviewBudgetOf(
        [round1, round2],
        'r',
        'T1',
        1,
        ALWAYS_REACHABLE,
      );

      expect(budget.roundsSoFar).toBe(2);
      // The extension was spent granting round 1's grace, not available for
      // round 2's fresh CONV-6 — same as `implementTask`'s own bound.
      expect(budget.extensionSpent).toBe(true);
      expect(budget.attempts).toBe(2);
      // What round 1's grace actually bought: CONV-1 is remembered as
      // declared, not merely that a round happened.
      expect([...budget.declared.keys()]).toStrictEqual(['CONV-1']);
      // Round 2 still has something undeclared (CONV-6), so the gate would
      // not have allowed it.
      expect(budget.lastRoundAllowed).toBe(false);
    },
  );

  it('reports the last round allowed when nothing is left undeclared', () => {
    const events = [
      changeReviewed({
        taskId: 'T1',
        approved: true,
        declaredDeviations: [],
        undeclaredDeviations: [],
      }),
    ];
    const budget = priorReviewBudgetOf(events, 'r', 'T1', 1, ALWAYS_REACHABLE);
    expect(budget.lastRoundAllowed).toBe(true);
  });

  it(
    'does not carry a declaration whose round reviewed a commit the branch ' +
      'no longer contains (T4.3.17)',
    () => {
      const events = [
        changeReviewed({
          taskId: 'T1',
          ref: 'rewritten-commit',
          approved: true,
          declaredDeviations: ['CONV-1'],
          undeclaredDeviations: [],
        }),
      ];
      // The round still counts — the session ran and the budget it spent is
      // real — but nothing it declared is trusted, because the caller
      // answers that its commit is gone.
      const budget = priorReviewBudgetOf(events, 'r', 'T1', 2, NEVER_REACHABLE);
      expect(budget.roundsSoFar).toBe(1);
      expect(budget.declared.size).toBe(0);
    },
  );

  it(
    'pins a documented gap: a round decideMerge would have refused as ' +
      'review-is-stale is replayed as allowed (T4.3.17)',
    () => {
      // `ChangeReviewed` is appended before `decideMerge` runs, so a round
      // can be logged exactly like this — approved, nothing left
      // undeclared — and still have been the round `isReworkable` sent back
      // for naming a commit that was not the tip. Nothing in the stored
      // payload distinguishes it from a round that genuinely cleared the
      // gate, which is the gap the doc above now states rather than hides.
      const events = [
        changeReviewed({
          taskId: 'T1',
          ref: 'stale-ref-not-the-tip',
          approved: true,
          declaredDeviations: [],
          undeclaredDeviations: [],
        }),
      ];
      const budget = priorReviewBudgetOf(events, 'r', 'T1', 1, ALWAYS_REACHABLE);
      // What the gap actually produces: this reads as a round the gate
      // allowed, though `decideMerge` itself refused it `review-is-stale`
      // and the loop stopped there without granting anything.
      expect(budget.lastRoundAllowed).toBe(true);
    },
  );

  it(
    'answers lastRoundSeq as this run’s last matching round, not the first ' +
      'and not one from another task or another run (T4.3.17)',
    () => {
      // Distinct, deliberately out-of-order-looking seqs so that returning
      // the first match, the count of matches, or a stray other task's or
      // other run's round would all produce a different, wrong number than
      // the real boundary at seq 40.
      const events = [
        changeReviewed({ taskId: 'T1', approved: false }, { seq: 10 }),
        // A later round for an unrelated task must not move the answer.
        changeReviewed({ taskId: 'T2', approved: false }, { seq: 20 }),
        changeReviewed({ taskId: 'T1', approved: false }, { seq: 30 }),
        // A later round for the same task but a different run must not
        // move it either — this is the scoping `priorReviewBudgetOf`'s own
        // doc calls out, re-asserted here on the field the redirect named.
        changeReviewed(
          { taskId: 'T1', approved: false },
          { seq: 35, runId: 'abandoned-run' },
        ),
        changeReviewed(
          { taskId: 'T1', approved: true, undeclaredDeviations: [] },
          { seq: 40 },
        ),
      ];
      const budget = priorReviewBudgetOf(events, 'r', 'T1', 3, ALWAYS_REACHABLE);
      expect(budget.roundsSoFar).toBe(3);
      expect(budget.lastRoundSeq).toBe(40);
    },
  );

  it('answers lastRoundSeq as undefined when the task has no round yet', () => {
    const budget = priorReviewBudgetOf([], 'r', 'T1', 1, ALWAYS_REACHABLE);
    expect(budget.roundsSoFar).toBe(0);
    expect(budget.lastRoundSeq).toBeUndefined();
  });
});

describe('redirectAuthorizesContinuation', () => {
  function intervened(
    payload: { readonly action: string; readonly taskId?: string },
    options: { readonly seq: number; readonly runId?: string },
  ): StoredEvent {
    return {
      seq: options.seq,
      ts: new Date().toISOString(),
      runId: options.runId ?? 'r',
      type: 'OperatorIntervened',
      schemaVersion: 2,
      payload,
    };
  }

  it('answers false when no round has run yet', () => {
    const events = [intervened({ action: 'redirect', taskId: 'T1' }, { seq: 1 })];
    expect(redirectAuthorizesContinuation(events, 'r', 'T1', undefined)).toBe(false);
  });

  it('answers false for a redirect logged before the exhausted round', () => {
    const events = [intervened({ action: 'redirect', taskId: 'T1' }, { seq: 1 })];
    expect(redirectAuthorizesContinuation(events, 'r', 'T1', 5)).toBe(false);
  });

  it('answers true for a redirect logged after the exhausted round', () => {
    const events = [intervened({ action: 'redirect', taskId: 'T1' }, { seq: 9 })];
    expect(redirectAuthorizesContinuation(events, 'r', 'T1', 5)).toBe(true);
  });

  it('answers false for a redirect from a different run', () => {
    const events = [
      intervened({ action: 'redirect', taskId: 'T1' }, { seq: 9, runId: 'other-run' }),
    ];
    expect(redirectAuthorizesContinuation(events, 'r', 'T1', 5)).toBe(false);
  });

  it('answers false for a redirect naming a different task', () => {
    const events = [intervened({ action: 'redirect', taskId: 'T2' }, { seq: 9 })];
    expect(redirectAuthorizesContinuation(events, 'r', 'T1', 5)).toBe(false);
  });

  it('ignores a pause or resume logged after the exhausted round', () => {
    const events = [intervened({ action: 'pause' }, { seq: 9 })];
    expect(redirectAuthorizesContinuation(events, 'r', 'T1', 5)).toBe(false);
  });

  it(
    'does not re-authorize once the granted round has dispatched, even if ' +
      'it never reached a review (T4.3.17)',
    () => {
      const redirect = intervened({ action: 'redirect', taskId: 'T1' }, { seq: 9 });
      // The redirect at seq 9 authorizes the round that dispatches at seq
      // 10 — but that round blocks (CI, a kill, a conflict) before ever
      // appending `ChangeReviewed`, so `afterSeq` (still 5, the old
      // exhausted round) has not moved. Without consuming on the dispatch
      // itself, this same redirect would authorize indefinitely.
      const events = [redirect, dispatched(10)];
      expect(redirectAuthorizesContinuation(events, 'r', 'T1', 5)).toBe(false);
    },
  );

  it(
    'still authorizes when the dispatch it is consumed against belongs to ' +
      'a different task or run (T4.3.17)',
    () => {
      const redirect = intervened({ action: 'redirect', taskId: 'T1' }, { seq: 9 });
      const events = [redirect, dispatched(10, 'T2'), dispatched(11, 'T1', 'other-run')];
      expect(redirectAuthorizesContinuation(events, 'r', 'T1', 5)).toBe(true);
    },
  );

  it(
    'does not re-authorize once the granted round dispatched a trunk ' +
      'catch-up conflict resolver, which runs under a session-only suffix ' +
      'rather than the bare task id (T4.3.17)',
    () => {
      const redirect = intervened({ action: 'redirect', taskId: 'T1' }, { seq: 9 });
      // `catchUpAndResolve` dispatches its conflict resolver under
      // `${taskId}-catchup`, not `taskId` itself, and can refuse or block
      // before the round ever dispatches under the bare id — the leak a
      // review of this task found: without matching the suffix, this same
      // redirect would keep reading as fresh on every later invocation.
      const events = [redirect, dispatched(10, 'T1-catchup')];
      expect(redirectAuthorizesContinuation(events, 'r', 'T1', 5)).toBe(false);
    },
  );

  it(
    'does not treat an unrelated task whose id merely starts with the ' +
      'same prefix as a dispatch of this one (T4.3.17)',
    () => {
      const redirect = intervened({ action: 'redirect', taskId: 'T1' }, { seq: 9 });
      // 'T10' starts with 'T1' but not with 'T1-', so it must not consume a
      // redirect that names 'T1'.
      const events = [redirect, dispatched(10, 'T10')];
      expect(redirectAuthorizesContinuation(events, 'r', 'T1', 5)).toBe(true);
    },
  );
});

describe('isReviewDispatchId', () => {
  it('matches the first review round and later numbered rounds', () => {
    expect(isReviewDispatchId('T1', 'T1-review')).toBe(true);
    expect(isReviewDispatchId('T1', 'T1-review-2')).toBe(true);
  });

  it('does not match the bare task id or its other session-only suffixes', () => {
    expect(isReviewDispatchId('T1', 'T1')).toBe(false);
    expect(isReviewDispatchId('T1', 'T1-catchup')).toBe(false);
    expect(isReviewDispatchId('T1', 'T1-catchup-2')).toBe(false);
  });

  it('does not match an unrelated task whose id merely shares the prefix', () => {
    expect(isReviewDispatchId('T1', 'T10-review')).toBe(false);
  });
});

describe('redirectNoteIsLive (T4.3.27)', () => {
  it('is live for the very next session when nothing has dispatched since the redirect', () => {
    const events: StoredEvent[] = [];
    expect(redirectNoteIsLive(events, 'r', 'T1', 9, 'implement')).toBe(true);
  });

  it('is never live for a review session, however soon after the redirect', () => {
    // The finding this closes: a note written for "the next implementing
    // session" reached both reviewers of T4.3.22 too. A review dispatched
    // the instant after the redirect lands gets nothing, the same as one
    // dispatched later.
    const events: StoredEvent[] = [];
    expect(redirectNoteIsLive(events, 'r', 'T1', 9, 'review')).toBe(false);
  });

  it('goes dark for every later session once one non-review session has dispatched', () => {
    // The implementing session the redirect was written for reads it once
    // (`dispatched(10)`); a later repair or rework round for the same task
    // must not read it again (T4.3.17's "one redirect, one round", applied
    // here to the note's content rather than its continuation).
    const events = [dispatched(10)];
    expect(redirectNoteIsLive(events, 'r', 'T1', 9, 'repair')).toBe(false);
    expect(redirectNoteIsLive(events, 'r', 'T1', 9, 'rework')).toBe(false);
  });

  it('stays live across a review session that never read it, for the implementer session after', () => {
    // A review dispatched between the redirect and the first implementer
    // session does not spend the note — it was never shown it — so the
    // rework round that follows the review's rejection still gets it.
    const events = [dispatched(10, 'T1-review')];
    expect(redirectNoteIsLive(events, 'r', 'T1', 9, 'rework')).toBe(true);
  });

  it('is never live for a resolve-conflict session, however soon after the redirect (T4.3.29)', () => {
    // The same audience mismatch T4.3.27 closed for review: the trunk
    // catch-up conflict resolver runs under the implementer's role but on a
    // prompt built from the conflicted files alone, not the task's feature
    // work the note is about.
    const events: StoredEvent[] = [];
    expect(redirectNoteIsLive(events, 'r', 'T1', 9, 'resolve-conflict')).toBe(false);
  });

  it('does not let the trunk catch-up conflict resolver spend the note, by its session-only suffix (T4.3.29)', () => {
    // Reverses the pre-T4.3.29 rule: a resolver dispatched ahead of the round
    // loop on a re-run (`catchUpAndResolve`, `loop.ts`) must not silently
    // consume a note the operator wrote for the implementer — the note stays
    // live for the implementing session that actually follows it.
    const events = [dispatched(10, 'T1-catchup')];
    expect(redirectNoteIsLive(events, 'r', 'T1', 9, 'implement')).toBe(true);
  });

  it('stays live across a resolve-conflict dispatch for the rework round after it, the same as review (T4.3.29)', () => {
    const events = [dispatched(10, 'T1-catchup-2')];
    expect(redirectNoteIsLive(events, 'r', 'T1', 9, 'rework')).toBe(true);
  });

  it('ignores a dispatch recorded before the redirect, or for a different run or task', () => {
    const events = [
      dispatched(5),
      dispatched(10, 'T1', 'other-run'),
      dispatched(10, 'T2'),
    ];
    expect(redirectNoteIsLive(events, 'r', 'T1', 9, 'implement')).toBe(true);
  });

  it('does not treat an unrelated task whose id merely shares the prefix as a read', () => {
    const events = [dispatched(10, 'T10')];
    expect(redirectNoteIsLive(events, 'r', 'T1', 9, 'implement')).toBe(true);
  });
});

describe('isResolveConflictDispatchId (T4.3.29)', () => {
  it('matches the two literal suffixes catchUpAndResolve dispatches under', () => {
    expect(isResolveConflictDispatchId('T1', 'T1-catchup')).toBe(true);
    expect(isResolveConflictDispatchId('T1', 'T1-catchup-2')).toBe(true);
  });

  it('does not match the bare task id, a review dispatch, or an unrelated task', () => {
    expect(isResolveConflictDispatchId('T1', 'T1')).toBe(false);
    expect(isResolveConflictDispatchId('T1', 'T1-review')).toBe(false);
    expect(isResolveConflictDispatchId('T1', 'T10-catchup')).toBe(false);
  });
});

describe('redirectNoteReader (T4.3.29)', () => {
  it('reports no reader when nothing has dispatched since the redirect', () => {
    expect(redirectNoteReader([], 'r', 'T1', 9)).toBeUndefined();
  });

  it('names the first non-review, non-resolve-conflict dispatch as the reader', () => {
    const events = [dispatched(10)];
    expect(redirectNoteReader(events, 'r', 'T1', 9)).toEqual({
      dispatchedId: 'T1',
      seq: 10,
    });
  });

  it('skips a review dispatch and a resolve-conflict dispatch to find the real reader', () => {
    const events = [
      dispatched(10, 'T1-review'),
      dispatched(11, 'T1-catchup'),
      dispatched(12, 'T1-repair-2'),
    ];
    expect(redirectNoteReader(events, 'r', 'T1', 9)).toEqual({
      dispatchedId: 'T1-repair-2',
      seq: 12,
    });
  });

  it('is the rule redirectNoteIsLive is built from, for every non-special kind', () => {
    // Same scenario, two surfaces: `mpgm status` (via this function) and the
    // loop's own dispatch guard (via `redirectNoteIsLive`) must agree.
    const events = [dispatched(10, 'T1-catchup')];
    expect(redirectNoteReader(events, 'r', 'T1', 9)).toBeUndefined();
    expect(redirectNoteIsLive(events, 'r', 'T1', 9, 'implement')).toBe(true);

    const spent = [dispatched(10)];
    expect(redirectNoteReader(spent, 'r', 'T1', 9)).toEqual({
      dispatchedId: 'T1',
      seq: 10,
    });
    expect(redirectNoteIsLive(spent, 'r', 'T1', 9, 'repair')).toBe(false);
  });
});
