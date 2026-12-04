# Profile Builder requirements

The written Vayo take-home brief defines the assignment. Nathan’s project request adds the demo, interaction, and workflow requirements below. His approved spec records implementation decisions and acceptance criteria.

## Product

- Build a single-page Next.js and TypeScript travel profile app with an original Vayo-inspired welcome. “Let’s Vayo” enters the demo as one test traveler and opens a guided free-text chat. Introduce the profile and ask for a starting destination. Use the lookup to ground the first question about a durable profile preference, then guide the traveler through one supported field at a time. Demo entry is credential-free and collects no contact details. Show useful loading and save feedback for chat and profile.
- Stream real assistant text as it arrives over SSE. Start with a free OpenRouter model, keep the provider and model configurable and credentials server-side, and surface useful configuration and provider failures.
- Share a typed client/server contract and travel profile schema. Validate user input, model extraction, and persisted data at their boundaries. Save durable preferences, such as dietary needs or pace, and keep one-off trip and group constraints in their conversation. Surface apparent conflicts, including a steakhouse request under a saved vegetarian preference. Preserve the saved value until the traveler confirms a change.
- Store one shared demo profile and conversation in Supabase Postgres. Resume the same state on reload and show it after demo entry in another browser. Surface the current conversation UUID in the chat URL. The read-only profile opens to the left of desktop chat by default and starts closed at narrower widths. The traveler can close or reopen it, and a save respects that choice. “Reset demo” at the bottom of chat confirms, clears the profile, and starts a new conversation with a new UUID in the URL.
- Call `getDestinationInfo(name: string): Promise<DestinationInfo | null>` when the conversation references a specific destination. Seed at least five destinations. Each record has `name`, `bestSeasons` (spring, summer, fall, winter), `knownFor` (string array), `averageDailyBudgetUSD` with numeric `budget`, `midRange`, and `luxury`, and optional `visaNotes`. Use the record to ask an informed follow-up. Return `null` for an unknown destination and acknowledge the gap. The fixture is the only travel data source for the app.

## Assignment scope cuts

- Assume one demo traveler. Authentication, accounts, additional users, and contact collection are outside this MVP.
- Use `getDestinationInfo` as the only source of travel facts. External travel data and travel APIs are outside the MVP.
- Design for desktop and check that smaller widths remain usable. Dedicated mobile polish is outside the assignment.
- Prioritize the chat-to-profile loop. Approved preference expansion covers Food likes, dislikes, allergies, favorites, Interests, Favorite seasons, Flights, Stays, and Extras for durable travel notes outside the named fields. Bookings, payments, sharing, search history, multiple conversations, and group matching are outside this checkpoint.
- Keep a few targeted tests for the critical path and consequential failures. The assignment calls for a small working demo and explicit trade-offs within an approximately two-hour budget.

## Delivery and evidence

- Deliver a working Vercel URL and a public GitHub or GitLab repo. Get Nathan’s approval before changing hosted resources, applying hosted migrations, or publishing. Commit database migrations and an `.env.example` with placeholders.
- Verify the README from a clean checkout in under five minutes. Document the provider, environment variables, credential errors, decisions, trade-offs, scope cuts, known gaps, and what another day would buy.
- The end-to-end demo enters as the test traveler, streams a grounded Kyoto follow-up, saves a stated dietary preference, and restores the chat and preference on reload. Verify it on desktop with a smaller-width check, and verify the deployed URL with real chunks, Kyoto grounding, and Supabase persistence. Include a focused check for unknown destinations, invalid extraction, and conflict confirmation.
- Preserve full, genuine transcripts in order for all relevant sessions and tools. Include approved spec files, and record 5 to 10 annotated prompts plus a reflection in `PROCESS.md`. Capture Nathan’s choices and manual review, verification and gaps, cuts, next-time changes, and considerations for 10,000 requests an hour. Track actual time against the approximately two-hour assignment and explain any overrun.

## Workflow gates

- Before app code or product tests, verify requirements loading on user turns, subagent start, and after compaction. Nathan reviews and trusts the hooks. Draft the spec, slices, and public test boundaries in chat for Nathan’s approval, then save the approved spec in the repo.
- Apply `$vayo-mvp-workflow` one approved slice at a time. Use test-first development for the agreed deterministic behavior. Get independent reviews from the brief and Ponytail roles and report the evidence and gaps. At each good stopping point, verify the slice against the approved criteria, run the applicable tests, and make one focused commit with a message that explains why. Push tested commits to the approved remote. Changes to expected behavior require spec approval first.
