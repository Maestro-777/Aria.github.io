import { useEffect, useState, useSyncExternalStore } from "react";

import { dayStart } from "./format";

export type IconName =
  | "bell" | "card" | "calendar" | "note" | "alert" | "cash" | "cart" | "car" | "coffee" | "bag" | "pills"
  | "basket" | "leaf" | "briefcase" | "bank" | "lock" | "swap" | "grid";

export type Reminder = { id: string; title: string; at: Date; done: boolean };
export type CalEvent = { id: string; title: string; start: Date; end: Date; place?: string };
export type Note = { id: string; title: string; body: string; updated: Date; archived: boolean };
export type Account = { id: string; name: string; icon: IconName; balance: number };
export type Op = { id: string; title: string; category: string; icon: IconName; amount: number; accountId: string; at: Date };
export type AgentAction = { id: string; text: string; icon: IconName; at: Date; failed?: boolean };
export type Pending = { id: string; title: string; detail: string; amount: number; from: string; to: string };

export type State = {
  reminders: Reminder[];
  events: CalEvent[];
  notes: Note[];
  accounts: Account[];
  ops: Op[];
  actions: AgentAction[];
  pending: Pending[];
};

let counter = 0;
const uid = () => `x${Date.now().toString(36)}${counter++}`;

// The sample data is built on first use, in the browser: it is dated from the moment the page opens.
function seed(): State {
  const now = new Date();
  const inMin = (m: number) => new Date(now.getTime() + m * 60000);
  const on = (dayOffset: number, h: number, m = 0) => {
    const d = dayStart(now);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(h, m);
    return d;
  };

  // A believable month of spending: seeded, so it is the same at every visit.
  let s = 42;
  const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const kinds: [string, string, IconName, number, number, string][] = [
    ["Пятёрочка", "Продукты", "cart", 420, 2600, "main"],
    ["Яндекс Такси", "Транспорт", "car", 190, 720, "main"],
    ["Кофемания", "Кафе", "coffee", 280, 940, "main"],
    ["Ozon", "Покупки", "bag", 600, 5400, "sber"],
    ["Аптека", "Здоровье", "pills", 230, 1500, "main"],
    ["Самокат", "Продукты", "basket", 350, 1800, "main"],
    ["Рынок", "Продукты", "leaf", 300, 1400, "cash"],
  ];
  const ops: Op[] = [];
  for (let day = 0; day < 28; day++) {
    if (rnd() < 0.14) continue;
    const count = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < count; i++) {
      const kind = kinds[Math.floor(rnd() * kinds.length)];
      if (!kind) continue;
      const [title, category, icon, min, max, accountId] = kind;
      const at = on(-day, 9 + Math.floor(rnd() * 12), Math.floor(rnd() * 60));
      if (at > now) continue;
      ops.push({ id: uid(), title, category, icon, amount: -Math.round((min + rnd() * (max - min)) / 10) * 10, accountId, at });
    }
  }
  ops.push({ id: uid(), title: "Зарплата", category: "Доход", icon: "cash", amount: 145000, accountId: "main", at: on(-3, 10, 2) });