import { foodFields, type Message, type Profile } from "./contract";

export type FoodConflict = "dietary restriction" | "allergy";

export const foodSignals = {
  likes: /\b(?:like|love|enjoy|prefer|look for|fond of|fan of)\b/i,
  dislikes: /\b(?:dislike|hate|avoid|don['’]t like|not a fan of|can['’]t stand)\b/i,
  allergies: /\ballerg(?:y|ies|ic|en|ens)\b/i,
  favorites: /\bfavou?rites?\b/i,
  dietaryPreference: /\b(?:diets?|dietary|food restrictions?|vegetarian|vegan)\b/i,
};

const foodQuestions = {
  likes: "What foods do you usually look for when you travel?",
  dislikes: "Are there any foods you usually avoid?",
  allergies: "Do you have any food allergies?",
  favorites: "What are your absolute favorite foods?",
  dietaryPreference: "Do you follow any dietary restrictions?",
};

export function promptedFoodTopic(text?: string) {
  const question = text?.match(/[^.!?]*\?\s*$/)?.[0] ?? "";
  return (["allergies", "favorites", "dislikes", "dietaryPreference", "likes"] as const)
    .find((field) => foodSignals[field].test(question));
}

export function nextFoodQuestion(profile: Profile, messages: Message[]) {
  const leavesFood = /\b(?:skip food|move on from food|done with food|stop asking about food|change the subject|(?:talk about|discuss) something else)\b/i;
  if (messages.some(({ role, content }) => role === "user" && leavesFood.test(content))) return undefined;
  const skipped = new Set<keyof typeof foodQuestions>();
  messages.forEach(({ role, content }, index) => {
    if (role !== "user" || !/^(?:no(?:ne| thanks)?|skip(?: this| it)?|pass|nothing|no (?:food )?(?:allergies|restrictions|favorites)|(?:i['’]d )?rather not(?: say| answer)?)[.! ]*$/i.test(content.trim())) return;
    const prior = messages[index - 1];
    const topic = prior?.role === "assistant" && promptedFoodTopic(prior.content);
    if (topic) skipped.add(topic);
  });
  const unanswered = [...foodFields, "dietaryPreference" as const].find((field) => !skipped.has(field) &&
    !(field === "dietaryPreference" ? profile.dietaryPreference : profile.food?.[field]?.length));
  return unanswered && foodQuestions[unanswered];
}

export function mergeProfile(current: Profile, candidate: Profile, flaggedConflict?: FoodConflict) {
  const savedDiet = current.dietaryPreference;
  const proposedDiet = candidate.dietaryPreference;
  const savedAllergies = current.food?.allergies ?? [];
  let conflict = flaggedConflict;
  if (savedDiet && proposedDiet && savedDiet !== proposedDiet) conflict = "dietary restriction";
  if ([...(candidate.food?.likes ?? []), ...(candidate.food?.favorites ?? [])].some((food) =>
    savedAllergies.some((allergy) => allergy.toLowerCase() === food.toLowerCase()))) conflict = "allergy";
  if (conflict) return { profile: current, profileChanged: false, conflict };

  const profile = { ...current };
  let profileChanged = false;
  if (!savedDiet && proposedDiet) {
    profile.dietaryPreference = proposedDiet;
    profileChanged = true;
  }
  for (const field of foodFields) {
    const values = current.food?.[field] ?? [];
    const seen = new Set(values.map((value) => value.toLowerCase()));
    const additions = [];
    for (const value of candidate.food?.[field] ?? []) {
      const key = value.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      additions.push(value);
    }
    if (additions.length) {
      profile.food = { ...profile.food, [field]: [...values, ...additions] };
      profileChanged = true;
    }
  }
  return { profile, profileChanged };
}
