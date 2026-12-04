# Vayo Profile Builder

A demo signup leads into one travel conversation. The app uses destination fixtures to ground the assistant’s questions and saves durable preferences to a read-only profile. Reloading the browser restores the chat and profile for its guest session.

## Run locally

Use Node.js 22 or newer, an OpenRouter API key, and the connection string for a migrated Supabase Postgres database.

1. Run `npm ci`.
2. On a fresh Supabase project, paste [the Profile Builder migration](supabase/migrations/20261204062118_profile_builder.sql) into the Supabase SQL Editor and run it once. An already migrated database is ready to use.
3. Copy `.env.example` to `.env.local`. Set `LLM_API_KEY` and set `DATABASE_URL` to the project’s **Transaction pooler** connection string. If the issuer is outside Node’s trust store, add the Supabase CA PEM as `DATABASE_CA_CERT` for certificate and hostname verification. Set `LLM_MODEL` or `LLM_BASE_URL` to change the default OpenRouter model or use another compatible provider.
4. Run `npm run dev` and open [the local app](http://localhost:3000). Sign up with demo details and send “I’m vegetarian and thinking about Kyoto.”

Missing provider credentials produce a configuration error in the chat. A key rejected by the provider gives a separate credential error. An interrupted reply leaves the last saved conversation and profile available.

## Test

`npm test` starts Next.js, a disposable Postgres engine, and a streaming model fixture. It applies the real migration and checks signup, progressive SSE text, persistence, cookie isolation, and failed turns through HTTP. `npm run typecheck` and `npm run build` check static types and the production build.

## Decisions

- Signup collects the traveler’s name and email for this demo. The opaque HTTP-only guest cookie scopes all visible data. Email stays in the signup table, and the app sends only the name from signup to the model.
- A validated extraction call runs before the reply. The server supplies fixture facts and only emits completion after the streamed reply and its durable preference commit together.
- The first slice proves one dietary preference and one introductory conversation. Later slices cover conflict confirmation, saved conversations, and additional preferences. Fixture budgets are illustrative.

With another day, we’d compare model extraction across more diverse travel messages and test how the deployed app handles quota pressure.
