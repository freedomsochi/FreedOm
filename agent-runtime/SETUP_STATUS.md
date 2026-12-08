# FreeDom Agents — setup status

Updated: 2026-12-08

## Runtime and deployment

- Separate Vercel project: `freedom-agents`.
- Project ID: `prj_m4M7FQM0kWhVZPcSMXWdOB11ZN55`.
- Repository: `freedomsochi/FreedOm`.
- Root directory: `agent-runtime`.
- Node.js project setting: `24.x`.
- Active Web Chat recovery branch: `fix/agent-chat-resume-errors`.
- Current branch tip at this update: `de06ee317c95a8bb66c879d2ddb7457bfb350a26`.
- Latest Preview deployment: `dpl_GTsmguBrHJjwrM7ZjsjCJC5PfM1Q`, `READY` — `https://freedom-agents-ha9ynjej8-sergeyogorodnik19-3325s-projects.vercel.app`.
- Verified on this Preview: page route HTTP 200; `/eve/v1/health` HTTP 200 with `status: ready`; Vercel reports successful deployment state. Build logs confirm Next.js compilation, TypeScript, static page generation, six Eve sandbox templates and Eve/Nitro server build completed successfully.
- Latest chat UI adds tool activity cards, safe user-facing interaction prompts and answer submission, sign-in instructions/links, and mobile-friendly styles. These are build-verified, not yet browser-interaction-verified.
- `/eve/v1/info` returns 403 to unauthenticated smoke checks because it is restricted to operator credentials; this access control is intentionally unchanged.
- Browser-side JavaScript hydration, localStorage restore, a live model response and specialist delegation have not been verified by the HTTP smoke checks.
- Vercel SSO / Deployment Protection must remain enabled for deployment URLs.
- GitHub API reported `protected: false` for `main` during this audit. Branch protection is not confirmed; the owner should enable PR-required protection and prevent force-push/deletion before relying on GitHub to enforce the no-main-write rule.
- Public FreeDom project `freed-om` and its Production deployment have not been changed.

## Team structure and capability isolation

- Root coordinator: `agent/agent.ts` and `agent/instructions.md`.
- Five declared specialists: `designer`, `programmer`, `motion`, `tester`, `mentor`.
- Every specialist has its own `agent.ts` and role instructions.
- Eve declared subagents do not inherit the root agent's authored extensions/tools; each required specialist therefore has its own capability configuration.
- Root coordinator mounts GitHub `repo-explorer` (read-only).
- Designer, Motion and Tester each mount their own GitHub `repo-explorer` extension (read-only).
- Programmer mounts GitHub `repo-explorer` + `pr-author` through the configured connector. Merge PR, branch deletion and PR/review-thread mutation tools are excluded. Remaining write operations retain the extension's default approval gates.
- Mentor has no GitHub extension and is instructed to propose, not directly apply, changes to code or team knowledge.
- The filesystem configuration is present. Actual connector authentication, tool visibility and write approval behavior have not yet been verified in a live Eve session.

## Provider configuration

- Решение владельца от 2026-12-08: Yandex исключён из проекта окончательно.
- Все активные agent configs переведены на общий OpenAI-compatible адаптер.
- Новый runtime читает только `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL_ID` и `LLM_CONTEXT_WINDOW_TOKENS`.
- Провайдер пока не выбран и новые credentials не настроены.
- До настройки переменных используется адрес `.invalid`; внешние и платные запросы не выполняются.
- Старые Yandex-инструкции и smoke test оставлены только как архивные файлы и не подключены к npm scripts или runtime.

## Code-level audit — 2026-12-08

- Все шесть агентов используют общий provider-neutral адаптер `agent/provider.ts`.
- Адаптер требует OpenAI-compatible Chat Completions API и явные server-side переменные окружения.
- Ни один агент не импортирует или не вызывает Yandex SDK, endpoint или credentials.
- Контекстное окно задаётся через `LLM_CONTEXT_WINDOW_TOKENS`; до конфигурации используется консервативное значение 32 000.
- Реальный провайдер и модель намеренно не выбраны без решения владельца.

## What is not yet verified

1. Actual Yandex API response using the Preview secret values.
2. Runtime streaming and function calling through the AI SDK/Eve adapter.
3. Authenticated Web Chat session with the root coordinator.
4. Browser-side hydration and restoration of saved messages after reload.
5. Actual GitHub repository read/write access through the configured connector.
6. Live invocation and successful completion of all five specialists.
7. Programmer write approval behavior and inability of read-only agents to write.
8. Agent Runs observability.
9. End-to-end desktop and mobile browser testing.

## Next steps

1. Выбрать провайдера и модель, совместимые с OpenAI Chat Completions, либо отдельно спроектировать адаптер для другого API.
2. Добавить только Preview credentials: `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL_ID`, `LLM_CONTEXT_WINDOW_TOKENS`.
3. Выполнить безопасный provider smoke test без раскрытия секрета.
4. Проверить Eve streaming, function calling и регистрацию пяти специалистов.
5. Проверить authenticated Web Chat, восстановление истории и работу на mobile/desktop.
6. Проверить GitHub read/write access, approvals и Agent Runs observability.

## Safety boundary

- Never write to `main`, merge a Pull Request, or deploy the public FreeDom Production site.
- Do not perform Supabase schema/data/grant/RLS changes, payment or booking mutations, or destructive operations without explicit owner approval.
- No secrets or personal tokens in source code, logs, commits or chat.
- Do not claim the team is autonomous until authenticated runtime, provider calls, connector access, delegation and approval behavior have all been exercised successfully.
- Build success is not runtime verification.
