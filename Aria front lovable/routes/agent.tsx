import { createFileRoute } from "@tanstack/react-router";
import { Bell, BrainCircuit, CalendarDays, CreditCard, Database, Send, StickyNote, Zap, type LucideIcon } from "lucide-react";

import { Lamp, Num, Panel, Seat, Signal } from "@/components/aria/parts";
import { when } from "@/lib/format";
import { useNow, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/agent")({
  head: () => ({
    meta: [
      { title: "Агент — ARIA" },
      { name: "description", content: "Состояние Aria: подключения, инструменты и история действий." },
      { property: "og:title", content: "Агент — ARIA" },
      { property: "og:description", content: "Состояние Aria: подключения, инструменты и история действий." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Agent,
});

const links: { name: string; detail: string; icon: LucideIcon; value: string }[] = [
  { name: "Telegram", detail: "Канал общения", icon: Send, value: "на связи" },
  { name: "AI Tunnel", detail: "Шлюз к модели", icon: Zap, value: "182 мс" },
  { name: "Qwen", detail: "Языковая модель", icon: BrainCircuit, value: "готова" },
  { name: "База данных", detail: "Заметки, план, финансы", icon: Database, value: "24 мс" },
];

const tools: { name: string; icon: LucideIcon; calls: number }[] = [
  { name: "Напоминания", icon: Bell, calls: 4 },
  { name: "Финансы", icon: CreditCard, calls: 3 },
  { name: "Календарь", icon: CalendarDays, calls: 2 },
  { name: "Заметки", icon: StickyNote, calls: 1 },
];

function Agent() {
  const now = useNow();
  const { actions: history, pending } = useStore();
  const stats = [
    { label: "Действий за сутки", value: history.filter((a) => now.getTime() - a.at.getTime() < 86400000).length },
    { label: "Ждут решения", value: pending.length },
    { label: "Сбоев", value: history.filter((a) => a.failed).length },
  ];
  const most = Math.max(...tools.map((t) => t.calls));

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Panel className="p-6 md:p-8 lg:col-span-12">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="text-6xl font-bold tracking-[0.2em] md:text-8xl">ARIA</h1>
            <p className="mt-3 flex items-center gap-2.5 text-sm font-medium">
              <Lamp /> На связи 6 дней без перерыва
            </p>
          </div>
          <dl className="flex gap-8">
            {stats.map((s) => (
              <div key={s.label}>