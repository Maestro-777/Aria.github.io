import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";

import { useCreate } from "@/components/aria/create";
import { Bars, Icon, Num, PageTitle, Panel, Seat, Segmented } from "@/components/aria/parts";
import { Button } from "@/components/ui/button";
import { dayStart, money, shortDate, time, weekday } from "@/lib/format";
import { useNow, useStore, type IconName } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/money")({
  head: () => ({
    meta: [
      { title: "Финансы — ARIA" },
      { name: "description", content: "Балансы счетов, расходы по дням и неделям, последние операции." },
      { property: "og:title", content: "Финансы — ARIA" },
      { property: "og:description", content: "Балансы счетов, расходы по дням и неделям, последние операции." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Money,
});

type Period = "week" | "month";

function Money() {
  const now = useNow();
  const create = useCreate();
  const { accounts, ops } = useStore();
  const [account, setAccount] = useState("all");
  const [period, setPeriod] = useState<Period>("week");
  const [picked, setPicked] = useState<string | undefined>();

  const all = accounts.reduce((s, a) => s + a.balance, 0);
  const mine = account === "all" ? ops : ops.filter((o) => o.accountId === account);
  const total = account === "all" ? all : (accounts.find((a) => a.id === account)?.balance ?? 0);
  const cards: { id: string; name: string; icon: IconName; balance: number }[] = [{ id: "all", name: "Все счета", icon: "grid", balance: all }, ...accounts];

  const today = dayStart(now);
  const count = period === "week" ? 7 : 4;
  const size = period === "week" ? 1 : 7;
  const spans = Array.from({ length: count }, (_, i) => {
    const from = new Date(today);
    from.setDate(from.getDate() - (count - i) * size + 1);
    const to = new Date(from);
    to.setDate(to.getDate() + size);
    const inside = mine.filter((o) => o.at >= from && o.at < to);
    return {
      key: `${period}${i}`,
      label: period === "week" ? weekday(from) : shortDate(from),
      value: inside.filter((o) => o.amount < 0).reduce((s, o) => s - o.amount, 0),
      income: inside.filter((o) => o.amount > 0).reduce((s, o) => s + o.amount, 0),
    };
  });
  const spent = spans.reduce((s, x) => s + x.value, 0);
  const earned = spans.reduce((s, x) => s + x.income, 0);
  const lit = spans.find((s) => s.key === picked) ?? spans[spans.length - 1];

  const byCategory = new Map<string, number>();
  for (const o of mine) if (o.amount < 0 && now.getTime() - o.at.getTime() < count * size * 86400000) byCategory.set(o.category, (byCategory.get(o.category) ?? 0) - o.amount);