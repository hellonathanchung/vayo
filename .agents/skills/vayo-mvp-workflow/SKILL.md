---
name: vayo-mvp-workflow
description: Plan, implement, and independently review one approved Profile Builder slice at a time, from public acceptance criteria through a tested, focused commit.
---

# Vayo MVP workflow

1. Read `.codex/vayo-requirements.md` from disk and check the current slice against the approved spec. Require verified project hooks before app code. Resolve disagreements with Nathan before changing behavior or tests.
2. Use `$to-spec` and `$to-tickets` as guides for the short in-chat spec and build order. For each vertical slice, give the starting state, action, observable result, and dependencies. Propose the highest practical public test boundary and name what needs a live check. After Nathan approves the spec and test boundaries, save the approved spec and build order in the repo.
3. Assign only the approved slice to `vayo_builder`. Use `$tdd` for deterministic behavior. Start with one failing acceptance test at the approved public boundary, verify it fails for the expected reason, and add the smallest implementation that makes it pass. Repeat for one behavior at a time and retain the red and green evidence.
4. Send the same diff, approved criteria, and test evidence independently to `vayo_brief_reviewer` and `vayo_ponytail_reviewer`. Each agent reads the project requirements before working. Fix substantive findings within the approved slice and rerun affected checks. When behavior needs to change, bring the spec change to Nathan first.
5. At a good stopping point, check the diff against the approved criteria and run all applicable tests. Report which criteria passed, what was verified live, how reviewer findings were resolved, and what remains unverified. Make a focused commit with a message that explains why. Push the tested commit to the approved remote. Get Nathan’s approval before creating a hosted repository, changing its visibility, or making hosted app or database changes.
6. Preserve original session transcripts and capture actual time, decisions, human review, verification, and cuts in `PROCESS.md`. Keep credentials out of prompts and the repository. Review any submission copies and mark any redactions or export gaps.
