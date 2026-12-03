# N · <Machine>: <one-line encoding smell> {#<slug>}

<One paragraph: what the state is crossed with, the counts in bold, what one owner removes.>[](source:<src1>)

- <Reason with a citation.>[](source:<src2>)
- <Reason.>
- <Reason.>
- <Reason.>

@answer scope="<tables or files in scope> · <what stays unchanged> · counts from rg and reading"
@meta locale=en style=product
@source <src1> title="<what it shows>" path=<repo-relative path> lines=<a>:<b>
@source <src2> title="<what it shows>" path=<repo-relative path> lines=<a>:<b>
@source <code-before> title="<function> today" path=<repo-relative path> lines=<a>:<b>

## How is the state encoded today? {#<slug>-before}

@diagram lifecycle id=<slug>-before-d source=<machine>-before.lifecycle.json title="Before"

## What does the explicit machine look like? {#<slug>-after}

@diagram lifecycle id=<slug>-after-d source=<machine>-after.lifecycle.json title="After"

## What it buys {#<slug>-buys}

@facts
| Deleted | <guards, copies, repair code> |
| Unrepresentable | <the illegal combinations> |
| Observability | <what becomes a named state or log line> |
| Migration | <rows to backfill, from the count query below> |
| Risk | <low/medium/high: why> |

## Files that change {#<slug>-files}

| File | Today | After |
| --- | --- | --- |
| `<path>` | <what it does now> | <what it does after> |
| `<migration path>` | <constraint today, or none> | <backfill and CHECK> |

## Code: before and after {#<slug>-code}

Today <one sentence on the excerpt>:

@code source=<code-before> language=<lang>

After: <one sentence>. These are sketches in the repository's language, not drop-in code.

```ts title="<new or changed file> (proposed)"
export type <State> =
  | { kind: "<a>" }
  | { kind: "<b>"; <field>: <type> };

export type <Event> = { type: "<e1>"; <field>: <type> } | { type: "<e2>" };

export function apply(s: <State>, e: <Event>): <State> {
  // Switch on s.kind, test e.type inside: each check narrows one union.
  switch (s.kind) {
    case "<a>":
      if (e.type === "<e1>") return { kind: "<b>", <field>: e.<field> };
      break;
    case "<b>":
      if (e.type === "<e2>") return { kind: "<a>" };
      break;
  }
  throw new <State>TransitionError(s.kind, e.type);
}
```

```ts title="<store or reader> (proposed)"
// the one write path or the one reader that replaces the scattered guards
```

```sql title="<migration> (proposed)"
-- 1. How many rows does the new machine forbid today?
SELECT count(*) FILTER (WHERE <combination>) AS <name> FROM <table>;
-- 2. Backfill them, 3. then close the door.
UPDATE <table> SET <columns> WHERE <combination>;
ALTER TABLE <table> ADD CONSTRAINT <name> CHECK (<state> = (<column> IS NOT NULL));
```
