"use client";

import { EventSourceParserStream } from "eventsource-parser/stream";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { chatEventSchema, snapshotSchema, type Message, type Profile, type SignupErrors, type Snapshot } from "../lib/contract";

const profileLabel: Record<NonNullable<Profile["dietaryPreference"]>, string> = {
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  pescatarian: "Pescatarian",
  halal: "Halal",
  kosher: "Kosher",
  "gluten-free": "Gluten-free",
  omnivore: "Omnivore",
};

type PendingTurn = {
  text: string;
  reply: string;
  status: string;
  dietaryPreview?: Profile["dietaryPreference"];
};

function Logo() {
  return <span className="logo" aria-label="Vayo">vayo<span aria-hidden="true">.</span></span>;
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

function ChatMessage({ message, status, saved }: { message: Message; status?: string; saved?: boolean }) {
  return <div className={`chat-message ${message.role}`}>
    {message.role === "assistant" && <span className="chat-avatar" aria-hidden="true">V</span>}
    {message.role === "assistant" ? <div className="reply-body">
      {status && !message.content.trim() ? <p className="thinking" role="status"><span aria-hidden="true" />{status}</p> : <p>{message.content}</p>}
      {saved && <small className="save-receipt"><span aria-hidden="true">✓</span> Saved to profile</small>}
    </div> : <p>{message.content}</p>}
  </div>;
}

export default function ProfileBuilder() {
  const [screen, setScreen] = useState<"loading" | "welcome" | "signup" | "chat">("loading");
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [signupErrors, setSignupErrors] = useState<SignupErrors>({});
  const [signingUp, setSigningUp] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<PendingTurn>();
  const [savedReplyIndex, setSavedReplyIndex] = useState<number>();
  const [profileOpen, setProfileOpen] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const composer = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const abort = new AbortController();
    async function restore() {
      try {
        const response = await fetch("/api/profile", { signal: abort.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message);
        const data = snapshotSchema.parse(result);
        setSnapshot(data);
        setScreen(data.name ? "chat" : "welcome");
      } catch (cause) {
        if (abort.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Couldn’t load your travel profile.");
        setScreen("welcome");
      }
    }
    void restore();
    const viewport = window.visualViewport;
    function resize() {
      if (viewport) document.documentElement.style.setProperty("--chat-height", `${viewport.height}px`);
      const chat = scroller.current;
      if (chat && following.current) chat.scrollTop = chat.scrollHeight;
    }
    viewport?.addEventListener("resize", resize);
    resize();
    return () => { abort.abort(); viewport?.removeEventListener("resize", resize); };
  }, []);

  useLayoutEffect(() => {
    const chat = scroller.current;
    if (chat && following.current) chat.scrollTop = chat.scrollHeight;
  }, [screen, snapshot?.messages, pending, profileOpen, showJump, error]);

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

  async function signup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signingUp) return;
    const data = new FormData(event.currentTarget);
    setSigningUp(true);
    setSignupErrors({});
    setError("");
    try {
      const response = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: data.get("name"), email: data.get("email") }),
      });
      const result = await response.json();
      if (response.status === 400) { setSignupErrors(result.fieldErrors); return; }
      if (!response.ok) throw new Error(result.message);
      setSnapshot(snapshotSchema.parse(result));
      setScreen("chat");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t finish signup.");
    } finally {
      setSigningUp(false);
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || pending) return;
    setError("");
    setDraft("");
    setPending({ text, reply: "", status: "Thinking…" });
    composer.current?.focus({ preventScroll: true });
    const replyIndex = (snapshot?.messages.length ?? 0) + 1;
    let reply = "";
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      if (!response.ok) throw new Error((await response.json()).message);
      if (!response.body) throw new Error("Couldn’t open the chat stream.");
      const reader = response.body.pipeThrough(new TextDecoderStream()).pipeThrough(new EventSourceParserStream()).getReader();
      try {
        while (true) {
          const frame = await reader.read();
          if (frame.done) throw new Error("The reply was interrupted. Please try again.");
          const event = chatEventSchema.parse(JSON.parse(frame.value.data));
          if (event.type === "error") throw new Error(event.message);
          if (event.type === "status") {
            const status = event.phase === "looking-up" ? `Checking ${event.destinations.join(", ")}…` : "Thinking…";
            setPending((current) => current && { ...current, status });
          }
          if (event.type === "profile-preview") {
            setPending((current) => current && { ...current, dietaryPreview: event.profile.dietaryPreference });
          }
          if (event.type === "delta") {
            reply += event.text;
            setPending((current) => current && { ...current, reply: current.reply + event.text });
          }
          if (event.type === "done") {
            setSnapshot((current) => current && ({ ...current, profile: event.profile, messages: [
              ...current.messages, { role: "user", content: text }, { role: "assistant", content: reply },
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
      setError(cause instanceof Error ? cause.message : "Couldn’t send the message.");
      setDraft((current) => current || text);
      setPending(undefined);
    }
  }

  if (screen !== "chat") {
    return <main className="welcome-shell">
      <header className="welcome-header"><Logo /></header>
      <div className="welcome-grid">
        {screen === "loading" ? <div className="skeleton-group" aria-label="Loading your travel profile" role="status">
          <span className="skeleton" /><span className="skeleton" /><span className="skeleton short" />
        </div> : <div className="welcome-copy">
          {screen === "signup" ? <>
            <button className="text-button back-button" onClick={() => { setError(""); setScreen("welcome"); }}>← Back</button>
            <h1>Make it yours.</h1>
            <form className="signup-form" onSubmit={signup} noValidate>
              <label htmlFor="name">Name</label>
              <input id="name" name="name" autoComplete="name" required aria-invalid={!!signupErrors.name} aria-describedby={signupErrors.name ? "name-error" : undefined} />
              {signupErrors.name?.[0] && <p className="field-error" id="name-error">{signupErrors.name[0]}</p>}
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!signupErrors.email} aria-describedby={signupErrors.email ? "email-error" : undefined} />
              {signupErrors.email?.[0] && <p className="field-error" id="email-error">{signupErrors.email[0]}</p>}
              <p className="form-note">Your email stays with your demo signup.</p>
              {error && <p className="field-error" role="alert">{error}</p>}
              <button className="primary" disabled={signingUp} type="submit">{signingUp ? "Starting chat…" : "Start chatting"}</button>
            </form>
          </> : <>
            <h1>Travel, your way.</h1>
            <p>Tell Vayo what you like, and build a travel profile as you talk.</p>
            {error && <p className="field-error" role="alert">{error}</p>}
            <button className="primary" onClick={() => { setError(""); setSignupErrors({}); setScreen("signup"); }}>Let’s Vayo <span aria-hidden="true">↗</span></button>
          </>}
        </div>}
        <WelcomePreview />
      </div>
    </main>;
  }

  const savedDiet = snapshot?.profile.dietaryPreference;
  const diet = savedDiet ?? pending?.dietaryPreview;
  const messages: Message[] = [...(snapshot?.messages ?? [])];
  if (pending) messages.push({ role: "user", content: pending.text }, { role: "assistant", content: pending.reply });
  return <main className="chat-frame">
    <header className="chat-header">
      <Logo />
      <span className="chat-title">Profile Builder</span>
      <button className="profile-toggle text-button" type="button" aria-expanded={profileOpen} aria-controls="travel-profile" onClick={() => setProfileOpen(!profileOpen)}>
        {profileOpen ? "Close profile" : "View profile"}
      </button>
    </header>
    <div className={`chat-layout${diet ? " has-profile" : ""}${profileOpen ? " profile-open" : ""}`}>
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
            <button className="send-button" type="submit" disabled={!!pending || !draft.trim()} aria-label="Send message">↑</button>
          </form>
        </div>
      </section>
      <aside className="profile-panel" id="travel-profile" aria-label="Travel profile">
        <h2>Travel profile</h2>
        {diet ? <dl><div><dt>Dietary preference</dt><dd className="diet-value">
          {diet === "vegetarian" && <span className="diet-leaf" aria-hidden="true">🍃</span>}
          {profileLabel[diet]}
          {!savedDiet && <small className="saving-indicator" role="status">Saving…</small>}
        </dd></div></dl> :
          <p>Preferences you share will show up here.</p>}
      </aside>
    </div>
  </main>;
}
