"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { ClientSessionState, SessionStreamEvent } from "eve/client";
import { useEveAgent } from "eve/react";

const STORAGE_KEY = "freedom-agent-chat:v1";

type SavedConversation = {
  readonly version: 1;
  readonly session: ClientSessionState;
  readonly events: readonly SessionStreamEvent[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readSavedConversation(): { value: SavedConversation | null; warning: string | null } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { value: null, warning: null };

    const parsed: unknown = JSON.parse(raw);
    if (
      !isRecord(parsed) ||
      parsed.version !== 1 ||
      !isRecord(parsed.session) ||
      typeof parsed.session.sessionId !== "string" ||
      typeof parsed.session.streamIndex !== "number" ||
      !Array.isArray(parsed.events)
    ) {
      return {
        value: null,
        warning: "Сохранённая история имеет неизвестный формат. Старые данные не удалены.",
      };
    }

    return { value: parsed as SavedConversation, warning: null };
  } catch {
    return {
      value: null,
      warning: "Не удалось прочитать локальную историю. Исходные данные не удалены.",
    };
  }
}

export default function Home() {
  const [saved, setSaved] = useState<SavedConversation | null>(null);
  const [loadWarning, setLoadWarning] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const result = readSavedConversation();
    setSaved(result.value);
    setLoadWarning(result.warning);
    setReady(true);
  }, []);

  if (!ready) {
    return (
      <main className="page">
        <p role="status">Восстанавливаем рабочую сессию FreeDom…</p>
      </main>
    );
  }

  return (
    <ChatWorkspace
      key={saved?.session.sessionId ?? "new-session"}
      initialConversation={saved}
      initialWarning={loadWarning}
    />
  );
}

function ChatWorkspace({
  initialConversation,
  initialWarning,
}: {
  readonly initialConversation: SavedConversation | null;
  readonly initialWarning: string | null;
}) {
  const [draft, setDraft] = useState("");
  const [clientError, setClientError] = useState<string | null>(null);
  const [persistenceError, setPersistenceError] = useState<string | null>(null);
  const sessionRef = useRef<ClientSessionState | undefined>(initialConversation?.session);
  const eventsRef = useRef<readonly SessionStreamEvent[]>(initialConversation?.events ?? []);

  const persistConversation = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;

    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 1,
          session,
          events: eventsRef.current,
        } satisfies SavedConversation),
      );
      setPersistenceError(null);
    } catch {
      setPersistenceError(
        "Не удалось сохранить историю на этом устройстве. Продолжайте работу, но не закрывайте вкладку.",
      );
    }
  }, []);

  const agent = useEveAgent({
    initialEvents: initialConversation?.events ?? [],
    initialSession: initialConversation?.session,
    resume: Boolean(initialConversation),
    onEvent(event) {
      // Collect events in memory; persist only after Eve advances its committed cursor.
      eventsRef.current = [...eventsRef.current, event];
    },
    onSessionChange(session) {
      if (!session) return;
      sessionRef.current = session;
      persistConversation();
    },
    onFinish(snapshot) {
      sessionRef.current = snapshot.session;
      eventsRef.current = [...snapshot.events];
      persistConversation();
    },
    onError(error) {
      setClientError(error.message);
    },
  });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || agent.status === "resuming") return;

    setClientError(null);
    try {
      await agent.send(message);
      setDraft("");
    } catch (error) {
      setClientError(
        error instanceof Error
          ? error.message
          : "Не удалось отправить сообщение. Текст сохранён в поле ввода.",
      );
    }
  };

  const errorText = agent.error?.message ?? clientError ?? persistenceError;

  return (
    <main className="page">
      <header className="topbar">
        <div className="brand">FreeDom</div>
        <div className="status">Внутренняя AI-команда</div>
      </header>

      <section className="intro">
        <div className="eyebrow">КОМАНДА РАЗРАБОТКИ</div>
        <h1>Одно большое ТЗ.<br />Пять специалистов. Один результат.</h1>
        <p className="intro-copy">
          Опишите задачу своими словами. Координатор распределит работу между
          дизайнером, программистом, моушн-дизайнером, тестировщиком и Mentor,
          а затем соберёт общий результат.
        </p>
      </section>

      <section className="workspace" aria-label="Рабочий чат FreeDom">
        <div className="messages" aria-live="polite">
          {agent.messages.length === 0 ? (
            <div className="empty">
              <div className="empty-mark">✦</div>
              <h2>{agent.status === "resuming" ? "Восстанавливаем диалог" : "С чего начнём?"}</h2>
              <p>
                {agent.status === "resuming"
                  ? "Подключаемся к сохранённой сессии и загружаем историю сообщений."
                  : "Можно отправить одно большое техническое задание на несколько страниц и процессов. Команда сначала согласует план, затем приступит к реализации и проверке."}
              </p>
            </div>
          ) : (
            agent.messages.map((message) => (
              <article
                key={message.id}
                className={`message ${message.role === "assistant" ? "assistant" : "user"}`}
              >
                <div className="message-label">
                  {message.role === "assistant" ? "FreeDom AI" : "Вы"}
                </div>
                {message.parts.map((part, index) =>
                  part.type === "text" ? <p key={index}>{part.text}</p> : null,
                )}
              </article>
            ))
          )}
        </div>

        {initialWarning ? <p className="error" role="status">{initialWarning}</p> : null}
        {errorText ? <p className="error" role="alert">{errorText}</p> : null}

        <form className="composer" onSubmit={submit}>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.currentTarget.value)}
            placeholder="Опишите задачу для команды FreeDom…"
            aria-label="Текст задания"
            disabled={agent.status === "resuming"}
          />
          <div className="composer-footer">
            <span>
              {agent.status === "resuming"
                ? "Восстановление сессии…"
                : agent.status === "busy"
                  ? "Команда работает…"
                  : "История сохраняется на этом устройстве"}
            </span>
            <div className="actions">
              {agent.status === "busy" ? (
                <button className="stop" type="button" onClick={() => void agent.cancel()}>
                  Остановить
                </button>
              ) : null}
              <button
                className="send"
                type="submit"
                disabled={!draft.trim() || agent.status === "resuming"}
              >
                Отправить
              </button>
            </div>
          </div>
        </form>
      </section>

      <footer className="footer">
        Сессия и история восстанавливаются в этом браузере на этом устройстве.
        Доступ к сервису защищён Vercel Authentication.
      </footer>
    </main>
  );
}
