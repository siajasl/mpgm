#!/usr/bin/env node
/**
 * A synchronous write to fd 2 that cannot itself kill the process (T4.3.31).
 *
 * Pulled out of `bin/dist-freshness.mjs` so the retry logic below can be
 * driven directly in a unit test, with `node:fs`'s `writeSync` mocked to
 * throw — the one shape no amount of spawning a real child process can
 * reproduce on demand, since `EAGAIN` on a non-blocking pipe depends on
 * timing and platform the suite cannot control.
 *
 * `writeSync` rather than `process.stderr.write` (T4.3.25 rework, finding
 * 3): a piped stderr is written asynchronously on macOS, and neither
 * `process.exit(1)` nor the normal continuation that follows a warning
 * waits for that write to land, so a message from a process spawned with
 * piped stderr could be lost. A synchronous write to fd 2 cannot be dropped
 * that way — except that `writeSync` on a non-blocking pipe can itself raise
 * `EAGAIN` when the reader has not yet drained what is already buffered,
 * which is exactly what this module exists to survive.
 *
 * Found by the review that approved T4.3.25 (seq 27355, d32ad55): an
 * uncaught throw from that write used to kill the process outright — on
 * `bin/dist-freshness.mjs`'s exempt-verb path, the very invocation the
 * exemption exists to let through (HIL-3); on its refusal path, the process
 * still exited non-zero but lost the message naming the fix (CONV-3).
 *
 * `EAGAIN` on a pipe is transient — the condition clears once the reader
 * drains it — so this retries a bounded number of times rather than giving
 * up after the first. The retries are cheap best-effort and nothing more:
 * they are immediate, with no sleep or yield between them, so they do not
 * wait for the reader to be scheduled and a pipe that is still full after
 * twenty attempts loses the message (T4.3.31 review, round 1, finding 3 —
 * an earlier version of this paragraph claimed the budget covered the
 * microseconds a drain takes, which 20 synchronous attempts do not span).
 * Buying more than that would mean blocking the process on a diagnostic,
 * which is the wrong trade for a line whose loss, by this module's own
 * contract below, must change nothing. Any other failure (a closed fd,
 * `EPIPE`) is not transient and is
 * given up on immediately. Either way, a write that never lands is
 * swallowed, not rethrown: this is only a diagnostic, and failing to print
 * one must never change a verdict its caller already reached — the caller
 * decides the exit code, not this function.
 */
import { writeSync } from 'node:fs';

/** Bounded so a persistently un-drained pipe cannot spin this forever. */
const MAX_ATTEMPTS = 20;

export function writeStderr(message, attempts = MAX_ATTEMPTS) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      writeSync(2, message);
      return;
    } catch (cause) {
      if (!(cause instanceof Error) || cause.code !== 'EAGAIN') {
        return;
      }
    }
  }
}
