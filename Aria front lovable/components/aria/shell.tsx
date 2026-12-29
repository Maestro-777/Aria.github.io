import { Link } from "@tanstack/react-router";
import { Activity, CalendarDays, LayoutGrid, Plus, StickyNote, Wallet, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";

import { useCreate } from "./create";
import { Lamp } from "./parts";

const places: { to: "/" | "/money" | "/plan" | "/notes" | "/agent"; label: string; icon: LucideIcon }[] = [
  { to: "/", label: "Сегодня", icon: LayoutGrid },
  { to: "/money", label: "Финансы", icon: Wallet },
  { to: "/plan", label: "План", icon: CalendarDays },
  { to: "/notes", label: "Заметки", icon: StickyNote },
  { to: "/agent", label: "Агент", icon: Activity },
];

export function Shell({ children }: { children: ReactNode }) {
  const create = useCreate();
  const { pending } = useStore();
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-sidebar-border bg-sidebar p-4 md:flex">
        <Link to="/agent" className="mb-8 flex items-center gap-2.5 rounded-lg px-2 py-1 outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
          <span className="text-xl font-bold tracking-[0.3em]">ARIA</span>
          <Lamp />
        </Link>
        <nav className="grid gap-1">
          {places.map((p) => (
            <Link
              key={p.to}
              to={p.to}
              activeOptions={{ exact: true }}
              className="group flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground outline-hidden transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[status=active]:bg-sidebar-accent data-[status=active]:text-foreground"
            >
              <p.icon className="size-[18px] transition-colors group-data-[status=active]:text-primary" strokeWidth={1.75} aria-hidden />
              <span className="flex-1">{p.label}</span>
              {p.to === "/" && pending.length > 0 ? (
                <span className="flex size-5 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {pending.length}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="mt-auto grid gap-3">
          <Button onClick={() => create()} className="h-11 font-semibold transition-transform active:scale-[0.97]">
            <Plus aria-hidden /> Создать
          </Button>
          <p className="px-1 text-xs text-muted-foreground">Показаны примеры данных</p>