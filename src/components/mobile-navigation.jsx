import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "./ui/button";
import {
  Activity, Bell, CalendarDays, ChartLine, CircleDollarSign,
  FileText, FolderKanban, LayoutDashboard, MoreHorizontal, ShieldCheck,
  TrendingDown, TrendingUp, Wallet
} from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger
} from "./ui/dialog";

const groups = [
  { title: "Рабочее пространство", items: [
    ["overview", "Обзор", LayoutDashboard], ["notes", "Заметки", FileText],
    ["reminders", "Напоминания", Bell], ["calendar", "Календарь", CalendarDays]
  ]},
  { title: "Финансы", items: [
    ["income", "Доходы", TrendingUp], ["expenses", "Расходы", TrendingDown],
    ["accounts", "Счета", Wallet], ["categories", "Категории", FolderKanban],
    ["budgets", "Бюджеты", ChartLine], ["analytics", "Аналитика", CircleDollarSign]
  ]},
  { title: "Система", items: [
    ["activity", "Активность", Activity], ["approvals", "Подтверждения", ShieldCheck],
    ["system", "Состояние системы", Activity]
  ]}
];
const mainItems = [
  ["overview", "Главная", LayoutDashboard],
  ["notes", "Заметки", FileText],
  ["calendar", "Календарь", CalendarDays],
  ["income", "Финансы", Wallet]
];
const financePages = new Set(["income", "expenses", "accounts", "categories", "budgets", "analytics"]);

function sendNavigation(page) {
  document.dispatchEvent(new CustomEvent("aria:navigate", { detail: { page } }));
}

function NavigationButton({ page, label, Icon, active, onSelect, compact = false }) {
  if (compact) {
    return (
      <button type="button" className={`aria-mobile-nav-item ${active ? "is-active" : ""}`}
        aria-current={active ? "page" : undefined} onClick={() => onSelect(page)}>
        <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
        <span>{label}</span>
      </button>
    );
  }
  return (
    <Button variant="ghost" size="nav" className={`aria-mobile-sheet-item ${active ? "is-active" : ""}`}
      aria-current={active ? "page" : undefined} onClick={() => onSelect(page)}>
      <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
      <span>{label}</span>
    </Button>
  );
}
export function MobileNavigation() {
  const [page, setPage] = useState("overview");
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const isFinance = financePages.has(page);
  const selected = useMemo(() => groups.flatMap(group => group.items).find(item => item[0] === page)?.[1] || "Раздел", [page]);

  useEffect(() => {
    const update = event => setPage(event.detail?.page || "overview");
    const access = event => setVisible(event.detail?.authenticated === true);
    document.addEventListener("aria:pagechange", update);
    document.addEventListener("aria:dashboard-access", access);
    return () => {
      document.removeEventListener("aria:pagechange", update);
      document.removeEventListener("aria:dashboard-access", access);
    };
  }, []);

  const selectPage = next => {
    setOpen(false);
    sendNavigation(next);
    setPage(next);
  };

  if (!visible) return null;

  return createPortal(
    <div className="aria-mobile-navigation">
      <nav className="aria-mobile-nav-bar" aria-label="Мобильная навигация">
        {mainItems.map(([id, label, Icon]) => (
          <NavigationButton key={id} page={id} label={label} Icon={Icon}
            active={id === page || (id === "income" && isFinance)} onSelect={selectPage} compact />
        ))}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <button type="button" className={`aria-mobile-nav-item ${open || (!mainItems.some(x => x[0] === page) && !isFinance) ? "is-active" : ""}`} aria-label="Открыть остальные разделы" aria-expanded={open}>
              <MoreHorizontal size={20} strokeWidth={1.8} aria-hidden="true" />
              <span>Ещё</span>
            </button>
          </DialogTrigger>
          <DialogContent className="aria-mobile-sheet flex flex-col gap-4" aria-describedby="mobile-menu-description">
            <div className="aria-sheet-grabber" aria-hidden="true" />
            <div className="aria-sheet-heading flex items-start justify-between gap-3 min-w-0">
              <div>
                <DialogTitle>Разделы ARIA</DialogTitle>
                <DialogDescription id="mobile-menu-description">Быстрый переход по панели управления</DialogDescription>
              </div>
              <span className="aria-sheet-current">{selected}</span>
            </div>
            <div className="aria-sheet-groups grid gap-4">
              {groups.map(group => (
                <section className="aria-sheet-group" key={group.title}>
                  <h3>{group.title}</h3>
                  <div className="aria-sheet-grid grid grid-cols-2 gap-2">
                    {group.items.map(([id, label, Icon]) => (
                      <NavigationButton key={id} page={id} label={label} Icon={Icon}
                        active={id === page} onSelect={selectPage} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </nav>
    </div>,
    document.body
  );
}
