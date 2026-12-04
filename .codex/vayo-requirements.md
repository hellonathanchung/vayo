# Profile Builder requirements

The written Vayo take-home brief defines the assignment. Nathan’s project request adds the demo, interaction, and workflow requirements below. His approved spec records implementation decisions and acceptance criteria.

## Product

- Build a single-page Next.js and TypeScript travel profile app with an original Vayo-inspired welcome. “Let’s Vayo” opens a demo signup form that requires a name and valid email. Successful signup opens one free-text chat immediately. The first conversation greets the traveler by name and asks for a destination. Support multiple saved conversations by ID under one guest profile. Show loading states and skeletons for chat and profile.
- Stream real assistant text as it arrives over SSE. Start with a free OpenRouter model, keep the provider and model configurable and credentials server-side, and surface useful configuration and provider failures.
- Share a typed client/server contract and travel profile schema. Validate user input, model extraction, and persisted data at their boundaries. Save durable preferences, such as dietary needs or pace, and keep one-off trip and group constraints in their conversation. Surface apparent conflicts, including a steakhouse request under a saved vegetarian preference. Preserve the saved value until the traveler confirms a change.
- Store demo signup details, the profile, and conversations in Supabase Postgres. Scope reads and writes to the same browser guest session. Keep the email in the signup record and use only the name in chat and model requests. Resume chat on reload and isolate independent browser sessions. The read-only profile opens alongside desktop chat after the first save. On phones, keep the profile accessible and the composer usable with the keyboard open.
- Call `getDestinationInfo(name: string): Promise<DestinationInfo | null>` when the conversation references a specific destination. Seed at least five destinations. Each record has `name`, `bestSeasons` (spring, summer, fall, winter), `knownFor` (string array), `averageDailyBudgetUSD` with numeric `budget`, `midRange`, and `luxury`, and optional `visaNotes`. Use the record to ask an informed follow-up. Return `null` for an unknown destination and acknowledge the gap. The fixture is the only travel data source for the app.
- After the core flow, consider suggested answers for one or two follow-ups, with an option to send by tap or number key. “Other” focuses text input; all answers use the same conversation and profile flow. Preference icons or badges are optional. Group matching is future context. Accounts, external travel APIs, bookings, payments, and sharing are outside the assignment.

## Delivery and evidence

- Deliver a working Vercel URL and a public GitHub or GitLab repo. Get Nathan’s approval before changing hosted resources, applying hosted migrations, or publishing. Commit database migrations and an `.env.example` with placeholders.
- Verify the README from a clean checkout in under five minutes. Document the provider, environment variables, credential errors, decisions, trade-offs, scope cuts, known gaps, and what another day would buy.
- The first end-to-end slice starts at demo signup, streams a grounded Kyoto follow-up, saves a stated dietary preference, and restores the chat and preference on reload at desktop and phone widths. Later slices cover unknown destinations, invalid extraction, and conflict confirmation. Smoke-test signup, real chunks before completion, Kyoto grounding, persistent Supabase data, and separate guest profiles on the deployed URL.
- Preserve full, genuine transcripts in order for all relevant sessions and tools. Include approved spec files, and record 5 to 10 annotated prompts plus a reflection in `PROCESS.md`. Capture Nathan’s choices and manual review, verification and gaps, cuts, next-time changes, and considerations for 10,000 requests an hour. Track actual time against the approximately two-hour assignment and explain any overrun.

## Workflow gates

- Before app code or product tests, verify requirements loading on user turns, subagent start, and after compaction. Nathan reviews and trusts the hooks. Draft the spec, slices, and public test boundaries in chat for Nathan’s approval, then save the approved spec in the repo.
- Apply `$vayo-mvp-workflow` one approved slice at a time. Use test-first development for the agreed deterministic behavior. Get independent reviews from the brief and Ponytail roles and report the evidence and gaps. At each good stopping point, verify the slice against the approved criteria, run the applicable tests, and make one focused commit with a message that explains why. Push tested commits to the approved remote. Changes to expected behavior require spec approval first.
