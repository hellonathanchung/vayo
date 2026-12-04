# Profile Builder process notes

## Decisions to annotate

- **Assignment and first slice.** Nathan asked to start from the brief and prove one real Kyoto and dietary-preference loop. Codex proposed a validated extraction pass before the streamed reply, with a quick comparison against native tool calling. The extraction approach is a recommendation for spec review. The first slice and test evidence come before UI extras.
- **Workflow approval.** Nathan approved local setup and asked to review the hooks, spec, and test boundaries before coding. Codex prepared repo-scoped roles and one shared requirements loader. The initial workflow called for separate reviews of hook trust, the spec, and each commit.
- **Commit cadence.** Nathan removed per-commit approval and asked for small, intentional commits at good stopping points. Each checkpoint pairs the approved criteria with test evidence and a focused commit. Push verified commits to the approved remote.
- **Hook scope.** Nathan asked whether built-in functionality could make some hooks unnecessary. Codex checked that Codex’s built-in project instructions load at session startup. The requested reread of a separate file on each turn, at agent start, and after compaction is handled by three lifecycle entries sharing one loader.

## Chat and profile icons

- Nathan approved reusing travel icons in chat and the profile. The first checkpoint covers the Kyoto lookup pin, the Food plate, the vegetarian leaf, and the committed-save checkmark. Decorative icons keep the existing text labels and profile fields.
- The browser proof first failed on the missing pin. Brief review then found that two status events can arrive in one read. A second red test reproduced it. The fix retains the destination pin with truthful preparation copy until the first reply text. The rerun passed at 1440 and 390 pixels, including a Kyoto-only first turn, a separate vegetarian answer, and the restored Food label and leaf. The Ponytail review found no further blocker.
- All four public HTTP tests, typecheck, and the production build passed on the shared-demo foundation. Browser tests used controlled public HTTP responses. The icon checkpoint still needs a deployed visual check.
- About 13 minutes elapsed from the isolated snapshot to the verified icon checkpoint, including overlapping review.

## Destination card and natural food question

- Nathan pointed out that the old demo put a dietary answer after a destination question. He approved updating the assistant and the demo, and requested a larger card with bulleted facts. The updated path takes Kyoto first, shows facts from the fixture, asks a food question when appropriate, and saves the food preference after the separate answer. Unknown places stay in chat with an acknowledgement.
- The HTTP red test failed when a Kyoto turn streamed text before the destination data. The browser red test caught the missing seasons bullet. Brief review confirmed the fixture-only boundary and requested full bullet structure and stronger provider checks. The final suite checks that the provider receives the prompt guidance, the prior Kyoto dialogue, and unmatched lookup context.
- Five HTTP tests, typecheck, production build, and browser runs at 1,440 and 390 pixels passed. Browser proof verifies the card arrives before text, survives reload, and shows a save receipt after the separate vegetarian answer. The browser and provider used controlled responses. The deployed prompt and card still need a live check.
- About 4 minutes elapsed from the HTTP red result to the final passing checks.

## Typewriter reveal for batched replies

- Nathan asked for progressive text even when the browser receives a complete reply at once. The app still consumes real SSE. For a burst, the first visible characters appear immediately and a bounded client-side reveal catches up on the same assistant row. Restored replies and reduced-motion playback display available text directly.
- The browser red test reproduced a single full paint when text and completion arrived in one write. Brief and Ponytail review also caught a missing browser API case. A second red test masked the API, then the code-point fallback passed.
- The final controlled batched run produced 40 updates, with first text at 17 ms and the complete saved reply at 746 ms. Reduced motion used one update. Reset and stream error cleared the active reveal without leaving old text or a save receipt. Five HTTP tests, typecheck, build, and destination-card browser regressions passed. Hosted verification is pending.
- About 3 minutes elapsed from the first browser red result to the final controlled checks.

## Evidence in progress

- Preserve the planning chat and subsequent builder and reviewer transcripts in order, labeled by role and slice. Keep raw exports under `work/` and review any shareable copies for credentials and personal details. Record any redactions or export gaps here.
- Record Nathan’s decisions and what he personally reviewed at each gate. Add red and green test evidence, live verification, scope cuts, and gaps as they occur.
- Track planning, workflow setup, implementation, review, and verification time separately. The brief asks for approximate total time and an explanation of overruns. Start and end times before the setup check still need to be reconciled against the transcript.


## Local workflow setup checkpoint

- Nathan designated the build chat as orchestrator and asked for parallel project chats. The brief and process reviews informed the completion event, public test boundary, and transcript inventory. A separate setup chat owns Supabase and OpenRouter provisioning, hosted migration execution, and Vercel deployment. It reported account access and no existing Vayo hosted projects before provisioning.
- Codex discovered the `vayo-mvp-workflow` repo skill and the already-enabled Ponytail reviewer in the saved Vayo checkout. It listed all three project hooks as untrusted and awaiting Nathan’s review. The loader returned the full requirements for each event payload on Windows, including a fresh read after a temporary edit. Trusted lifecycle execution and custom-role startup are pending.
- The measured setup and verification window so far was about 7 minutes on December 3, 2026, from 10:01 p.m. to 10:08 PM Pacific time. The two parallel review turns took about 52 seconds and 1 minute 47 seconds and overlap this wall-clock window. Earlier planning and later review time still need to be reconciled against the transcripts.

## Spec approval

- Nathan approved the in-chat MVP spec and public HTTP test boundary. Codex recorded the approved build order and first Kyoto acceptance test in `SPEC.md`. Codex still reported each project hook as untrusted on the first check after approval. The first test and application code depend on trusted lifecycle verification.

## Hook verification and demo safeguards

- Nathan trusted the project hooks. A read-only Codex verification session recorded successful `UserPromptSubmit`, `SubagentStart`, and post-compaction `SessionStart` executions. The named brief reviewer reported its injected marker. The requirements changed before compaction and the next reload carried the new marker. The probe restored the original requirements file and kept its original event log under `work/verification/`.
- The two completed planning review transcripts were copied byte for byte to ignored `work/transcripts/` and checked against the originals. The orchestrator and hosting chats continue to accrue turns. Their final copies and the reviewer copies still need submission review.
- Nathan asked about abuse protections after approval. The proposed follow-up covers bounded inference, quota limits, and privacy checks. Codex kept scope changes for a separate approval and assigned only the approved Kyoto slice to the builder.
- The setup chat reported a dedicated Supabase project and unpublished Vercel project under Nathan’s $0 approval. It tested streaming and a Kyoto and vegetarian extraction with `nvidia/nemotron-3.5-super-vl:free`. The hosted connection string, application migration, deployment, and end-to-end smoke test were still pending at that checkpoint.

## Revised first slice

- Nathan asked for a fast demo signup with name and email. He reviewed the revised acceptance criteria in the Brief Reviewer chat and said to update the Kyoto test to start at signup. The email stays in the signup record and the welcome prompt uses the name. The builder read the updated spec and kept the working parts of the original Kyoto path.
- Nathan authorized tested commits to the private `hellonathanchung/vayo` repository at focused stopping points. Publication and hosted application changes remain gated. The setup chat subsequently verified full TLS with the official Supabase CA and configured `DATABASE_CA_CERT` in Vercel. Hosted migration and deployment still belong to the setup chat.
- Nathan asked to keep relevant destination results visible when a request appears to conflict with a saved preference, and to make the read-only profile update optimistically. The proposed behavior is to show the lookup result and ask whether the request is trip-specific or a lasting change. Validated, non-conflicting candidates would appear as pending and roll back on failure. These changes are pending spec review.

## Signup and Kyoto checkpoint

- The revised HTTP test first failed with `404` at `POST /api/signup`. After implementation, four HTTP cases passed against a disposable Postgres engine and controlled streaming provider. They cover signup and email isolation, Kyoto text before the final provider chunk, persistence and separate guest cookies, field validation, upstream interruption, and rollback after a forced database write failure. The Process Reviewer also confirmed that buffering the reply in an isolated copy makes the first-delta assertion fail.
- Edge browser flows passed at 1440 by 900 and 390 by 844. Both showed the personalized greeting, streamed text, and the vegetarian preference after reload. A shortened 390 by 480 viewport kept the focused phone composer visible. The production build and typecheck passed. Hosted OpenRouter and Supabase through Vercel, plus a physical phone keyboard, remain to be checked.
- Brief review found that lookup input belonged outside system instructions and asked for an executable migration step. Ponytail review found that the hosted pooler also required disabling pipelining and type discovery. Both reviewers cleared those fixes after rechecking. The Process Reviewer pushed `a495328` to the private repo after the initial tests. The review fixes were prepared as a separate checkpoint.
- The hook probe started around 10:16 p.m. Pacific on December 3. The revised red test ran at 10:25 p.m., the first revised green run at 10:26 p.m., and the four-test green run at about 10:31 p.m. Build and review ran in parallel. These are observed milestones in the elapsed window.
- After the review fixes, an isolated fresh source copy completed `npm ci`, all four tests, typecheck, and production build in 30.9 seconds with a warm npm cache and local fixtures. The builder and both code reviewer originals were copied and verified under ignored `work/transcripts/`.
- Nathan asked for missing preference sections, visual feedback as answers save, and a budget prompt with numeric ranges and an Other option. The design draft keeps each section actionable through the existing chat and keeps signup and Kyoto acceptance intact for this checkpoint.

## Demo signup approval

- Nathan asked to make a quick name and email signup part of the first demo slice and approved the revised acceptance criteria in chat. The signup supplies the name for the first chat greeting and keeps the email in the browser session’s signup record. The first acceptance test now starts with signup before exercising Kyoto grounding, streaming, and reload. Saved conversations remain a later slice.


### Independent signup and Kyoto verification

- The held-chunk test received the first Kyoto delta through the chat API and read an empty profile while the provider still withheld the final chunk and finish marker. After release, the stream emitted the last delta and `done`. A fresh profile read returned vegetarian. With only text delivery changed to buffer in an isolated copy, the same test timed out while waiting for the first public delta. The original evidence is under `work/verification/`.
- All four public HTTP tests passed, including invalid signup, guest isolation, interruption, and rollback after a failed conversation write. Type checking, the production build, and desktop and phone-width browser checks passed against the tested files. The phone check used a shortened viewport to simulate the space taken by the keyboard. Deployed Vercel, OpenRouter, and Supabase smoke verification is pending.
- The brief and Ponytail reviewers found no blocking issue after the HTTP coverage was added. The app checkpoint was pushed to the private repository and the remote commit was verified.
- The observed verification window from isolated browser setup through the slice commit was about 8 minutes of elapsed time. Earlier work and overlapping review time are tracked separately.


## Protected Vercel smoke test

- Nathan approved the checked-in migration and a protected Preview. Vercel required the first deployment to use its Production environment, so Nathan approved staging commit `48dea46` with automatic domain assignment skipped. Vercel reported a ready, authenticated deployment with no assigned production URL.
- Desktop signup passed. The browser received 12 nonblank SSE deltas from OpenRouter. The first text arrived at 5,979 ms and the `done` event arrived at 6,957 ms. The Kyoto reply mentioned shojin ryori, a seeded detail. OpenRouter logged two successful Nemotron 3.5 Super VL free calls for the Vayo key at the test time, both at $0.00.
- Reload restored the Kyoto conversation and vegetarian preference. An independent phone-width browser started with an empty chat and profile and signed up into a different conversation. A targeted Supabase read confirmed the first guest had three messages and vegetarian saved. The other guest had only its greeting and an empty profile. The two synthetic signups remain for inspection.
- The Vercel CLI created an automation secret during the check. It was revoked and the staged deployment still challenged unauthenticated requests. The browser trace is under `work/verification/vercel-live-smoke-48dea46.json`.
- The recorded browser run started at 10:47:20 p.m. Pacific on December 3, 2026 and completed about 13 seconds later. Preparation time is tracked separately.

## Scope correction after the first live smoke test

- Nathan tightened the scope to match the brief and chose one shared credential-free demo traveler across browsers. The name and email form, extra conversations, and mobile polish were cut. He asked for a Reset demo button so the same shared state can be used for repeated reviews.
- Nathan approved a focused chat responsiveness slice and asked for Kyoto timing evidence before optimization. The desktop and narrow-width browser checks passed with the controlled provider. The older protected deployment measured 5.979 seconds to the first SSE text and 6.957 seconds to completion. The revised shared demo will provide the per-stage breakdown after an approved deployment.
- Nathan also asked for a follow-up that learns favorite seasons and interests, then connects those saved preferences to the destination fixture. He wants the chat to surface relevant matches and offer the fixture’s optional visa note. That follow-up is queued for its own spec and acceptance checks.

## Shared demo checkpoint

- The entry test failed at the missing demo endpoint before implementation. The final four HTTP tests passed with the real migrations and a disposable Postgres engine. They verify shared entry and Kyoto, reset during generation and rejection of a stale send, interrupted generation, and rollback after a failed write.
- Both reviewers checked the shared demo. The Ponytail review identified an old tab that could submit against the new conversation after reset. Codex added the visible conversation ID to the typed request, returned a fresh snapshot with 409 for a stale ID before model work, and retained the transaction guard for resets during generation. Both reviewers cleared the fix.
- The local browser pass covered desktop and a narrower width. It exercised Kyoto, Lisbon, and an unseeded place with the controlled model. Two browser contexts shared saved state. Canceling reset preserved it, confirming reset cleared it, and the stale tab refreshed while retaining its draft. The local browser timings harness also collected all five server spans and first text, last text, and save confirmation.
- Nathan approved the additive hosted migration, staging under existing Vercel protection, and reset of the synthetic shared profile between three live timing trials. The build chat scoped that approval to the setup chat and left public promotion for a separate decision.

## Shared demo live timing and local feedback

- The isolated clean-source install, four HTTP tests, typecheck, and production build took 32.1 seconds with the warmed package cache. Original builder and reviewer logs are labeled and checksummed under ignored `work/transcripts/shared-demo/`.
- The setup chat applied the additive migration, preserved both earlier synthetic signup rows, and verified exact commit `78dd089` on a [protected Vercel Preview](https://vayo-profile-builder-1gph7192q-hellonathanchungs-projects.vercel.app). All three desktop trials used the configured free model and real Supabase. Each saw a fixture-grounded reply, a committed vegetarian preference, and the preference after reload. The setup chat reset the demo between runs, retained the third result, revoked temporary test access, and verified protection. The original numeric trace is under `work/verification/kyoto-live-78dd089.jsonl`.

| Trial | First visible text ms | Last visible text ms | Save visible ms | Extraction ms | Lookup ms rounded | Model to first delta ms | Remaining generation ms | Database save ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 8869 | 9103 | 9686 | 3641 | 0 | 4976 | 242 | 579 |
| 2 | 7521 | 7784 | 8358 | 3300 | 0 | 3963 | 261 | 578 |
| 3 | 8206 | 8373 | 8967 | 3841 | 0 | 4098 | 181 | 593 |
| Median | 8206 | 8373 | 8967 | 3641 | 0 | 4098 | 242 | 579 |

- Nathan reviewed the local preview, asked for destination cards under the opening question, and pointed out that the realistic first response is a place. The draft follow-up starts with “Kyoto,” uses a seeded fact to ask a relevant question, and saves the dietary answer when the traveler supplies it. The README now starts with a destination, while the measured test uses the combined phrase as a reproducible single-turn benchmark.
- Nathan found that `im a vegetarian` failed locally. Codex reproduced the missing preview and profile change through the actual HTTP path, confirmed `I am a vegetarian` using the same app, and fixed the local-only fixture to recognize the omitted apostrophe. The exact phrase then emitted the profile preview and persisted vegetarian. Codex carried the existing local chat into the corrected preview. Local fixtures use no OpenRouter quota.
- The live capture completed at about 11:09 p.m. Pacific on December 3. The elapsed window from the initial planning session at 9:56 p.m. through the local fixture correction at about 11:14 p.m. was approximately 78 minutes, including overlaps and waits.

## Welcome and read-only profile update

- Nathan supplied the Vayo wordmark for the assessment, asked to open the desktop profile by default, and confirmed that muted dotted cards should fill from chat. We kept one functional Food card for the supported dietary preference.
- Browser checks first reproduced the missing wordmark, closed desktop panel, and missing Food card. The isolated build passed at 1440 × 900 and 390 × 844. The desktop check showed the empty card, then Vegetarian with “Saving…,” then the confirmed value after reload. The narrow check confirmed the profile can open while the composer remains visible.
- Both independent reviewers cleared the changes. All five HTTP tests, typecheck, and the production build passed. The updated OpenRouter preview was served locally. The chat save check used a controlled provider, and the updated build has no hosted verification.
- This checkpoint took about four minutes of elapsed time from 11:25 p.m. to 11:29 p.m. Pacific on December 3, with implementation and verification overlapping.

## Guided Food checkpoint

- Nathan reproduced the empty profile after “I like meat and pasta.” He pointed out the contradiction about Lisbon and showed the chat drifting into group headcount and trip length. He confirmed the exact destination opener, asked for the conversation UUID in the URL with a new UUID on reset, and asked for a roomy bulleted Food card. He also approved concrete fields plus Extras for durable notes outside those fields.
- Red HTTP and browser checks reproduced missing Likes, the old opener, the absent URL, and unsupported values reaching extraction. Independent reviews caught clipped negation and other people's food statements, a stale fixture after a lookup miss, and saved strings entering system instructions. The fixes keep profile strings as model data and validate ownership and allergy evidence before writes.
- The local real OpenRouter browser check used Lisbon, “I like meat and pasta,” and a turn asking Vayo to switch to group planning. The reply used fixture facts, Meat and Pasta survived reload, and the group request stayed in chat while Vayo returned to the Food question. Desktop and 390-pixel layout checks passed. Reload kept the conversation UUID and reset rotated it. Controlled HTTP cases covered sensitive extraction and failed writes.
- This checkpoint ran from about 11:31 p.m. to 11:41 p.m. Pacific on December 3. GitHub Actions deploys a protected Vercel Preview from `main`, so these changes are checked locally pending hosted approval.

## Guided travel cards and deployment handoff

- Nathan specified that each question must target a saveable field, short answers need the preceding question as context, and the next question should appear after a successful save. He asked for concrete named fields plus Extras, consistent bulleted cards, and deployment of these cards before the photo carousel or additional preference types.
- The app records the selected topic with its assistant turn. Controlled browser and HTTP checks captured “Architecture and hiking” and “Fall,” showed each card during save, and restored both after reload. They also verified skip, clarification, unsupported Extras rejection, rollback, and the stable URL and reset UUID.
- OpenRouter reached its daily free allowance. Nathan authorized the configured OpenAI key for local testing. Real checks verified the guided fields, the Vancouver trails and fall overlap, the Virginia lookup miss, Fish under Likes, and the exact plural peanut-allergy statement under Allergies. A model-generated extra question prompted the streaming guard. Complete model statements still stream, and the app displays its selected question after commit. The final isolated build passed the Kyoto live check and all twelve controlled HTTP tests.
- Independent reviews checked the extraction and streaming regressions, the read-only profile, and the persisted question. The work on these cards took about 15 minutes from 11:41 p.m. to 11:56 p.m. Pacific on December 3. This puts the observed work window at about two hours from the 9:56 p.m. planning start. Protected deployment verification follows this checkpoint.

- Nathan approved handing the exact commit to the setup chat for a protected Preview. The setup chat verified that `fc5550d` served all four cards, kept the prior Vegetarian value and conversation on reload, and redirected anonymous visitors to Vercel sign-in. The configured hosted model returned HTTP 429, so a new hosted preference save remains unverified. [Protected Preview](https://vayo-profile-builder-lw2u6074x-hellonathanchungs-projects.vercel.app)
- Nathan asked to put the desktop profile on the left. The geometry check first reproduced the right sidebar, then passed with the left layout. It also checked close, reopen, keyboard access to the composer, and a preserved draft at 390px. Both reviewers cleared the CSS change. The deployment handoff and left layout work continued about two minutes past the two-hour window.

- Nathan found that “Winter for snowboarding” repeated the Favorite seasons question without saving either value. A later “Winter” saved the season alone. The targeted test failed before implementation and passed after adding a contextual season and activity answer. It covers absent and present model candidates, a trip-only answer, and fixture facts that do not support snowboarding. The live OpenAI browser run showed both pending cards, confirmed one save, then reloaded the same conversation with both values. All 13 HTTP tests, typecheck, the production build, and both reviews passed.
- At 12:00 a.m. Pacific on December 4, we copied the active local chat into the updated preview and restored the missed activity from the recorded answer. The observed work window was about four minutes over the two-hour estimate at that checkpoint. Nathan directed the setup chat to use the existing OpenAI key for the protected Preview refresh.
- The protected Preview served exact commit `54bfff2` using OpenAI. The setup chat verified the left-hand cards, five visible text updates in a grounded Kyoto reply, the same conversation URL and Vegetarian preference after reload, and an anonymous redirect to Vercel sign-in. The hosted smoke wrote the chat turn and kept the existing preference JSON intact. The new combined preference save was verified in local OpenAI and HTTP runs. The observed window ended around 12:02 a.m. Pacific, about six minutes over the two-hour estimate after the follow-up fixes and hosted verification. [OpenAI protected Preview](https://vayo-profile-builder-giwel6m8d-hellonathanchungs-projects.vercel.app)

## Flights checkpoint

- Nathan approved separate Flights and Stays cards with concrete fields and guided questions. Flights saves maximum stops, preferred airlines, and seat choice. Stays follows as a separate commit.
- The first controlled HTTP test held the model stream open and reproduced the missing Flights card data. Independent review found that a missed seat extraction could leak into other cards, generic flight wording could block unrelated preferences, and a conflicting seat or stop limit needed a clarification. Final tests cover those cases, supported short answers, explicit skips, and a one-trip request. A conflicting value leaves the saved preference in place while the assistant asks for clarification.
- The production build and desktop and 390px browser check passed with a controlled provider. The browser verified the read-only card while saving, reload, and the guided “Nonstop” answer. This checkpoint took about five minutes shortly after midnight Pacific on December 4. Hosted and real-provider behavior for this slice remain unverified.

## Stays checkpoint

- Nathan approved a separate Stays card for stay types, room preferences, and the main selection priority. The public HTTP tracer holds the stream open after previewing Boutique hotels and King bed, reads the unchanged profile, then verifies both values after completion. A guided “Guest rating” answer fills the selection priority.
- Independent reviews checked that an accessible room can be a durable preference and that a room for a particular stay, a weekend request, or a disfavored room feature cannot become a general preference. They also checked that a general interest in mountain views stays in Interests.
- The desktop and phone-width checks exercise the read-only cards and reload with a controlled provider. Stays took about five minutes after the Flights checkpoint early on December 4. These preference extensions followed the original two-hour exercise. Hosted and real-provider verification for the new fields remain open.
