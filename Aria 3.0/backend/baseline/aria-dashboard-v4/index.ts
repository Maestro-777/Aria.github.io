import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const telegramBotToken = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const allowedOrigin = "https://maestro-777.github.io";
const encoder = new TextEncoder();

function headers(req: Request) {
  const origin = req.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": origin === allowedOrigin ? origin : allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Cache-Control": "no-store, max-age=0",
    "Pragma": "no-cache",
  };
}
function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
async function verifyDashboardToken(value: string) {
  if (!telegramBotToken) return null;
  const parts = value.split(".");
  if (parts.length !== 3 || parts.some((part) => !part || part.length > 4096)) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
    if (header?.alg !== "HS256" || header?.typ !== "JWT") return null;
    const key = await crypto.subtle.importKey("raw", encoder.encode(telegramBotToken), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("HMAC", key, decodeBase64Url(parts[2]), encoder.encode(parts[0] + "." + parts[1]));
    if (!valid) return null;
    const now = Math.floor(Date.now() / 1000);
    if (claims?.iss !== "aria-telegram" || claims?.aud !== "aria-dashboard" ||
      typeof claims.sub !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(claims.sub) ||
      !/^\d+$/.test(String(claims.chat_id || "")) || !/^\d+$/.test(String(claims.telegram_user_id || "")) ||
      !Number.isInteger(claims.iat) || !Number.isInteger(claims.exp) ||
      claims.iat > now + 60 || claims.exp <= now || claims.exp - claims.iat > 86400) return null;
    return claims;
  } catch {
    return null;
  }
}
async function read(query: PromiseLike<{ data: any; error: any }>) {
  const result = await query;
  if (result.error) throw result.error;
  return result.data ?? [];
}

Deno.serve(async (req: Request) => {
  const cors = headers(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });
  if (!supabaseUrl || !serviceKey || !telegramBotToken) {
    return Response.json({ error: "Dashboard API is not configured" }, { status: 503, headers: cors });
  }

  const authorization = req.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return Response.json({ error: "Authentication required" }, { status: 401, headers: cors });
  const claims = await verifyDashboardToken(match[1]);
  if (!claims) return Response.json({ error: "Dashboard link is invalid or expired. Send /dashboard to Aria in Telegram again." }, { status: 401, headers: cors });

  const { data: link, error: linkError } = await db.from("telegram_links")
    .select("user_id").eq("user_id", claims.sub)
    .eq("telegram_chat_id", Number(claims.chat_id))
    .eq("telegram_user_id", Number(claims.telegram_user_id)).maybeSingle();
  if (linkError || !link) return Response.json({ error: "Telegram connection is no longer valid" }, { status: 401, headers: cors });

  try {
    const uid = claims.sub;
    const [settings, accounts, transactions, notes, reminders, events, categories, budgets, activity, approvals, requests, deliveries, calendarDeliveries, scheduler] = await Promise.all([
      read(db.from("user_settings").select("display_name,locale,timezone,currency_code,theme,preferences").eq("user_id", uid).maybeSingle()),
      read(db.from("account_balances").select("id,name,institution,account_type,currency_code,balance_minor,is_archived,sort_order").eq("user_id", uid).order("sort_order")),
      read(db.from("financial_transactions").select("id,kind,amount_minor,currency_code,description,occurred_at,account_id,transfer_to_account_id,category_id,note,is_archived").eq("user_id", uid).eq("is_archived", false).order("occurred_at", { ascending: false }).limit(1000)),
      read(db.from("notes").select("id,title,content,tags,is_pinned,created_at,updated_at").eq("user_id", uid).eq("is_archived", false).order("is_pinned", { ascending: false }).order("updated_at", { ascending: false }).limit(300)),
      read(db.from("reminders").select("id,title,description,due_at,timezone,status,recurrence,notification_channels,completed_at,created_at,updated_at").eq("user_id", uid).eq("is_archived", false).order("due_at").limit(300)),
      read(db.from("calendar_events").select("id,title,description,location,starts_at,ends_at,timezone,all_day,color,recurrence,reminder_minutes,created_at,updated_at").eq("user_id", uid).eq("is_archived", false).order("starts_at").limit(500)),
      read(db.from("transaction_categories").select("id,name,kind,color,icon,is_system,is_archived").eq("user_id", uid).order("kind").order("name")),
      read(db.from("budgets").select("id,name,amount_minor,currency_code,category_id,period,starts_on,ends_on,is_active,is_archived").eq("user_id", uid).eq("is_archived", false).order("starts_on", { ascending: false }).limit(200)),
      read(db.from("audit_events").select("id,entity_type,entity_id,action,source,after_data,created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(150)),
      read(db.from("agent_pending_actions").select("id,action_type,summary,status,expires_at,created_at,executed_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(100)),
      read(db.from("agent_requests").select("source,status,created_at,updated_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(100)),
      read(db.from("reminder_deliveries").select("reminder_id,occurrence_at,status,error,delivered_at").eq("user_id", uid).order("delivered_at", { ascending: false }).limit(100)),
      read(db.from("calendar_event_deliveries").select("event_id,occurrence_at,reminder_minutes,status,error,delivered_at").eq("user_id", uid).order("delivered_at", { ascending: false }).limit(100)),
      read(db.rpc("get_aria_scheduler_status")),
    ]);
    const activeAccounts = (accounts as any[]).filter((row) => !row.is_archived);
    const telegramConnected = true;
    const failedRequests = (requests as any[]).filter((row) => row.status === "failed").length;
    const failedActions = (approvals as any[]).filter((row) => row.status === "failed").length;
    const pendingActions = (approvals as any[]).filter((row) => row.status === "pending").length;
    const failedReminderDeliveries = (deliveries as any[]).filter((row) => row.status === "failed").length;
    const failedCalendarDeliveries = (calendarDeliveries as any[]).filter((row) => row.status === "failed").length;
    const model = typeof (settings as any)?.preferences?.ai_model === "string" ? (settings as any).preferences.ai_model : "Не указан";
    const safeSettings = settings ? {
      display_name: (settings as any).display_name,
      locale: (settings as any).locale,
      timezone: (settings as any).timezone,
      currency_code: (settings as any).currency_code,
      theme: (settings as any).theme,
      preferences: { ai_model: model }
    } : null;
    return Response.json({
      generated_at: new Date().toISOString(),
      settings: safeSettings,
      accounts,
      transactions,
      notes,
      reminders,
      events,
      categories,
      budgets,
      activity,
      approvals,
      requests,
      deliveries,
      calendar_deliveries: calendarDeliveries,
      system: {
        dashboard_api: "online",
        telegram_connected: telegramConnected,
        model,
        active_accounts: activeAccounts.length,
        pending_actions: pendingActions,
        failed_requests: failedRequests,
        failed_actions: failedActions,
        failed_reminder_deliveries: failedReminderDeliveries,
        failed_calendar_deliveries: failedCalendarDeliveries,
        reminder_scheduler: scheduler,
        read_only: true,
      },
    }, { headers: cors });
  } catch (error) {
    console.error("Dashboard read failed", error);
    return Response.json({ error: "Unable to load dashboard data" }, { status: 500, headers: cors });
  }
});
