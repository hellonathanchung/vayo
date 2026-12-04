import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { profileSchema, snapshotSchema, type Message, type Profile, type Snapshot } from "./contract";
import { PublicError } from "./public-error";

let sql: ReturnType<typeof postgres> | undefined;
const demoTravelerId = "766df959-273b-4e1e-adaa-b80e7b21ccce";
const demoName = "Demo Traveler";
const greeting: Message = { role: "assistant", content: `Hi ${demoName}! Where are you thinking of going?` };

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

export async function readSnapshot(): Promise<Snapshot> {
  const [row] = await database()`
    select p.preferences as profile, c.id as "conversationId", c.messages
    from vayo_app.profiles p
    join vayo_app.conversations c on c.guest_id = p.guest_id and c.is_intro
    where p.guest_id = ${demoTravelerId}
  `;
  return snapshotSchema.parse(row ? { ...row, name: demoName } : { name: null, profile: {}, messages: [], conversationId: null });
}

export async function enterDemo(): Promise<Snapshot> {
  const existing = await readSnapshot();
  if (existing.conversationId) return existing;
  await database().begin(async (tx) => {
    await tx`
      insert into vayo_app.signups (guest_id, name) values (${demoTravelerId}, ${demoName})
      on conflict do nothing
    `;
    await tx`insert into vayo_app.profiles (guest_id) values (${demoTravelerId}) on conflict do nothing`;
    await tx`
      insert into vayo_app.conversations (id, guest_id, messages)
      values (${randomUUID()}, ${demoTravelerId}, ${tx.json([greeting])}) on conflict do nothing
    `;
  });
  return readSnapshot();
}

export async function resetDemo(): Promise<Snapshot> {
  return database().begin(async (tx) => {
    const profile = await tx`update vayo_app.profiles set preferences = '{}'::jsonb where guest_id = ${demoTravelerId}`;
    if (profile.count !== 1) throw new Error("Demo profile is missing.");
    const conversationId = randomUUID();
    const conversation = await tx`
      update vayo_app.conversations set id = ${conversationId}, messages = ${tx.json([greeting])}
      where guest_id = ${demoTravelerId} and is_intro
    `;
    if (conversation.count !== 1) throw new Error("Demo conversation is missing.");
    return { name: demoName, conversationId, profile: {}, messages: [greeting] };
  });
}

export async function saveTurn(conversationId: string, messages: Message[], candidate: Profile) {
  return database().begin(async (tx) => {
    const [row] = await tx`select preferences from vayo_app.profiles where guest_id = ${demoTravelerId} for update`;
    const profile = profileSchema.parse(row.preferences);
    const newPreference = candidate.dietaryPreference;
    const profileChanged = !!newPreference && !profile.dietaryPreference;
    if (profileChanged) {
      profile.dietaryPreference = newPreference;
      const update = await tx`update vayo_app.profiles set preferences = ${tx.json(profile)} where guest_id = ${demoTravelerId}`;
      if (update.count !== 1) throw new Error("Demo profile update affected no row.");
    }
    const update = await tx`
      update vayo_app.conversations set messages = messages || ${tx.json(messages)}
      where guest_id = ${demoTravelerId} and id = ${conversationId}
    `;
    if (update.count !== 1) throw new PublicError("The reply could not be saved. Refresh the demo and try again.");
    return { profile, profileChanged };
  });
}
