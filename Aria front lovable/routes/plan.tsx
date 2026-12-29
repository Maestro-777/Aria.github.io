import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";

import { useCreate } from "@/components/aria/create";
import { Check, PageTitle, Panel } from "@/components/aria/parts";
import { Button } from "@/components/ui/button";
import { dayStart, longDate, sameDay, time, weekday, when } from "@/lib/format";
import { actions, useNow, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/plan")({
  head: () => ({
    meta: [
      { title: "План — ARIA" },
      { name: "description", content: "События недели и напоминания, которые ведёт Aria." },
      { property: "og:title", content: "План — ARIA" },
      { property: "og:description", content: "События недели и напоминания, которые ведёт Aria." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Plan,
});

function Plan() {
  const now = useNow();
  const create = useCreate();
  const { events, reminders } = useStore();
  const [offset, setOffset] = useState(0);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = dayStart(now);
    d.setDate(d.getDate() + i);
    return d;
  });
  const day = days[offset] ?? now;
  const dayEvents = events.filter((e) => sameDay(e.start, day)).sort((a, b) => a.start.getTime() - b.start.getTime());
  const list = [...reminders].sort((a, b) => a.at.getTime() - b.at.getTime());
  const open = list.filter((r) => !r.done).length;

  return (
    <>
      <PageTitle title="План" detail={longDate(day)}>
        <Button variant="secondary" className="h-10 font-semibold" onClick={() => create("reminder")}>
          <Plus aria-hidden /> Напоминание
        </Button>
      </PageTitle>

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <div role="tablist" aria-label="День" className="grid grid-cols-7 gap-2">
            {days.map((d, i) => {
              const on = i === offset;
              const count = events.filter((e) => sameDay(e.start, d)).length + reminders.filter((r) => !r.done && sameDay(r.at, d)).length;
              return (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-label={longDate(d)}
                  onClick={() => setOffset(i)}
                  className={cn(
                    "flex cursor-pointer flex-col items-center gap-1 rounded-2xl py-3 outline-hidden transition-all focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
                    on ? "bg-primary text-primary-foreground glow" : "bg-secondary hover:bg-accent",