import { z } from "zod";

export const dietaryPreferenceSchema = z.enum([
  "vegetarian", "vegan", "pescatarian", "halal", "kosher", "gluten-free", "omnivore",
]);

export const profileSchema = z.object({ dietaryPreference: dietaryPreferenceSchema.optional() });
export const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});
export const snapshotSchema = z.object({
  name: z.string().min(1).nullable(),
  conversationId: z.uuid().nullable(),
  profile: profileSchema,
  messages: z.array(messageSchema),
});
export const chatInputSchema = z.object({
  message: z.string().trim().min(1),
  conversationId: z.uuid(),
}).strict();
export const chatEventSchema = z.discriminatedUnion("type", [
  z.discriminatedUnion("phase", [
    z.object({ type: z.literal("status"), phase: z.literal("thinking") }),
    z.object({ type: z.literal("status"), phase: z.literal("looking-up"), destinations: z.array(z.string()).min(1) }),
  ]),
  z.object({ type: z.literal("profile-preview"), profile: z.object({ dietaryPreference: dietaryPreferenceSchema }) }),
  z.object({ type: z.literal("delta"), text: z.string() }),
  z.object({
    type: z.literal("done"),
    profile: profileSchema,
    profileChanged: z.boolean(),
    timings: z.object({
      extractionMs: z.number().nonnegative(),
      lookupMs: z.number().nonnegative(),
      firstTextMs: z.number().nonnegative(),
      generationMs: z.number().nonnegative(),
      databaseMs: z.number().nonnegative(),
    }),
  }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);

export type Profile = z.infer<typeof profileSchema>;
export type Message = z.infer<typeof messageSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export type ChatEvent = z.infer<typeof chatEventSchema>;
export type ChatInput = z.infer<typeof chatInputSchema>;
