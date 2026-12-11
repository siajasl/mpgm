/**
 * Every fixture repository the suite creates is isolated from whoever is
 * running it, before any test file's own code runs (T4.3.34).
 *
 * A global `commit.gpgsign = true` sends every fixture commit through gpg;
 * under load gpg answers "signing failed: Cannot allocate memory" rather
 * than succeeding, and the failure looks like a bug in the code under test
 * rather than in the host that ran it. T4.3.28 (seq 27825, 6 failures
 * inside `newRepo()`) and T4.3.31 (seq 28247, 16 failures, and seq 28280's
 * reviewer running out of its 1800s wall-clock budget re-running the suite
 * chasing it) each spent review effort proving fixture failures
 * environmental rather than real.
 *
 * `GIT_CONFIG_GLOBAL` and `GIT_CONFIG_SYSTEM`, forced to `/dev/null`, make
 * git read no global or system configuration at all for the rest of this
 * process — not only signing, every other setting a host might carry
 * (hooks, aliases, a default branch name). That is the reason this
 * mechanism was picked over the other one already in the repo,
 * `git config commit.gpgsign false`: that command has to be run inside
 * each fixture repository after `git init`, so it can only ever be
 * remembered per fixture. These two variables can be set once, here, for
 * the whole test process, so a test file that creates a repository and
 * commits into it without knowing any of this is isolated anyway — see
 * `src/test/git-fixture-isolation.test.ts`, which fails if this file is
 * removed from `vitest.config.ts`'s `setupFiles`, or if either variable
 * stops doing what it says.
 *
 * This reaches only the test process's own environment. `mpgm` run for
 * real inherits the operator's actual shell, where neither variable is
 * set, so a real worktree's commits still follow the operator's own git
 * configuration — only fixtures are isolated.
 */
process.env.GIT_CONFIG_GLOBAL = '/dev/null';
process.env.GIT_CONFIG_SYSTEM = '/dev/null';
