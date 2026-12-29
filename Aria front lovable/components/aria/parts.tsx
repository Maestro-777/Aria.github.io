import {
  AlertTriangle, ArrowLeftRight, Banknote, Bell, Briefcase, CalendarDays, Car, Check as Tick, Coffee, CreditCard,
  Landmark, LayoutGrid, Leaf, Lock, Pill, ShoppingBag, ShoppingBasket, ShoppingCart, StickyNote, type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { IconName } from "@/lib/store";
import { cn } from "@/lib/utils";

const icons: Record<IconName, LucideIcon> = {
  bell: Bell, card: CreditCard, calendar: CalendarDays, note: StickyNote, alert: AlertTriangle, cash: Banknote,
  cart: ShoppingCart, car: Car, coffee: Coffee, bag: ShoppingBag, pills: Pill, basket: ShoppingBasket, leaf: Leaf,
  briefcase: Briefcase, bank: Landmark, lock: Lock, swap: ArrowLeftRight, grid: LayoutGrid,
};

export function Icon({ name, className }: { name: IconName; className?: string }) {
  const Glyph = icons[name];
  return <Glyph className={cn("size-[18px]", className)} strokeWidth={1.75} aria-hidden />;
}

/** The round seat a row's symbol sits in. */
export function Seat({ icon, tone }: { icon: IconName; tone?: "accent" | "alert" }) {
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground",
        tone === "accent" && "text-primary",
        tone === "alert" && "text-destructive",
      )}
    >
      <Icon name={icon} />
    </span>
  );
}

/** The status lamp: a lime dot with a ring that leaves it once a beat. */
export function Lamp({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-flex size-2 shrink-0", className)}>
      <span className="absolute inset-0 rounded-full bg-primary opacity-60 motion-safe:animate-ping" />
      <span className="relative size-2 rounded-full bg-primary" />
    </span>
  );
}

/** Aria's signal: a row of level meters that breathes while she is on line. */
export function Signal({ bars = 72, height = 80, active = true }: { bars?: number; height?: number; active?: boolean }) {
  return (
    <div
      role="img"
      aria-label={active ? "Сигнал Aria: на связи" : "Сигнал Aria: нет связи"}
      className="flex items-center gap-[3px]"
      style={{ height }}
    >
      {Array.from({ length: bars }, (_, i) => {
        const peak = 0.3 + 0.7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.61 + 0.4));