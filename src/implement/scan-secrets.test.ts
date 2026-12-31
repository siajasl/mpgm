import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { fixtureGitEnv } from '../test/git-fixture-env.js';

/**
 * The `scan` merge check (SAF-5) runs as a subprocess against `dist/`, so
 * these tests need a build — the same reason the crash fixtures do.
 */

const SCANNER = resolve(import.meta.dirname, '../../scripts/scan-secrets.mjs');
const tempDirs: string[] = [];

function newRepo(files: Readonly<Record<string, string>>): string {
  const dir = mkdtempSync(join(tmpdir(), 'mpgm-scan-'));
  tempDirs.push(dir);
  execFileSync('git', ['init', '--initial-branch=main'], { cwd: dir });
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), content);
  }
  execFileSync('git', ['add', '--all'], { cwd: dir });
  return dir;
}

/**
 * A repo with `main` committed at a given tree (with `refs/remotes/
 * origin/main` set to point at it, modelling the real `origin/main` a
 * `fetch-depth: 0` checkout would have — `trunk-ref.mjs`'s `TRUNK_REF` is
 * hardcoded to this literal ref) and a `feature` branch checked out on top
 * of it, committing `featureFiles` (which may rewrite a file `trunkFiles`
 * already committed, modelling a branch that touches a file a finding lives
 * in — T4.3.19's "gets no exemption for that leg" case). Mirrors
 * `audit-drift-script.test.ts`'s own fixture builder for the same reason:
 * this script runs as a subprocess against `dist/`, so the only honest test
 * drives it exactly as the `scan` job does.
 */
function newTrunkRepo(
  trunkFiles: Readonly<Record<string, string>>,
  featureFiles: Readonly<Record<string, string>> = {},
): string {
  const dir = mkdtempSync(join(tmpdir(), 'mpgm-scan-trunk-'));
  tempDirs.push(dir);
  const run = (args: string[]): void => {
    execFileSync('git', args, { cwd: dir, env: fixtureGitEnv() });
  };
  run(['init', '--initial-branch=main']);
  run(['config', 'user.email', 'test@example.com']);
  run(['config', 'user.name', 'Test']);
  for (const [name, content] of Object.entries(trunkFiles)) {
    writeFileSync(join(dir, name), content);
  }
  run(['add', '--all']);
  run(['commit', '-m', 'trunk']);
  run(['update-ref', 'refs/remotes/origin/main', 'HEAD']);
  run(['checkout', '-b', 'feature']);
  // A real `pull_request` run checks out a merge commit layered on top of
  // both tips by default, so a feature branch's HEAD is never literally
  // `main`'s own commit — this unrelated commit keeps the fixture honest even
  // when `featureFiles` is empty.
  writeFileSync(join(dir, 'NOTES.md'), 'unrelated feature work\n');
  run(['add', '--all']);
  run(['commit', '-m', 'unrelated feature work']);
  if (Object.keys(featureFiles).length > 0) {
    for (const [name, content] of Object.entries(featureFiles)) {
      writeFileSync(join(dir, name), content);
    }
    run(['add', '--all']);
    run(['commit', '-m', 'feature work touching a scanned file']);
  }
  return dir;
}

/**
 * `output` is both streams on *either* exit code, deliberately: what the
 * script says on a clean run is as much the behaviour under test as what it
 * says on a refusal (a diagnostic printed beside no findings at all is the
 * round-2 finding), and `execFileSync` hands back only `stdout` when the
 * child exits 0, which would make an assertion about stderr on a clean run
 * vacuous.
 */
function scan(
  cwd: string,
  env: Record<string, string> = {},
): { code: number; output: string } {
  const result = spawnSync('node', [SCANNER], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
  if (result.error !== undefined) {
    // The scanner never ran at all; reporting that as a refusal would read
    // as a finding it did not make (CONV-3).
    throw result.error;
  }
  return { code: result.status ?? 1, output: `${result.stdout}${result.stderr}` };
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('secret scan', () => {
  it('fails on a committed credential', () => {
    // A fabricated GitHub token, shaped to match the redaction rule.
    const planted = `ghp_${'a'.repeat(36)}`;
    const repo = newRepo({ 'config.ts': `export const token = '${planted}';\n` });

    const result = scan(repo);

    expect(result.code).toBe(1);
    expect(result.output).toContain('config.ts:1');
    expect(result.output).toContain('github-token');
  });

  it('passes a repository with nothing to find', () => {
    const repo = newRepo({ 'index.ts': 'export const answer = 42;\n' });

    expect(scan(repo).code).toBe(0);
  });

  it('exempts only the line that says so', () => {
    const planted = `ghp_${'b'.repeat(36)}`;
    const repo = newRepo({
      'fixture.ts': `const example = '${planted}'; // mpgm-secret-scan: allow\nconst real = '${planted}';\n`,
    });

    const result = scan(repo);

    expect(result.code).toBe(1);
    expect(result.output).toContain('fixture.ts:2');
    expect(result.output).not.toContain('fixture.ts:1');
  });

  it('ignores files git does not track', () => {
    const planted = `ghp_${'c'.repeat(36)}`;
    const repo = newRepo({ 'index.ts': 'export const answer = 42;\n' });
    writeFileSync(join(repo, 'untracked.ts'), `const key = '${planted}';\n`);

    // Untracked files are not in the repository, so they are not what this
    // check is about — the merge gate asks what a merge would bring in.
    expect(scan(repo).code).toBe(0);
  });

  // T4.3.19 completion criterion: a credential already committed on the
  // trunk, in a file this branch's own diff never touches, is "drift with
  // no attribution at all" today — the scan blocks it exactly as it would a
  // credential the branch just added, with nothing in the refusal saying
  // which this is. Unlike the dependency audit (T4.3.16), this must still
  // block — REQUIREMENTS SAF-5: with no standing trunk check over secrets,
  // every finding blocks — but the refusal must now name the trunk as the
  // finding's source. Fails against the code before this fix, which has no
  // comparison against the trunk at all and never prints this.
  it('blocks a credential already on the trunk, but names the trunk as its source', () => {
    const planted = `ghp_${'d'.repeat(36)}`;
    const repo = newTrunkRepo({
      'legacy.ts': `export const token = '${planted}';\n`,
    });

    const result = scan(repo);

    expect(result.code).toBe(1);
    expect(result.output).toContain('legacy.ts:1');
    expect(result.output).toContain('already on the trunk');
    expect(result.output).toContain("not this branch's diff");
  });

  // The other side of that message: a credential in a file this branch's own
  // diff actually adds must not be told it is inherited — it is not. The
  // comparison still has to have been *made* for that to mean anything,
  // which is what the fork-point line asserts: without it, "no trunk label"
  // and "no attribution at all" are the same output, and this case would
  // pass against the pre-fix code that never compared anything (CONV-6).
  it('does not attribute a credential this branch itself added to the trunk', () => {
    const planted = `ghp_${'e'.repeat(36)}`;
    const repo = newTrunkRepo(
      { 'README.md': '# fixture\n' },
      { 'config.ts': `export const token = '${planted}';\n` },
    );

    const result = scan(repo);

    expect(result.code).toBe(1);
    expect(result.output).toContain('config.ts:1');
    expect(result.output).toContain('compared against the trunk fork point');
    expect(result.output).not.toContain('already on the trunk');
  });

  // A secret must not become exempt because it is old (T4.3.19) — the
  // dependency-audit analogy breaks here on purpose. A finding attributed to
  // the trunk above still has to block, not merely be reported: an
  // unpatched advisory is a tracked risk, a committed credential is already
  // disclosed, and the remedy is rotation, never a scheduled ticket. The
  // exit code alone cannot carry that (every finding blocked before this
  // change too, attributed or not — CONV-6), so this asserts the pairing
  // that is actually new: the same finding is *both* named as the trunk's
  // and refused, which is the combination a drift exemption would break.
  it('does not exempt a trunk-inherited credential from blocking, unlike the dependency audit', () => {
    const planted = `ghp_${'f'.repeat(36)}`;
    const repo = newTrunkRepo({
      'legacy.ts': `export const token = '${planted}';\n`,
    });

    const result = scan(repo);

    expect(result.code).toBe(1);
    expect(result.output).toContain('already on the trunk');
    expect(result.output).toContain('the remedy is rotation');
  });

  // [fail-closed] CONV-4: a branch that touches the very file a finding
  // lives in gets no "already on the trunk" attribution for that file, even
  // when the specific matched line is untouched by that branch's own diff —
  // the same "no partial exemption to widen" rule the dependency audit
  // applies to a manifest edit. Ambiguity here must default to treating the
  // finding as this branch's own, never to excusing it. Fails against a
  // version that attributed by matching line content across commits instead
  // of by whether the branch's diff touched the path at all. The fork-point
  // line asserts the comparison was made and still withheld the label, which
  // a version doing no comparison at all cannot satisfy (CONV-6).
  it('attributes nothing to the trunk once the branch has touched the file a finding lives in', () => {
    const planted = `ghp_${'g'.repeat(36)}`;
    const trunkContent = `export const token = '${planted}';\n`;
    const repo = newTrunkRepo(
      { 'legacy.ts': trunkContent },
      { 'legacy.ts': `${trunkContent}export const unrelated = 1;\n` },
    );

    const result = scan(repo);

    expect(result.code).toBe(1);
    expect(result.output).toContain('legacy.ts:1');
    expect(result.output).toContain('compared against the trunk fork point');
    expect(result.output).not.toContain('already on the trunk');
  });

  // [fail-closed] When the comparison against the trunk cannot be made at
  // all — here, a `push: branches: [main]` shape where `origin/main` is
  // `HEAD` itself, so `resolveBase` refuses eligibility exactly as it does
  // for the dependency audit — no finding is attributed to the trunk, and
  // every finding still blocks exactly as it always did. Fails against a
  // version that let an unmakeable comparison crash the scan instead of
  // falling back to "attribute nothing".
  it('fails closed with no trunk attribution, but still blocks, when the comparison cannot be made', () => {
    const planted = `ghp_${'h'.repeat(36)}`;
    const dir = mkdtempSync(join(tmpdir(), 'mpgm-scan-trunk-self-'));
    tempDirs.push(dir);
    const run = (args: string[]): void => {
      execFileSync('git', args, { cwd: dir, env: fixtureGitEnv() });
    };
    run(['init', '--initial-branch=main']);
    run(['config', 'user.email', 'test@example.com']);
    run(['config', 'user.name', 'Test']);
    writeFileSync(join(dir, 'legacy.ts'), `export const token = '${planted}';\n`);
    run(['add', '--all']);
    run(['commit', '-m', 'trunk']);
    run(['update-ref', 'refs/remotes/origin/main', 'HEAD']);

    const result = scan(dir);

    expect(result.code).toBe(1);
    expect(result.output).toContain('legacy.ts:1');
    expect(result.output).not.toContain('already on the trunk');
    expect(result.output).toContain('could not attribute secret-scan findings');
    // Review round 4 / CONV-3: the fallback must name a cause, not just say
    // that attribution failed — `resolveBase`'s `HEAD_IS_TRUNK` reason code
    // is what this exercises (`origin/main` *is* `HEAD` in this fixture).
    expect(result.output).toContain('the fork point is HEAD itself');
  });

  // Confirms `SECRET_SCAN_BASE_REF` is actually read (the same shape
  // `AUDIT_BASE_REF` is for `scripts/audit-drift.mjs`, so the test suite can
  // point the fork-point candidate elsewhere): pointing it at a ref that
  // does not exist must fail closed even though the default `origin/main`
  // in this same fixture would resolve fine and attribute correctly. Fails
  // against a version that never read the override at all, which would
  // attribute this finding to the trunk regardless.
  it('fails closed when SECRET_SCAN_BASE_REF names a ref that does not exist', () => {
    const planted = `ghp_${'i'.repeat(36)}`;
    const repo = newTrunkRepo({
      'legacy.ts': `export const token = '${planted}';\n`,
    });

    const result = scan(repo, { SECRET_SCAN_BASE_REF: 'this-ref-does-not-exist' });

    expect(result.code).toBe(1);
    expect(result.output).toContain('legacy.ts:1');
    expect(result.output).not.toContain('already on the trunk');
    expect(result.output).toContain('could not attribute secret-scan findings');
    // Review round 4 / CONV-3: the refusal must name a fixed cause
    // (`UNRESOLVABLE`) rather than the bare "could not attribute" notice —
    // this is the catch block's own constructed message, which never
    // interpolates the ref. The raw `git merge-base` child process also must
    // not print its own "fatal: Not a valid object name" line carrying that
    // same ref anywhere in this output — `trunk-ref.mjs`'s shared `git()`
    // helper pipes rather than inherits the child's stderr (T4.3.40) so that
    // this assertion is not merely "the fallback's own message is clean"
    // while the environment-derived ref leaks in beside it regardless.
    expect(result.output).toContain('git could not resolve the trunk');
    expect(result.output).not.toContain('this-ref-does-not-exist');
  });

  // T4.3.40 / review round 4 of T4.3.19: `NOT_CONTAINED` is reachable and is
  // exactly the shape a bypass attempt produces — a candidate that resolves
  // to a commit on this branch's own history rather than the trunk's — yet
  // only `HEAD_IS_TRUNK` and `UNRESOLVABLE` were ever asserted. `HEAD~1`
  // against a feature branch carrying two commits beyond the trunk resolves
  // `git merge-base` to the branch's own first commit, which `resolveBase`
  // then rejects for not being contained in `TRUNK_REF`'s history — not
  // because nothing could be resolved at all.
  it('fails closed with the not-contained cause when SECRET_SCAN_BASE_REF names a branch commit', () => {
    const planted = `ghp_${'n'.repeat(36)}`;
    const repo = newTrunkRepo(
      { 'README.md': '# fixture\n' },
      { 'config.ts': `export const token = '${planted}';\n` },
    );

    const result = scan(repo, { SECRET_SCAN_BASE_REF: 'HEAD~1' });

    expect(result.code).toBe(1);
    expect(result.output).toContain('config.ts:1');
    expect(result.output).not.toContain('already on the trunk');
    expect(result.output).toContain('could not attribute secret-scan findings');
    expect(result.output).toContain(
      "fork point is not contained in 'origin/main's history",
    );
  });

  // Review round 1: attribution was computed from `baseSha...HEAD`, a
  // commit-to-commit diff, while the findings themselves are read from the
  // working tree (`readFileSync` over `git ls-files`). A file staged but
  // never committed — which has never existed on the trunk at all — passed
  // that diff unchanged and was reported as "already on the trunk", naming
  // rotation as the remedy for a credential that has never even reached
  // `HEAD`, let alone been pushed. Fails against the code the fix replaces,
  // which attributes this to the trunk.
  it('does not attribute a credential in a staged, uncommitted file to the trunk', () => {
    const planted = `ghp_${'j'.repeat(36)}`;
    const repo = newTrunkRepo({ 'README.md': '# fixture\n' });
    writeFileSync(join(repo, 'newfile.ts'), `export const token = '${planted}';\n`);
    execFileSync('git', ['add', '--all'], { cwd: repo, env: fixtureGitEnv() });

    const result = scan(repo);

    expect(result.code).toBe(1);
    expect(result.output).toContain('newfile.ts:1');
    expect(result.output).toContain('compared against the trunk fork point');
    expect(result.output).not.toContain('already on the trunk');
  });

  // Same bug, the unstaged-edit shape: a trunk file modified in the working
  // tree, with the edit never even `git add`ed. `baseSha...HEAD` sees no
  // difference at all for this path, so the pre-fix code attributed it to
  // the trunk even though the planted credential only exists in the dirty
  // working copy. Fails against the code the fix replaces.
  it('does not attribute a credential added by an unstaged edit to the trunk', () => {
    const planted = `ghp_${'k'.repeat(36)}`;
    const repo = newTrunkRepo({ 'legacy.ts': 'export const clean = true;\n' });
    writeFileSync(join(repo, 'legacy.ts'), `export const token = '${planted}';\n`);

    const result = scan(repo);

    expect(result.code).toBe(1);
    expect(result.output).toContain('legacy.ts:1');
    expect(result.output).toContain('compared against the trunk fork point');
    expect(result.output).not.toContain('already on the trunk');
  });

  // Review round 4: `touchedPaths` compared raw paths from `git ls-files -z`
  // against `git diff --name-only` output, which git quotes for a non-ASCII
  // path under the default `core.quotePath=true` (`"caf\303\251.ts"` rather
  // than `café.ts`). The two never matched for such a path, so a credential
  // the branch itself just added in it was reported as untouched — labelled
  // as already on the trunk, naming rotation as the remedy for a credential
  // this branch authored. Fails against the code the fix replaces, which
  // prints the trunk label for this path.
  it('does not attribute a credential in a non-ASCII-named file the branch itself added to the trunk', () => {
    const planted = `ghp_${'m'.repeat(36)}`;
    const repo = newTrunkRepo(
      { 'README.md': '# fixture\n' },
      { 'café.ts': `export const token = '${planted}';\n` },
    );

    const result = scan(repo);

    expect(result.code).toBe(1);
    expect(result.output).toContain('café.ts:1');
    expect(result.output).toContain('compared against the trunk fork point');
    expect(result.output).not.toContain('already on the trunk');
  });

  // Review round 2: the "could not attribute" notice qualifies the findings
  // it is printed beside, so it belongs with them. Resolved eagerly and
  // printed at resolve time, it fired on every run where the comparison is
  // ineligible — which includes every `push` to the trunk itself, the most
  // ordinary run there is — telling an operator with a clean scan that
  // "every finding below still blocks" when there was no finding below.
  // Fails against the version that printed it unconditionally.
  it('says nothing about attribution on a clean run where the comparison is ineligible', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mpgm-scan-trunk-clean-'));
    tempDirs.push(dir);
    const run = (args: string[]): void => {
      execFileSync('git', args, { cwd: dir, env: fixtureGitEnv() });
    };
    run(['init', '--initial-branch=main']);
    run(['config', 'user.email', 'test@example.com']);
    run(['config', 'user.name', 'Test']);
    writeFileSync(join(dir, 'clean.ts'), 'export const clean = true;\n');
    run(['add', '--all']);
    run(['commit', '-m', 'trunk']);
    run(['update-ref', 'refs/remotes/origin/main', 'HEAD']);

    const result = scan(dir);

    expect(result.code).toBe(0);
    expect(result.output).toContain('secret scan clean');
    expect(result.output).not.toContain('could not attribute');
    expect(result.output).not.toContain('still blocks');
  });
});
