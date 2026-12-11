import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { fixtureGitEnv } from '../test/git-fixture-env.js';
import {
  WorktreeError,
  WorktreeManager,
  branchNameFor,
  taskIdFromBranch,
} from './worktree.js';

const tempDirs: string[] = [];

function git(cwd: string, args: readonly string[]): string {
  return execFileSync('git', [...args], {
    cwd,
    encoding: 'utf8',
    env: fixtureGitEnv(),
  }).trim();
}

function newRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), 'mpgm-worktree-'));
  tempDirs.push(dir);
  git(dir, ['init', '--initial-branch=main']);
  git(dir, ['config', 'user.email', 'test@example.com']);
  git(dir, ['config', 'user.name', 'Test']);
  writeFileSync(join(dir, 'README.md'), '# sample\n');
  git(dir, ['add', '--all']);
  git(dir, ['commit', '-m', 'initial']);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('branch naming', () => {
  it('round-trips a task id', () => {
    expect(branchNameFor('T3.1.1')).toBe('mpgm/T3.1.1');
    expect(taskIdFromBranch('mpgm/T3.1.1')).toBe('T3.1.1');
    expect(taskIdFromBranch('refs/heads/mpgm/draft-brief')).toBe('draft-brief');
  });

  it('does not claim branches belonging to someone else', () => {
    expect(taskIdFromBranch('main')).toBeUndefined();
    expect(taskIdFromBranch('feature/mpgm/x')).toBeUndefined();
  });

  it('refuses task ids that are not usable as a ref', () => {
    expect(() => branchNameFor('has space')).toThrow(WorktreeError);
    expect(() => branchNameFor('a..b')).toThrow(WorktreeError);
    expect(() => branchNameFor('x.lock')).toThrow(WorktreeError);
    expect(() => branchNameFor('')).toThrow(WorktreeError);
  });
});

describe('WorktreeManager', () => {
  it('gives each task its own checkout on its own branch', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });

    const one = await manager.acquire('T3.1.1');
    const two = await manager.acquire('T3.1.2');

    expect(one.path).not.toBe(two.path);
    expect(one.branch).toBe('mpgm/T3.1.1');
    expect(two.branch).toBe('mpgm/T3.1.2');
    expect(git(one.path, ['rev-parse', '--abbrev-ref', 'HEAD'])).toBe('mpgm/T3.1.1');
    expect(git(two.path, ['rev-parse', '--abbrev-ref', 'HEAD'])).toBe('mpgm/T3.1.2');
  });

  // IMP-1: the completion criterion for T3.1.1. Eight tasks commit at once to
  // one repository; nothing may land on the trunk and nothing may see another
  // task's work.
  it('lets parallel tasks commit without touching the trunk or each other', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    const before = git(repo, ['rev-parse', 'HEAD']);
    const taskIds = Array.from({ length: 8 }, (_, index) => `T3.1.${String(index)}`);

    const worktrees = await Promise.all(
      taskIds.map(async (taskId) => {
        const worktree = await manager.acquire(taskId);
        writeFileSync(join(worktree.path, `${taskId}.txt`), `work by ${taskId}\n`);
        git(worktree.path, ['add', '--all']);
        git(worktree.path, ['commit', '-m', `work by ${taskId}`]);
        return worktree;
      }),
    );

    expect(new Set(worktrees.map((worktree) => worktree.path)).size).toBe(taskIds.length);
    expect(git(repo, ['rev-parse', 'HEAD'])).toBe(before);
    expect(git(repo, ['status', '--porcelain'])).toBe('');

    for (const worktree of worktrees) {
      const files = git(worktree.path, ['ls-files']).split('\n');
      expect(files).toContain(`${worktree.taskId}.txt`);
      for (const other of taskIds) {
        if (other !== worktree.taskId) {
          expect(files).not.toContain(`${other}.txt`);
        }
      }
    }
    // Twice the suite's own budget, because this is the most expensive test in
    // it by a factor of three: eight worktree adds and eight commits is about
    // forty process spawns, and the eight is the completion criterion rather
    // than a number to tune. It is the one test the raised default did not
    // cover on a machine running two suites at once.
  }, 60_000);

  it('counts what a branch carries beyond the trunk', async () => {
    // Read at acquire time to tell a checkout picked up mid-task from a fresh
    // one, which is what decides whether a review is told the extra commits
    // are the loop's rather than the author's.
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    const worktree = await manager.acquire('counted');

    expect(await manager.commitsAhead('counted', 'main')).toBe(0);

    for (const index of [1, 2, 3]) {
      writeFileSync(join(worktree.path, `${String(index)}.txt`), 'work\n');
      git(worktree.path, ['add', '--all']);
      git(worktree.path, ['commit', '-m', `commit ${String(index)}`]);
      expect(await manager.commitsAhead('counted', 'main')).toBe(index);
    }
  });

  it('cannot count a branch that is not checked out, and says so', async () => {
    // Undefined rather than zero: "there is no such worktree" is not "it has
    // no commits", and a caller that treated them alike would claim the loop
    // made commits it knows nothing about.
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    await manager.acquire('present');

    expect(await manager.commitsAhead('absent', 'main')).toBeUndefined();
    expect(await manager.commitsAhead('present', 'no-such-ref')).toBeUndefined();
  });

  it('hands back the existing checkout when a task is re-acquired', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });

    const first = await manager.acquire('resume-me');
    // Partial work from a session that died mid-task (DESIGN §6).
    writeFileSync(join(first.path, 'partial.txt'), 'half done\n');

    const second = await manager.acquire('resume-me');

    expect(second.reused).toBe(true);
    expect(second.path).toBe(first.path);
    expect(existsSync(join(second.path, 'partial.txt'))).toBe(true);
    expect(await manager.list()).toHaveLength(1);
  });

  it(
    'says the branch existed even when the registration did not survive a ' +
      'machine reset, unlike `reused` (T4.3.17)',
    async () => {
      // `reused` answers whether `acquire` found its own registration where
      // it left it, and a machine reset under a running task answers that
      // "no": the directory is gone, so the registration gets pruned and the
      // checkout is re-added on whatever branch survives (below). But the
      // branch itself — and anything an earlier invocation logged against it
      // — is still there, which is the fact a caller resuming review state
      // needs and `reused` alone cannot give it.
      const repo = newRepo();
      const manager = new WorktreeManager({ repo });

      const first = await manager.acquire('crashed');
      writeFileSync(join(first.path, 'partial.txt'), 'before the reset\n');
      git(first.path, ['add', '--all']);
      git(first.path, ['commit', '-m', 'work before the machine reset']);

      // The reset itself: the checkout's directory is simply gone, with
      // nothing having released it or deleted its branch.
      rmSync(first.path, { recursive: true, force: true });

      const second = await manager.acquire('crashed');

      expect(second.reused).toBe(false);
      expect(second.branchExisted).toBe(true);
      // The branch's own commit survived the reset too, which is what
      // `branchExisted` is standing in for here.
      expect(git(second.path, ['log', '-1', '--format=%s'])).toBe(
        'work before the machine reset',
      );
      // `base` is what a caller resuming review state compares its own
      // records against (`lastReviewOf`, `priorReviewBudgetOf`). It must
      // name the branch's own tip here, not the trunk commit the branch was
      // first cut from — the branch carried real work past that point, and
      // a `base` naming the trunk would make every such comparison silently
      // fail on this exact path.
      expect(second.base).toBe(git(second.path, ['rev-parse', 'HEAD']));
      expect(second.base).not.toBe(git(repo, ['rev-parse', 'HEAD']));
    },
  );

  it("says the branch did not exist on a task's first ever acquire (T4.3.17)", async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });

    const worktree = await manager.acquire('brand-new');

    expect(worktree.reused).toBe(false);
    expect(worktree.branchExisted).toBe(false);
  });

  it('reports uncommitted work and refuses to discard it', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    const worktree = await manager.acquire('messy');
    writeFileSync(join(worktree.path, 'unsaved.txt'), 'not committed\n');

    expect(await manager.isDirty('messy')).toBe(true);

    const refused = await manager.release('messy');
    expect(refused.removed).toBe(false);
    expect(refused.reason).toContain('uncommitted');
    expect(existsSync(worktree.path)).toBe(true);

    const forced = await manager.release('messy', { force: true });
    expect(forced.removed).toBe(true);
    expect(existsSync(worktree.path)).toBe(false);
  });

  it('keeps the branch by default and deletes it only when merged', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    const worktree = await manager.acquire('unmerged');
    writeFileSync(join(worktree.path, 'change.txt'), 'a change\n');
    git(worktree.path, ['add', '--all']);
    git(worktree.path, ['commit', '-m', 'a change']);

    const kept = await manager.release('unmerged');
    expect(kept.removed).toBe(true);
    expect(kept.branchDeleted).toBe(false);
    expect(git(repo, ['branch', '--list', 'mpgm/unmerged'])).not.toBe('');

    // The commit is not on main, so git's own check must refuse the delete.
    const again = await manager.acquire('unmerged');
    expect(again.reused).toBe(false);
    const survived = await manager.release('unmerged', { deleteBranch: 'if-merged' });
    expect(survived.branchDeleted).toBe(false);
    expect(git(repo, ['branch', '--list', 'mpgm/unmerged'])).not.toBe('');

    git(repo, ['merge', '--no-ff', '-m', 'merge', 'mpgm/unmerged']);
    const third = await manager.acquire('unmerged');
    expect(third.reused).toBe(false);
    const deleted = await manager.release('unmerged', { deleteBranch: 'if-merged' });
    expect(deleted.branchDeleted).toBe(true);
    expect(git(repo, ['branch', '--list', 'mpgm/unmerged'])).toBe('');
  });

  it('hides its workspace without editing anything the project tracks', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    await manager.acquire('hidden');

    expect(git(repo, ['status', '--porcelain'])).toBe('');
    expect(git(repo, ['ls-files'])).toBe('README.md');
    expect(existsSync(join(repo, '.gitignore'))).toBe(false);
  });

  it('lists only the checkouts it owns', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    await manager.acquire('mine');
    const foreign = join(repo, '.mpgm', 'foreign');
    git(repo, ['worktree', 'add', '-b', 'someone-elses', foreign]);

    expect(await manager.list()).toEqual([
      { taskId: 'mine', branch: 'mpgm/mine', path: manager.pathFor('mine') },
    ]);
  });

  it('recreates a checkout whose directory vanished under it', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    const first = await manager.acquire('vanishing');
    rmSync(first.path, { recursive: true, force: true });

    const second = await manager.acquire('vanishing');

    expect(second.reused).toBe(false);
    expect(existsSync(join(second.path, 'README.md'))).toBe(true);
  });

  it('removes orphaned directories that would block the next acquire', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    const worktree = await manager.acquire('orphan');
    // Registration removed, directory left behind — what a hard kill leaves.
    git(repo, ['worktree', 'remove', '--force', worktree.path]);
    writeFileSync(join(repo, '.mpgm', 'worktrees', 'orphan.txt'), 'debris\n');

    expect(await manager.prune()).toEqual([join(manager.root, 'orphan.txt')]);
  });

  it('refuses a branch that differs from an existing one only by case', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    await manager.acquire('Task-A');

    await expect(manager.acquire('task-a')).rejects.toThrow(/differ only by case/);
  });
});

describe('bringing a checkout up to the trunk', () => {
  // A worktree is created from the trunk as it stood then, and a resumed task
  // picks the same one up later — often after the merges it depends on have
  // landed. T4.1.4a was cut before T4.1.6 merged, edited a file T4.1.6 had
  // rewritten, and its pull request went conflicting; no workflow ran, because
  // no merge commit could be built to run one against.
  async function behindTrunk(): Promise<{ repo: string; manager: WorktreeManager }> {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    await manager.acquire('T1');
    writeFileSync(join(repo, 'from-the-trunk.txt'), 'landed after the branch was cut\n');
    git(repo, ['add', '--all']);
    git(repo, ['commit', '-m', 'a merge the branch was cut before']);
    return { repo, manager };
  }

  it('says nothing to do when the branch is level with the trunk', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    await manager.acquire('T1');

    expect(await manager.catchUp('T1', 'main')).toStrictEqual({
      status: 'already-current',
    });
  });

  it('merges the trunk in, and the checkout then holds what the trunk holds', async () => {
    const { manager } = await behindTrunk();

    const result = await manager.catchUp('T1', 'main');

    expect(result).toStrictEqual({ status: 'merged', commits: 1 });
    const worktree = await manager.find('T1');
    expect(existsSync(join(worktree?.path ?? '', 'from-the-trunk.txt'))).toBe(true);
  });

  it("gives its own merge commit a trace trailer, rather than leaving it to git's default (T4.3.30)", async () => {
    // T4.3.26's review 4: the only trailer-less commit on the branch was this
    // merge, every authored commit carried trailers, and the task was held
    // for a CONV-8 departure its author never made. Fails against the
    // unmodified `catchUp`, which runs `git merge --no-edit <into>` and so
    // writes git's default "Merge branch 'main' into mpgm/T1" with no
    // trailer at all.
    //
    // The branch needs a commit of its own, not merely a trunk that moved —
    // otherwise `catchUp` fast-forwards, makes no merge commit, and there is
    // nothing for `-m` to have written anything onto.
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    const worktree = await manager.acquire('T1');
    writeFileSync(join(worktree.path, 'on-the-branch.txt'), "the branch's own commit\n");
    git(worktree.path, ['add', '--all']);
    git(worktree.path, ['commit', '-m', "the branch's own commit"]);
    writeFileSync(join(repo, 'from-the-trunk.txt'), 'landed after the branch was cut\n');
    git(repo, ['add', '--all']);
    git(repo, ['commit', '-m', 'a merge the branch was cut before']);

    const result = await manager.catchUp('T1', 'main');

    expect(result).toStrictEqual({ status: 'merged', commits: 1 });
    const message = git(worktree.path, ['log', '-1', '--format=%B']);
    // The trailer sits in a paragraph of its own — blank line above, every
    // line in it `Key: value` shaped (T4.2.11, CONV-8) — not folded into the
    // subject line a prose-reading reviewer would skim past.
    expect(message).toMatch(/\n\nTraces-To: T1\n?$/);
  });

  it('reports which files conflict, and leaves the checkout alone', async () => {
    // The kernel does not resolve conflicts, the same choice `mergeChange`
    // makes in the other direction: a half-merged checkout is worse than a
    // refused merge, and resolving one is a change somebody has to make.
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    const worktree = await manager.acquire('T1');
    writeFileSync(join(worktree.path, 'contested.txt'), 'what the branch says\n');
    git(worktree.path, ['add', '--all']);
    git(worktree.path, ['commit', '-m', 'the branch edits it']);
    writeFileSync(join(repo, 'contested.txt'), 'what the trunk says\n');
    git(repo, ['add', '--all']);
    git(repo, ['commit', '-m', 'the trunk edits it too']);

    const result = await manager.catchUp('T1', 'main');

    expect(result).toStrictEqual({ status: 'conflicted', files: ['contested.txt'] });
    // Aborted, not left mid-merge: a session opening this checkout must not
    // find conflict markers nobody told it about.
    expect(git(worktree.path, ['status', '--porcelain'])).toBe('');
    expect(git(worktree.path, ['log', '-1', '--format=%s'])).toBe('the branch edits it');
  });

  it('refuses rather than guesses when it cannot tell how far behind it is', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });
    await manager.acquire('T1');

    const result = await manager.catchUp('T1', 'no-such-branch');

    expect(result.status).toBe('refused');
    expect(result.status === 'refused' && result.detail).toContain('no-such-branch');
  });

  it('says so rather than merging into a checkout that is not there', async () => {
    const repo = newRepo();
    const manager = new WorktreeManager({ repo });

    expect(await manager.catchUp('T1', 'main')).toStrictEqual({
      status: 'refused',
      detail: "no checkout for 'T1'",
    });
  });
});
