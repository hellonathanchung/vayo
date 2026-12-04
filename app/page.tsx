"use client";

import { EventSourceParserStream } from "eventsource-parser/stream";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createReplyReveal } from "./reply-reveal";
import { chatEventSchema, foodFields, replyWithQuestion, snapshotSchema, type ChatInput, type DestinationInfo, type Message, type Profile, type Snapshot } from "../lib/contract";

const profileLabel: Record<NonNullable<Profile["dietaryPreference"]>, string> = {
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  pescatarian: "Pescatarian",
  halal: "Halal",
  kosher: "Kosher",
  "gluten-free": "Gluten-free",
  omnivore: "Omnivore",
};

const foodTopic = /\b(?:food|cuisine|meals?|restaurants?|diet(?:ary)?|vegetarian|vegan|pescatarian|halal|kosher|gluten[- ]free|sh[oō]jin ry[oō]ri)\b/i;
const stickerGlyphs = { location: "📍", food: "🍽️", leaf: "🍃", saved: "✓", interests: "✦", season: "☀", flights: "✈", stays: "🛏", extras: "✎" };
const foodLabels = { likes: "Likes", dislikes: "Dislikes", allergies: "Allergies", favorites: "Favorites" };
const travelCards = [
  { field: "interests", title: "Interests", icon: "interests", emptyText: "Share activities you look for when you travel." },
  { field: "favoriteSeasons", title: "Favorite seasons", icon: "season", emptyText: "Share when you like to travel." },
  { field: "extras", title: "Extras", icon: "extras", emptyText: "Share a travel habit you’d like to remember." },
] as const;
const formatUSD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0 });
const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

type PendingTurn = {
  text: string;
  reply: string;
  status: { text: string; destinationLabel?: string };
  destinations?: DestinationInfo[];
  profilePreview?: Profile;
};

const demoEntryKey = "vayo-demo-entered";
const demoPost = { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" };

async function fetchSnapshot(path: string, options?: RequestInit) {
  const response = await fetch(path, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.message);
  return snapshotSchema.parse(result);
}

function TravelSticker({ kind }: { kind: keyof typeof stickerGlyphs }) {
  return <span className={`travel-sticker ${kind}`} aria-hidden="true">{stickerGlyphs[kind]}</span>;
}

function ProfileCard({ title, label, icon, emptyText, saving, children }: {
  title: string; label?: string; icon: keyof typeof stickerGlyphs; emptyText: string; saving?: boolean; children?: ReactNode;
}) {
  return <section className={`profile-card${children ? "" : " empty-profile-card"}`} aria-label={label ?? title}>
    <h3><TravelSticker kind={icon} /> {title}</h3>
    {children ?? <p>{emptyText}</p>}
    {saving && <small className="saving-indicator" role="status">Saving…</small>}
  </section>;
}

function Logo() {
  return <Image className="logo" src="/vayo-wordmark.png" width={160} height={68} alt="Vayo" unoptimized loading="eager" />;
}

function WelcomePreview() {
  return <div className="preview" aria-hidden="true">
    <div className="profile-preview">
      <div className="preview-top"><span className="preview-badge">V</span><span>Traveler profile</span></div>
      <dl>
        <div><dt>Travel pace</dt><dd>Slow mornings</dd></div>
        <div><dt>Interests</dt><dd>Art and local food</dd></div>
        <div><dt>Trip style</dt><dd>Room to wander</dd></div>
      </dl>
    </div>
  </div>;
}

function DestinationCard({ destination }: { destination: DestinationInfo }) {
  const { name, knownFor, bestSeasons, averageDailyBudgetUSD, visaNotes } = destination;
  return <section className="destination-card" aria-label={name + " destination details"}>
    <h3><TravelSticker kind="location" /> {name}</h3>
    <ul className="destination-facts">
      <li><strong>Highlights</strong>
        <ul aria-label="Highlights">
          {knownFor.map((highlight) => <li key={highlight}>{highlight}</li>)}
        </ul>
      </li>
      <li><strong>Best seasons</strong> {bestSeasons.join(", ")}</li>
      <li><strong>Illustrative daily budget (USD)</strong>
        <dl>
          <div><dt>Budget</dt><dd>{formatUSD.format(averageDailyBudgetUSD.budget)}</dd></div>
          <div><dt>Mid-range</dt><dd>{formatUSD.format(averageDailyBudgetUSD.midRange)}</dd></div>
          <div><dt>Luxury</dt><dd>{formatUSD.format(averageDailyBudgetUSD.luxury)}</dd></div>
        </dl>
      </li>
      {visaNotes && <li><strong>Visa</strong> {visaNotes}</li>}
    </ul>
  </section>;
}

function ChatMessage({ message, status, saved }: {
  message: Message;
  status?: PendingTurn["status"];
  saved?: boolean;
}) {
  return <div className={`chat-message ${message.role}`}>
    {message.role === "assistant" && <span className="chat-avatar" aria-hidden="true">V</span>}
    {message.role === "assistant" ? <div className="reply-body">
      {message.destinations?.map((destination) => <DestinationCard key={destination.name} destination={destination} />)}
      {status && !message.content.trim() ? <p className="thinking" role="status">
        {status.destinationLabel ? <TravelSticker kind="location" /> : <span className="thinking-dot" aria-hidden="true" />}
        {status.text}
      </p> : <p>{foodTopic.test(message.content) && <TravelSticker kind="food" />}{message.content}</p>}
      {saved && <small className="save-receipt"><TravelSticker kind="saved" /> Saved to profile</small>}
    </div> : <p>{message.content}</p>}
  </div>;
}

export default function ProfileBuilder() {
  const [screen, setScreen] = useState<"loading" | "welcome" | "chat">("loading");
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [entering, setEntering] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<PendingTurn>();
  const [savedReplyIndex, setSavedReplyIndex] = useState<number>();
  const [desktop, setDesktop] = useState(false);
  const [profileChoice, setProfileChoice] = useState<boolean>();
  const profileOpen = profileChoice ?? desktop;
  const [showJump, setShowJump] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const composer = useRef<HTMLTextAreaElement>(null);
  const activeTurn = useRef<AbortController | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    async function restore() {
      let entered = false;
      try { entered = localStorage.getItem(demoEntryKey) === "true"; } catch {}
      if (!entered) {
        setScreen("welcome");
        return;
      }
      try {
        const data = await fetchSnapshot("/api/profile", { signal: abort.signal });
        setSnapshot(data);
        setScreen(data.conversationId ? "chat" : "welcome");
      } catch (cause) {
        if (abort.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Couldn’t load your travel profile.");
        setScreen("welcome");
      }
    }
    void restore();
    const desktopLayout = window.matchMedia("(min-width: 760px)");
    const updateDesktop = () => setDesktop(desktopLayout.matches);
    desktopLayout.addEventListener("change", updateDesktop);
    updateDesktop();
    const viewport = window.visualViewport;
    function resize() {
      if (viewport) document.documentElement.style.setProperty("--chat-height", `${viewport.height}px`);
      const chat = scroller.current;
      if (chat && following.current) chat.scrollTop = chat.scrollHeight;
    }
    viewport?.addEventListener("resize", resize);
    resize();
    return () => {
      abort.abort();
      activeTurn.current?.abort();
      desktopLayout.removeEventListener("change", updateDesktop);
      viewport?.removeEventListener("resize", resize);
    };
  }, []);

  useLayoutEffect(() => {
    const chat = scroller.current;
    if (chat && following.current) chat.scrollTop = chat.scrollHeight;
  }, [screen, snapshot?.messages, pending, profileOpen, showJump, error]);

  useEffect(() => {
    if (screen !== "chat" || !snapshot?.conversationId) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("conversation") === snapshot.conversationId) return;
    url.searchParams.set("conversation", snapshot.conversationId);
    window.history.replaceState(window.history.state, "", url);
  }, [screen, snapshot?.conversationId]);

  function trackScroll() {
    const chat = scroller.current;
    if (!chat) return;
    following.current = chat.scrollHeight - chat.clientHeight - chat.scrollTop <= 12;
    setShowJump(!following.current);
  }

  function jumpToLatest() {
    following.current = true;
    setShowJump(false);
    const chat = scroller.current;
    if (chat) chat.scrollTop = chat.scrollHeight;
  }

  async function enterDemo() {
    if (entering) return;
    setEntering(true);
    setError("");
    try {
      setSnapshot(await fetchSnapshot("/api/demo", demoPost));
      try { localStorage.setItem(demoEntryKey, "true"); } catch {}
      setScreen("chat");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t start the demo.");
    } finally {
      setEntering(false);
    }
  }

  async function resetDemo() {
    if (resetting || !window.confirm("Reset the demo? This clears the shared chat and profile for everyone.")) return;
    setResetting(true);
    setError("");
    try {
      const fresh = await fetchSnapshot("/api/demo/reset", demoPost);
      activeTurn.current?.abort();
      activeTurn.current = null;
      setSnapshot(fresh);
      setPending(undefined);
      setSavedReplyIndex(undefined);
      setDraft("");
      setError("");
      setProfileChoice(undefined);
      following.current = true;
      setShowJump(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t reset the demo.");
    } finally {
      setResetting(false);
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    const conversationId = snapshot?.conversationId;
    if (!text || !conversationId || activeTurn.current || resetting) return;
    const input: ChatInput = { message: text, conversationId };
    const turn = new AbortController();
    activeTurn.current = turn;
    setError("");
    setDraft("");
    setPending({ text, reply: "", status: { text: "Thinking…" } });
    composer.current?.focus({ preventScroll: true });
    const replyIndex = (snapshot?.messages.length ?? 0) + 1;
    let reply = "";
    let destinations: DestinationInfo[] | undefined;
    const reveal = createReplyReveal((visible) => {
      setPending((current) => current && !turn.signal.aborted ? { ...current, reply: visible } : current);
    }, turn.signal);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: turn.signal,
      });
      if (!response.ok) {
        const error = await response.json();
        if (response.status === 409 && !turn.signal.aborted) {
          const current = snapshotSchema.safeParse(error.snapshot);
          if (current.success) {
            setSnapshot(current.data);
            setSavedReplyIndex(undefined);
          }
        }
        throw new Error(error.message);
      }
      if (!response.body) throw new Error("Couldn’t open the chat stream.");
      const reader = response.body.pipeThrough(new TextDecoderStream()).pipeThrough(new EventSourceParserStream()).getReader();
      try {
        while (true) {
          const frame = await reader.read();
          if (turn.signal.aborted) return;
          if (frame.done) throw new Error("The reply was interrupted. Please try again.");
          const event = chatEventSchema.parse(JSON.parse(frame.value.data));
          if (event.type === "error") {
            reveal.stop();
            throw new Error(event.message);
          }
          if (event.type === "status") {
            if (event.phase === "looking-up") destinations = [];
            setPending((current) => {
              if (!current) return current;
              if (event.phase === "looking-up") {
                const destinationLabel = event.destinations.join(", ");
                return { ...current, status: { text: `Checking ${destinationLabel}…`, destinationLabel } };
              }
              const { destinationLabel } = current.status;
              const text = destinationLabel ? `Preparing a reply about ${destinationLabel}…` : "Thinking…";
              return { ...current, status: { text, destinationLabel } };
            });
          }
          if (event.type === "destination-info") {
            destinations = event.destinations;
            setPending((current) => current && { ...current, destinations: event.destinations });
          }
          if (event.type === "profile-preview") {
            setPending((current) => current && { ...current, profilePreview: event.profile });
          }
          if (event.type === "delta") {
            reply += event.text;
            reveal.append(event.text);
          }
          if (event.type === "done") {
            await reveal.finish();
            if (turn.signal.aborted) return;
            const assistant: Message = { role: "assistant", content: replyWithQuestion(reply, event.question), destinations };
            if (event.question) assistant.questionTopic = event.question.topic;
            setSnapshot((current) => current && ({ ...current, profile: event.profile, messages: [
              ...current.messages, { role: "user", content: text }, assistant,
            ] }));
            if (event.profileChanged) setSavedReplyIndex(replyIndex);
            setPending(undefined);
            break;
          }
        }
      } finally {
        await reader.cancel().catch(() => undefined);
        reader.releaseLock();
      }
    } catch (cause) {
      if (turn.signal.aborted) return;
      setError(cause instanceof Error ? cause.message : "Couldn’t send the message.");
      setDraft((current) => current || text);
      setPending(undefined);
    } finally {
      reveal.stop();
      if (activeTurn.current === turn) activeTurn.current = null;
    }
  }

  if (screen !== "chat") {
    return <main className="welcome-shell">
      <header className="welcome-header"><Logo /></header>
      <div className="welcome-grid">
        {screen === "loading" ? <div className="skeleton-group" aria-label="Loading your travel profile" role="status">
          <span className="skeleton" /><span className="skeleton" /><span className="skeleton short" />
        </div> : <div className="welcome-copy">
          <h1>Travel, your way.</h1>
          <p>Talk with Vayo to build a travel profile. This demo uses a shared traveler, so use sample preferences.</p>
          {error && <p className="field-error" role="alert">{error}</p>}
          <button className="primary" disabled={entering} onClick={enterDemo}>{entering ? "Starting chat…" : "Let’s Vayo"} <span aria-hidden="true">↗</span></button>
        </div>}
        <WelcomePreview />
      </div>
    </main>;
  }

  const savedProfile = snapshot?.profile;
  const previewProfile = pending?.profilePreview;
  const profile = previewProfile ?? savedProfile;
  const diet = profile?.dietaryPreference;
  const food = profile?.food;
  const foodEntries = foodFields.flatMap((field) => {
    const values = food?.[field];
    return values?.length ? [{ field, values }] : [];
  });
  const hasFood = !!diet || foodEntries.length > 0;
  const savingFood = !!previewProfile && (diet !== savedProfile?.dietaryPreference ||
    JSON.stringify(food) !== JSON.stringify(savedProfile?.food));
  const flights = profile?.flights;
  const savingFlights = !!previewProfile && JSON.stringify(flights) !== JSON.stringify(savedProfile?.flights);
  const stays = profile?.stays;
  const savingStays = !!previewProfile && JSON.stringify(stays) !== JSON.stringify(savedProfile?.stays);
  const messages: Message[] = [...(snapshot?.messages ?? [])];
  if (pending) messages.push(
    { role: "user", content: pending.text },
    { role: "assistant", content: pending.reply, destinations: pending.destinations },
  );
  return <main className="chat-frame">
    <header className="chat-header">
      <Logo />
      <span className="chat-title">Profile Builder</span>
      <button className="profile-toggle text-button" type="button" aria-expanded={profileOpen} aria-controls="travel-profile" onClick={() => setProfileChoice(!profileOpen)}>
        {profileOpen ? "Close profile" : "View profile"}
      </button>
    </header>
    <div className={`chat-layout${profileOpen ? " profile-open" : ""}`}>
      <section className="conversation" aria-label="Travel chat">
        <div className="message-scroll" ref={scroller} onScroll={trackScroll}>
          <div className="message-column" role="log" aria-label="Conversation" aria-busy={!!pending}>
            {messages.map((message, index) => <ChatMessage key={index} message={message}
              status={index === messages.length - 1 ? pending?.status : undefined}
              saved={index === savedReplyIndex}
            />)}
          </div>
        </div>
        <div className="composer-area">
          {showJump && <button type="button" className="jump-latest" onClick={jumpToLatest}>Jump to latest <span aria-hidden="true">↓</span></button>}
          {error && <p className="field-error composer-error" role="alert">{error}</p>}
          <form className="composer" onSubmit={send}>
            <label className="visually-hidden" htmlFor="message">Message Vayo</label>
            <textarea ref={composer} id="message" rows={1} placeholder="Message Vayo" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault(); event.currentTarget.form?.requestSubmit();
              }
            }} />
            <button className="send-button" type="submit" disabled={resetting || !!pending || !draft.trim()} aria-label="Send message">↑</button>
          </form>
          <button className="text-button reset-demo" type="button" disabled={resetting} onClick={resetDemo}>{resetting ? "Resetting…" : "Reset demo"}</button>
        </div>
      </section>
      <aside className="profile-panel" id="travel-profile" aria-label="Travel profile">
        <h2>Travel profile</h2>
        <ProfileCard title="Food" label="Food preferences" icon="food" emptyText="Share any dietary preferences in the chat." saving={savingFood}>
          {hasFood ? <ul className="profile-card-list">
            {foodEntries.map(({ field, values }) => <li key={field}>
              <strong>{foodLabels[field]}</strong>
              <span>{values.map(capitalize).join(", ")}</span>
            </li>)}
            {diet && <li>
              <strong>Dietary restrictions</strong>
              <span className="diet-value">
                {diet === "vegetarian" && <TravelSticker kind="leaf" />}
                {profileLabel[diet]}
              </span>
            </li>}
          </ul> : undefined}
        </ProfileCard>
        <ProfileCard title="Flights" icon="flights" emptyText="Share how you like to fly." saving={savingFlights}>
          {flights && <ul className="profile-card-list">
            {flights.maxStops !== undefined && <li><strong>Maximum stops</strong>
              <span>{flights.maxStops === 0 ? "Nonstop only" : flights.maxStops}</span>
            </li>}
            {!!flights.preferredAirlines?.length && <li><strong>Preferred airlines</strong>
              <span>{flights.preferredAirlines.join(", ")}</span>
            </li>}
            {flights.seatPreference && <li><strong>Seat preference</strong>
              <span>{capitalize(flights.seatPreference)}</span>
            </li>}
          </ul>}
        </ProfileCard>
        <ProfileCard title="Stays" icon="stays" emptyText="Share what you look for in a stay." saving={savingStays}>
          {stays && <ul className="profile-card-list">
            {!!stays.stayTypes?.length && <li><strong>Stay types</strong>
              <span>{stays.stayTypes.map(capitalize).join(", ")}</span>
            </li>}
            {!!stays.roomPreferences?.length && <li><strong>Room preferences</strong>
              <span>{stays.roomPreferences.map(capitalize).join(", ")}</span>
            </li>}
            {stays.stayPriority && <li><strong>Selection priority</strong>
              <span>{capitalize(stays.stayPriority)}</span>
            </li>}
          </ul>}
        </ProfileCard>
        {travelCards.map(({ field, title, icon, emptyText }) => {
          const values = profile?.[field];
          const saving = !!previewProfile && JSON.stringify(values) !== JSON.stringify(savedProfile?.[field]);
          return <ProfileCard key={field} title={title} icon={icon} emptyText={emptyText} saving={saving}>
            {values?.length ? <ul className="profile-card-list">
              {values.map((value) => <li key={value}>{field === "extras" ? value : capitalize(value)}</li>)}
            </ul> : undefined}
          </ProfileCard>;
        })}
      </aside>
    </div>
  </main>;
}
