# How I built the Vayo Profile Builder

[Approved spec](SPEC.md) · [Chat transcripts](#chat-exports) · [Local setup](README.md)

## Chat exports

I included these five JSON exports from Codex’s saved session logs. The prompts and replies appear in recorded order, with credentials and private details redacted. I kept the original logs and other project sessions locally.

- [Orchestrator: Build Vayo Profile Builder](transcripts/orchestrator.json)
- [Process Reviewer: Vayo Transcripts and Submission](transcripts/process-review.json)
- [Check Vayo Supabase and Vercel](transcripts/hosting.json)
- [Set up OpenAI API key](transcripts/openai-setup.json)
- [Brief Reviewer: Vayo Spec and Acceptance](transcripts/brief-review.json)

## Annotated prompts

### 1. Choose an extraction approach I can test

I asked for an end-to-end Kyoto slice and asked Codex to compare a validated extraction pass with native tool calling. Codex recommended extracting before the reply so application code could check the candidate values and look up fixture facts before the assistant answered. I kept that design and accepted an extra call on the critical path. I didn't run a head-to-head comparison. [Prompt and reply](transcripts/orchestrator.json#L9)

### 2. Review the workflow before writing app code

I asked to review the hooks, spec, and test boundaries first, then asked how much of the hook setup Codex already provided. Codex reduced it to one requirements loader across three lifecycle events and verified it could read a file change after compaction. I trusted the hooks and approved one public HTTP test as the gate for the first slice. [Workflow prompt](transcripts/orchestrator.json#L51) · [Hook follow-up](transcripts/orchestrator.json#L63)

### 3. Make the streaming test fail if the app buffers

I asked the Process Reviewer to hold back the model's final chunk and check both streaming and persistence through HTTP. The first Kyoto delta arrived while the profile was empty. After `done`, a fresh read returned Vegetarian. The same test timed out at the first delta when the reviewer deliberately buffered delivery in an isolated copy. I kept that assertion because a test that only reads the finished body could pass with a buffered implementation. [Prompt and evidence](transcripts/process-review.json#L111)

### 4. Keep the destination useful during a conflict

I asked Vayo to show the relevant destination information even when a user request disagrees with the saved profile, and to reflect a pending save in the profile. Codex proposed asking whether the request applied to this trip, someone else, or a lasting change. I kept that question and the commit-backed save receipt. The HTTP check covers warning and preservation. A dedicated confirmed-change turn is still open. [Prompt and discussion](transcripts/orchestrator.json#L213)

### 5. Cut signup after rechecking the brief

I noticed that the signup flow I'd approved collected a name and email even though the brief assumes one user. I switched to one shared traveler across browsers and added Reset demo. Review caught a stale browser that could submit against a reset conversation, so the request now carries the conversation ID and the save guards against resets during generation. This cost rework after the first live smoke test, and it made the demo simpler to enter and repeat. [Scope correction](transcripts/orchestrator.json#L405) · [Shared demo choice](transcripts/orchestrator.json#L471)

### 6. Fix the dialogue before polishing it

I pointed out that someone asked where they want to go would answer “Kyoto.” Codex changed the flow to show fixture facts and ask a food question before expecting a dietary answer. I kept the two-turn demo because it tests whether the lookup changes the next question. The destination alone leaves the profile empty. [Prompt and follow-up](transcripts/orchestrator.json#L723)

### 7. Handle a burst of text without masking the SSE behavior

I asked for a typewriter effect when the browser receives the full reply at once. Codex reproduced the single-paint case and added a short reveal on the existing reply, with immediate text on arrival and direct rendering for reduced motion. I kept the network-level streaming proof separate from the browser proof so a reveal animation couldn't satisfy the streaming test. [Prompt and browser results](transcripts/process-review.json#L591)

### 8. Make each preference question target a field

I asked Vayo to choose the field first so “Fall” after a seasons question would have a clear meaning and be saved before the next question appeared. Codex persisted the selected topic with the assistant turn, validated evidence from the answer, and moved the next question to after commit. I kept named fields plus a small Extras section for explicit recurring habits. Trip logistics stay in chat. [Prompt and implementation discussion](transcripts/orchestrator.json#L1419)

### 9. Reproduce a compound answer I saw fail in the browser

I reported that “Winter for snowboarding” repeated the question and that “Winter” alone saved only the season. Codex reproduced the failure and added a focused case for both values, a trip-specific variant, and a destination with no snowboarding fact. I kept the narrow fix after both fields survived reload in the local live check. [Bug report and follow-up](transcripts/orchestrator.json#L1863)

### 10. Switch the preview provider after observing quota errors

I asked to use the existing OpenAI key after the free OpenRouter model returned HTTP 429. The setup chat changed the protected Preview configuration and verified a live Kyoto turn on the exact deployed commit. I kept OpenRouter as the checked-in default and left provider settings configurable. The preview verified live reply and reload with the existing saved preference. [Provider decision](transcripts/orchestrator.json#L1917) · [Preview results](transcripts/hosting.json#L315)

## Reflection

**How I worked.** I planned in chat, approved the spec and clear acceptance checks, then let Codex implement small vertical slices. I directed scope and reviewed product behavior from the local preview. Separate builder, brief reviewer, and simplification reviewer roles checked the riskiest slices. Keeping those reviews separate caught problems such as a stale conversation after reset, and focused commits made it possible to identify which build each check covered.

**What I reviewed.** I trusted the project hooks through Codex, approved the spec and HTTP boundary, and tried actual responses in the browser. I spotted the mismatch between the destination question and the expected dietary answer, the missing Food likes, and the failed compound season answer. I relied on agent code review and automated checks for the stream parser, validation rules, database transaction, and UI regressions. I have no recorded line-by-line personal review of those files. The local browser checks included a narrow viewport. A physical phone keyboard, a sustained load run, and live conflict resolution were outside the verification I recorded.

**What I would change.** I'd read the scope exclusions aloud against the first acceptance path before building a signup form. I'd turn the brief’s must-haves into a checklist and reserve the last 15 minutes to run it against the exact submission commit. I'd time the README from a clean clone, check the typed API contract and extraction validation, and verify live streaming, a fixture-grounded Kyoto follow-up, and a preference that survives reload in the read-only profile. For a conflict, I'd verify that a one-off request preserves the saved value and that explicit confirmation updates it. I'd mark what passed locally, what passed on the deployed build, and what remained open. [Approved acceptance checks](SPEC.md#build-order-and-acceptance)

I'd pack the transcripts as each review concludes. I'd start with a small set of difficult extraction examples, including a one-off request, a correction, and two preferences in one answer, and run it when changing providers. I cut additional travelers, external travel data, trip planning, booking, and dedicated mobile polish to keep time for the chat-to-profile loop. The photo carousel and later Flights and Stays work are outside the protected checkpoint documented here.

**At 10,000 requests per hour.** Two model calls per chat turn would mean roughly 20,000 model calls per hour before retries. I'd size for bursts from p95 provider latency and measure time to first text, quota errors, and confirmed saves separately. I'd benchmark a small schema-capable extractor and a streaming reply model against the current pair. I'd keep the typed schema, require user evidence before writes, version prompts and schema together, and replay a labeled set of short answers, ambiguous answers, conflicts, and fixture misses. I'd add per-traveler isolation, write idempotency, and quota limits before exposing the shared demo to that volume.

## Verification and elapsed time

| Check | Result |
| --- | --- |
| Clean clone at `31a7348` | Node 24.14.0. Install, all 13 HTTP tests, typecheck, and production build passed in 75.8 seconds. Tests use a disposable Postgres engine, the checked-in migrations, and controlled model responses. Fresh hosted-account setup was outside this timing. |
| Interactive README rerun at `ba21e90` | Fresh GitHub clone and `npm ci` took 13.2 seconds. With the checked-in migrations applied to disposable Postgres and an existing OpenAI key, `npm run dev` served the welcome at 16.4 seconds. Kyoto streamed two nonempty SSE deltas, and a second turn saved Vegetarian. A fresh profile read confirmed the save at 22.2 seconds. Edge confirmed the same chat and preference after reload at 1440px and 390px. |
| Desktop and narrow widths | Local browser checks verified destination cards, pending and restored preferences, the profile toggle, and the composer at 390px. The shared-state check used two browser contexts. |
| Protected Vercel build `78dd089` | Three OpenRouter runs streamed a fixture-grounded Kyoto reply and saved Vegetarian to Supabase. Reload recovered it. Median first visible text was 8.2 seconds. Extraction and reply-model startup accounted for most of the delay. [Build transcript](transcripts/orchestrator.json) |
| Protected Vercel build `54bfff2` | OpenAI produced five visible text updates in a grounded Kyoto reply. Reload restored the conversation and previously saved Vegetarian value. The new compound preference save passed locally. Anonymous traffic still redirects to Vercel sign-in. [Preview](https://vayo-profile-builder-giwel6m8d-hellonathanchungs-projects.vercel.app) |
| Failure cases | The latest HTTP run covered an unknown lookup, unsupported extraction candidates, conflict detection and preservation, reset during generation, interruption, and a failed database write. A confirmed change in a later turn and a full fresh save on the latest hosted build remain open. |

The main build chat began at 9:56 p.m. Pacific on December 3. The guided profile cards were verified locally at about 11:56 p.m. The left-hand layout, compound-answer fix, provider switch, and protected smoke test took the observed window to about 12:02 a.m. on December 4. That is approximately **126 minutes**, six over the two-hour estimate. The window includes overlapping reviews and waits. Earlier planning experiments, later preference work, and preparation of this submission are separate.

The GitHub repository is private and the latest verified Vercel preview requires sign-in. An anonymous reviewer needs the approved public release and a final smoke check on that release.
