"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { ClientSessionState, SessionStreamEvent } from "eve/client";
import type { Interaction } from "eve/events";
import type { EveMessagePart, EveToolPart } from "eve/react";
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


type InteractionAnswer = {
  readonly interactionId: string;
  readonly optionId?: string;
  readonly text?: string;
};

function MessagePart({
  part,
  disabled,
  onRespond,
}: {
  readonly part: EveMessagePart;
  readonly disabled: boolean;
  readonly onRespond: (responses: readonly InteractionAnswer[]) => Promise<void>;
}) {
  if (part.type === "text") return <p>{part.text}</p>;
  // Deliberately do not expose model reasoning in the user-facing transcript.
  if (part.type === "reasoning") return null;
  if (part.type === "file") {
    const file = part as typeof part & { filename?: string; mediaType?: string };
    return <p className="attachment">Вложение: {file.filename ?? file.mediaType ?? "файл"}</p>;
  }
  if (part.type === "interaction") {
    return <InteractionCard interaction={part} disabled={disabled} onRespond={onRespond} />;
  }
  if (part.type === "tool") {
    const tool = part as EveToolPart;
    return (
      <div className="tool-part">
        <details>
          <summary>{tool.label ?? tool.name} · {toolStatusLabel(tool.state)}</summary>
          {tool.state === "streaming" && tool.inputText ? <pre>{tool.inputText}</pre> : null}
          {tool.input !== undefined ? <pre>{formatDetail(tool.input)}</pre> : null}
          {tool.output !== undefined ? <pre>{formatDetail(tool.output)}</pre> : null}
          {tool.error?.message ? <p className="error">{tool.error.message}</p> : null}
        </details>
        {tool.interaction ? (
          <InteractionCard interaction={tool.interaction} disabled={disabled} onRespond={onRespond} />
        ) : null}
      </div>
    );
  }
  return null;
}

function InteractionCard({
  interaction,
  disabled,
  onRespond,
}: {
  readonly interaction: Interaction;
  readonly disabled: boolean;
  readonly onRespond: (responses: readonly InteractionAnswer[]) => Promise<void>;
}) {
  const [answer, setAnswer] = useState("");
  const request = interaction.request;
  const options = request.options ?? [];
  const settled = interaction.status === "settled";
  const canAnswer = !disabled && !settled && interaction.answer === undefined;

  if (request.kind === "sign-in") {
    const signIn = request.signIn;
    return (
      <div className="interaction-part">
        <strong>Требуется подключение: {signIn?.displayName ?? signIn?.name ?? "сервис"}</strong>
        <p>{settled ? interaction.reason : request.prompt}</p>
        {!settled && signIn?.instructions ? <p>{signIn.instructions}</p> : null}
        {!settled && signIn?.url ? <a href={signIn.url} target="_blank" rel="noreferrer">Открыть подключение</a> : null}
      </div>
    );
  }

  return (
    <div className="interaction-part">
      <strong>{request.prompt}</strong>
      {settled ? (
        <p>Запрос завершён: {interaction.outcome ?? "готово"}.</p>
      ) : interaction.answer !== undefined ? (
        <p role="status">Ответ отправлен. Ожидаем подтверждения…</p>
      ) : (
        <>
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              disabled={!canAnswer}
              onClick={() => void onRespond([{ interactionId: interaction.interactionId, optionId: option.id }])}
            >
              {option.label}
            </button>
          ))}
          {request.kind === "question" && (request.allowFreeform === true || options.length === 0) ? (
            <form onSubmit={(event) => {
              event.preventDefault();
              const value = answer.trim();
              if (value && canAnswer) {
                void onRespond([{ interactionId: interaction.interactionId, text: value }]);
                setAnswer("");
              }
            }}>
              <input
                value={answer}
                onChange={(event) => setAnswer(event.currentTarget.value)}
                placeholder="Ваш ответ"
                disabled={!canAnswer}
                aria-label="Ответ на вопрос агента"
              />
              <button type="submit" disabled={!canAnswer || !answer.trim()}>Ответить</button>
            </form>
          ) : null}
        </>
      )}
    </div>
  );
}

function toolStatusLabel(state: EveToolPart["state"]): string {
  switch (state) {
    case "completed": return "готово";
    case "failed": return "ошибка";
    case "cancelled": return "отменено";
    case "approval": return "ожидает подтверждения";
    case "blocked": return "приостановлено";
    case "running": return "выполняется";
    case "requested":
    case "streaming": return "подготовка";
    case "rejected": return "отклонено";
    default: return "в процессе";
  }
}

function formatDetail(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    return "Данные недоступны для отображения.";
  }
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

  const respond = async (
    responses: readonly { readonly interactionId: string; readonly optionId?: string; readonly text?: string }[],
  ) => {
    try {
      await agent.respond(responses);
      setClientError(null);
    } catch (error) {
      setClientError(error instanceof Error ? error.message : "Не удалось отправить ответ.");
    }
  };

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
                {message.parts.map((part, index) => (
                  <MessagePart
                    key={part.type === "tool" ? part.callId : part.type === "interaction" ? part.interactionId : `${part.type}:${index}`}
                    part={part}
                    disabled={agent.status === "resuming"}
                    onRespond={respond}
                  />
                ))}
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
