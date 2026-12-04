"use client";

import { EventSourceParserStream } from "eventsource-parser/stream";
import { useEffect, useRef, useState, type FormEvent } from "react";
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

function ChatMessage({ message }: { message: Message }) {
  return <div className={`chat-message ${message.role}`}>
    {message.role === "assistant" && <span className="chat-avatar" aria-hidden="true">V</span>}
    <p>{message.content}</p>
  </div>;
}

export default function ProfileBuilder() {
  const [screen, setScreen] = useState<"loading" | "welcome" | "signup" | "chat">("loading");
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [signupErrors, setSignupErrors] = useState<SignupErrors>({});
  const [signingUp, setSigningUp] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<{ text: string; reply: string }>();
  const [profileOpen, setProfileOpen] = useState(false);
  const end = useRef<HTMLDivElement>(null);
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
    }
    viewport?.addEventListener("resize", resize);
    resize();
    return () => { abort.abort(); viewport?.removeEventListener("resize", resize); };
  }, []);

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [snapshot?.messages, pending]);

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
    setPending({ text, reply: "" });
    composer.current?.focus();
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
          if (event.type === "delta") {
            reply += event.text;
            setPending({ text, reply });
          }
          if (event.type === "done") {
            setSnapshot((current) => current && ({ ...current, profile: event.profile, messages: [
              ...current.messages, { role: "user", content: text }, { role: "assistant", content: reply },
            ] }));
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
    } finally {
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

  const diet = snapshot?.profile.dietaryPreference;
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
        <div className="message-scroll">
          <div className="message-column" role="log" aria-label="Conversation" aria-busy={!!pending}>
            {snapshot?.messages.map((message, index) => <ChatMessage key={index} message={message} />)}
            {pending && <>
              <ChatMessage message={{ role: "user", content: pending.text }} />
              {pending.reply ? <ChatMessage message={{ role: "assistant", content: pending.reply }} /> :
                <div className="chat-message assistant" role="status"><span className="chat-avatar" aria-hidden="true">V</span><span className="thinking">Thinking…</span></div>}
            </>}
            <div ref={end} />
          </div>
        </div>
        <div className="composer-area">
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
        {diet ? <dl><div><dt>Dietary preference</dt><dd>{profileLabel[diet]}</dd></div></dl> :
          <p>Preferences you share will show up here.</p>}
      </aside>
    </div>
  </main>;
}
