import { foodFields, profileTopics, type Message, type Profile, type ProfileQuestion, type ProfileTopic } from "./contract";

export type ProfileConflict = "dietary restriction" | "allergy" | "maximum stops preference" | "seat preference" | "stay priority";

export function canonicalAllergen(value: string) {
  return value.toLowerCase().replace(/^peanut$/, "peanuts");
}

export const foodSignals = {
  likes: /\b(?:like|love|enjoy|prefer|look for|fond of|fan of)\b/i,
  dislikes: /\b(?:dislike|hate|avoid|don['’]t like|not a fan of|can['’]t stand)\b/i,
  allergies: /\ballerg(?:y|ies|ic|en|ens)\b/i,
  favorites: /\bfavou?rites?\b/i,
  dietaryPreference: /\b(?:diets?|dietary|food restrictions?|vegetarian|vegan)\b/i,
};

const profileQuestions: Record<ProfileTopic, string> = {
  likes: "What foods do you usually look for when you travel?",
  interests: "What activities do you usually seek out?",
  favoriteSeasons: "What season do you usually prefer to travel in?",
  dislikes: "Are there any foods you usually avoid?",
  allergies: "Do you have any food allergies?",
  favorites: "What are your absolute favorite foods?",
  dietaryPreference: "Do you follow any dietary restrictions?",
  maxStops: "What’s the maximum number of stops you’re comfortable with?",
  preferredAirlines: "Which airlines do you usually prefer?",
  seatPreference: "Which seat do you usually prefer on flights?",
  stayTypes: "What kinds of stays do you usually prefer?",
  roomPreferences: "What room features do you usually look for?",
  stayPriority: "What matters most when you choose a stay: price, guest rating, or location?",
};

export function promptedTopic(previous?: Message): ProfileTopic | undefined {
  if (previous?.questionTopic) return previous.questionTopic;
  const question = previous?.content.match(/[^.!?]*\?\s*$/)?.[0] ?? "";
  return (["allergies", "favorites", "dislikes", "dietaryPreference", "likes"] as const)
    .find((field) => foodSignals[field].test(question));
}

export function nextProfileQuestion(profile: Profile, messages: Message[], profileChanged: boolean): ProfileQuestion | undefined {
  const leavesFood = /\b(?:skip food|move on from food|done with food|stop asking about food|change the subject|(?:talk about|discuss) something else)\b/i;
  const skipped = new Set<ProfileTopic>();
  if (messages.some(({ role, content }) => role === "user" && leavesFood.test(content))) {
    for (const topic of [...foodFields, "dietaryPreference"] as const) skipped.add(topic);
  }
  messages.forEach(({ role, content }, index) => {
    if (role !== "user" || !/^(?:no(?:ne| thanks| preference)?|skip(?: this| it)?|pass|nothing|no (?:food )?(?:allergies|restrictions|favorites)|(?:i['’]d )?rather not(?: say| answer)?)[.! ]*$/i.test(content.trim())) return;
    const prior = messages[index - 1];
    const topic = prior?.role === "assistant" && promptedTopic(prior);
    if (topic) skipped.add(topic);
  });
  const fields = { ...profile, ...profile.food, ...profile.flights, ...profile.stays };
  const pending = profileTopics.filter((field) => !skipped.has(field) &&
    (field === "maxStops" ? fields.maxStops === undefined : !fields[field]?.length));
  const active = promptedTopic(messages.findLast(({ role }) => role === "assistant"));
  const topic = active && pending.includes(active)
    ? (profileChanged ? pending.find((field) => field !== active) ?? active : active)
    : pending[0];
  if (!topic) return undefined;
  let text = profileQuestions[topic];
  if (!profileChanged && topic === active) {
    if (topic === "interests") text += " A few examples are architecture, hiking, and museums.";
    if (topic === "favoriteSeasons") text += " You can say spring, summer, fall, or winter.";
    if (topic === "dislikes") text += " A specific food name is enough.";
  }
  return { topic, text };
}

function appendUnique<T extends string>(values: T[] = [], additions: T[] = [], limit = Infinity) {
  const key = (value: T) => value.toLowerCase().replace(/[.!?]+$/, "").trim();
  const seen = new Set(values.map(key));
  const next = [...values];
  for (const value of additions) {
    if (next.length >= limit) break;
    if (seen.has(key(value))) continue;
    seen.add(key(value));
    next.push(value);
  }
  return next;
}

export function mergeProfile(current: Profile, candidate: Profile, flaggedConflict?: ProfileConflict) {
  const savedDiet = current.dietaryPreference;
  const proposedDiet = candidate.dietaryPreference;
  const savedAllergies = current.food?.allergies ?? [];
  let conflict = flaggedConflict;
  if (savedDiet && proposedDiet && savedDiet !== proposedDiet) conflict = "dietary restriction";
  if ([...(candidate.food?.likes ?? []), ...(candidate.food?.favorites ?? [])].some((food) =>
    savedAllergies.some((allergy) => canonicalAllergen(allergy) === canonicalAllergen(food)))) conflict = "allergy";
  if (current.flights?.maxStops !== undefined && candidate.flights?.maxStops !== undefined &&
      current.flights.maxStops !== candidate.flights.maxStops) conflict ??= "maximum stops preference";
  if (current.flights?.seatPreference && candidate.flights?.seatPreference &&
      current.flights.seatPreference !== candidate.flights.seatPreference) conflict ??= "seat preference";
  if (current.stays?.stayPriority && candidate.stays?.stayPriority &&
      current.stays.stayPriority !== candidate.stays.stayPriority) conflict ??= "stay priority";
  if (conflict) return { profile: current, profileChanged: false, conflict };

  const profile = { ...current };
  let profileChanged = false;
  if (!savedDiet && proposedDiet) {
    profile.dietaryPreference = proposedDiet;
    profileChanged = true;
  }
  for (const field of foodFields) {
    const values = current.food?.[field] ?? [];
    const keyFor = field === "allergies" ? canonicalAllergen : (value: string) => value.toLowerCase();
    const seen = new Set(values.map(keyFor));
    const additions = [];
    for (const value of candidate.food?.[field] ?? []) {
      const key = keyFor(value);
      if (seen.has(key)) continue;
      seen.add(key);
      additions.push(key);
    }
    if (additions.length) {
      profile.food = { ...profile.food, [field]: [...values, ...additions] };
      profileChanged = true;
    }
  }
  const interests = appendUnique(current.interests, candidate.interests, 12);
  if (interests.length > (current.interests?.length ?? 0)) {
    profile.interests = interests;
    profileChanged = true;
  }
  const favoriteSeasons = appendUnique(current.favoriteSeasons, candidate.favoriteSeasons);
  if (favoriteSeasons.length > (current.favoriteSeasons?.length ?? 0)) {
    profile.favoriteSeasons = favoriteSeasons;
    profileChanged = true;
  }
  const maxStops = current.flights?.maxStops ?? candidate.flights?.maxStops;
  const seatPreference = current.flights?.seatPreference ?? candidate.flights?.seatPreference;
  const preferredAirlines = appendUnique(current.flights?.preferredAirlines, candidate.flights?.preferredAirlines, 12);
  if (maxStops !== current.flights?.maxStops || seatPreference !== current.flights?.seatPreference ||
      preferredAirlines.length > (current.flights?.preferredAirlines?.length ?? 0)) {
    profile.flights = { ...current.flights, maxStops, seatPreference };
    if (preferredAirlines.length) profile.flights.preferredAirlines = preferredAirlines;
    profileChanged = true;
  }
  for (const field of ["stayTypes", "roomPreferences"] as const) {
    const values = appendUnique(current.stays?.[field], candidate.stays?.[field], 12);
    if (values.length > (current.stays?.[field]?.length ?? 0)) {
      profile.stays = { ...profile.stays, [field]: values };
      profileChanged = true;
    }
  }
  const stayPriority = candidate.stays?.stayPriority;
  if (stayPriority && !current.stays?.stayPriority) {
    profile.stays = { ...profile.stays, stayPriority };
    profileChanged = true;
  }
  const extras = appendUnique(current.extras, candidate.extras, 12);
  if (extras.length > (current.extras?.length ?? 0)) {
    profile.extras = extras;
    profileChanged = true;
  }
  return { profile, profileChanged };
}
