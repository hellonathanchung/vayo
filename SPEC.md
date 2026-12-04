# Profile Builder MVP

## Goal

A reviewer can open the Vercel demo, talk about how they travel, and reload to see an accurate read-only travel profile. A clean checkout and README let them run it in under five minutes with the documented prerequisites and credentials. The written assignment and `.codex/vayo-requirements.md` govern product and submission requirements.

## Product and implementation decisions

- Build a single-page Next.js and TypeScript demo with an original Vayo-inspired welcome. “Let’s Vayo” enters the demo as one fixed test traveler and opens one free-text conversation. Greet the traveler and ask for a destination. Accept a volunteered preference or destination at any point. Show the read-only profile alongside desktop chat by default. Keep both views usable at smaller widths and show useful loading and save feedback.
- Demo entry uses no credentials or contact form. One fixed Demo Traveler shares a single conversation and profile in Supabase Postgres across browsers. Validate inputs, model output, and persisted data at their boundaries. Use a shared typed profile schema and HTTP contract. Durable preferences belong in the profile. Trip and group constraints belong in the conversation.
- Use an OpenAI-compatible model endpoint with a configurable base URL, key, and model. Start with a named free OpenRouter model. A validated extraction pass identifies named destinations and candidate durable preferences. Call `getDestinationInfo` for specific destinations before starting the reply stream and pass the fixture results into the reply. Seed at least five destinations with the brief’s `DestinationInfo` fields. A lookup miss returns `null` and the follow-up acknowledges the gap. Keep the validated extraction design unless Nathan approves a switch after the live comparison.
- Stream actual model deltas over SSE. Status may arrive before text. After successful generation, commit the completed turn and any accepted preference together, then signal completion. A provider or write failure surfaces an error and preserves the saved profile. An invalid or unsupported preference candidate produces no profile write. A candidate that conflicts with the current profile is held until explicit confirmation of a durable change.

## Explicitly out of scope

- Authentication, accounts, multiple travelers or conversations, and signup data collection.
- External travel facts and APIs. `getDestinationInfo` is the source of travel facts.
- Dedicated mobile or responsive polish. The desktop design stays usable when narrowed.
- Bookings, payments, sharing, search history, and other features outside the chat-to-profile loop.
- Exhaustive test coverage and product polish. Target the high-value failure paths and the approximately two-hour exercise budget.

## Build order and acceptance

| Slice | Blocked by | Starting state, action, and expected result |
| --- | --- | --- |
| 1. Demo entry, Kyoto, and persistence | Verified workflow hooks | Enter as the test traveler in one click, receive a destination prompt, and send “I’m vegetarian and thinking about Kyoto.” Text grounded in a Kyoto fixture fact arrives before completion. Reload restores the chat and read-only vegetarian preference. |
| 2. Unknown destination and invalid extraction | Slice 1 | In a working chat, name an unseeded place. The assistant acknowledges the gap without inventing fixture details. Give the model an invalid preference candidate and a valid destination. The lookup still grounds the reply and the previous profile survives reload. |
| 3. Conflict confirmation | Slice 1 | With vegetarian saved, ask about a steakhouse. The assistant asks whether the request is for someone else or reflects a lasting change. The first answer preserves vegetarian. Explicit confirmation of a lasting change updates the profile across reload. |

### Slice 1 acceptance criteria

1. In a fresh browser, “Let’s Vayo” enters one demo traveler’s chat and asks where they would like to go.
2. When the traveler says “I’m vegetarian and thinking about Kyoto,” the server looks up Kyoto before sending assistant text. A follow-up uses a specific fixture fact, and the traveler sees text arrive before completion.
3. After successful generation, save the turn and vegetarian preference together before signaling completion. The read-only profile shows the preference. Reload restores the chat and preference directly.
4. A second browser enters the same demo and sees the existing chat and saved preference. “Reset demo” at the bottom of chat asks for confirmation, then restores the initial greeting and clears the shared conversation and preferences in one transaction. Confirmed reset is visible to either browser on reload. An in-flight reply from before the reset cannot restore cleared data.
5. An interrupted stream or failed save surfaces an error and preserves the prior profile.

### Approved checkpoint after slice 1. Chat responsiveness

1. From the demo chat, send the Kyoto and vegetarian message. The user bubble appears immediately. A single assistant row keeps the V avatar and shows “Thinking…” with a subtle pulse. “Checking Kyoto…” is driven by an actual server lookup event. The first real text replaces the status in that same row.
2. With the conversation at the bottom, newly arriving text stays in view. Scroll up during a stream and the scroll position stays put. “Jump to latest” scrolls to the bottom and restores following. Check basic composer and scroll behavior at a narrower width.
3. Once a validated, non-conflicting preference is available, the profile can show it as “Saving…”. On a committed change, the turn shows a checkmark and “Saved to profile,” and Vegetarian has a leaf in the profile. A save failure rolls back the preview and preserves the saved profile. A completed turn without a profile change has no saved receipt. Inline retry follows in its own checkpoint.

The HTTP test holds back the final controlled model chunk and checks the lookup status, first delta, and profile readback before and after commit. A fault-injected database write checks the failure behavior. Browser checks cover the stable reply row, scroll following, jump button, and save presentation at desktop and narrower widths.

For Kyoto, record browser durations from Send to first visible text, last visible text, and save confirmation. Record server durations for extraction, lookup, model start to first delta, remaining generation, and the database transaction. Use numeric timing data. The live check runs the same prompt three times through the approved Vercel deployment, using reset on the test profile between runs, and reports each run and the median.

### Approved checkpoint. Chat and profile icons

- The real lookup shows a map pin next to “Checking Kyoto…” in the existing assistant row. If the lookup finishes before text arrives, the pin stays beside “Preparing a reply about Kyoto…” until the first text. Food-related replies show the plate-and-fork icon as their text arrives and when the chat is restored.
- The read-only profile uses the same plate-and-fork icon beside Food and a leaf beside Vegetarian. The saved reply shows a check with “Saved to profile” only after the preference is committed.
- Icons are decorative. The text stays readable, and unrelated chat replies keep their regular layout. At desktop and narrower widths, a browser check covers the lookup, streamed reply, save receipt, and restored profile.

### Approved checkpoint. Destination cards and food follow-up

1. In reply to “Where would you like to go?”, send “Kyoto”. Show the Kyoto fixture in a larger chat card with bullets for highlights, best seasons, and illustrative daily budget tiers in USD. Show a visa note only for fixtures that contain one. The assistant streams its text in the same reply, below the facts.
2. When the fixture has a relevant food detail and the traveler has yet to share a food preference, ask one brief question about dietary preferences or restrictions. A destination-only answer leaves the profile unchanged. A separate durable answer such as “I’m vegetarian” updates the profile and survives reload.
3. Each destination lookup hit gets a card. An unknown destination gets an honest acknowledgement in chat. Reload restores the card with its reply. Keep older messages readable and keep the card usable at a narrower width.

At the HTTP boundary, check the fixture data arrives before the first text, profile writes happen only after a qualifying answer, and saved data survives reload. The browser check covers semantic list markup, the two-turn dialogue, narrow layout, and the unknown-place reply.

### Approved checkpoint. Typewriter reveal for streamed replies

- On the first nonempty streamed text, show reply text immediately in the existing assistant row. Reveal the remaining available text progressively when multiple deltas or a single full reply arrive quickly. Smooth the visible text locally without delaying the network stream or fabricating tokens.
- Keep the catch-up short after completion. Preserve the exact completed text, and show the saved receipt only after the server has confirmed the save and the visible reply has finished. Restored chat and reduced-motion playback render available text directly.
- Reset, error, and interruption cancel an active reveal. Use the public browser boundary to check a whole reply and completion arriving together, ordinary separated chunks, reduced motion, and the exact saved/readback text.

### Approved checkpoint. Welcome, Vayo wordmark, and profile layout

- Preserve the original welcome headline, shared-demo copy, and travel-profile preview card. Use the supplied Vayo wordmark in the welcome and chat headers, and a local Barlow Condensed ExtraBold face for the hero. Keep the welcome warm off-white with a green pill “Let’s Vayo” button. The chat assistant keeps its V avatar.
- At 760px and wider, the desktop chat starts and resumes with the read-only profile open, including its empty state. At narrower widths it starts closed. The profile can be closed or opened with the header button, and saving keeps that choice. A confirmed demo reset returns the panel to its viewport default.
- The empty Food preference is a read-only muted gray card with a dotted outline and the Food icon. It tells the traveler to share dietary preferences in chat. The existing saving and saved values replace the empty card as the traveler responds.
- At the public browser boundary, open the welcome at desktop and narrow widths. Verify the supplied image loads with accessible text, the local font renders, and the layout fits the viewport. Select “Let’s Vayo” and check that the chat header uses the same wordmark and that the existing destination prompt appears. Check profile visibility and the toggle’s expanded state, including after a save while the panel is closed.

### Core follow-ups and launch readiness

- When a request conflicts with a saved preference, look up the destination and share relevant fixture results while asking whether the request is trip-specific, for someone else, or a lasting change. Only explicit confirmation updates the durable profile.
- Keep public demo protections lightweight. Bound message size, context, output, and stream time, cap model usage, and render replies as plain text.
- Preference-card expansion, budget suggestions, and decorative polish are ideas for after the MVP.

## Approved test boundaries

- Automate targeted deterministic cases at the public demo entry, chat, and profile HTTP boundary. Use a controlled model response and a disposable Postgres database with the real migration. The critical path enters the demo, sends the Kyoto message, observes fixture-grounded SSE text before completion, and reads the saved vegetarian preference after reload. Check interrupted streaming, failed saves, lookup fallback, invalid extraction, and conflict confirmation where they protect the core loop.
- Live checks cover real provider chunks, grounding, and first-text latency. Compare native tools with the validated pass if the timing evidence warrants it. On the deployed Vercel URL, run demo entry and the Kyoto flow on desktop, reload against Supabase, and check the app at a narrower width. Time the README from a clean checkout.

## Delivery and review

The build chat owns the app, checked-in migrations, `.env.example`, and evidence. Server settings are `DATABASE_URL`, `DATABASE_CA_CERT`, `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL`. The setup chat owns hosted changes, hosted migration execution, and deployment with Nathan’s approval. Deliver the public repo, Vercel URL, README, approved spec, transcript files, and `PROCESS.md` with actual time and any overrun. For each approved slice, use both independent reviewers and report test results, live evidence, and gaps. Run the applicable tests against the approved criteria at each stopping point, then make a focused commit and push it to the approved remote.
