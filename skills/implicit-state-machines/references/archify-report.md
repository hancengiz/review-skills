# Archify report

Read the Archify skill's `SKILL.md`, `references/authoring-defaults.md` and
`references/explainer-authoring.md` once; this file holds only what the
review needs. Work in a scratch folder outside the repository, for example
`~/archify-work/.archify/<slug>/`, and run every command from
`~/archify-work`, so nothing lands in the checkout until the user asks for a
commit.

## Files

```
<slug>/
  overview.archify.md             overview explainer
  <machine>.archify.md            one per machine
  <machine>-before.lifecycle.json
  <machine>-after.lifecycle.json
  *.html                          finalize output
```

Copy `assets/overview.archify.md`, `assets/machine.archify.md`,
`assets/before.lifecycle.json` and `assets/after.lifecycle.json` and replace
every placeholder. `meta.output` is relative to the folder you run from
(`.archify/<slug>/<m>-before.html`).

## Repository evidence

Archify verifies every cited line against the committed bytes at the pinned
revision. It reads the `origin` remote to do so, and accepts only an HTTP(S)
or Git SSH origin.

- Before diagram: set `meta.repository` (credential-free origin, 40-character
  `HEAD`; `link_mode: "web"` for a GitHub, Gitee or GitLab HTTPS origin,
  otherwise `"local-only"`) and give the key states `sources` (at most three,
  `label` under 48 characters). Finalize with `--repo-root <repo>`.
- After diagram: no `meta.repository`. It shows code that does not exist yet,
  and Archify rejects repository metadata without at least one source.
- No usable `origin` (none, or a local path): do not touch the user's
  remotes. Clone into the scratch folder, give the clone a placeholder
  (`git clone -q <repo> <scratch>/src && git -C <scratch>/src remote set-url origin https://example.invalid/<name>.git`),
  use the same URL with `link_mode: "local-only"`, and pass the clone as
  `--repo-root`. The clone holds `HEAD`, which is what the evidence pins.
  `@meta repo_url=` alone does not get past the check.

## Lifecycle diagrams (schema v3)

- `mainPath`: the happy path, 3–5 states. Six main-path states with labels over
  ~8 characters exceed the 1395px readable width.
- Before: `label` is the stored status or the column pattern (`“claimed”`),
  `sublabel` the columns that encode it (`queued ∧ locked_by set`),
  `tag` one of `implicit` / `representable` / `mirror` / `divergent`.
  Transition labels name the writer (`claimNext`, `sweep CASE`); put a short
  qualifier in `note` (`no owner check`).
  Use `variant: "security"` for illegal or unfenced paths, `dashed` for repair.
- After: `label` is the state name, `sublabel` its data (`{ worker, leaseUntil }`),
  `step` numbers the main path. Transition labels are event names; two exits
  with the same event get a `note` each (`attempts left`, `attempts used`).
- Keep `sublabel` under ~26 characters and labels short: the validator fails on
  `lifecycle/state-text-too-long` and `lifecycle/too-wide`; shorten text, do not
  add geometry.
- Two cards per diagram: before = "Where the state lives" and "Re-derived
  elsewhere"; after = "One owner" and "Buys".

Finalize each:

```bash
node <archify>/bin/archify.mjs finalize lifecycle .archify/<slug>/<m>-before.lifecycle.json .archify/<slug>/<m>-before.html --repo-root <repo> --quality showcase --json
```

A passing lifecycle receipt includes a real-browser check. A
`visualReviewRecommendation` (a crossing, a self-loop detour) is advisory:
report it, and never drop a transition to make it go away. Once a run has
reached the browser check, give every rerun `--out-dir .archify/<slug>/review-<n>`.

## Machine pages

The explainer draft has the six sections from `SKILL.md`. Rules that bite:

- IDs share one namespace across panels, diagrams, steps and blocks. Give a
  block an `id` only when a step or link targets it.
- `@facts` rows are `| label | value |`.
- Links go only to HTTP(S), `source:`, `block:`, `node:`, `route:` or
  `typical:` targets. A link to a sibling page (`jobs.html`) fails; name the
  page in text and link it from the index instead.
- Keep tables to two or three columns so they read on a phone.
- A literal `|` inside a table cell is `\|`; use "or" in prose instead.
- Sentences over 28 words warn; split them.
- `@source <id> title="…" path=<repo-relative> lines=a:b` then
  `@code source=<id> language=<lang>` embeds the pinned excerpt; `--repo-root`
  must point at the repository and the lines must exist at `HEAD`.
- The "after" code goes in a plain fence with `title="<file> (proposed)"`, the
  migration in a `sql` fence with `title="<migration> (proposed)"`.
- Native diagrams: `@diagram lifecycle id=<m>-before-d source=<m>-before.lifecycle.json title="Before"`;
  at most four per page.

```bash
node <archify>/bin/archify.mjs finalize explainer .archify/<slug>/<m>.archify.md .archify/<slug>/<m>.html --repo-root <repo> --json
```

## Overview page

Start from `assets/overview.archify.md`. Answer with the totals; a ranked
three-column table (machine and owner, scatter today and the representable
illegal state, payoff and risk) with `{good:…}`, `{caution:…}` or `{bad:…}`
ending the deciding cell; one ```` ```mermaid title="…" ```` fence holding an
`xychart-beta horizontal` with named series (`bar "Writers" […]`) of
scattered writers versus re-derived predicates per machine; "from columns to
a reducer" as a numbered list; `@facts` for already-explicit lifecycles; a
short list of lower-payoff findings; a `## Decide` panel of `- [ ]` items.

## Serving and checking

Copy the HTML into a clean folder with an `index.html` that links every page,
serve it on a loopback port, and screenshot one page with Playwright when it
is available before claiming it renders. Report gates honestly: lifecycle
finalize includes a browser check; explainer finalize does not.

## Spec mode

Same files and commands; the pages follow the sections in
[spec-review.md](spec-review.md).

- Before lifecycle: `label` is the implied state, `sublabel` how the spec
  encodes it (`approved ∧ amount > 1k`, `prose only`), `tag` one of
  `implicit` / `unspecified` / `synonym` / `representable`. Transition labels
  cite the story or section (`story 4`, `§Payments`). A ? transition is
  `dashed` with label `? <event>`; a combination no rule forbids uses
  `variant: "security"`. Title it as a prediction: "<Entity> as the spec
  implies it". When the spec is committed, give the states `sources` on the
  spec's lines and set `meta.repository` as in code mode; otherwise leave
  both out.
- Cards: before = "Where the spec says it" and "Unspecified"; after = "One
  lifecycle" and "Questions settled".
- Grid: a Markdown table. Write `–` in a cell that is not meaningful, because
  Archify rejects empty cells. End each ? cell with `{caution:?}`, which
  renders as an amber mark the reader can scan for. Leave ✓ and ✗ cells
  plain: a `{good:✗}` badge draws a green check beside the cross. The grid
  scrolls sideways on a phone; that is acceptable for this one table.
- Citations: a spec that is committed and unchanged since `HEAD`
  (`git diff --quiet HEAD -- <spec>`) is quoted with `@source … path=<spec>
  lines=a:b` and `@code source=<id> language=markdown`, as for code. A draft,
  a spec with uncommitted edits, or one outside a repository is quoted in a
  plain fence titled `<file>#<heading>`: Archify only pins committed bytes.
- The patch goes in a `markdown` fence with `title="<spec file> (proposed)"`.
- Overview table, three columns: entity and its writers; ? cells and the top
  question; risk if left as is.
