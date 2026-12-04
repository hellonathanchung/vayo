import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { profileSchema, snapshotSchema, type Message, type Profile, type SignupInput, type Snapshot } from "./contract";
import { PublicError } from "./public-error";

let sql: ReturnType<typeof postgres> | undefined;

function database() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new PublicError("The travel profile database needs DATABASE_URL in the server environment.");
  const ca = process.env.DATABASE_CA_CERT?.trim().replaceAll("\\n", "\n");
  // The Supabase transaction pooler requires one in-flight query per connection.
  return sql ??= postgres(url, {
    prepare: false, fetch_types: false, max: 1, max_pipeline: 1, connect_timeout: 5, idle_timeout: 20,
    ssl: ca ? { ca, rejectUnauthorized: true } : undefined,
  });
}

export async function readSnapshot(guestId: string): Promise<Snapshot> {
  const [row] = await database()`
    select s.name, p.preferences as profile, c.id as "conversationId", c.messages
    from vayo_app.signups s
    join vayo_app.profiles p on p.guest_id = s.guest_id
    join vayo_app.conversations c on c.guest_id = s.guest_id and c.is_intro
    where s.guest_id = ${guestId}
  `;
  return snapshotSchema.parse(row ?? { name: null, profile: {}, messages: [], conversationId: null });
}

export async function signUp(guestId: string, input: SignupInput): Promise<Snapshot> {
  await database().begin(async (tx) => {
    await tx`
      insert into vayo_app.signups (guest_id, name, email) values (${guestId}, ${input.name}, ${input.email})
      on conflict do nothing
    `;
    const [{ name }] = await tx`select name from vayo_app.signups where guest_id = ${guestId}`;
    const greeting: Message = { role: "assistant", content: `Hi ${name}! Where are you thinking of going?` };
    await tx`insert into vayo_app.profiles (guest_id) values (${guestId}) on conflict do nothing`;
    await tx`
      insert into vayo_app.conversations (id, guest_id, messages)
      values (${randomUUID()}, ${guestId}, ${tx.json([greeting])}) on conflict do nothing
    `;
  });
  return readSnapshot(guestId);
}

export async function saveTurn(guestId: string, messages: Message[], candidate: Profile) {
  return database().begin(async (tx) => {
    const [row] = await tx`select preferences from vayo_app.profiles where guest_id = ${guestId} for update`;
    const profile = profileSchema.parse(row.preferences);
    const newPreference = candidate.dietaryPreference;
    const profileChanged = !!newPreference && !profile.dietaryPreference;
    if (profileChanged) {
      profile.dietaryPreference = newPreference;
      const update = await tx`update vayo_app.profiles set preferences = ${tx.json(profile)} where guest_id = ${guestId}`;
      if (update.count !== 1) throw new Error("Profile update affected no guest row.");
    }
    const update = await tx`
      update vayo_app.conversations set messages = messages || ${tx.json(messages)}
      where guest_id = ${guestId} and is_intro
    `;
    if (update.count !== 1) throw new Error("Conversation update affected no guest row.");
    return { profile, profileChanged };
  });
}
