## Lifecycle: <Entity>

<One sentence: what the entity is and who moves it through its states.>

### States

| State | Meaning | Data present from here on |
|---|---|---|
| <Initial> | <meaning> | — |
| <State> | <meaning> | <fields> |
| <Terminal> | terminal | <fields> |
| <State> | <meaning> (proposed, Q<n>) | <fields> |

### Transitions

| From | Event | Actor | Guard | To |
|---|---|---|---|---|
| <State> | <event> | <role, job or external system> | <condition, or – for none> | <State> |
| <State> | <event> | <actor> | <condition> | <State A> if <condition>, else <State B> |
| <State> | <event> | <actor> | – | <State> (proposed, Q<n>) |

**Closed world:** a (state, event) pair not listed above is refused with
`<error, e.g. 409 illegal_transition>` and nothing changes.

**External and background events:** each `<event>` carries `<event id>` and
`<attempt or operation id>`. It is ignored and logged when its event id was
already applied, when it names an attempt other than the current one, or when
the entity is not in `<expected state>`. Mark this `(proposed, Q<n>)` when the
document does not say the sender provides those ids.

### <Marker> (separate from the lifecycle above)

`<marker>: none | <set> { <data> }`

| From | Event | Actor | To |
|---|---|---|---|
| none | <set event> | <actor> | <set> |
| <set> | <clear event> | <actor> | none |

While `<set>`, the events `<event list>` are refused; every other transition
is allowed (proposed, Q<n>).

### Vocabulary

| Word in the stories | Means |
|---|---|
| "<word>" | <State> or <State> (proposed, Q<n>) |

### Data model changes

- `status` takes exactly the values under States.
- Remove `<field>`: replaced by `<state or marker>`.

### Acceptance criteria

- Given a <State> <entity>, when <actor> <event>, then <refused with error | new state>.
- <one per ✗ cell and per resolved ? cell>
- Given a <State> <entity> on its second <attempt>, when a late `<event>` from the first attempt arrives, then it is ignored and logged.
- Given a <State> <entity>, when the same `<event>` arrives twice, then it is applied once and the repeat is logged.

### Open questions

- Q<n>: <question>. Settles: <state × event cells>. Proposed: <default>.
