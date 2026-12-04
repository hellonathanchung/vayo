# Vayo Profile Builder

“Let’s Vayo” opens one shared demo traveler’s chat. The app uses destination fixtures to ground the assistant’s questions and saves durable preferences to a read-only profile. Reloading restores that shared chat and profile.

The verified [Vercel Preview](https://vayo-profile-builder-giwel6m8d-hellonathanchungs-projects.vercel.app) requires Vercel sign-in. See [PROCESS.md](PROCESS.md) for the exact deployed commit, decision log, and test evidence.

## Run locally

Use Node.js 22 or newer, an API key for your configured model provider, and the connection string for a migrated Supabase Postgres database. The default provider is OpenRouter.

1. Run `npm ci`.
2. On a fresh Supabase project, run the SQL files in `supabase/migrations` in timestamp order. If the baseline migration is already applied, run only [the shared traveler migration](supabase/migrations/20261204065755_shared_demo_traveler.sql).
3. Copy `.env.example` to `.env.local`. Set `LLM_API_KEY` and set `DATABASE_URL` to the project’s **Transaction pooler** connection string. If the issuer is outside Node’s trust store, add the Supabase CA PEM as `DATABASE_CA_CERT` for certificate and hostname verification. Set `LLM_MODEL` or `LLM_BASE_URL` to change the default OpenRouter model or use another compatible provider.
4. Run `npm run dev` and open [the local app](http://localhost:3000). If that port is in use, run `npm run dev -- --port 3001` and open the address Next.js prints.
5. Select “Let’s Vayo,” enter “Kyoto,” then answer the food question with “I’m vegetarian.” Reload to see the same chat and Vegetarian in the profile. Use sample preferences because other browsers see the same demo state. “Reset demo” clears that state after confirmation.

From a clean clone with existing provider credentials, the welcome page loaded in 16 seconds and the Kyoto conversation and Vegetarian save were verified in 22 seconds. The timed run used disposable Postgres with the checked-in migrations. Creating hosted accounts and credentials is separate.

Missing provider credentials produce a configuration error in the chat. A key rejected by the provider gives a separate credential error. An interrupted reply leaves the last saved conversation and profile available.

## Test

For a credential-free check from a clean clone, run `npm ci` and `npm test`. The suite starts Next.js, a disposable Postgres engine, and a streaming model fixture. It applies the migrations and checks shared entry, progressive SSE text, grounded replies, conflict preservation, reload persistence, reset, and failed saves through HTTP. `npm run typecheck` and `npm run build` check static types and the production build. The install and all three checks took about 76 seconds on Node 24 in the clean-clone run.

## Continuous integration and deployment

GitHub Actions runs the tests, type check, and production build for pull requests and pushes to `main`. After the checks pass on `main`, the workflow deploys that commit to a Vercel Preview and links it in the run summary. Vercel Authentication protects the previews. Hosted database migrations and production releases are separate steps.

For another Vercel project, configure the GitHub Actions variables `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` and the `VERCEL_TOKEN` secret. The token should be scoped to that Vercel project. Set runtime credentials in Vercel's Preview environment.

## Decisions

- This demo uses one fixed traveler and one conversation. The URL shows the current conversation ID. Reset rotates the ID and clears the profile and chat in one transaction. A reply started before reset cannot save into the new conversation.
- A validated extraction call runs before the reply. The server supplies fixture facts and only emits completion after the streamed reply and its durable preference commit together.
- The profile keeps Food preferences, Interests, Favorite seasons, and short durable Extras. The app decides which field to ask about and shows that question only after the turn commits. Destination matches use the seeded records. Fixture budgets are illustrative.
- A steakhouse request can prompt clarification when Vegetarian is saved. The saved value stays in place. The HTTP suite verifies warning and preservation, and a separate confirmed-change turn still needs coverage.

The assignment checkpoint leaves out accounts, trip planning, bookings, external travel data, and dedicated mobile polish. With another day, we’d run a labeled extraction eval across providers, add the confirmed-change case, and measure the hosted entry-to-save flow under quota pressure.
