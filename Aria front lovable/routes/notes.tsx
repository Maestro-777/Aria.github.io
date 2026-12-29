import { createFileRoute } from "@tanstack/react-router";
import { Archive, ArchiveRestore, Plus, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useCreate } from "@/components/aria/create";
import { PageTitle, Segmented } from "@/components/aria/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { when } from "@/lib/format";
import { actions, useNow, useStore, type Note } from "@/lib/store";

export const Route = createFileRoute("/notes")({
  head: () => ({
    meta: [
      { title: "Заметки — ARIA" },
      { name: "description", content: "Заметки, которые сохранила Aria: поиск, правка и архив." },
      { property: "og:title", content: "Заметки — ARIA" },
      { property: "og:description", content: "Заметки, которые сохранила Aria: поиск, правка и архив." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Notes,
});

type Box = "active" | "archive";

function Notes() {
  const now = useNow();
  const create = useCreate();
  const { notes } = useStore();
  const [box, setBox] = useState<Box>("active");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const shown = notes
    .filter((n) => n.archived === (box === "archive"))
    .filter((n) => !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q));

  const move = (note: Note) => {
    const to = !note.archived;
    actions.archiveNote(note.id, to);
    toast(to ? "Заметка в архиве" : "Заметка возвращена", {
      action: { label: "Отменить", onClick: () => actions.archiveNote(note.id, !to) },
    });
  };

  return (
    <>
      <PageTitle title="Заметки">
        <Button variant="secondary" className="h-10 font-semibold" onClick={() => create("note")}>
          <Plus aria-hidden /> Заметка
        </Button>
      </PageTitle>

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Поиск по заметкам" placeholder="Поиск" className="h-10 rounded-xl border-transparent bg-secondary pl-10" />
        </div>
        <Segmented
          className="w-64"
          options={[
            { label: "Активные", value: "active" },
            { label: "Архив", value: "archive" },
          ]}