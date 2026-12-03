# Implicit state machines in <repo> {#overview}

<One paragraph: lifecycles audited, how many are worth making explicit, the top one and why, counts in bold.>[](source:<src1>)

- <Reason with a citation.>[](source:<src1>)
- <Reason.>
- <Reason.>

@answer scope="<slices audited> · revision <short sha> · counts from rg and reading · nothing implemented"
@meta locale=en style=product
@source <src1> title="<what it shows>" path=<repo-relative path> lines=<a>:<b>

## Which machines are worth making explicit? {#overview-ranked}

| Machine | Scatter today | Payoff |
| --- | --- | --- |
| <Machine>, `<package>` | <n> writers, <n> predicate copies, `<combination>` | <what it fixes>, <risk> risk {good:High} |
| <Machine>, `<package>` | <n> writers, <n> predicate copies, `<combination>` | <what it fixes>, <risk> risk {caution:Medium} |

```mermaid title="Scattered writers and re-derived predicates per machine"
xychart-beta horizontal
  x-axis ["<machine 1>", "<machine 2>"]
  y-axis "Sites" 0 --> <max>
  bar "Writers" [<n>, <n>]
  bar "Re-derived predicates" [<n>, <n>]
```

## From columns to a reducer {#overview-steps}

1. Add the state and event types and `apply()` beside the store; nothing calls them yet.
2. Route every writer through one `transition(id, event)`; the old guards become assertions.
3. Count the rows in forbidden combinations, backfill them, then add the constraint.
4. Replace the re-derived predicates with reads of the stored state.
5. Delete the old guards and the repair code that reconciled them.

## Already explicit {#overview-explicit}

@facts id=overview-explicit-facts
| <Lifecycle> | <its owner: transition table, reducer, CHECK constraint> |

## Lower-payoff findings {#overview-lower}

- <Lifecycle>: <why it ranks low>.

## Decide {#overview-decide}

- [ ] <Which machine to start with>
- [ ] <Whether the backfill in <machine> is acceptable>
