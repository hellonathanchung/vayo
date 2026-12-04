# Profile Builder MVP

## Goal

A reviewer can open the Vercel demo, talk about how they travel, and reload to see an accurate read-only travel profile. A clean checkout and README let them run it in under five minutes with the documented prerequisites and credentials. The written assignment and `.codex/vayo-requirements.md` govern product and submission requirements.

## Product and implementation decisions

- Build a single-page Next.js and TypeScript demo with an original Vayo-inspired welcome. “Let’s Vayo” enters the demo as one fixed test traveler and opens one free-text conversation. Introduce the profile and ask for a starting destination. Once a traveler names a place, ask one unanswered question about a durable preference per turn. Accept a volunteered preference or destination at any point. Show the read-only profile alongside desktop chat by default. Keep both views usable at smaller widths and show useful loading and save feedback.
- Demo entry uses no credentials or contact form. One fixed Demo Traveler shares a single conversation and profile in Supabase Postgres across browsers. Once chat opens, the URL displays the current conversation UUID as `?conversation=`. Sends and reloads keep it stable. Confirmed reset creates a new UUID and replaces the one in the URL. Stale sends cannot update the new conversation. Validate inputs, model output, and persisted data at their boundaries. Use a shared typed profile schema and HTTP contract. Durable preferences belong in the profile. Trip and group constraints belong in the conversation.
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
| 1. Demo entry, Kyoto, and persistence | Verified workflow hooks | Enter as the test traveler in one click, receive a destination question that introduces the profile, and send “I’m vegetarian and thinking about Kyoto.” Text grounded in a Kyoto fixture fact arrives before completion. Reload restores the chat and read-only vegetarian preference. |
| 2. Unknown destination and invalid extraction | Slice 1 | In a working chat, name an unseeded place. The assistant acknowledges the gap without inventing fixture details. Give the model an invalid preference candidate and a valid destination. The lookup still grounds the reply and the previous profile survives reload. |
| 3. Conflict confirmation | Slice 1 | With vegetarian saved, ask about a steakhouse. The assistant asks whether the request is for someone else or reflects a lasting change. The first answer preserves vegetarian. Explicit confirmation of a lasting change updates the profile across reload. |

### Slice 1 acceptance criteria

1. In a fresh browser, “Let’s Vayo” enters one demo traveler’s chat, introduces the travel profile, and asks where they would like to go. The traveler can volunteer a preference immediately.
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
- The desktop profile sits to the left of chat. In an open desktop conversation, the sidebar’s right edge aligns with the beginning of the chat column. Closing it restores the single chat column. At narrow widths, the existing profile disclosure keeps the composer visible.
- The empty Food preference is a read-only muted gray card with a dotted outline and the Food icon. It tells the traveler to share dietary preferences in chat. The existing saving and saved values replace the empty card as the traveler responds.
- At the public browser boundary, open the welcome at desktop and narrow widths. Verify the supplied image loads with accessible text, the local font renders, and the layout fits the viewport. Select “Let’s Vayo” and check that the chat header uses the same wordmark and that the opener introduces the travel profile and asks for a destination. Check profile visibility and the toggle’s expanded state, including after a save while the panel is closed.

### Approved checkpoint. Food preferences and destination context

- Start in a fresh demo, say “Lisbon,” then “I like meat and pasta.” Show Meat and Pasta under Likes in the read-only Food card. Show a pending value during generation, then confirm only after the turn and profile commit together. Reload restores both. Continue using the Lisbon fixture in the follow-up without repeating its card. An explicit new destination uses its own lookup, including a miss when the fixture has no record.
- Store durable personal Likes, Dislikes, Allergies, and Favorites alongside the existing dietary restriction. Ask one short question at a time about details the traveler has yet to share. Use the preceding question to interpret a clear short answer. Require evidence in the traveler’s own answer and keep group or one-trip requests in chat. An allergy must be explicitly stated. Preserve saved restrictions and allergies when new input conflicts and ask if the traveler means a lasting change or a one-off request.
- Give Food a roomy read-only card with a visible bulleted list of its categories and their saved values. For example, show Likes with Meat and Pasta, and Dietary restrictions with Vegetarian. Unanswered cards stay muted with a dotted border. Use the same heading and bulleted layout for the other preference cards.
- Open new chats by introducing the travel profile and asking “Where do you want to go?” Use the destination lookup to ground one concrete follow-up whose answer can fill the profile, such as what foods the traveler usually looks for when traveling. Prefer a supported unanswered profile field, considering the validated preferences from the current turn as well as saved ones. Ask about durable travel preferences and move on after a skip. Trip length and group headcount stay in the conversation if volunteered.
- At the browser boundary, opening chat puts its UUID in the URL, reloading keeps it, and confirmed reset changes the UUID in both the API response and URL. The URL reflects the one current shared demo conversation.
- Guard the profile-building scope at both model calls. The app chooses the next unanswered supported question, the reply prompt keeps that focus when the user changes the subject, and extraction only admits supported fields with personal evidence. Keep reply history bounded, with the profile and destination facts supplied explicitly. A group-planning request or message asking Vayo to invent profile values leaves the profile unchanged and returns to a supported question.
- Keep older profiles readable and merge validated additions into the existing profile transaction. The controlled-provider HTTP test covers the Lisbon sequence, preview and readback, the separation of likes and dislikes from allergies, and preservation in a conflict. A local live turn with the free provider checks the phrasing and grounding. Browser checks cover the read-only card at desktop and a narrower width.

### Approved checkpoint. Interests, favorite seasons, and extras

- After the Food checkpoint, ask about Interests and Favorite seasons in the same conversation. When a traveler names architecture, hiking, and fall as durable preferences, read-only Interests and Favorite seasons update through the same preview and save flow and survive reload. Prefer one follow-up question per turn. Unfilled supported sections use the existing muted dotted treatment.
- Keep the named fields concrete. Store a short, explicit, durable personal travel habit under read-only Extras only when it has no supported named field. “I always leave Sundays unscheduled when I travel” is an Extras example. A one-trip or group request stays in the conversation. Use the same evidence, deduplication, preview, and save behavior. Verify an Extra survives reload and does not duplicate a supported field.
- Choose the supported profile field before asking and keep it with the assistant turn. For example, “What season do you usually prefer to travel in?” followed by “Fall” previews and saves Fall under Favorite seasons. “What activities do you usually seek out?” followed by “Architecture and hiking” previews and saves both under Interests. Older conversations remain readable.
- When Favorite seasons is the current question, “Winter for snowboarding” previews and saves Winter and Snowboarding in their respective cards in the same turn. A trip-specific version stays in the conversation. A saved interest never adds a fact to the destination fixture.
- The model streams acknowledgement and fixture-grounded context. The app shows the selected follow-up only after the current turn commits. A clear answer advances to an unanswered supported field, an ambiguous answer asks for clarification on the same field, and an explicit skip advances without saving a value. A volunteered destination can change the context, and one-trip details stay in the conversation. Verify pending and saved card updates inside chat and the saved profile after reload.
- Starting with an unseeded destination such as Virginia acknowledges the lookup miss and still asks a concrete preference question. A short answer such as “Fish” fills Food Likes or Dislikes according to the preceding question. An explicit answer such as “i have peanut allergies” fills Allergies even during another Food question. When a valid answer fills a different field, prefer a different unanswered question when available instead of immediately asking the same question again.
- When the traveler names a destination, surface an actual overlap from its fixture and the saved profile, such as hiking for a destination with trails or fall when fall is listed in Best seasons. Use the fixture facts as supplied, and avoid claiming a match for unsupported activities or an unknown destination. Test through chat and profile HTTP with controlled provider replies and check the result in the local browser.

### Approved checkpoint. Flights

- Add a read-only Flights card for maximum stops, preferred airlines, and seat preference. It starts muted and lists only the fields that have values. Zero stops displays as Nonstop only. “At most one stop, and I prefer Delta” saves both fields. When chat asks about seats, an answer such as “Window” fills the seat field.
- Ask one concrete preference question at a time. Accept clear volunteered flight preferences in other turns. A one-trip flight request, such as “I need a nonstop flight to Kyoto for this trip,” stays in the conversation. Keep flight preferences out of Food, Interests, and Extras.
- Test a pending flight preference through the chat stream, confirm the stored profile is unchanged until completion, and read the saved values back through the profile API. Verify the rendered card, guided questions, and reload in a local browser.

### Approved checkpoint. Stays

- After Flights, add a read-only Stays card for preferred stay types, room preferences, and the traveler’s main selection priority, such as price, guest rating, or location. It starts muted and lists the fields that have values. “I usually book boutique hotels with a king bed” saves the stay type and room preference in one turn. When chat asks about priorities, “Guest rating” fills the priority field.
- Accept clear short answers to the matching guided question and clear volunteered stay preferences in other turns. One-trip requests such as “We need two rooms in Kyoto” stay in the conversation. Keep stay preferences out of Food, Interests, and Extras.
- Test the preview, completion, and profile readback through HTTP. Verify the rendered card and reload in a local browser.

### Core follow-ups and launch readiness

- When a request conflicts with a saved preference, look up the destination and share relevant fixture results while asking whether the request is trip-specific, for someone else, or a lasting change. Only explicit confirmation updates the durable profile.
- Keep public demo protections lightweight. Bound message size, context, output, and stream time, cap model usage, and render replies as plain text.
- Budget suggestions and further decorative polish are ideas for after the MVP.

## Approved test boundaries

- Automate targeted deterministic cases at the public demo entry, chat, and profile HTTP boundary. Use a controlled model response and a disposable Postgres database with the real migration. The critical path enters the demo, sends the Kyoto message, observes fixture-grounded SSE text before completion, and reads the saved vegetarian preference after reload. Check interrupted streaming, failed saves, lookup fallback, invalid extraction, and conflict confirmation where they protect the core loop.
- Live checks cover real provider chunks, grounding, and first-text latency. Compare native tools with the validated pass if the timing evidence warrants it. On the deployed Vercel URL, run demo entry and the Kyoto flow on desktop, reload against Supabase, and check the app at a narrower width. Time the README from a clean checkout.

## Delivery and review

The build chat owns the app, checked-in migrations, `.env.example`, and evidence. Server settings are `DATABASE_URL`, `DATABASE_CA_CERT`, `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL`. The setup chat owns hosted changes, hosted migration execution, and deployment with Nathan’s approval. Deliver the public repo, Vercel URL, README, approved spec, transcript files, and `PROCESS.md` with actual time and any overrun. For each approved slice, use both independent reviewers and report test results, live evidence, and gaps. Run the applicable tests against the approved criteria at each stopping point, then make a focused commit and push it to the approved remote.
