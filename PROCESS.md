# How I built Vayo Profile Builder

[Approved spec](SPEC.md) · [Chat transcripts](#chat-exports) · [Setup](README.md)

## Chat exports

I included these five JSON exports from Codex’s saved session logs. The prompts and replies appear in recorded order, with credentials and private details redacted. I kept the original logs and other project sessions locally.

- [Orchestrator: Build Vayo Profile Builder](transcripts/orchestrator.json)
- [Process Reviewer: Vayo Transcripts and Submission](transcripts/process-review.json)
- [Check Vayo Supabase and Vercel](transcripts/hosting.json)
- [Set up OpenAI API key](transcripts/openai-setup.json)
- [Brief Reviewer: Vayo Spec and Acceptance](transcripts/brief-review.json)

## Annotated prompts

### 1. Pick an extraction approach

I asked Codex to compare a separate extraction call with native tool calling. It suggested extracting first so the server could check the preferences and look up Kyoto before replying. I went with that and accepted the extra model call. I didn’t run the two approaches side by side. [Prompt and reply](transcripts/orchestrator.json#L9)

### 2. Agree on what has to work first

I asked to review the spec, hooks, and test plan before building. Codex proposed one rules file that it could reload across sessions. I approved a first test that gets a grounded Kyoto reply, saves a preference, and checks that it comes back after reload. [Workflow prompt](transcripts/orchestrator.json#L51) · [Hook follow-up](transcripts/orchestrator.json#L63)

### 3. Make a buffered reply fail the test

I asked the reviewer to hold back the model’s last chunk. The first Kyoto text still arrived, and Vegetarian appeared after the turn finished and saved. The same test timed out when the reviewer deliberately buffered the reply. That was the check I wanted to keep. [Prompt and evidence](transcripts/process-review.json#L111)

### 4. Ask before changing a saved preference

I asked what should happen if someone who is vegetarian asks about a steakhouse. Codex suggested asking if it’s for this trip, for someone else, or a change in how they travel. I kept the question and made sure the saved preference stays in place while it’s unclear. [Prompt and discussion](transcripts/orchestrator.json#L213)

### 5. Cut signup

I’d approved a name and email form. When I reread the brief, I realized one shared traveler was enough. I cut signup and added a reset button. A review caught a reply from before reset that could still write afterward, so the save now checks that it belongs to the active chat. [Scope correction](transcripts/orchestrator.json#L405) · [Shared demo choice](transcripts/orchestrator.json#L471)

### 6. Start with what someone would actually say

I realized “Kyoto” was a natural first answer to a question about where someone wants to go. I asked Codex to use that answer to look up the city and ask about food. The two-turn demo makes it easy to see how the lookup actually changes the next question. [Prompt and follow-up](transcripts/orchestrator.json#L723)

### 7. Smooth out replies that arrive all at once

I saw a reply appear in one big block and asked for a short typewriter effect. Codex added a gradual reveal when chunks arrive together and respected reduced-motion settings. I kept the HTTP streaming check separate so the animation couldn’t hide buffering. [Prompt and browser results](transcripts/process-review.json#L591)

### 8. Give short answers context

“Fall” makes sense if the last question was about seasons. I asked Codex to pick the field before asking the question. The app now remembers that field and waits for the current turn to save before asking the next question. [Prompt and discussion](transcripts/orchestrator.json#L1419)

### 9. Fix the answer I saw fail

“Winter for snowboarding” repeated the question in my browser. “Winter” by itself saved only the season. Codex reproduced it, and I kept the fix after both Winter and Snowboarding survived reload. The test also checks that details about one trip stay in chat. [Bug report and follow-up](transcripts/orchestrator.json#L1863)

### 10. Switch providers when the free quota runs out

OpenRouter hit its daily cap, so I asked to use my existing OpenAI key for the hosted demo. The setup chat verified a live Kyoto reply. OpenRouter is still the default for local setup, and either provider can be configured through environment variables. [Provider decision](transcripts/orchestrator.json#L1917) · [Preview check](transcripts/hosting.json#L315)

## What I cut

- **Signup and multiple chats.** I kept one shared traveler and one conversation. I left out accounts, a chat list, and switching between chats.
- **Broader testing.** I kept 14 focused HTTP tests and a few browser checks. I left a full browser suite and load tests for later.
- **More cards, screens, and notifications.** I kept the destination cards and read-only profile. I cut the photo carousel, extra screens, and notifications. I explored Flights and Stays on a separate branch and left them out of the submission build.
- **Trip planning.** I wanted the chat to learn how someone travels. I used seeded destination facts and left live travel data, itineraries, bookings, and sharing out of scope.

## Reflection

**How I worked.** I wrote the spec with Codex before building. I made the calls on what to keep and tried the flow myself in the browser. When something felt off, I sent back the exact example. I leaned on Codex reviews and the tests for the stream parser, validation, and database writes.

**What I’d do differently.** I’d make a checklist from the brief on day one and save the last 15 minutes to run it against the exact build I’m about to send. I’d time the README from a fresh clone, check the typed contract and extraction rules, and walk through real streaming, the Kyoto lookup, a save and reload, and both sides of a conflict. I’d also keep a few tricky answers handy to replay after switching models. [Approved acceptance checks](SPEC.md#build-order-and-acceptance)

**With more time.** I’d give the phone layout another pass, polish the loading and error states, and add a one-click retry for failed replies. The app already flags a conflict and preserves the saved value. I’d finish the part that saves a replacement after the traveler explicitly confirms it.

**At 10,000 chat requests an hour.** Two calls per turn means about 20,000 model calls an hour before retries. I’d compare a smaller extractor on the same set of short answers, corrections, and trip-specific requests. I’d track bad saves alongside latency and cost, keep each traveler’s data separate, and make sure a retried request can’t save the same turn twice.

## Verification and elapsed time

- **Clean checkout.** In a run with an existing OpenAI key and disposable Postgres, the welcome page opened in 16 seconds. The Kyoto reply streamed and Vegetarian was saved by 22 seconds. A separate run took 76 seconds for install, tests, typecheck, and build.
- **Submission build.** All 14 HTTP tests, typecheck, and the production build passed. The tests cover unknown destinations, invalid extraction, conflict warnings, interrupted replies, reset during a reply, and failed saves.
- **Hosted demo.** On commit `f04e999`, the first text of a grounded Kyoto reply arrived in 3.5 seconds. A second turn saved Vegetarian to Supabase. The browser check found the saved value after reload at desktop and 390px widths. The demo currently requires Vercel project access. [Vercel demo](https://vayo-profile-builder.vercel.app)
- **Time.** About 2 hours and 14 minutes for the build and follow-up checks. I had the main flow at the two-hour mark. I spent the extra time on the desktop profile layout, hosted checks, and a fix for short preference answers. I tracked earlier planning and submission prep separately.
