import { createContext, useContext, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { dayStart, money, when } from "@/lib/format";
import { actions, useStore, type Note } from "@/lib/store";
import { cn } from "@/lib/utils";

import { Segmented } from "./parts";

type Kind = "reminder" | "expense" | "note";
type Request = { kind: Kind; note?: Note };

const Create = createContext<(kind?: Kind, note?: Note) => void>(() => {});

/** Opens the one place things are made: `open()`, `open("expense")`, or `open("note", note)` to edit. */
export const useCreate = () => useContext(Create);

export function CreateProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  const open = useMemo(
    () => (kind: Kind = "reminder", note?: Note) => setRequest(note ? { kind, note } : { kind }),
    [],
  );
  return (
    <Create.Provider value={open}>
      {children}
      <Dialog open={request !== null} onOpenChange={(o) => (o ? undefined : setRequest(null))}>
        <DialogContent className="panel gap-4 sm:max-w-md">
          {request ? <Form key={request.note?.id ?? "new"} request={request} onDone={() => setRequest(null)} /> : null}
        </DialogContent>
      </Dialog>
    </Create.Provider>
  );
}

function slots(): { label: string; at: Date }[] {
  const now = new Date();
  const evening = dayStart(now);
  evening.setHours(19);
  const morning = dayStart(now);
  morning.setDate(morning.getDate() + 1);
  morning.setHours(9);
  const list = [{ label: "Через час", at: new Date(now.getTime() + 3600000) }];
  if (evening.getTime() - now.getTime() > 3600000) list.push({ label: "Вечером", at: evening });
  list.push({ label: "Завтра утром", at: morning });
  return list;
}

function Form({ request, onDone }: { request: Request; onDone: () => void }) {
  const { accounts } = useStore();
  const editing = request.note;
  const [kind, setKind] = useState<Kind>(request.kind);