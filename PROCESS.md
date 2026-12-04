# Profile Builder process notes

## Decisions to annotate

- **Assignment and first slice.** Nathan asked to start from the brief and prove one real Kyoto and dietary-preference loop. Codex proposed a validated extraction pass before the streamed reply, with a quick comparison against native tool calling. The extraction approach is a recommendation for spec review. The first slice and test evidence come before UI extras.
- **Workflow approval.** Nathan approved local setup and asked to review the hooks, spec, and test boundaries before coding. Codex prepared repo-scoped roles and one shared requirements loader. The initial workflow called for separate reviews of hook trust, the spec, and each commit.
- **Commit cadence.** Nathan removed per-commit approval and asked for small, intentional commits at good stopping points. Each checkpoint pairs the approved criteria with test evidence and a focused commit. Push verified commits to the approved remote.
- **Hook scope.** Nathan asked whether built-in functionality could make some hooks unnecessary. Codex checked that Codex’s built-in project instructions load at session startup. The requested reread of a separate file on each turn, at agent start, and after compaction is handled by three lifecycle entries sharing one loader.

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

## Demo signup approval

- Nathan asked to make a quick name and email signup part of the first demo slice and approved the revised acceptance criteria in chat. The signup supplies the name for the first chat greeting and keeps the email in the browser session’s signup record. The first acceptance test now starts with signup before exercising Kyoto grounding, streaming, and reload. Saved conversations remain a later slice.
