import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, ChevronRight } from "lucide-react";
import { toast } from "sonner";

import { Bars, Check, Lamp, Num, PageTitle, Panel, Seat, Signal } from "@/components/aria/parts";
import { Button } from "@/components/ui/button";
import { dayStart, longDate, money, sameDay, weekday, when } from "@/lib/format";
import { actions, useNow, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Сегодня — ARIA" },
      { name: "description", content: "Состояние Aria, ближайшие дела и деньги на сегодня." },
      { property: "og:title", content: "Сегодня — ARIA" },
      { property: "og:description", content: "Состояние Aria, ближайшие дела и деньги на сегодня." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Today,
});

function Today() {
  const now = useNow();
  const store = useStore();

  const next = [
    ...store.events.filter((e) => e.end > now).map((e) => ({ id: e.id, at: e.start, title: e.title, detail: e.place, reminder: false, done: false })),
    ...store.reminders.filter((r) => !r.done || sameDay(r.at, now)).map((r) => ({ id: r.id, at: r.at, title: r.title, detail: undefined, reminder: true, done: r.done })),
  ]
    .filter((x) => x.done || x.at.getTime() > now.getTime() - 3600000)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, 6);
  const firstOpen = next.find((x) => !x.done)?.id;

  const total = store.accounts.reduce((s, a) => s + a.balance, 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = dayStart(now);
    day.setDate(day.getDate() - 6 + i);
    return { key: String(i), label: weekday(day), value: store.ops.filter((o) => o.amount < 0 && sameDay(o.at, day)).reduce((s, o) => s - o.amount, 0) };
  });
  const spentToday = week[6]?.value ?? 0;
  const spentWeek = week.reduce((s, d) => s + d.value, 0);
  const last = store.actions[0];
  const pending = store.pending[0];
  const stats = [
    { label: "Действий за сутки", value: store.actions.filter((a) => now.getTime() - a.at.getTime() < 86400000).length },
    { label: "Ждут решения", value: store.pending.length },
    { label: "Сбоев", value: store.actions.filter((a) => a.failed).length },
  ];

  return (
    <>
      <PageTitle title="Сегодня" detail={longDate(now)} />

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-8">
          <div className="mb-5 flex items-center gap-2.5">
            <Lamp />
            <span className="text-sm font-medium">Aria на связи</span>
            {last ? <span className="text-sm text-muted-foreground">· {when(last.at, now)}</span> : null}