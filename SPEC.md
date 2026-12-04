# Profile Builder MVP

## Goal

A reviewer can open the Vercel demo, talk about how they travel, and reload to see an accurate read-only travel profile. A clean checkout and README let them run it in under five minutes with the documented prerequisites and credentials. The written assignment and `.codex/vayo-requirements.md` govern product and submission requirements.

## Product and implementation decisions

- Build a single-page Next.js and TypeScript demo with an original Vayo-inspired welcome. “Let’s Vayo” opens a demo signup form with required name and email fields. “Start chatting” validates the fields and opens the first conversation on success. Greet the traveler by name and ask for a destination. Accept a volunteered preference or destination at any point. Use one free-text composer and a read-only, progressively populated profile. Open the profile panel alongside desktop chat after the first save and offer a reachable profile control on phones. Both views have loading states. The phone composer stays usable with the keyboard open.
- Give the browser an opaque, HTTP-only guest cookie. Keep signup, profile, and conversation data in Supabase Postgres, with one profile and multiple conversation IDs per guest. Scope reads and writes to the guest. Keep the email in the signup record and use only the name in chat and model requests. Validate inputs, model output, and persisted data at their boundaries. Use a shared typed profile schema and signup, chat, and profile HTTP contract. Durable preferences belong in the profile. Trip and group constraints belong in the conversation.
- Use an OpenAI-compatible model endpoint with a configurable base URL, key, and model. Start with a named free OpenRouter model. A validated extraction pass identifies named destinations and candidate durable preferences. Call `getDestinationInfo` for specific destinations before starting the reply stream and pass the fixture results into the reply. Seed at least five destinations with the brief’s `DestinationInfo` fields. A lookup miss returns `null` and the follow-up acknowledges the gap. Keep the validated extraction design unless Nathan approves a switch after the live comparison.
- Stream actual model deltas over SSE. Status may arrive before text. After successful generation, commit the completed turn and any accepted preference together, then signal completion. A provider or write failure surfaces an error and preserves the saved profile. An invalid or unsupported preference candidate produces no profile write. A candidate that conflicts with the current profile is held until explicit confirmation of a durable change.

## Build order and acceptance

| Slice | Blocked by | Starting state, action, and expected result |
| --- | --- | --- |
| 1. Demo signup, Kyoto, and persistence | Verified workflow hooks | From a fresh browser, sign up with a name and email, receive a personalized destination prompt, and send “I’m vegetarian and thinking about Kyoto.” Text grounded in a Kyoto fixture fact arrives before completion. Reload restores chat and the read-only vegetarian preference under the same browser session. |
| 2. Unknown destination and invalid extraction | Slice 1 | In a working chat, name an unseeded place. The assistant acknowledges the gap without inventing fixture details. Give the model an invalid preference candidate and a valid destination. The lookup still grounds the reply and the previous profile survives reload. |
| 3. Conflict confirmation | Slice 1 | With vegetarian saved, ask about a steakhouse. The assistant asks whether the request is for someone else or reflects a lasting change. The first answer preserves vegetarian. Explicit confirmation of a lasting change updates the profile across reload. |
| 4. Saved conversations and loading states | Slice 1 | Create and reopen a second conversation by ID. The two chats retain their own history and share the guest profile. Verify chat and profile loading states. |

### Slice 1 acceptance criteria

1. In a fresh browser, “Let’s Vayo” opens the two-field signup form. A missing name or invalid email shows a field error and leaves signup incomplete. Valid submission saves the signup details under that browser session and opens chat immediately.
2. The first chat message greets the traveler by name and asks where they are thinking of going. The email stays in the signup record. The chat transcript and model requests contain only the name from signup.
3. When the traveler says “I’m vegetarian and thinking about Kyoto,” the server looks up Kyoto before sending assistant text. A follow-up uses a specific fixture fact, and the traveler sees text arrive before completion.
4. After successful generation, save the turn and vegetarian preference together before signaling completion. The read-only profile opens alongside desktop chat. On phones, the profile is accessible and the composer stays usable with the keyboard open. Reload restores the chat and preference directly.
5. An interrupted stream or failed save surfaces an error and preserves the prior profile. A separate browser starts at signup and receives only its own chat and profile data.

Suggested answers, number keys, and badges follow required flows if time permits. Group matching, accounts, travel APIs, bookings, payments, and sharing are outside the MVP.

## Approved test boundaries

- Automate deterministic behavior at the public signup, chat, and profile HTTP boundary. Use a controlled external model response and a disposable Postgres database with the real migration. The first red test signs up a fresh browser session, sends the Kyoto message, observes fixture-grounded SSE text before completion, and reads the saved vegetarian preference with the same guest cookie. Cover invalid signup, interrupted streaming, failed saves, and cookie isolation in slice 1. Cover lookup fallback, invalid extraction, and conflict confirmation in their later slices.
- Live checks cover real provider chunks, grounding, and first-text latency. Compare native tools with the validated pass on Kyoto, an unknown destination, and the steakhouse conflict. Native tools would need to ground before visible text, preserve validation and conflict behavior, and improve latency enough to justify switching. On the deployed Vercel URL, run signup and the Kyoto flow at desktop and phone widths, reload against Supabase, check the phone composer with the keyboard open, and verify a separate guest session. Time the README from a clean checkout.

## Delivery and review

The build chat owns the app, checked-in migrations, `.env.example`, and evidence. Planned server environment variables are `DATABASE_URL`, `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL`. The setup chat owns hosted changes, hosted migration execution, and deployment with Nathan’s approval. Deliver the public repo, Vercel URL, README, approved spec, transcript files, and `PROCESS.md` with actual time and any overrun. For each approved slice, use both independent reviewers and report test results, live evidence, and gaps. Run the applicable tests against the approved criteria at each stopping point, then make a focused commit and push it to the approved remote.
