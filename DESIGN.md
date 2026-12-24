# QuizMela design system

A *mela* is a fair: an indigo evening, pink stalls, marigold lights. Game screens are dark (the fair at night); host screens are warm cream (the workshop by day).

## Colour
| Token | Value | Use |
|---|---|---|
| `rani` / `rani-deep` | #c4165c / #9d0f49 | Primary actions, current selection |
| `marigold` | #ffb000 | "Go" actions, PIN, focus ring, winner |
| `ink-night` | #17102e | Dark background, text on marigold |
| `good` / `bad` / `warn` | #08744c / #b91c1c / #ffb000 | Feedback, always with an icon or words |

`data-theme="light" | "dark"` switches `bg`, `card`, `ink`, `muted`, `line`, `accent` and `link`. Tokens live in `app/globals.css`.
Answer tiles (`LOOKS` in `components/Question.tsx`) pair each colour with a shape, so colour is never the only cue.

## Type
Baloo 2 for headings, PIN and big numbers; Mukta for text. Both support Devanagari and are served from the app.

| Role | Size |
|---|---|
| Dashboard heading | `text-3xl` extrabold |
| Section heading | `text-2xl` (landing `text-4xl`) |
| Question, projector | fluid `clamp()` with viewport width |
| Answer option | large bold, larger on the projector |
| PIN | `.pin`: extrabold, wide tracking, tabular figures |
| Leaderboard | fluid on the projector |
| Analytics figure | display face, bold; labels in `muted` |

## Shape and motion
Cards `rounded-3xl` with `shadow-lift`; controls `rounded-2xl`, at least 44 px tall; spacing on Tailwind's 4 px scale.
States: hover lifts, press shrinks, disabled fades, focus shows a marigold outline.
Motion marks change (page fade, countdown ring, rank moves, score count-up, confetti) and is switched off by "reduce motion".

## Components
| Need | Where |
|---|---|
| Buttons `.btn` `.btn-main` `.btn-go` `.btn-big` `.btn-icon`; `.card` `.input` `.chip` `.skeleton` | `app/globals.css` |
| Logo, Avatar, Modal, Confirm, Skeletons, CountUp, Timer, FloatingShapes | `components/ui.tsx` |
| Answer buttons, question media | `components/Question.tsx` |
| Leaderboard | `components/Leaderboard.tsx` |
| Toasts, reduced-motion setting | `components/Providers.tsx` |
| Host navigation and sign-in | `components/HostShell.tsx` |

Navigation, question cards, progress bars and achievement badges are small enough to stay inside the screens that use them.

## Quiz studio

Three panels on wide screens (questions, editor, settings and live preview), two on medium, one column on phones. The preview renders the same `PlayerView` and `HostView` components as a live game, so it cannot drift from the real screens. Errors sit under the field they belong to; unfinished questions are marked in the list. Every drag action (reorder questions, puzzle answers, crop) also works with buttons or arrow keys.

## Review (December 2026)
Checked in headless Chromium at 390×844, 768×1024, 1280×720 and 1920×1080, with axe-core (WCAG 2.1 A/AA).

Found and fixed: landing sections stayed blank until scrolled to; leaderboard rank arrows had labels screen readers could not use.
Final run: no axe findings, no sideways scroll, and no vertical scroll on the checked projector screens.

Still open:
- Not tried on physical phones, a real projector, Safari or Firefox, or with an actual screen reader.
- At 1920×1080 the projector's host controls and header are small. They are for the host, not the audience.
- A published quiz left invalid is not saved; a message says so, but the edit is lost if you leave.
