# Spec review

Spec mode reviews a document that describes what to build (a spec, PRD, user
stories, implementation plan, ADR, OpenAPI or JSON Schema, Gherkin, or a
data-model description) before the code exists. It finds lifecycles the
document implies but does not define. A coding agent fills those gaps with
flags and copied guards, which is how an implicit state machine starts. The
output is a spec patch that defines each lifecycle precisely enough that the
builder's implementation choice no longer matters.

## What counts

Flag an entity when at least two hold:

- a status field plus optional timestamps or booleans that together mean a
  phase (`approved` ∧ `finance_reviewed_at` null);
- a state named only in prose ("once shipped", "until approved") and absent
  from the status values;
- two words for one state, or one word for two ("pending", "awaiting review",
  "submitted");
- an action, endpoint or command with no list of the states that allow it;
- an external or background writer (webhook, job, sweep, timer) whose event
  has no target state or no ordering rule;
- a boolean or marker that crosses every state (flagged, archived, locked,
  `deleted_at`);
- a derived predicate ("active user") defined differently in two places;
- failure, timeout, retry or cancel mentioned without a resulting state.

Already explicit: the document lists the entity's states and transitions as a
table or a state diagram, and says that unlisted transitions are refused. List
it under "already explicit" and do not patch it.

## Steps

1. **Scope.** Record the files reviewed and their revision: the commit when
   they are committed and unchanged since `HEAD`, otherwise the modified date
   (a draft or a spec with uncommitted edits is quoted, not pinned; see the
   report references). Treat a plan or spec split across several files as one
   input.
2. **Inventory.** For each entity, collect every sentence, field, endpoint and
   job that reads or changes its state, cited as `file:line` or
   `file#heading`.
3. **Implied states.** Build a table with columns state, how the document
   encodes it, and tag. Tags: `named`, `implicit` (a field combination),
   `unspecified` (needed but defined nowhere), `synonym` (several words) and
   `representable` (a combination no rule forbids).
4. **Grid.** Implied states × events. Each cell is ✓ defined, ✗ forbidden
   (stated, or it follows directly; cite which), **?** unspecified, or `–`
   when the pair is not meaningful. `–` is the reviewer's judgement, so say
   so in the scope line. Never leave a cell empty.
5. **Rank.** Order entities by ? cells weighted by the number of writers
   (actors plus external and background writers). Keep six at most. For a
   large document, run one read-only subagent per group of entities with the
   brief below, all in one message.
6. **Questions.** Filling a ? cell needs a business decision, and the reviewer
   never makes it. Propose a default, mark it `(proposed, Qn)` and list Qn with
   the cells it settles. Group cells so the questions stay few.
7. **Patch.** Fill [../assets/spec-patch.md](../assets/spec-patch.md) by the
   rules below. [spec-example.md](spec-example.md) shows a complete input and
   output.
8. **Render and show.** Follow SKILL.md steps 5–7. Edit the reviewed document
   only when the user asks to apply the patch; then replace each
   `(proposed, Qn)` marker the user has answered and keep the rest.

## Patch rules

- Every state lists the data present from that state on. Fields that only
  record "we passed state X" (`finance_reviewed_at`, `is_verified`) are
  removed or kept as audit history only.
- Every transition names its actor and guard. A conditional target ("Finance
  review if amount > 1,000 EUR, else ReadyToPay") stays in one row. Carry
  every condition the document states into the guard (who may act, on which
  records). A guard it does not state is `–`, or a proposal marked
  `(proposed, Qn)`: the reviewer never adds a restriction as fact.
- The closed-world sentence is mandatory: a (state, event) pair the table does
  not list is refused with a named error, and nothing changes.
- A marker that crosses states becomes its own small lifecycle (hold,
  archive), with a line naming the main-lifecycle events it blocks.
- External and background events get three rules. Checking the state alone
  is not enough: when a retry re-enters a state, a late event from the first
  attempt matches it again.
  - Duplicates: an event whose id was already applied is ignored.
  - Correlation: an event names the attempt or operation it belongs to, and
    one for any attempt but the current one is ignored and logged.
  - State: an event for an entity not in the expected state is ignored and
    logged.

  When the document does not say what the sender provides (an event id, an
  attempt or operation id), mark these rules `(proposed, Qn)`.
- Synonyms resolve to state names. The patch maps each prose word to a state,
  and the stories use the state names.
- Acceptance criteria: one Given/When/Then per ✗ cell and per resolved ? cell,
  and for each external event one for a repeated event and one for a late
  event from an earlier attempt.
- Say nothing about implementation (reducer, table, library). The tables and
  the criteria are the contract; the builder chooses the design. Add an
  implementation note only when the user asks for one.

## Page sections, in order

1. **Answer**: entities reviewed, ? cells per entity, the top questions, and a
   scope line (documents, revision, "– cells are judgement").
2. **How does the spec encode the state today?** The implied-states table and
   the before diagram. The diagram predicts what generated code would encode;
   say so in its title.
3. **Where is it unspecified?** The grid, with ? cells highlighted.
4. **Questions for the spec owner.** Qn, the cells it settles, the proposed
   default.
5. **What does the explicit lifecycle look like?** The after diagram.
6. **Spec patch and acceptance criteria.** A table of the sections that change
   (section, today, after), then the patch text and the criteria.

## Subagent brief

```
Read-only review of [FILES] (do NOT edit anything). Entities in scope:
[ENTITIES]. Find lifecycles the document implies but does not define.

For each entity return:
- every sentence, field, endpoint or job that reads or changes its state
  (file:line or file#heading)
- implied states and how each is encoded (status value, field combination,
  prose only)
- events and their actors, including webhooks, jobs and timers
- a grid of states × events with ✓ / ✗ / ? and a citation for every ✓ and ✗
- synonyms and conflicting definitions
- the questions a spec owner must answer to fill the ? cells
Never state a business rule as fact; say plainly when a reading is a guess.
```

## After the review

- Check every citation against the document; a line can drift by a few.
- When a spec states a rule in two places, cite both; if they conflict, the
  conflict is a question, not a choice.
- Note what nobody verified, for the scope line.
