import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * T4.3.31 — found by the review that approved T4.3.25 (seq 27355, d32ad55):
 * `bin/dist-freshness.mjs` used to call `writeSync(2, ...)` directly and
 * uncaught, in both the refusal path and the exempt-verb warning. `writeSync`
 * on a non-blocking pipe can raise `EAGAIN`, and nothing in the real file
 * system or a spawned child process lets this suite force that condition on
 * demand — it depends on timing and platform. `node:fs` is mocked instead,
 * so `writeStderr`'s retry loop is driven directly rather than hoped for.
 *
 * `vi.mock` is hoisted above the import below, so `bin/stderr-writer.mjs`
 * sees the mocked `writeSync` from its own first `import { writeSync } from
 * 'node:fs'` — exactly the live binding the real module uses.
 */

const writeSyncMock = vi.fn();

vi.mock('node:fs', () => ({
  writeSync: (...args: unknown[]): void => {
    writeSyncMock(...args);
  },
}));

afterEach(() => {
  writeSyncMock.mockReset();
});

function eagain(): Error {
  const error = new Error('EAGAIN: resource temporarily unavailable, write');
  (error as NodeJS.ErrnoException).code = 'EAGAIN';
  return error;
}

function epipe(): Error {
  const error = new Error('EPIPE: broken pipe, write');
  (error as NodeJS.ErrnoException).code = 'EPIPE';
  return error;
}

/**
 * The shape of `bin/stderr-writer.mjs`'s one export — asserted once here,
 * rather than at every dynamic `import()` below, which has no declaration
 * file for TypeScript to check against and would otherwise type each import
 * as `any`.
 */
interface StderrWriterModule {
  readonly writeStderr: (message: string, attempts?: number) => void;
}

async function loadWriteStderr(): Promise<StderrWriterModule['writeStderr']> {
  // @ts-expect-error -- bin/*.mjs carries no declaration file, which is fine
  // everywhere else in this project because nothing else imports one from a
  // .ts module; this suite is the one exception (see the module doc above).
  const loaded: unknown = await import('../../bin/stderr-writer.mjs');
  return (loaded as StderrWriterModule).writeStderr;
}

describe('writeStderr survives a failing fd-2 write (T4.3.31)', () => {
  it('writes once and returns when the first attempt succeeds', async () => {
    writeSyncMock.mockReturnValue(undefined);
    const writeStderr = await loadWriteStderr();

    writeStderr('hello\n');

    expect(writeSyncMock).toHaveBeenCalledTimes(1);
    expect(writeSyncMock).toHaveBeenCalledWith(2, 'hello\n');
  });

  it('retries past EAGAIN and succeeds once the pipe drains, without throwing', async () => {
    writeSyncMock
      .mockImplementationOnce(() => {
        throw eagain();
      })
      .mockImplementationOnce(() => {
        throw eagain();
      })
      .mockImplementationOnce(() => undefined);
    const writeStderr = await loadWriteStderr();

    // Fails against a `writeStderr` that does not retry — a bare
    // `writeSync(2, ...)` with no try/catch, which is the shape this helper
    // replaced: that throws on the first `EAGAIN` and never reaches a
    // third, successful call. What this suite checks is the helper, not its
    // callers: that `bin/dist-freshness.mjs` still routes both of its
    // messages through it is asserted statically, over the file's text, in
    // `dist-freshness-wiring.test.ts` (T4.3.31 review, round 1, finding 1).
    expect(() => {
      writeStderr('hello\n');
    }).not.toThrow();
    expect(writeSyncMock).toHaveBeenCalledTimes(3);
  });

  it('gives up silently, without throwing, once EAGAIN persists past the retry budget', async () => {
    writeSyncMock.mockImplementation(() => {
      throw eagain();
    });
    const writeStderr = await loadWriteStderr();

    expect(() => {
      writeStderr('hello\n', 5);
    }).not.toThrow();
    // Bounded: a persistently un-drained pipe must not spin forever.
    expect(writeSyncMock).toHaveBeenCalledTimes(5);
  });

  it('gives up after one attempt, without throwing, on a non-EAGAIN failure', async () => {
    writeSyncMock.mockImplementation(() => {
      throw epipe();
    });
    const writeStderr = await loadWriteStderr();

    // EPIPE is not transient — retrying it would only waste the budget on a
    // failure retrying can never fix.
    expect(() => {
      writeStderr('hello\n');
    }).not.toThrow();
    expect(writeSyncMock).toHaveBeenCalledTimes(1);
  });
});
