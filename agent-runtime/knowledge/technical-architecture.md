# Technical Architecture Knowledge

Проверенные технические решения и ограничения.

## Agent runtime
- Eve project расположен в agent-runtime.
- Установленная версия Eve: 1.0.0-rc.6 (по package.json).
- Root Orchestrator имеет GitHub preset repo-explorer.
- Designer, Motion и Tester имеют read-only repo-explorer.
- Programmer имеет maintainer preset и является единственным репозиторным writer.
- Mentor не имеет GitHub write tools.

## Ограничения безопасности
- Не публиковать Production и не менять main без отдельного согласия владельца.
- Не отключать Vercel SSO.
- Не менять Supabase schema, RLS, grants, платежи или реальные данные без отдельного согласования.
- Секреты хранить только в защищённых server-side environment variables.

## Provider

- Yandex окончательно исключён по решению владельца от 2026-12-08.
- Общий адаптер находится в `agent/provider.ts` и использует `@ai-sdk/openai` для OpenAI-compatible Chat Completions.
- Провайдер и модель не выбраны.
- Конфигурация только через server-side Preview env: `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL_ID`, `LLM_CONTEXT_WINDOW_TOKENS`.
- До явной конфигурации используется `.invalid` endpoint; внешние запросы не выполняются.
- Не считать модельную интеграцию готовой до проверки реального ответа, streaming, function calling и делегации.

