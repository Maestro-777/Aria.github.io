const tool = (name: string, description: string, properties: Record<string, unknown>, required: string[] = []) => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } },
});

export function normalizeRecurrence(value: unknown): Record<string, unknown> {
  if (value == null || (typeof value === "object" && !Array.isArray(value) && Object.keys(value as Record<string, unknown>).length === 0)) return {};
  if (typeof value !== "object" || Array.isArray(value)) throw new Error("Повторение должно быть объектом с параметрами.");
  const input = value as Record<string, unknown>;
  const frequency = String(input.frequency || "").toLowerCase();
  if (!["daily", "weekly", "monthly", "yearly"].includes(frequency)) throw new Error("Для повторения выбери daily, weekly, monthly или yearly.");
  const interval = Number(input.interval ?? 1);
  if (!Number.isInteger(interval) || interval < 1 || interval > 365) throw new Error("Интервал повторения должен быть целым числом от 1 до 365.");
  const result: Record<string, unknown> = { frequency, interval };
  if (input.weekdays !== undefined) {
    if (frequency !== "weekly" || !Array.isArray(input.weekdays)) throw new Error("Дни недели можно указать только для weekly-повторения.");
    const weekdays = [...new Set(input.weekdays.map(Number))].sort((a, b) => a - b);
    if (!weekdays.length || weekdays.some(day => !Number.isInteger(day) || day < 0 || day > 6)) throw new Error("Дни недели должны быть числами от 0 до 6.");
    result.weekdays = weekdays;
  }
  if (input.until !== undefined && input.until !== null && input.until !== "") {
    const rawUntil = String(input.until);
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawUntil)) {
      const until = new Date(rawUntil + "T00:00:00Z");
      if (!Number.isFinite(until.getTime()) || until.toISOString().slice(0, 10) !== rawUntil) throw new Error("Некорректная дата окончания повторения.");
      result.until = rawUntil;
    } else {
      const until = new Date(rawUntil);
      if (!Number.isFinite(until.getTime())) throw new Error("Некорректная дата окончания повторения.");
      result.until = until.toISOString();
    }
  }
  return result;
}

export function normalizeReminderMinutes(value: unknown): number[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new Error("Напоминания о событии должны быть списком минут.");
  const values = [...new Set(value.map(Number))].sort((a, b) => a - b);
  if (values.some(minutes => !Number.isInteger(minutes) || minutes < 0 || minutes > 10080)) throw new Error("Время напоминания о событии должно быть от 0 до 10080 минут.");
  return values;
}

function recurrenceParts(value: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(value);
  const out: Record<string, number> = {};
  for (const part of parts) if (part.type !== "literal") out[part.type] = Number(part.value);
  return { year: out.year, month: out.month, day: out.day, hour: out.hour, minute: out.minute, second: out.second };
}
function recurrenceDateToUtc(parts: {year:number;month:number;day:number;hour:number;minute:number;second:number}, timezone: string) {
  const wall = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const shown = recurrenceParts(new Date(wall), timezone);
  const displayed = Date.UTC(shown.year, shown.month - 1, shown.day, shown.hour, shown.minute, shown.second);
  return new Date(wall - (displayed - wall));
}
function nextCalendarOccurrence(startAt: string, recurrence: Record<string, unknown>, timezone: string): string | null {
  const frequency = String(recurrence.frequency || "");
  const interval = Number(recurrence.interval || 1);
  if (!["daily", "weekly", "monthly", "yearly"].includes(frequency) || !Number.isInteger(interval) || interval < 1 || interval > 365) return null;
  let local: ReturnType<typeof recurrenceParts>;
  try { local = recurrenceParts(new Date(startAt), timezone); }
  catch { timezone = "Europe/Moscow"; local = recurrenceParts(new Date(startAt), timezone); }
  const calendar = new Date(Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second));
  if (frequency === "daily") calendar.setUTCDate(calendar.getUTCDate() + interval);
  else if (frequency === "weekly") {
    const weekdays = Array.isArray(recurrence.weekdays) ? [...new Set(recurrence.weekdays.map(Number))].filter(day => Number.isInteger(day) && day >= 0 && day <= 6) : [];
    if (!weekdays.length) calendar.setUTCDate(calendar.getUTCDate() + interval * 7);
    else {
      const baseWeek = new Date(calendar); baseWeek.setUTCDate(baseWeek.getUTCDate() - baseWeek.getUTCDay()); baseWeek.setUTCHours(0,0,0,0);
      let found: Date | null = null;
      for (let offset = 1; offset <= interval * 7 + 7; offset++) {
        const candidate = new Date(calendar); candidate.setUTCDate(candidate.getUTCDate() + offset);
        const week = new Date(candidate); week.setUTCDate(week.getUTCDate() - week.getUTCDay()); week.setUTCHours(0,0,0,0);
        const weeks = Math.round((week.getTime() - baseWeek.getTime()) / 604800000);
        if (weeks % interval === 0 && weekdays.includes(candidate.getUTCDay())) { found = candidate; break; }
      }
      if (!found) return null;
      calendar.setTime(found.getTime());
    }
  } else if (frequency === "monthly") {
    const day = calendar.getUTCDate(); calendar.setUTCDate(1); calendar.setUTCMonth(calendar.getUTCMonth() + interval);
    calendar.setUTCDate(Math.min(day, new Date(Date.UTC(calendar.getUTCFullYear(), calendar.getUTCMonth() + 1, 0)).getUTCDate()));
  } else {
    const month = calendar.getUTCMonth(); calendar.setUTCFullYear(calendar.getUTCFullYear() + interval);
    if (calendar.getUTCMonth() !== month) calendar.setUTCDate(0);
  }
  const next = recurrenceDateToUtc({ year: calendar.getUTCFullYear(), month: calendar.getUTCMonth() + 1, day: calendar.getUTCDate(), hour: calendar.getUTCHours(), minute: calendar.getUTCMinutes(), second: calendar.getUTCSeconds() }, timezone);
  if (recurrence.until) {
    const rawUntil = String(recurrence.until);
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawUntil)) {
      const p = recurrenceParts(next, timezone);
      const key = p.year + "-" + String(p.month).padStart(2, "0") + "-" + String(p.day).padStart(2, "0");
      if (key > rawUntil) return null;
    } else {
      const until = new Date(rawUntil);
      if (Number.isFinite(until.getTime()) && next.getTime() > until.getTime()) return null;
    }
  }
  return next.toISOString();
}
export async function assertNoCalendarOverlap(
  db: any, userId: string, startsAt: string, endsAt: string | null,
  recurrenceValue: unknown, timezone: string, excludeId?: string, allowOverlap = false
): Promise<void> {
  if (allowOverlap) return;
  const start = new Date(startsAt);
  if (!Number.isFinite(start.getTime())) throw new Error("Некорректная дата события.");
  const startMs = start.getTime();
  const end = endsAt ? new Date(endsAt) : null;
  if (end && (!Number.isFinite(end.getTime()) || end.getTime() <= startMs)) throw new Error("Окончание события должно быть позже начала.");
  const duration = end ? end.getTime() - startMs : 3600000;
  const recurrence = normalizeRecurrence(recurrenceValue);
  const horizon = startMs + 366 * 86400000;
  const newStarts = [startMs];
  if (Object.keys(recurrence).length) {
    let cursor = start.toISOString();
    for (let i = 0; i < 400; i++) {
      const next = nextCalendarOccurrence(cursor, recurrence, timezone || "Europe/Moscow");
      if (!next || new Date(next).getTime() > horizon) break;
      newStarts.push(new Date(next).getTime());
      cursor = next;
    }
  }
  const { data: existing, error } = await db.from("calendar_events")
    .select("id,title,starts_at,ends_at,timezone,recurrence")
    .eq("user_id", userId).eq("is_archived", false).limit(500);
  if (error) throw error;
  for (const event of existing || []) {
    if (excludeId && event.id === excludeId) continue;
    const base = new Date(event.starts_at);
    if (!Number.isFinite(base.getTime())) continue;
    const eventEnd = event.ends_at ? new Date(event.ends_at) : null;
    const existingDuration = eventEnd && Number.isFinite(eventEnd.getTime()) && eventEnd.getTime() > base.getTime()
      ? eventEnd.getTime() - base.getTime() : 3600000;
    let occurrenceMs = base.getTime();
    let eventRecurrence: Record<string, unknown> = {};
    try { eventRecurrence = normalizeRecurrence(event.recurrence); } catch { eventRecurrence = {}; }
    const eventTimezone = event.timezone || timezone || "Europe/Moscow";
    if (Object.keys(eventRecurrence).length) {
      let steps = 0;
      while (occurrenceMs + existingDuration <= startMs && steps < 20000) {
        const next = nextCalendarOccurrence(new Date(occurrenceMs).toISOString(), eventRecurrence, eventTimezone);
        if (!next) break;
        occurrenceMs = new Date(next).getTime();
        steps++;
      }
      if (steps >= 20000) throw new Error("Не удалось безопасно проверить очень длинное повторение события. Уточни расписание вручную.");
    }
    let occurrences = 0;
    while (occurrenceMs <= horizon && occurrences < 400) {
      for (const candidateStart of newStarts) {
        if (candidateStart >= occurrenceMs + existingDuration) break;
        if (occurrenceMs < candidateStart + duration) {
          let localTime = "";
          try { localTime = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short", timeZone: eventTimezone }).format(new Date(occurrenceMs)); }
          catch { localTime = new Date(occurrenceMs).toISOString(); }
          throw new Error("Пересечение расписания: событие «" + String(event.title || "Без названия") + "» уже запланировано на " + localTime + ". Ничего не сохранено. Спроси, намеренно ли оставить пересечение; только после явного подтверждения передай allow_overlap=true.");
        }
      }
      if (!Object.keys(eventRecurrence).length) break;
      const next = nextCalendarOccurrence(new Date(occurrenceMs).toISOString(), eventRecurrence, eventTimezone);
      if (!next) break;
      occurrenceMs = new Date(next).getTime();
      occurrences++;
    }
  }
}

export const COMMON_AGENT_TOOLS = [
  tool("ask_clarification", "Задать пользователю уточняющий вопрос, если назначение информации, целевая запись или параметры действия неоднозначны. Это безопасная пауза: не выполняй действие до ответа пользователя.", { question: { type: "string" } }, ["question"]),
  tool("create_note", "Создать новую заметку только если пользователь явно попросил новую заметку или подтвердил её создание. Перед этим проверь list_notes на смысловые совпадения; не создавай дубликаты.", { title: { type: "string" }, content: { type: "string" } }, ["title", "content"]),
  tool("create_reminder", "Создать напоминание. due_at — ISO дата или null. Для повтора передай recurrence: frequency daily/weekly/monthly/yearly, interval и необязательный until; weekly может содержать weekdays (0=воскресенье … 6=суббота).", { title: { type: "string" }, description: { type: "string" }, due_at: { type: ["string", "null"] }, recurrence: { type: "object", properties: { frequency: { type: "string", enum: ["daily","weekly","monthly","yearly"] }, interval: { type: "integer", minimum: 1, maximum: 365 }, weekdays: { type: "array", items: { type: "integer", minimum: 0, maximum: 6 } }, until: { type: "string" } }, additionalProperties: false } }, ["title"]),
  tool("create_calendar_event", "Создать событие календаря. reminder_minutes — список минут до начала для Telegram-напоминаний. recurrence задаёт повтор daily/weekly/monthly/yearly.", { title: { type: "string" }, starts_at: { type: "string" }, ends_at: { type: ["string", "null"] }, description: { type: "string" }, location: { type: "string" }, reminder_minutes: { type: "array", items: { type: "integer", minimum: 0, maximum: 10080 } }, allow_overlap: { type: "boolean" }, recurrence: { type: "object", properties: { frequency: { type: "string", enum: ["daily","weekly","monthly","yearly"] }, interval: { type: "integer", minimum: 1, maximum: 365 }, weekdays: { type: "array", items: { type: "integer", minimum: 0, maximum: 6 } }, until: { type: "string" } }, additionalProperties: false } }, ["title", "starts_at"]),
  tool("list_accounts", "Список счетов и балансов.", {}, []),
  tool("get_financial_summary", "Доходы и расходы за текущий месяц.", {}, []),
  tool("list_recent_transactions", "Последние операции.", { limit: { type: "integer" } }, []),
  tool("create_category", "Создать категорию.", { name: { type: "string" }, kind: { type: "string", enum: ["income", "expense"] } }, ["name", "kind"]),
  tool("create_transaction", "Создать доход, расход или перевод с учётом политики подтверждений пользователя. Для корректировки фактического остатка используй отдельную компенсирующую операцию с явным описанием; никогда не меняй баланс счёта напрямую.", { kind: { type: "string", enum: ["income", "expense", "transfer"] }, amount: { type: "number" }, account_id: { type: "string" }, transfer_to_account_id: { type: "string" }, category_id: { type: ["string", "null"] }, category_name: { type: "string" }, description: { type: "string" }, occurred_at: { type: "string" } }, ["kind", "amount", "account_id", "description"]),
  tool("create_budget", "Создать бюджет.", { name: { type: "string" }, amount: { type: "number" }, category_id: { type: ["string", "null"] }, period: { type: "string", enum: ["weekly", "monthly", "yearly"] } }, ["name", "amount", "period"]),
  tool("list_budgets", "Список активных бюджетов.", {}, []),
  tool("list_notes", "Обязательно вызывай перед сохранением новых сведений в заметки. Возвращает существующие заметки для смыслового поиска и предотвращения дубликатов.", {}, []),
  tool("update_note", "Дополнить или изменить существующую заметку. Для новых сведений сначала найди смысловое совпадение через list_notes; передавай точный id. Для добавления используй append_content: сервер сохранит старый текст и безопасно добавит новые сведения. Не заменяй content целиком без явной просьбы пользователя.", { id: { type: "string" }, current_title: { type: "string" }, title: { type: "string" }, content: { type: "string" }, append_content: { type: "string" }, tags: { type: "array", items: { type: "string" } }, is_pinned: { type: "boolean" } }, []),
  tool("archive_note", "Архивировать заметку без безвозвратного удаления.", { id: { type: "string" } }, ["id"]),
  tool("archive_reminder", "Переместить напоминание в архив, сохранив его историю.", { id: { type: "string" } }, ["id"]),
  tool("archive_calendar_event", "Переместить событие календаря в архив.", { id: { type: "string" } }, ["id"]),
  tool("archive_category", "Переместить категорию в архив, сохранив связанные финансовые операции.", { id: { type: "string" } }, ["id"]),
  tool("archive_budget", "Переместить бюджет в архив.", { id: { type: "string" } }, ["id"]),
  tool("archive_transaction", "Скрыть финансовую операцию в основном списке. Архивирование НЕ меняет фактический баланс: архивная операция продолжает учитываться в балансе счёта. Для изменения остатка создай отдельную компенсирующую операцию с подтверждением. Используй только точный UUID из list_recent_transactions; никогда не придумывай ID.", { id: { type: "string" } }, ["id"]),
  tool("restore_archived_item", "Восстановить из архива заметку, напоминание, событие, счёт, категорию, бюджет или операцию.", { entity: { type: "string", enum: ["note","reminder","calendar_event","account","category","budget","transaction"] }, id: { type: "string" } }, ["entity","id"]),
  tool("list_archived_items", "Показать все записи пользователя в архиве.", {}, []),
  tool("list_reminders", "Показать напоминания.", {}, []),
  tool("update_reminder", "Изменить напоминание, его повторение или отметить выполненным/отменённым.", { id: { type: "string" }, title: { type: "string" }, description: { type: "string" }, due_at: { type: ["string", "null"] }, recurrence: { type: "object", properties: { frequency: { type: "string", enum: ["daily","weekly","monthly","yearly"] }, interval: { type: "integer", minimum: 1, maximum: 365 }, weekdays: { type: "array", items: { type: "integer", minimum: 0, maximum: 6 } }, until: { type: "string" } }, additionalProperties: false }, status: { type: "string", enum: ["pending", "completed", "cancelled"] } }, ["id"]),
  tool("list_calendar_events", "Показать события календаря.", {}, []),
  tool("update_calendar_event", "Изменить существующее событие календаря, включая повторение и список Telegram-напоминаний.", { id: { type: "string" }, title: { type: "string" }, description: { type: "string" }, location: { type: "string" }, starts_at: { type: "string" }, ends_at: { type: ["string", "null"] }, reminder_minutes: { type: "array", items: { type: "integer", minimum: 0, maximum: 10080 } }, allow_overlap: { type: "boolean" }, recurrence: { type: "object", properties: { frequency: { type: "string", enum: ["daily","weekly","monthly","yearly"] }, interval: { type: "integer", minimum: 1, maximum: 365 }, weekdays: { type: "array", items: { type: "integer", minimum: 0, maximum: 6 } }, until: { type: "string" } }, additionalProperties: false } }, ["id"]),
  tool("create_account", "Создать счёт или кошелёк.", { name: { type: "string" }, account_type: { type: "string", enum: ["bank", "cash", "wallet", "credit", "savings", "investment", "other"] }, institution: { type: "string" }, opening_balance: { type: "number" }, currency_code: { type: "string" } }, ["name", "account_type"]),
  tool("update_account", "Изменить название, организацию или тип счёта.", { id: { type: "string" }, name: { type: "string" }, institution: { type: "string" }, account_type: { type: "string" } }, ["id"]),
  tool("archive_account", "Архивировать счёт, сохранив историю операций.", { id: { type: "string" } }, ["id"]),
  tool("update_category", "Изменить категорию доходов или расходов.", { id: { type: "string" }, name: { type: "string" }, kind: { type: "string", enum: ["income", "expense"] } }, ["id"]),
  tool("update_budget", "Изменить лимит или период бюджета.", { id: { type: "string" }, name: { type: "string" }, amount: { type: "number" }, category_id: { type: ["string", "null"] }, period: { type: "string", enum: ["weekly", "monthly", "yearly"] }, starts_on: { type: "string" }, ends_on: { type: ["string", "null"] }, is_active: { type: "boolean" } }, ["id"]),
  tool("update_transaction", "Подготовить изменение финансовой операции. Применяется только после отдельного подтверждения.", { id: { type: "string" }, amount: { type: "number" }, description: { type: "string" }, occurred_at: { type: "string" }, category_id: { type: ["string", "null"] }, account_id: { type: "string" }, transfer_to_account_id: { type: ["string", "null"] }, kind: { type: "string", enum: ["income", "expense", "transfer"] } }, ["id"]),
] as const;


/** Canonical tool/handler contract. Keep these names aligned with actual dispatch branches. */
export const AGENT_TOOL_HANDLERS = {
  telegram: [
    "ask_clarification","create_note","create_reminder","create_calendar_event","list_accounts",
    "get_financial_summary","list_recent_transactions","create_category","create_transaction",
    "create_budget","list_budgets","list_notes","update_note","archive_note","archive_reminder",
    "archive_calendar_event","archive_category","archive_budget","archive_transaction",
    "restore_archived_item","list_archived_items","list_reminders","update_reminder",
    "list_calendar_events","update_calendar_event","create_account","update_account",
    "archive_account","update_category","update_budget","update_transaction",
    "remember_preference","list_memories","forget_memory","update_user_settings"
  ],
  web: [
    "ask_clarification","create_note","create_reminder","create_calendar_event","list_accounts",
    "get_financial_summary","list_recent_transactions","create_category","create_transaction",
    "create_budget","list_budgets","list_notes","update_note","archive_note","archive_reminder",
    "archive_calendar_event","archive_category","archive_budget","archive_transaction",
    "restore_archived_item","list_archived_items","list_reminders","update_reminder",
    "list_calendar_events","update_calendar_event","create_account","update_account",
    "archive_account","update_category","update_budget","update_transaction",
    "remember_preference","list_memories","forget_memory","update_user_settings","run_code"
  ],
} as const;

export function assertAgentToolRegistry(tools: any[], surface: "web" | "telegram") {
  const declared = tools.map((entry) => entry?.function?.name).filter((name) => typeof name === "string");
  const handlers = [...AGENT_TOOL_HANDLERS[surface]];
  const duplicates = declared.filter((name, index) => declared.indexOf(name) !== index);
  const missing = declared.filter((name) => !handlers.includes(name as never));
  const orphaned = handlers.filter((name) => !declared.includes(name));
  if (duplicates.length || missing.length || orphaned.length) {
    const details = { surface, duplicates, missingHandlers: missing, handlersWithoutDefinitions: orphaned };
    console.error("[Aria tool registry mismatch]", JSON.stringify(details));
    throw new Error("Aria tool registry mismatch: " + JSON.stringify(details));
  }
  return true;
}

export function logUnknownAgentTool(toolName: unknown, surface: "web" | "telegram") {
  const name = typeof toolName === "string" && toolName.trim() ? toolName.trim() : "<empty>";
  const deployment = Deno.env.get("DENO_DEPLOYMENT_ID") || Deno.env.get("SUPABASE_FUNCTION_VERSION") || "unknown";
  console.error("[Aria unknown tool]", JSON.stringify({
    tool_name: name.slice(0, 160), surface, deployment,
    function_name: surface === "web" ? "aria-agent" : "aria-telegram",
    timestamp: new Date().toISOString(),
  }));
  return { error: `Инструмент «${name}» не зарегистрирован на сервере. Ошибка записана в журнал.`, code: "UNKNOWN_TOOL", tool_name: name };
}

export const ACTION_POLICY_DEFAULTS = {
  notes: "auto", reminders: "auto", calendar: "auto", accounts: "confirm",
  categories: "confirm", budgets: "confirm", transactions: "confirm",
  settings: "confirm", code: "confirm",
} as const;

export const TOOL_POLICY_GROUP: Record<string, keyof typeof ACTION_POLICY_DEFAULTS> = {
  create_note: "notes", update_note: "notes", archive_note: "notes",
  create_reminder: "reminders", update_reminder: "reminders", archive_reminder: "reminders",
  create_calendar_event: "calendar", update_calendar_event: "calendar", archive_calendar_event: "calendar",
  create_account: "accounts", update_account: "accounts", archive_account: "accounts",
  create_category: "categories", update_category: "categories", archive_category: "categories",
  create_budget: "budgets", update_budget: "budgets", archive_budget: "budgets",
  create_transaction: "transactions", update_transaction: "transactions", archive_transaction: "transactions",
  update_user_settings: "settings", restore_archived_item: "settings", run_code: "code",
};

export const TOOL_LABEL: Record<string, string> = {
  create_note: "Создать заметку", update_note: "Изменить заметку", archive_note: "Архивировать заметку",
  archive_reminder: "Архивировать напоминание", archive_calendar_event: "Архивировать событие", archive_category: "Архивировать категорию", archive_budget: "Архивировать бюджет", archive_transaction: "Архивировать операцию", restore_archived_item: "Восстановить из архива", list_archived_items: "Показать архив",
  create_reminder: "Создать напоминание", update_reminder: "Изменить напоминание",
  create_calendar_event: "Создать событие", update_calendar_event: "Изменить событие",
  create_account: "Создать счёт", update_account: "Изменить счёт", archive_account: "Архивировать счёт",
  create_category: "Создать категорию", update_category: "Изменить категорию",
  create_budget: "Создать бюджет", update_budget: "Изменить бюджет",
  create_transaction: "Записать финансовую операцию", update_transaction: "Изменить финансовую операцию",
  update_user_settings: "Изменить настройки профиля", run_code: "Запустить код",
};

export const MEMORY_TOOLS = [
  { type: "function", function: { name: "remember_preference", description: "Сохранить устойчивое предпочтение или факт о пользователе, если он явно просит запомнить или сообщает важную настройку для будущих разговоров.", parameters: { type: "object", properties: { key: { type: "string" }, value: { type: "string" }, category: { type: "string", enum: ["preference", "fact", "workflow", "goal"] } }, required: ["key", "value"], additionalProperties: false } } },
  { type: "function", function: { name: "list_memories", description: "Посмотреть сохранённые факты и предпочтения пользователя.", parameters: { type: "object", properties: {}, additionalProperties: false } } },
  { type: "function", function: { name: "forget_memory", description: "Удалить конкретную сохранённую память по точному ключу, только по явной просьбе пользователя.", parameters: { type: "object", properties: { key: { type: "string" } }, required: ["key"], additionalProperties: false } } },
] as const;


/** Build the exact same public tool contract for both chat transports. */
export function buildAgentTools(surface: "web" | "telegram") {
  const settingsTool = tool("update_user_settings", "Изменить валюту, часовой пояс, модель и персональные инструкции Aria.", {
    timezone: { type: "string" }, currency_code: { type: "string" }, ai_model: { type: "string" },
    assistant_instructions: { type: "string" }, telegram_bot_username: { type: "string" },
  }, []);
  const codeTool = tool("run_code", "Выполнить явно запрошенный пользователем код в одноразовой изолированной Daytona-песочнице. Всегда требуется подтверждение.", {
    language: { type: "string", enum: ["python", "javascript", "typescript"] }, code: { type: "string" },
  }, ["language", "code"]);
  return [...COMMON_AGENT_TOOLS, settingsTool, ...(surface === "web" ? [codeTool] : []), ...MEMORY_TOOLS];
}

export function getActionPolicy(policies: Record<string, unknown>, toolName: string): "auto" | "confirm" | "disabled" {
  const group = TOOL_POLICY_GROUP[toolName];
  if (!group) return "auto";
  const value = policies[group];
  return value === "auto" || value === "confirm" || value === "disabled" ? value : ACTION_POLICY_DEFAULTS[group];
}


export async function updateOwnedRecord(
  db: any, userId: string, table: string, id: string, patch: Record<string, unknown>,
  expectedUpdatedAt?: string, selectFields = "id"
) {
  const allowedTables = ["notes", "reminders", "calendar_events", "financial_transactions", "financial_accounts", "budgets"];
  if (!allowedTables.includes(table)) throw new Error("Тип записи не поддерживает безопасное обновление.");
  let expected = expectedUpdatedAt;
  if (!expected) {
    const { data: current, error: lookupError } = await db.from(table).select("updated_at")
      .eq("id", id).eq("user_id", userId).eq("is_archived", false).maybeSingle();
    if (lookupError) throw lookupError;
    if (!current) throw new Error("Запись не найдена или уже архивирована.");
    expected = current.updated_at;
  }
  if (!expected) throw new Error("Не удалось проверить версию записи перед обновлением.");
  const { data, error } = await db.from(table)
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id).eq("user_id", userId).eq("is_archived", false).eq("updated_at", expected)
    .select(selectFields).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Запись была изменена параллельно. Обнови данные и повтори действие.");
  return data;
}

export async function updateOwnedNote(db: any, userId: string, args: Record<string, unknown>) {
  let lookup = db.from("notes").select("id,title,content,tags,updated_at").eq("user_id", userId).eq("is_archived", false);
  if (typeof args.id === "string" && args.id.trim()) lookup = lookup.eq("id", args.id.trim());
  else if (typeof args.current_title === "string" && args.current_title.trim()) lookup = lookup.eq("title", args.current_title.trim());
  else throw new Error("Для изменения заметки укажи её точный ID или текущее название.");
  const { data: existing, error: lookupError } = await lookup.maybeSingle();
  if (lookupError) throw lookupError;
  if (!existing) throw new Error("Заметка не найдена.");
  const patch: Record<string, unknown> = {};
  if (typeof args.title === "string") patch.title = args.title.trim().slice(0, 200);
  if (typeof args.content === "string") patch.content = args.content;
  if (typeof args.append_content === "string" && args.append_content.trim()) {
    const addition = args.append_content.trim(), current = String(existing.content || "");
    patch.content = current.includes(addition) ? current : [current.trim(), addition].filter(Boolean).join("\n\n");
  }
  if (Array.isArray(args.tags)) patch.tags = [...new Set(args.tags.map(String).map(x => x.trim()).filter(Boolean))].slice(0, 30);
  if (typeof args.is_pinned === "boolean") patch.is_pinned = args.is_pinned;
  if (!Object.keys(patch).length) throw new Error("Укажи поля для изменения заметки.");
  return await updateOwnedRecord(db, userId, "notes", existing.id, patch, existing.updated_at, "id,title");
}


export async function prepareOwnedTransactionPatch(db: any, userId: string, old: Record<string, any>, args: Record<string, any>) {
  const patch: Record<string, unknown> = {};
  if ("amount" in args) {
    const amount = Number(args.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) throw new Error("Сумма должна быть больше нуля и не превышать допустимый предел.");
    patch.amount_minor = Math.round(amount * 100);
  }
  if ("description" in args) {
    const description = String(args.description ?? "").trim();
    if (!description || description.length > 240) throw new Error("Описание операции должно содержать от 1 до 240 символов.");
    patch.description = description;
  }
  if ("occurred_at" in args) {
    const date = new Date(args.occurred_at);
    if (typeof args.occurred_at !== "string" || !Number.isFinite(date.getTime())) throw new Error("Укажи корректную дату операции.");
    patch.occurred_at = date.toISOString();
  }
  const nextKind = String(args.kind ?? old.kind);
  if (!["income", "expense", "transfer"].includes(nextKind)) throw new Error("Неизвестный тип операции.");
  if ("kind" in args) patch.kind = nextKind;
  const sourceAccountId = String(args.account_id ?? old.account_id ?? "");
  if (!sourceAccountId) throw new Error("Не указан счёт операции.");
  const { data: sourceAccount, error: sourceError } = await db.from("financial_accounts").select("id,currency_code").eq("id", sourceAccountId).eq("user_id", userId).eq("is_archived", false).maybeSingle();
  if (sourceError) throw sourceError;
  if (!sourceAccount) throw new Error("Счёт операции недоступен.");
  if ("account_id" in args) patch.account_id = sourceAccountId;
  if (nextKind === "transfer") {
    const targetId = String(args.transfer_to_account_id ?? old.transfer_to_account_id ?? "");
    if (!targetId || targetId === sourceAccountId) throw new Error("Для перевода нужен другой счёт-получатель.");
    const { data: target, error } = await db.from("financial_accounts").select("id,currency_code").eq("id", targetId).eq("user_id", userId).eq("is_archived", false).maybeSingle();
    if (error) throw error;
    if (!target) throw new Error("Счёт-получатель недоступен.");
    if (target.currency_code !== sourceAccount.currency_code) throw new Error("Переводы между счетами в разных валютах пока не поддерживаются: это может исказить баланс. Сначала используй счета в одной валюте.");
    patch.transfer_to_account_id = targetId;
    patch.category_id = null;
  } else {
    if (old.kind === "transfer" || "transfer_to_account_id" in args) patch.transfer_to_account_id = null;
    const requestedCategory = "category_id" in args ? args.category_id : old.category_id;
    if (requestedCategory) {
      const { data: category, error } = await db.from("transaction_categories").select("id,kind").eq("id", requestedCategory).eq("user_id", userId).eq("is_archived", false).maybeSingle();
      if (error) throw error;
      if (!category) throw new Error("Категория операции недоступна.");
      if (category.kind !== nextKind) {
        if ("category_id" in args) throw new Error("Категория не соответствует типу операции.");
        patch.category_id = null;
      } else if ("category_id" in args || nextKind !== old.kind) {
        patch.category_id = requestedCategory;
      }
    } else if ("category_id" in args || old.kind === "transfer" || nextKind !== old.kind) {
      patch.category_id = null;
    }
  }
  if (!Object.keys(patch).length) throw new Error("Укажи хотя бы одно поле для изменения.");
  return patch;
}


export function inferForcedMutationTool(input: string): string | undefined {
  const s = String(input || "").toLowerCase();
  if (/^(?:как|что|где|почему|можно ли|нужно ли|объясни|расскажи)(?:\s|$)/.test(s)) return undefined;
  if (/(?:^|\s)не\s+(?:создавай|создавать|добавляй|добавлять|изменяй|изменять|архивируй|архивировать|удаляй|удалять)(?:\s|$)/.test(s)) return undefined;
  const archive = /архив|заархив|переместить\s+в\s+архив/.test(s);
  const update = /переимен|измен|обнов|редакт|дополни|исправ/.test(s);
  const create = /создай|создать|добавь|добавить|запиши|записать|внеси|внести|сохрани|сохранить/.test(s);
  const entity = (name: string) => s.includes(name);
  if (archive) {
    if (entity("заметк")) return "archive_note";
    if (entity("напомин")) return "archive_reminder";
    if (entity("событ")) return "archive_calendar_event";
    if (entity("категор")) return "archive_category";
    if (entity("бюджет")) return "archive_budget";
    if (entity("счёт") || entity("счет") || entity("кошел") || entity("account") || entity("wallet")) return "archive_account";
    if (entity("операц") || entity("транзакц") || entity("расход") || entity("доход") || entity("перевод")) return "archive_transaction";
  }
  if (update) {
    if (entity("заметк")) return "update_note";
    if (entity("напомин")) return "update_reminder";
    if (entity("событ")) return "update_calendar_event";
    if (entity("категор")) return "update_category";
    if (entity("бюджет")) return "update_budget";
    if (entity("счёт") || entity("счет") || entity("кошел") || entity("account") || entity("wallet")) return "update_account";
    if (entity("операц") || entity("транзакц")) return "update_transaction";
  }
  if (create) {
    if (entity("напомин")) return "create_reminder";
    if (entity("событ") || entity("встреч")) return "create_calendar_event";
    if (entity("категор")) return "create_category";
    if (entity("бюджет")) return "create_budget";
    if (entity("счёт") || entity("счет") || entity("кошел") || entity("account") || entity("wallet")) return "create_account";
    if (entity("расход") || entity("доход") || entity("перевод") || entity("операц") || entity("транзакц")) return "create_transaction";
  }
  return undefined;
}

export async function loadConversationHistory(db: any, userId: string, conversationId: string, limit = 40) {
  const { data, error } = await db.from("assistant_messages")
    .select("role,content").eq("user_id", userId).eq("conversation_id", conversationId)
    .in("role", ["user", "assistant"]).order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data || []).reverse().map((message: any) => ({ role: message.role, content: message.content }));
}

export async function loadAgentMemories(db: any, userId: string) {
  const { data, error } = await db.from("agent_memories")
    .select("memory_key,memory_value,category,confidence,updated_at")
    .eq("user_id", userId).order("updated_at", { ascending: false }).limit(50);
  if (error) {
    if (error.code === "42P01" || error.message?.includes("does not exist")) return [];
    throw error;
  }
  return data || [];
}

export async function saveAgentMemory(db: any, userId: string, key: string, value: string, category = "preference") {
  const normalizedKey = key.trim().slice(0, 120);
  const normalizedValue = value.trim().slice(0, 2000);
  if (!normalizedKey || !normalizedValue) throw new Error("Для памяти нужны ключ и значение.");
  if (!["preference", "fact", "workflow", "goal"].includes(category)) throw new Error("Неизвестная категория памяти.");
  const { data, error } = await db.from("agent_memories").upsert({
    user_id: userId, memory_key: normalizedKey, memory_value: normalizedValue,
    category, source: "conversation", updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,memory_key" }).select("memory_key,memory_value,category").single();
  if (error) throw error;
  return data;
}

export async function deleteAgentMemory(db: any, userId: string, key: string) {
  const { data, error } = await db.from("agent_memories").delete()
    .eq("user_id", userId).eq("memory_key", key.trim()).select("memory_key").maybeSingle();
  if (error) throw error;
  return data;
}

export async function writeAgentAudit(db: any, userId: string, source: "web" | "telegram", toolName: string, status: string, details: unknown, entityId?: string | null) {
  const { error } = await db.from("audit_events").insert({
    user_id: userId, entity_type: "agent_action", entity_id: entityId || null,
    action: status.slice(0, 80), source, after_data: {
      tool_name: toolName.slice(0, 120),
      details: details && typeof details === "object" ? details : { message: String(details || "") },
    },
  });
  if (error) console.error("Agent audit write failed", error.message);
}

export async function callAgentModel(apiKey: string, model: string, messages: unknown[], tools: unknown[], maxTokens = 2400, forceTool?: string) {
  // Keep valid image inputs, but never send null/undefined text content parts to providers.
  const sanitizeParts = (parts: any[]) => parts.filter((part) => {
    if (!part || typeof part !== "object") return false;
    if (part.type === "text") return typeof part.text === "string";
    if (part.type === "image_url") return typeof part.image_url?.url === "string" &&
      (part.image_url.url.startsWith("https://") || part.image_url.url.startsWith("http://"));
    return false;
  });
  const safeMessages = (messages as any[]).filter((entry) => entry && typeof entry === "object").map((entry) => {
    const safe = { ...entry };
    if (Array.isArray(safe.content)) {
      const parts = sanitizeParts(safe.content);
      safe.content = parts.length ? parts : "";
    } else if (typeof safe.content !== "string") {
      safe.content = "";
    }
    return safe;
  });
  const response = await fetch("https://api.aitunnel.ru/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, max_tokens: maxTokens, messages: safeMessages, tools, tool_choice: forceTool ? { type: "function", function: { name: forceTool } } : "auto" }),
  }).catch((error) => { throw new Error("AI Tunnel недоступен: " + String(error)); });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error?.message || "AI Tunnel вернул ошибку.");
  const message = payload?.choices?.[0]?.message;
  if (!message || typeof message !== "object") throw new Error("AI Tunnel вернул пустой ответ.");
  // Normalize provider output too: some multimodal gateways emit text parts with null text.
  if (Array.isArray(message.content)) {
    const parts = sanitizeParts(message.content);
    message.content = parts.length ? parts : "";
  } else if (typeof message.content !== "string") {
    message.content = "";
  }
  return message;
}


const ARCHIVE_ENTITY_TABLE: Record<string, string> = {
  note: "notes", reminder: "reminders", calendar_event: "calendar_events",
  account: "financial_accounts", category: "transaction_categories",
  budget: "budgets", transaction: "financial_transactions",
};
const ARCHIVE_TOOL_ENTITY: Record<string, string> = {
  archive_note: "note", archive_reminder: "reminder", archive_calendar_event: "calendar_event",
  archive_account: "account", archive_category: "category", archive_budget: "budget",
  archive_transaction: "transaction",
};

export async function archiveOwnedItem(db: any, userId: string, entity: string, id: string) {
  const table = ARCHIVE_ENTITY_TABLE[entity];
  if (!table || typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error("Не удалось определить запись для архивации: нужен точный ID.");
  }
  const patch = entity === "category" ? { is_archived: true } : { is_archived: true, updated_at: new Date().toISOString() };
  const display = entity === "note" || entity === "reminder" || entity === "calendar_event" ? "title"
    : entity === "account" || entity === "category" || entity === "budget" ? "name" : "description";
  const { data, error } = await db.from(table).update(patch).eq("id", id).eq("user_id", userId).eq("is_archived", false).select("id," + display).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Запись не найдена или уже находится в архиве.");
  return { archived: true, entity, item: data, account_balance_unchanged: entity === "transaction" };
}

export async function restoreOwnedItem(db: any, userId: string, entity: string, id: string) {
  const table = ARCHIVE_ENTITY_TABLE[entity];
  if (!table || typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error("Не удалось определить архивную запись: проверь тип и точный ID.");
  }
  const patch = entity === "category" ? { is_archived: false } : { is_archived: false, updated_at: new Date().toISOString() };
  const { data, error } = await db.from(table).update(patch).eq("id", id).eq("user_id", userId).eq("is_archived", true).select("id").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Архивная запись не найдена.");
  return { restored: true, entity, id: data.id };
}

export async function listOwnedArchivedItems(db: any, userId: string) {
  const specs: [string, string, string][] = [
    ["notes", "note", "id,title,updated_at"], ["reminders", "reminder", "id,title,due_at,updated_at"],
    ["calendar_events", "calendar_event", "id,title,starts_at,updated_at"], ["financial_accounts", "account", "id,name,updated_at"],
    ["transaction_categories", "category", "id,name,kind"], ["budgets", "budget", "id,name,starts_on,updated_at"],
    ["financial_transactions", "transaction", "id,description,kind,amount_minor,occurred_at,updated_at"],
  ];
  const groups = await Promise.all(specs.map(async ([table, entity, fields]) => {
    const { data, error } = await db.from(table).select(fields).eq("user_id", userId).eq("is_archived", true).order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    return (data || []).map((row: any) => ({ ...row, entity }));
  }));
  return { items: groups.flat() };
}
