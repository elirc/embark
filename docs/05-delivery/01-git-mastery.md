# Git mastery

> **Reading time:** 15 minutes
> **Prerequisites:** [The debugging method](../01-foundations/02-the-debugging-method.md)
> **Summary:** Learn the small model behind Git so you can shape clean history, rescue yourself from mistakes, and use history as a debugging tool.

Most engineers learn Git as a list of commands that usually work. That is fine until something goes wrong: a rebase in a bad state, a "lost" commit, a regression nobody can place. At that point the list runs out and you need the model underneath. The model is small. Once you have it, every command becomes a predictable operation on a few simple things, and history stops being a log you ignore and becomes a tool you use.

This chapter covers that model, the everyday habits that keep history useful, how to rescue yourself, how to investigate with history, and how to write commit messages that a future reader will thank you for. Hoist is the worked example throughout.

## The model: snapshots, pointers, HEAD and the index

Four ideas explain almost everything Git does.

**A commit is a snapshot, not a diff.** Each commit records the full state of every tracked file, plus metadata: author, message, and the id of its parent commit (or two parents, for a merge). Git stores this efficiently by sharing unchanged files between snapshots, but conceptually each commit is a complete picture of the project. Diffs are computed on demand by comparing two snapshots. A commit's id is a hash of its contents and its parents, so you cannot change a commit; you can only make a new one.

**A branch is a pointer to a commit.** `main` is a small file containing one commit id. When you commit on `main`, Git makes a new commit whose parent is the old tip and moves the pointer forward. Creating a branch is cheap because it is just a new pointer. Deleting a branch deletes the pointer, not the commits.

**HEAD is "where you are".** Usually HEAD points at a branch, and the branch points at a commit. When you check out a specific commit instead of a branch, HEAD points straight at that commit. Git calls this "detached HEAD". It is not an error; it just means new commits will not move any branch.

**The index (also called the staging area) is the next snapshot you are building.** There are three copies of your files at any moment: the commit HEAD points to, the index, and your working tree (the files on disk). `git add` copies changes from the working tree into the index. `git commit` turns the index into a new snapshot.

With these four ideas, commands become easy to read. `git commit` makes a snapshot from the index and moves the current branch. `git reset` moves the current branch to another commit and optionally resets the index and working tree. `git rebase` replays commits onto a new base, creating new snapshots, then moves the branch pointer. Nothing magic.

## Everyday habits that keep history useful

### Small, single-purpose commits

A commit should do one thing that you can describe in one line. In Hoist, "add the loop guard transform" and "expose `hoist/pen` as a bare specifier" are two commits, even if you wrote them in one afternoon. Small commits make review easier (see [Code review](../03-quality/05-code-review.md)), make `revert` safe, and make `bisect` precise, because the commit it lands on is small enough to read.

### Stage hunks, not files

`git add -p` walks through each changed hunk and asks whether to stage it. It lets you split a messy working session into clean commits after the fact.

```sh
git add -p lib/runner/loop-guard.ts
# y = stage this hunk, n = skip, s = split into smaller hunks, e = edit by hand
git commit -m "Throw a friendly error when a loop runs past 3 seconds"
git add -p
git commit -m "Log the guard's start time in debug builds"
```

Staging by hunk also forces you to reread your own diff before committing, which is where you catch the stray `console.log`.

### Amend and fixup

If you just committed and forgot a file, `git commit --amend` replaces the last commit with a new one that includes the index. If the mistake belongs to an older commit on your branch, make a fixup commit that targets it:

```sh
git commit --fixup=3f2a9c1
git rebase -i --autosquash main
```

`--fixup` creates a commit titled `fixup! <original subject>`. `rebase -i --autosquash` opens your editor with the todo list already arranged so each fixup sits under its target and is marked to be squashed into it. You can save and close without changes. This is an interactive command: it needs an editor. In a script or a tool that cannot open one, `GIT_SEQUENCE_EDITOR=: git rebase -i --autosquash main` accepts the generated list as-is.

The result is a branch where each commit is correct on its own, which is what reviewers and future bisects need.

### Rebase or merge

Both integrate work from one line of history into another. They differ in the shape of the result.

- **Rebase** replays your commits on top of the target, producing new commits with new ids and a straight line. Use it to update your own short-lived branch with the latest `main`, and to tidy your commits before review.
- **Merge** creates a merge commit with two parents and leaves both histories intact. Use it when the branch is shared, when the fact that work happened in parallel matters, or when your team's convention is merge commits on `main`.

Many teams combine them: rebase privately to keep your branch clean, then merge (or squash-merge) into `main` through a pull request. Which convention you pick matters less than picking one and writing it down.

### Never rewrite shared history

Rebase, amend and reset all create new commits and move pointers. On your own branch, that is fine. On a branch someone else has pulled, it means their copy and yours now disagree, and their next push can silently bring the old commits back. The rule: once commits are on a shared branch such as `main`, do not rewrite them. Use `git revert` to undo instead, which adds a new commit that reverses the old one.

When you must force-push your own feature branch after a rebase, use the lease:

```sh
git push --force-with-lease
```

Plain `--force` overwrites whatever is on the remote. `--force-with-lease` refuses if the remote branch has moved since you last fetched, so you cannot destroy a teammate's commit you have not seen. Adding `--force-if-includes` makes the check stricter when your tools fetch in the background.

## Rescue: getting back what you think you lost

### The reflog

Git records every move of HEAD and of each branch in the reflog, a local diary kept for a while before it expires. If a rebase went wrong or you reset too far, the old commit still exists; you just lost the pointer to it.

```sh
git reflog
# a1b2c3d HEAD@{0}: rebase (finish): returning to refs/heads/linker-fix
# 9e8f7a6 HEAD@{1}: rebase (start): checkout main
# 4d5e6f7 HEAD@{2}: commit: Rewrite specifiers to blob URLs in dependency order
git reset --hard HEAD@{2}
```

The reflog is local to your clone. It cannot recover commits that only ever existed on someone else's machine, and it will not help with work you never committed. Commit early on a branch; commits are cheap and recoverable, uncommitted edits are not.

### reset: soft, mixed, hard

All three move the current branch to a target commit. They differ in what else they touch.

| Command | Branch pointer | Index | Working tree | Typical use |
|---|---|---|---|---|
| `git reset --soft HEAD~1` | Moves | Unchanged | Unchanged | Undo a commit but keep it staged, to recommit differently |
| `git reset --mixed HEAD~1` (default) | Moves | Reset to target | Unchanged | Undo a commit and unstage, to re-split with `add -p` |
| `git reset --hard HEAD~1` | Moves | Reset to target | Reset to target | Throw away commits and uncommitted changes |

`--hard` is the only one that can destroy uncommitted work. Before you run it, run `git status` and `git stash` anything you might want.

### restore, cherry-pick and stash

- `git restore path/to/file` discards working-tree changes to that file. `git restore --staged path/to/file` unstages it but keeps the edits. `git restore --source=main~3 path/to/file` brings back an old version of one file.
- `git cherry-pick <sha>` copies a single commit onto your current branch as a new commit. It is the right tool for moving one fix onto a release branch. Add `-x` to record the original id in the message.
- `git stash push -u -m "half-done pane resize"` shelves your working changes, including untracked files, so you can switch branches. `git stash list` shows the shelf and `git stash pop` brings the top entry back. Stashes are easy to forget; if work will sit for more than an hour, a commit on a branch is safer.

## Investigation: history as a debugging tool

When a bug appears, the question "what changed?" is often faster than "what is wrong?". The method in [The debugging method](../01-foundations/02-the-debugging-method.md) asks you to narrow the search space; Git gives you several ways to do that.

### Search the content of changes

- `git log -S "maxLoopMs"` (the "pickaxe") lists commits where the number of occurrences of that string changed: where it was added or removed.
- `git log -G 'sourceType: *"script"'` lists commits whose diffs contain a line matching the regex, including lines that were edited without changing the count.
- Add `-p` to see the diffs, and a path to narrow the search: `git log -S "allow-same-origin" -p -- lib/runner/`.

### Find who changed a line and why

`git blame` shows the last commit to touch each line. Two flags make it far more useful:

- `-w` ignores whitespace changes, so a reformat does not hide the real author.
- `-C` detects lines moved or copied from other files in the same commit, so a refactor that split `lib/runner/index.ts` into smaller modules does not hide where the code came from.

Remember the purpose: you want the commit and its message, not a person to blame. That is why the message matters, as covered below.

### Follow a file through renames

`git log --follow -- lib/runner/link-modules.ts` keeps tracking the file's history across renames. It works on one file at a time.

### Bisect: a binary search through history

`git bisect` finds the first bad commit by binary search. You mark one known-good commit and one known-bad commit; Git checks out the midpoint; you say good or bad; it halves the range again. Even a long range takes only a handful of steps. With `git bisect run`, a script decides good or bad for you.

**A worked Hoist example.** Suppose the milestone 2 test for a two-file import starts failing. A learner's `main.js` imports `total` from `sum.js`, and `sum.js` contains a `for...of` loop. The run fails with an acorn parse error about `import` and `export` only being allowed in modules. Single-file programs still work. The last release tag was fine.

First, write a focused test that reproduces the problem. Keep it outside the working tree so every checked-out commit can use it, even commits from before the test existed. The sketch assumes a `prepareFiles` entry point in `lib/runner/` that applies the loop guard and links modules.

*Illustrative sketch, not code from the repository.*

```ts
import { expect, it } from "vitest";
import { prepareFiles } from "../../lib/runner/prepare";

it("guards loops in both files of a two-file import", () => {
  const result = prepareFiles({
    "main.js": 'import { total } from "./sum.js";\nconsole.log(total([1, 2, 3]));',
    "sum.js":
      "export function total(xs) {\n  let t = 0;\n  for (const x of xs) t += x;\n  return t;\n}",
  });
  expect(result.errors).toEqual([]);
  expect(result.files["sum.js"]).toContain("export function total");
});
```

Then a small script that copies the test in, runs it, and cleans up. The exit code is the contract with `bisect run`: 0 means good, 1 to 127 (except 125) means bad, and 125 means "cannot test this commit, skip it".

```sh
#!/bin/sh
# ~/bisect/two-file-import.sh
TEST=tests/unit/bisect-two-file-import.test.ts
[ -f lib/runner/prepare.ts ] || exit 125   # entry point not there yet: skip
cp ~/bisect/two-file-import.test.ts "$TEST"
npx vitest run "$TEST"
status=$?
rm -f "$TEST"
exit $status
```

Run it:

```sh
git bisect start
git bisect bad HEAD
git bisect good v0.2.0
git bisect run sh ~/bisect/two-file-import.sh
# ... bisect prints: 7c1d2e3 is the first bad commit
git bisect reset
```

Suppose it lands on a commit titled "Share one acorn options object across runner transforms". The diff shows the loop guard now parsing with `sourceType: "script"`, because the shared options were copied from the tracer. Single files without `import` parse fine in either mode, which is why the bug hid. The small commit makes the cause obvious in seconds.

Three things make bisect reliable. The test must be deterministic; a flaky test sends the search the wrong way. The script must skip commits it cannot judge (exit 125) rather than calling them bad. And if dependencies changed across the range, the script may need `npm ci` before the test, which is slower but honest. You will practise this end to end in [Exercise 1: Bisect a regression](../07-practice/01-bisect-a-regression.md).

## Commit messages that explain why

The diff already says *what* changed. The message is the only place to record *why*: the problem, the reasoning, and what you chose not to do. Six months later, when someone runs `blame` on a line and wonders whether it is safe to change, the message is what they read.

A good shape:

- **Subject line:** imperative mood, about 50 characters, no trailing period. "Run checks against a fresh execution", not "Fixed checks".
- **Blank line.**
- **Body:** the context (what was wrong or needed), the approach, the trade-off, and the alternatives you rejected. Wrap at about 72 characters.

A bad message for a real Hoist change:

```text
fix checks

wip
```

It tells the reader nothing they could not get from the diff, and "wip" suggests the commit may not even be complete.

A good one for the same change:

```text
Run checks against a fresh execution

Checks were evaluated against the live preview frame. If a learner
clicked a button in the preview before pressing Check, a dom check
could pass or fail because of that click rather than their code.
SPEC.md section 5.7 requires checks to run against a fresh execution.

Check now asks the runner for a new sandbox, runs the task's files,
applies the check's scripted events, and evaluates the result there.
The live preview is not touched.

Trade-off: each Check costs one extra sandbox run, so feedback is
slightly slower in dom and canvas modes.

Considered resetting the preview frame before checking instead. It
was rejected because it discards the learner's interaction state and
races the 400 ms preview debounce.
```

A reviewer can now judge the change against its intent, and a future engineer who wants to "optimise" Check by reusing the preview frame will find the reason not to. Pull request descriptions follow the same idea at a larger scale; see [Template: pull request description](../templates/pr-description.md).

## Key takeaways

- A commit is an immutable snapshot, a branch is a movable pointer, HEAD is where you are, and the index is the next snapshot you are building; every command is an operation on these.
- Make small, single-purpose commits with `add -p`, and tidy your own branch with fixup commits and `rebase -i --autosquash` before review.
- Rebase private branches, merge or revert on shared ones, and force-push only with `--force-with-lease`.
- The reflog and the three modes of `reset` let you recover almost anything you committed; uncommitted work is the real risk.
- Pickaxe search, `blame -w -C`, `log --follow` and `bisect run` with a deterministic script turn history into a fast debugging tool, and a commit message that explains why is what makes that history readable.

## Try it

Make a scratch repository with ten small commits to a single function, and slip a bug into commit six. Write a test file outside the repository and a shell script that copies it in, runs it, removes it and exits with the test's status. Use `git bisect run` to find commit six without reading any diffs. Then deliberately `git reset --hard HEAD~3`, recover the lost commits with `git reflog`, and rewrite the message of the buggy commit so it explains why the change was made. For the full guided version on a runner-shaped codebase, do [Exercise 1: Bisect a regression](../07-practice/01-bisect-a-regression.md).

## Senior signals

- Their pull requests arrive as a short series of commits that each build and pass tests, with messages that state the reason, the trade-off and the rejected alternative.
- When a regression has no obvious cause, they reach for `git bisect run` with a scripted, deterministic test (skipping untestable commits with exit 125) instead of reading diffs by hand.
- When a teammate is stuck mid-rebase or thinks work is lost, they calmly walk them through `git status`, `git reflog` and the right `reset` mode, and never suggest a plain `--force` push to a shared branch.

---

Next: [CI/CD and release discipline](02-ci-cd-and-release-discipline.md)
