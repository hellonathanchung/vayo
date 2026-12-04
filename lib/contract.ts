import { z } from "zod";

export const dietaryPreferenceSchema = z.enum([
  "vegetarian", "vegan", "pescatarian", "halal", "kosher", "gluten-free", "omnivore",
]);

export const foodFields = ["likes", "dislikes", "allergies", "favorites"] as const;
export const flightFields = ["maxStops", "preferredAirlines", "seatPreference"] as const;
const stayFields = ["stayTypes", "roomPreferences", "stayPriority"] as const;
export const profileTopics = ["likes", "interests", "favoriteSeasons", "dislikes", "allergies", "favorites", "dietaryPreference", ...flightFields, ...stayFields] as const;
const profileTopicSchema = z.enum(profileTopics);
const profileQuestionSchema = z.object({ topic: profileTopicSchema, text: z.string().min(1) });
export const travelSeasonSchema = z.enum(["spring", "summer", "fall", "winter"]);
export const foodTermSchema = z.string().trim().min(1).max(80);
export const extraNoteSchema = z.string().trim().min(1).max(160);
const foodList = z.array(foodTermSchema).optional();
const foodProfileSchema = z.object({ likes: foodList, dislikes: foodList, allergies: foodList, favorites: foodList });
export const maxStopsSchema = z.int().nonnegative();
export const seatPreferenceSchema = z.enum(["aisle", "window", "middle"]);
const flightsProfileSchema = z.object({
  maxStops: maxStopsSchema.optional(),
  preferredAirlines: foodList,
  seatPreference: seatPreferenceSchema.optional(),
});
export const stayPrioritySchema = z.enum(["price", "guest rating", "location"]);
const staysProfileSchema = z.object({
  stayTypes: foodList,
  roomPreferences: foodList,
  stayPriority: stayPrioritySchema.optional(),
});
export const profileSchema = z.object({
  dietaryPreference: dietaryPreferenceSchema.optional(),
  food: foodProfileSchema.optional(),
  interests: foodList,
  favoriteSeasons: z.array(travelSeasonSchema).optional(),
  flights: flightsProfileSchema.optional(),
  stays: staysProfileSchema.optional(),
  extras: z.array(extraNoteSchema).optional(),
});
const destinationInfoSchema = z.object({
  name: z.string().min(1),
  bestSeasons: z.array(travelSeasonSchema),
  knownFor: z.array(z.string().min(1)),
  averageDailyBudgetUSD: z.object({
    budget: z.number().nonnegative(),
    midRange: z.number().nonnegative(),
    luxury: z.number().nonnegative(),
  }),
  visaNotes: z.string().optional(),
});
const destinationsSchema = z.array(destinationInfoSchema);
export const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  destinations: destinationsSchema.optional(),
  questionTopic: profileTopicSchema.optional(),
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
  z.object({ type: z.literal("destination-info"), destinations: destinationsSchema.min(1) }),
  z.object({ type: z.literal("profile-preview"), profile: profileSchema }),
  z.object({ type: z.literal("delta"), text: z.string() }),
  z.object({
    type: z.literal("done"),
    profile: profileSchema,
    profileChanged: z.boolean(),
    question: profileQuestionSchema.optional(),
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

export type DestinationInfo = z.infer<typeof destinationInfoSchema>;
export type ProfileTopic = z.infer<typeof profileTopicSchema>;
export type ProfileQuestion = z.infer<typeof profileQuestionSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Message = z.infer<typeof messageSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export type ChatEvent = z.infer<typeof chatEventSchema>;
export type ChatInput = z.infer<typeof chatInputSchema>;

export function replyWithQuestion(reply: string, question?: ProfileQuestion) {
  return question ? `${reply.trimEnd()}\n\n${question.text}` : reply;
}
