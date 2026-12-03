# Archify sources for the job-queue example

The same report as [the Mermaid version](../README.md), as Archify sources:
`overview.archify.md`, `jobs.archify.md` and the two lifecycle diagrams. They
passed `finalize` with Archify 3.3.4 against the fixture at revision
`e8bada5` (lifecycle with the real-browser check, explainers with `@code`
verified). The rendered HTML, about 3 MB, is not committed;
[jobs.png](jobs.png) is a full-page capture of `jobs.html`.

To render them, copy the fixture into a git repository with an HTTPS
`origin`, which Archify's evidence check needs, then finalize from this folder:

```bash
SRC=$(mktemp -d) && cp -R ../../../evals/implicit-state-machines/fixture/. "$SRC" && git -C "$SRC" init -q && git -C "$SRC" add -A && git -C "$SRC" commit -qm fixture && git -C "$SRC" remote add origin https://example.invalid/eval-jobs.git
```

```bash
node <archify>/bin/archify.mjs finalize lifecycle jobs-before.lifecycle.json jobs-before.html --repo-root "$SRC" --quality showcase --json
```

```bash
node <archify>/bin/archify.mjs finalize lifecycle jobs-after.lifecycle.json jobs-after.html --quality showcase --json
```

```bash
node <archify>/bin/archify.mjs finalize explainer jobs.archify.md jobs.html --repo-root "$SRC" --json
```

```bash
node <archify>/bin/archify.mjs finalize explainer overview.archify.md overview.html --repo-root "$SRC" --json
```

Your commit hash will differ from `e8bada5`, so update `meta.repository.revision`
in `jobs-before.lifecycle.json` to `git -C "$SRC" rev-parse HEAD` first.
