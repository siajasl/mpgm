/**
 * The environment a fixture's own git invocations should run with
 * (T4.3.34): isolated from whoever is running the suite, the same way
 * `src/test/setup/disable-global-git-config.ts` isolates the process as a
 * whole. A fixture that calls this explicitly keeps its own intent
 * visible, and keeps working even if it is ever run outside that setup
 * file (e.g. copied into another suite).
 *
 * `GIT_CONFIG_GLOBAL` and `GIT_CONFIG_SYSTEM`, forced to `/dev/null`, make
 * git read no configuration beyond what the fixture sets on itself — not
 * only a global `commit.gpgsign = true`, which otherwise sends every
 * fixture commit through gpg and, under load, fails with "Cannot allocate
 * memory" rather than succeeding (T4.3.28 seq 27825, T4.3.31 seq 28247 and
 * seq 28280).
 */
export function fixtureGitEnv(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_SYSTEM: '/dev/null',
  };
}
