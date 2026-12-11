import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { fixtureGitEnv } from './git-fixture-env.js';

/**
 * T4.3.34: proves the mechanism the rest of the suite relies on, rather
 * than just asserting its presence.
 *
 * `src/test/setup/disable-global-git-config.ts` forces `GIT_CONFIG_GLOBAL`
 * and `GIT_CONFIG_SYSTEM` to `/dev/null` for the whole test process, and
 * `fixtureGitEnv()` does the same per fixture — so a fixture commit never
 * sees the global `commit.gpgsign = true` that sent T4.3.28 (seq 27825)
 * and T4.3.31 (seq 28247, and seq 28280's reviewer exhausting its 1800s
 * wall-clock budget chasing it) through gpg under load.
 *
 * The hostile "home" built below never touches the real operator's own
 * git configuration — it is a config this test writes itself, so the
 * failure mode is reproduced deterministically rather than depending on
 * whatever happens to be in whoever's `~/.gitconfig` runs the suite.
 */

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

/** `env`, with `HOME` pointed at `home` and `XDG_CONFIG_HOME` cleared so `HOME` is what resolves a "global" git config. */
function withHome(env: NodeJS.ProcessEnv, home: string): NodeJS.ProcessEnv {
  const { XDG_CONFIG_HOME: _xdg, ...rest } = env;
  return { ...rest, HOME: home };
}

/** `env`, with the two isolating variables removed — "as if the isolation had never been applied". */
function withoutIsolation(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const { GIT_CONFIG_GLOBAL: _global, GIT_CONFIG_SYSTEM: _system, ...rest } = env;
  return rest;
}

/**
 * A fake home directory whose global git config signs every commit through
 * a program that always fails — standing in for the "gpg: signing failed:
 * Cannot allocate memory" T4.3.28 and T4.3.31 hit under load, without this
 * test depending on gpg being installed, configured, or behaving the same
 * way twice.
 */
function hostileHome(): string {
  const home = mkdtempSync(join(tmpdir(), 'mpgm-hostile-home-'));
  tempDirs.push(home);
  const signer = join(home, 'always-fails-to-sign');
  writeFileSync(
    signer,
    ['#!/bin/sh', 'echo "signing failed: Cannot allocate memory" >&2', 'exit 1', ''].join(
      '\n',
    ),
  );
  chmodSync(signer, 0o755);
  writeFileSync(
    join(home, '.gitconfig'),
    [
      '[commit]',
      '\tgpgsign = true',
      '[gpg]',
      `\tprogram = ${signer}`,
      '[user]',
      '\tname = Whoever Runs The Suite',
      '\temail = whoever@example.invalid',
      '',
    ].join('\n'),
  );
  return home;
}

/** A repository with one file staged, but nothing committed yet. */
function stagedRepo(env: NodeJS.ProcessEnv): string {
  const dir = mkdtempSync(join(tmpdir(), 'mpgm-isolation-'));
  tempDirs.push(dir);
  const run = (args: string[]): void => {
    execFileSync('git', args, { cwd: dir, env });
  };
  run(['init', '--quiet', '--initial-branch=main']);
  // A *local* identity only: what is under test is whether a *global*
  // config's gpgsign and gpg.program reach this repository, not whether a
  // local one does.
  run(['config', 'user.email', 'test@example.com']);
  run(['config', 'user.name', 'Test']);
  writeFileSync(join(dir, 'README.md'), '# sample\n');
  run(['add', '--all']);
  return dir;
}

function commit(dir: string, env: NodeJS.ProcessEnv): { code: number; stderr: string } {
  try {
    execFileSync('git', ['commit', '-m', 'initial'], { cwd: dir, env, encoding: 'utf8' });
    return { code: 0, stderr: '' };
  } catch (error) {
    const failure = error as { status?: number; stderr?: string };
    return { code: failure.status ?? 1, stderr: failure.stderr ?? '' };
  }
}

describe('fixture isolation from whoever runs the suite (T4.3.34)', () => {
  it('a fixture commit fails the way T4.3.28 and T4.3.31 did, on a host whose global config signs everything, when the isolation is removed', () => {
    const home = hostileHome();
    const env = withoutIsolation(withHome(process.env, home));
    const dir = stagedRepo(env);

    const result = commit(dir, env);

    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain('signing failed');
  });

  it('fixtureGitEnv() defeats that same hostile global config', () => {
    const home = hostileHome();
    const env = withHome(fixtureGitEnv(), home);
    const dir = stagedRepo(env);

    const result = commit(dir, env);

    expect(result.code).toBe(0);
    expect(result.stderr).toBe('');
  });

  it('fixtureGitEnv() forces GIT_CONFIG_GLOBAL and GIT_CONFIG_SYSTEM to /dev/null', () => {
    const env = fixtureGitEnv();
    expect(env.GIT_CONFIG_GLOBAL).toBe('/dev/null');
    expect(env.GIT_CONFIG_SYSTEM).toBe('/dev/null');
  });

  it("the suite's own process already carries the isolation before this file's own code ran", () => {
    // Set by src/test/setup/disable-global-git-config.ts, wired in through
    // vitest.config.ts's setupFiles — so a test file that creates a
    // repository and calls `git commit` without ever importing
    // fixtureGitEnv() is isolated anyway. Removing that wiring, or either
    // line in that file, fails this assertion.
    expect(process.env.GIT_CONFIG_GLOBAL).toBe('/dev/null');
    expect(process.env.GIT_CONFIG_SYSTEM).toBe('/dev/null');
  });
});
