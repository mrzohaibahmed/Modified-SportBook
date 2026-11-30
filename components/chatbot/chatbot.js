"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  ChevronDown,
  Loader2,
  MessageCircle,
  RotateCcw,
  Send,
  User,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { apiFetch } from "@/lib/api-client";

const MAX_CHARS = 300;

const DEFAULT_SUGGESTIONS = [
  "Show available grounds",
  "Recommend a ground",
  "How do I book?",
  "View my bookings",
];

const WELCOME_MESSAGE =
  "Hi! I'm your SportsBook assistant. I can help you find grounds, compare prices, guide you through booking, check your bookings, and answer platform questions. What would you like to do?";

function formatTime(date) {
  return new Intl.DateTimeFormat("en-PK", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date instanceof Date ? date : new Date(date));
}

function renderMessage(text) {
  if (!text) return null;

  return text.split("\n").map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={index} className="chatbot-line-spacer" />;

    const content = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, partIndex) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={partIndex}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("*") && part.endsWith("*")) {
        return <strong key={partIndex}>{part.slice(1, -1)}</strong>;
      }
      return part;
    });

    if (/^[-*]\s+/.test(trimmed)) {
      return (
        <div key={index} className="chatbot-list-line">
          <span aria-hidden="true">-</span>
          <span>{renderMessage(trimmed.replace(/^[-*]\s+/, ""))}</span>
        </div>
      );
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      return (
        <div key={index} className="chatbot-number-line">
          {content}
        </div>
      );
    }

    if (line.startsWith("   ")) {
      return (
        <div key={index} className="chatbot-detail-line">
          {content}
        </div>
      );
    }

    return <div key={index}>{content}</div>;
  });
}

function TypingIndicator() {
  return (
    <div className="chatbot-typing" aria-label="Assistant is typing">
      <span />
      <span />
      <span />
    </div>
  );
}

export function Chatbot() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [context, setContext] = useState({});
  const [suggestions, setSuggestions] = useState(DEFAULT_SUGGESTIONS);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      type: "bot",
      text: WELCOME_MESSAGE,
      time: new Date(),
      intent: "greeting",
    },
  ]);

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  const userInitial = useMemo(() => {
    const name = user?.displayName || user?.name || user?.email || "";
    return name.trim().charAt(0).toUpperCase() || "U";
  }, [user]);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isLoading]);

  const addBotMessage = useCallback((text, extra = {}) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `bot-${Date.now()}-${prev.length}`,
        type: "bot",
        text,
        time: new Date(),
        ...extra,
      },
    ]);
  }, []);

  const getLocationIfNeeded = useCallback(async (message) => {
    const lower = message.toLowerCase();
    if (!/\b(near me|nearest|nearby|close to me|around me|my location|my area)\b/.test(lower)) {
      return null;
    }

    if (!navigator?.geolocation) return null;

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          maximumAge: 60000,
          timeout: 7000,
        });
      });

      return {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      };
    } catch {
      return null;
    }
  }, []);

  const send = useCallback(
    async (overrideText) => {
      const message = String(overrideText ?? input).trim();

      if (isLoading) return;

      if (!message) {
        addBotMessage("Please type a question first. For example: 'Show cricket grounds' or 'How do I book?'");
        setSuggestions(["Show cricket grounds", "How do I book?", "Recommend a ground"]);
        return;
      }

      setInput("");
      setIsLoading(true);
      setMessages((prev) => [
        ...prev,
        {
          id: `user-${Date.now()}-${prev.length}`,
          type: "user",
          text: message,
          time: new Date(),
        },
      ]);

      try {
        const userLocation = await getLocationIfNeeded(message);
        // apiFetch attaches the signed-in user's token (if any); the server
        // identifies the user from it rather than from the request body.
        const res = await apiFetch("/api/chatbot", {
          method: "POST",
          body: JSON.stringify({
            message,
            context,
            userLocation,
          }),
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok || !data.success) {
          addBotMessage(
            data.message || "I could not process that request right now. Please try again in a moment.",
            { isError: true }
          );
          setSuggestions(data.suggestions || DEFAULT_SUGGESTIONS);
          return;
        }

        if (data.context) setContext(data.context);
        setSuggestions(Array.isArray(data.suggestions) && data.suggestions.length ? data.suggestions : DEFAULT_SUGGESTIONS);

        addBotMessage(data.message, {
          intent: data.meta?.intent,
          meta: data.meta,
        });
      } catch (error) {
        console.error("[Chatbot]", error);
        addBotMessage("I'm having trouble connecting right now. Please check your connection and try again.", {
          isError: true,
        });
        setSuggestions(["Try again", "Show available grounds", "Contact support"]);
      } finally {
        setIsLoading(false);
      }
    },
    [addBotMessage, context, getLocationIfNeeded, input, isLoading, user]
  );

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  const clearChat = () => {
    setContext({});
    setSuggestions(DEFAULT_SUGGESTIONS);
    setInput("");
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        type: "bot",
        text: "Chat cleared. How can I help you now?",
        time: new Date(),
        intent: "greeting",
      },
    ]);
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        .chatbot-toggle {
          position: fixed;
          right: max(16px, env(safe-area-inset-right));
          bottom: max(18px, env(safe-area-inset-bottom));
          z-index: 9999;
          width: 56px;
          height: 56px;
          border: 0;
          border-radius: 50%;
          background: #ff8a00;
          color: #fff;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 10px 28px rgba(255, 138, 0, 0.36);
          cursor: pointer;
          transition: transform 160ms ease, box-shadow 160ms ease, background 160ms ease;
        }
        .chatbot-toggle:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 34px rgba(255, 138, 0, 0.42);
        }
        .chatbot-panel {
          position: fixed;
          right: max(16px, env(safe-area-inset-right));
          bottom: calc(max(18px, env(safe-area-inset-bottom)) + 72px);
          z-index: 9998;
          width: min(390px, calc(100vw - 32px));
          height: min(620px, calc(100dvh - 112px));
          min-height: 420px;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #fff;
          border: 1px solid rgba(11, 52, 80, 0.12);
          border-radius: 14px;
          box-shadow: 0 18px 60px rgba(15, 23, 42, 0.22);
          animation: chatbot-slide-up 180ms ease-out;
        }
        @keyframes chatbot-slide-up {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .chatbot-header {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 13px 14px;
          color: #fff;
          background: #0b3450;
          flex-shrink: 0;
        }
        .chatbot-header-icon {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: #ff8a00;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .chatbot-header-copy {
          flex: 1;
          min-width: 0;
        }
        .chatbot-header-copy strong,
        .chatbot-header-copy span {
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .chatbot-header-copy strong {
          font-size: 14px;
          line-height: 1.2;
        }
        .chatbot-header-copy span {
          color: #cbd5e1;
          font-size: 11px;
          margin-top: 2px;
        }
        .chatbot-icon-button {
          width: 32px;
          height: 32px;
          border: 0;
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.08);
          color: #e2e8f0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
        }
        .chatbot-icon-button:hover {
          background: rgba(255, 255, 255, 0.16);
          color: #fff;
        }
        .chatbot-messages {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 14px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          background: #f5f7fa;
        }
        .chatbot-row {
          display: flex;
          align-items: flex-end;
          gap: 8px;
        }
        .chatbot-row-user {
          justify-content: flex-end;
        }
        .chatbot-avatar {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 28px;
          color: #fff;
          font-size: 12px;
          font-weight: 700;
        }
        .chatbot-avatar-bot {
          background: #0b3450;
        }
        .chatbot-avatar-user {
          background: #ff8a00;
        }
        .chatbot-bubble-wrap {
          max-width: min(78%, 292px);
          display: flex;
          flex-direction: column;
          gap: 3px;
        }
        .chatbot-bubble {
          padding: 10px 12px;
          border-radius: 14px;
          font-size: 13px;
          line-height: 1.5;
          overflow-wrap: anywhere;
          box-shadow: 0 1px 5px rgba(15, 23, 42, 0.08);
        }
        .chatbot-bubble-bot {
          border-bottom-left-radius: 4px;
          background: #fff;
          color: #1f2937;
          border: 1px solid #e5e7eb;
        }
        .chatbot-bubble-user {
          border-bottom-right-radius: 4px;
          background: #ff8a00;
          color: #fff;
        }
        .chatbot-bubble-error {
          background: #fef2f2;
          color: #991b1b;
          border-color: #fecaca;
        }
        .chatbot-time {
          color: #94a3b8;
          font-size: 10px;
          padding: 0 4px;
        }
        .chatbot-time-user {
          text-align: right;
        }
        .chatbot-line-spacer {
          height: 6px;
        }
        .chatbot-list-line {
          display: flex;
          gap: 7px;
          margin-top: 3px;
        }
        .chatbot-list-line > span:first-child {
          color: #ff8a00;
          flex: 0 0 auto;
        }
        .chatbot-number-line {
          margin-top: 5px;
        }
        .chatbot-detail-line {
          padding-left: 10px;
          color: #475569;
          font-size: 12px;
        }
        .chatbot-suggestions {
          display: flex;
          gap: 7px;
          padding: 9px 12px;
          overflow-x: auto;
          border-top: 1px solid #edf2f7;
          background: #fff;
          flex-shrink: 0;
        }
        .chatbot-suggestion {
          border: 1px solid #cbd5e1;
          border-radius: 999px;
          background: #fff;
          color: #475569;
          cursor: pointer;
          font-size: 11px;
          line-height: 1;
          padding: 8px 10px;
          white-space: nowrap;
          transition: color 140ms ease, border-color 140ms ease, background 140ms ease;
        }
        .chatbot-suggestion:hover:not(:disabled) {
          background: #ff8a00;
          border-color: #ff8a00;
          color: #fff;
        }
        .chatbot-suggestion:disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }
        .chatbot-input-area {
          padding: 10px 12px 12px;
          background: #fff;
          border-top: 1px solid #e5e7eb;
          flex-shrink: 0;
        }
        .chatbot-input-row {
          display: flex;
          gap: 8px;
          align-items: flex-end;
        }
        .chatbot-input-wrap {
          flex: 1;
          min-width: 0;
        }
        .chatbot-input {
          width: 100%;
          min-width: 0;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          background: #f8fafc;
          color: #1f2937;
          font-size: 13px;
          outline: none;
          padding: 10px 11px;
          transition: border-color 140ms ease, box-shadow 140ms ease;
        }
        .chatbot-input:focus {
          border-color: #ff8a00;
          box-shadow: 0 0 0 3px rgba(255, 138, 0, 0.14);
        }
        .chatbot-counter {
          color: #94a3b8;
          font-size: 10px;
          margin-top: 3px;
          text-align: right;
        }
        .chatbot-send {
          width: 40px;
          height: 40px;
          border: 0;
          border-radius: 10px;
          background: #ff8a00;
          color: #fff;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex: 0 0 40px;
        }
        .chatbot-send:disabled {
          background: #e2e8f0;
          color: #94a3b8;
          cursor: not-allowed;
        }
        .chatbot-typing {
          display: flex;
          align-items: center;
          gap: 4px;
          padding: 11px 13px;
        }
        .chatbot-typing span {
          width: 7px;
          height: 7px;
          border-radius: 999px;
          background: #94a3b8;
          animation: chatbot-bounce 1.1s ease-in-out infinite;
        }
        .chatbot-typing span:nth-child(2) {
          animation-delay: 140ms;
        }
        .chatbot-typing span:nth-child(3) {
          animation-delay: 280ms;
        }
        @keyframes chatbot-bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.65; }
          40% { transform: translateY(-5px); opacity: 1; }
        }
        @media (max-width: 520px) {
          .chatbot-panel {
            right: 10px;
            left: 10px;
            bottom: calc(max(12px, env(safe-area-inset-bottom)) + 68px);
            width: auto;
            height: min(620px, calc(100dvh - 92px));
            min-height: 360px;
            border-radius: 12px;
          }
          .chatbot-toggle {
            right: max(14px, env(safe-area-inset-right));
            bottom: max(14px, env(safe-area-inset-bottom));
            width: 52px;
            height: 52px;
          }
          .chatbot-bubble-wrap {
            max-width: calc(100% - 44px);
          }
          .chatbot-header {
            padding: 12px;
          }
          .chatbot-messages {
            padding: 12px;
          }
        }
        @media (max-height: 560px) {
          .chatbot-panel {
            height: calc(100dvh - 86px);
            min-height: 320px;
          }
        }
      ` }} />

      <button
        type="button"
        className="chatbot-toggle"
        aria-label={isOpen ? "Close SportsBook assistant" : "Open SportsBook assistant"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? <X size={24} aria-hidden="true" /> : <MessageCircle size={25} aria-hidden="true" />}
      </button>

      {isOpen && (
        <section className="chatbot-panel" aria-label="SportsBook chatbot">
          <header className="chatbot-header">
            <div className="chatbot-header-icon" aria-hidden="true">
              <Bot size={20} />
            </div>
            <div className="chatbot-header-copy">
              <strong>SportsBook Assistant</strong>
              <span>{isLoading ? "Thinking..." : "Online - ready to help"}</span>
            </div>
            <button type="button" className="chatbot-icon-button" title="Clear chat" onClick={clearChat}>
              <RotateCcw size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="chatbot-icon-button"
              title="Minimize chat"
              onClick={() => setIsOpen(false)}
            >
              <ChevronDown size={18} aria-hidden="true" />
            </button>
          </header>

          <div className="chatbot-messages" role="log" aria-live="polite">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`chatbot-row ${message.type === "user" ? "chatbot-row-user" : ""}`}
              >
                {message.type === "bot" && (
                  <div className="chatbot-avatar chatbot-avatar-bot" aria-hidden="true">
                    <Bot size={14} />
                  </div>
                )}

                <div className="chatbot-bubble-wrap">
                  <div
                    className={[
                      "chatbot-bubble",
                      message.type === "user" ? "chatbot-bubble-user" : "chatbot-bubble-bot",
                      message.isError ? "chatbot-bubble-error" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {message.type === "bot" ? renderMessage(message.text) : message.text}
                  </div>
                  <div className={`chatbot-time ${message.type === "user" ? "chatbot-time-user" : ""}`}>
                    {formatTime(message.time)}
                  </div>
                </div>

                {message.type === "user" && (
                  <div className="chatbot-avatar chatbot-avatar-user" aria-hidden="true">
                    {userInitial || <User size={14} />}
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="chatbot-row">
                <div className="chatbot-avatar chatbot-avatar-bot" aria-hidden="true">
                  <Bot size={14} />
                </div>
                <div className="chatbot-bubble-wrap">
                  <div className="chatbot-bubble chatbot-bubble-bot">
                    <TypingIndicator />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="chatbot-suggestions" aria-label="Suggested questions">
            {suggestions.slice(0, 4).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="chatbot-suggestion"
                disabled={isLoading}
                onClick={() => send(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>

          <form
            className="chatbot-input-area"
            onSubmit={(event) => {
              event.preventDefault();
              send();
            }}
          >
            <div className="chatbot-input-row">
              <div className="chatbot-input-wrap">
                <input
                  ref={inputRef}
                  className="chatbot-input"
                  value={input}
                  maxLength={MAX_CHARS}
                  disabled={isLoading}
                  placeholder="Ask about grounds, prices, booking..."
                  onChange={(event) => setInput(event.target.value.slice(0, MAX_CHARS))}
                  onKeyDown={handleKeyDown}
                />
                {input.length > MAX_CHARS * 0.75 && (
                  <div className="chatbot-counter">
                    {input.length}/{MAX_CHARS}
                  </div>
                )}
              </div>
              <button type="submit" className="chatbot-send" disabled={isLoading || !input.trim()}>
                {isLoading ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
              </button>
            </div>
          </form>
        </section>
      )}
    </>
  );
}
