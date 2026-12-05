---
name: ui-engineering
description: "Use when the question is how interface should behave and be BUILT — the user flow before the screen, every state (empty, error, offline, no permission), component boundaries, URL vs component state, forms, optimistic updates, build vs adopt, a usability walk. NOT the visual system (`design`), NOT framework mechanics (`react`/`nextjs`)."
tags: [interface, frontend, architecture, components, state, craft]
recommends: [design, motion-craft]
profiles: [ui, full]
origin: risco
---

# UI engineering — the decisions between the design and the framework

There is a layer that neither the design skill nor the framework skill owns. The design says what
the screen should be. The framework says how its API works. **In between sits every decision that
makes an interface either durable or a maintenance tax** — and it is where most interface work
actually goes wrong.

Nothing here is framework-specific. These decisions are the same in React, Vue, Svelte, SwiftUI and
plain HTML; only the syntax moves.

## The flow before the screen

Most apps that "feel broken" have good screens and missing steps: nobody designed the empty
account, the invited member, the failed payment or the way back after a week away. So map the
journey first; the screens fall out of it.

Write four lines before anything else: **who** (first-time, occasional, daily expert, admin),
**the job** in their words, **done when** (what they can see), and **the risk** (money, data,
irreversible). Then one row per step: the screen, its primary action, the states it can be in on
arrival, and the way back. **Every row has a way back**, and no step depends on remembering
something from an earlier one.

Every screen answers five questions: **where am I, what is this, what can I do, what just
happened, where do I go next.** And it has one primary action, named with a verb and an object
("Send invoice"). The destructive action is never the primary one.

The flow map, the lifecycle rows people forget, the second role and the full state matrix →
`references/flows.md`.

## The one rule

**State goes to the outermost place that still needs it, and no further.** Almost every interface
tangle is that rule broken in one of two directions: state hoarded in a component that others need,
or state hoisted into a global store that only one component ever reads.

| Where the state lives | When that is right |
| --- | --- |
| **The URL** | Anything a user would bookmark, share, or expect the back button to restore: filters, tabs, pagination, the open item |
| **The server** | Anything that outlives the session or belongs to more than one user |
| **A shared parent** | Two siblings genuinely need it, and it dies with the screen |
| **The component** | Nobody else reads it: hover, focus, an open menu, an in-flight draft |

The most common and most expensive mistake is the first row: state that belongs in the URL kept in a
component. It looks fine until someone reloads, shares a link, or presses back — and then the
interface silently loses what the user did.

## Every state, not just the happy one

An interface is not finished when it renders data. It is finished when it renders **all five**:

| State | The question it answers | The usual failure |
| --- | --- | --- |
| **Loading** | "Is it working?" | A spinner where the shape is already known — use the shape |
| **Empty** | "Is it broken, or is there nothing?" | Blank. It must say which, and what to do next |
| **Error** | "What now?" | A message with no action. Every denial carries its own way out |
| **Partial** | "Some of it failed" | Ignored entirely; the screen shows a half-truth |
| **Success** | "It worked" | Silence, so the user does it twice |

The empty state is the one that gets skipped, and it is the first state a new user ever sees.
And there are two empties: **a new account** (say what fills it) and **filtered to zero** (show
the active filters and a way to clear them). Never the same message for both.

Five is the floor. A real app also meets **offline** (work stays on screen, stale data marked),
**no permission** (who can grant it, a way to ask), **overflow** (long names, many items, huge
numbers) and **a pending item** (that row marked as working, the rest usable). Fill the matrix in
`references/flows.md` for every screen: "N/A" is allowed, blank is not.

## Component boundaries

A component earns its existence by **hiding a decision**, not by being reused. Splitting for reuse
alone produces the worst interfaces: a wrapper around a wrapper, each passing props through, none
owning anything.

Draw the boundary where:

- it owns a piece of state nothing outside needs;
- it can be described in one sentence without "and";
- swapping its internals changes nothing outside it.

Do **not** draw a boundary because a file is long. Long is not a defect; a file that does two
unrelated things is, and it is usually short.

## Forms

Forms are where interfaces most often insult people, and the rules are unglamorous:

- **Validate on blur, not on keystroke.** Telling someone their email is invalid while they are on
  the third character is scolding them for not having finished.
- **Never clear what they typed.** Not on error, not on refresh, not on navigation. Their input is
  theirs.
- **Disable the submit only while submitting**, never as a way of enforcing validity — a disabled
  button with no reason is a dead end.
- **The error goes next to the field**, and says what to do, not what is wrong.
- **Prevent, then recover.** Constraints and safe defaults first; undo for anything reversible;
  a confirmation only for the irreversible. A confirm dialog on every action trains people to
  click through the one that matters.

## Optimistic updates

Show the result before the server confirms **only** when you can honestly undo it. That means: the
operation is idempotent, the failure is rare, and reverting it is visible and comprehensible.

Optimism on a destructive or an expensive action is a lie you will have to retract in front of the
user. Deleting, paying, sending — those wait.

## Build or adopt

Adopting a component costs bundle size, an API you did not design, and an upgrade you will owe
later. Building costs the accessibility work you will get wrong.

The split is not about difficulty, it is about **who is the authority on the behaviour**:

- **Adopt** for behaviour with a specification you would otherwise be reimplementing badly: focus
  trapping, combobox semantics, date handling, virtualisation.
- **Build** for anything that is your product's own logic wearing a UI, or where the library gives
  you 60% and you fight the remaining 40% forever.

## Expert speed

The person who uses the product every day decides whether it feels productive. For each daily
job, decide the keyboard shortcut (and where it is shown), whether a command search reaches it,
which bulk action replaces doing it item by item, and which filter or view is remembered. None of
these replaces the visible route; they sit on top of it.

## Prove it by using it

Reading the code is not a check. Walk the main job in a real browser from a cold start: a new
account, then one with real-sized data. Then the extremes: keyboard only, 320px wide, 200% zoom,
a long translated string, a slow network, a failed request. Write down every hesitation, every
"where is…", every re-typed value, and fix those before polishing anything. A walk that could not
run is reported as not run.

When the task is to audit an existing interface, walk it first, then report findings by impact on
the job: **Blocker / Major / Minor**, each with where, the fix and why. Split quick wins from
structural changes. If nothing serious turns up, say so in one line.

## Anti-patterns → STOP

| If you're about to… | Reality / Fix |
| --- | --- |
| Put a filter or tab selection in component state | It belongs in the URL. Reload, share and back are part of the interface. |
| Add a global store because passing props feels tedious | Tedious is not broken. Global state that one component reads is a leak with ceremony. |
| Draw the screens before mapping the flow | The missing steps (empty account, invited member, failed payment) are where apps break. Map first. |
| Ship a screen with only the loaded state | Loading, empty, error and partial are not extras. The empty one is what a new user sees first. |
| Split a component because the file got long | Length is not the defect. Two unrelated responsibilities are, and they are usually short. |
| Show a delete as done before the server confirms | Optimism on a destructive action is a lie you will retract in public. |
| Reach here for how the framework's hooks work | That is `../react/SKILL.md` or `../nextjs/SKILL.md`. This skill decides what to build; those decide how to express it. |

## See Also

- `../design/SKILL.md` — the visual system these decisions serve.
- `../motion-craft/SKILL.md` — how the pieces here move once they exist.
- `../design-loop/SKILL.md` — the graded critique that judges the result.
- `../accessibility/SKILL.md` — the ground under focus, semantics and forms.
- `../leyes-de-retencion/SKILL.md` — why people abandon a flow halfway, law by law.
