# review-skills

Agent skills that review a codebase and hand back a decision-ready report:
ranked findings, before/after diagrams, the files that change, and code
sketches. Each skill works with Claude Code, Codex, Cursor, OpenCode and
GitHub Copilot through the [skills](https://skills.sh) CLI.

## Install

```bash
npx skills add hancengiz/review-skills
```

One skill only:

```bash
npx skills add hancengiz/review-skills --skill implicit-state-machines
```

Add `--global` for every project, `--agent claude-code` (or `codex`, `cursor`,
`opencode`, `github-copilot`) to pick agents, `--list` to see what is in the
repository first.

## Skills

| Skill | Ask for | Output |
|---|---|---|
| [implicit-state-machines](skills/implicit-state-machines/SKILL.md) | Code: "find implicit state machines", "lifecycle audit", "status column sprawl". Spec: "review this spec or plan for state gaps before we build" | Ranked machines; per machine a before/after state diagram, then for code what it buys, the files that change and a code sketch of the explicit reducer, or for a spec the unspecified state and event pairs, questions for the spec owner and a spec patch with acceptance criteria |

Planned: `code-review`, `architecture-review`. Contributions welcome; keep each
skill self-contained under `skills/<name>/` with a `SKILL.md` under 200 lines
and longer material in `references/`, and add a fixture with the findings it
must produce under `evals/<name>/` (spec mode has its own, in
[evals/implicit-state-machines-spec](evals/implicit-state-machines-spec/README.md)).

## Rendering

Reports render with [Archify](https://archify.si) (interactive standalone
HTML) when it is installed. Without it, the skill asks once whether to install
Archify or to fall back to Mermaid diagrams in Markdown; pass `--mermaid` to
skip the question. Runs with no one to ask use Mermaid.

## How it is reported

One overview page ranks the machines, then each machine gets a page with the
same six panels: the answer with its counts, the state as it is encoded today,
the explicit machine, what it buys, the files that change, and the code
before and after with the migration. This is the job lifecycle page from a
run on the [job-queue fixture](evals/implicit-state-machines/README.md),
rendered with Archify:

<a href="examples/implicit-state-machines/archify/jobs.png"><img src="examples/implicit-state-machines/archify/jobs.png" width="720" alt="Archify page for the job lifecycle: the answer with its counts, a before diagram of status crossed with lock, heartbeat and finish columns, an after diagram with typed states, what it buys, files that change, and code before and after"></a>

Every quoted line is pinned to the audited commit, and the diagrams open in
an interactive viewer. In spec mode the page shows how the spec implies the
state, a grid of unspecified state and event pairs, the questions for the
spec owner, the explicit lifecycle and the spec patch. The
[Archify sources](examples/implicit-state-machines/archify/README.md) for this
page are in the repository, and
[the same report in Mermaid](examples/implicit-state-machines/README.md) shows
the Markdown fallback.

On a real TypeScript monorepo the skill found six lifecycles, among them a
connection lifecycle stored as one status column crossed with eleven nullable
columns, with one derived predicate recomputed in nine places.

## License

MIT
