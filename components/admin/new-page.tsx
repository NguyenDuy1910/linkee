"use client";

import { Button, Modal } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createPageAction } from "@/app/actions/admin";
import { BoxField, SheetFooter, notify } from "@/components/ui";

const EMPTY = { name: "", username: "" };

/** Admin › Users header: New page → sheet (Name, Username) → the new page's editor. */
export function NewPage() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const openChange = (next: boolean) => {
    if (pending) return;
    setOpen(next);
    if (!next) {
      setValues(EMPTY);
      setErrors({});
    }
  };

  const set = (key: keyof typeof EMPTY, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => {
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const save = () =>
    startTransition(async () => {
      const r = await createPageAction(values);
      if (!r.ok) {
        if (r.fieldErrors) setErrors(r.fieldErrors);
        else notify({ title: "Couldn't create the page", description: r.error, tone: "danger" });
        return;
      }
      router.push(`/admin/users/${r.data.id}/page`);
    });

  return (
    <>
      <Button variant="primary" onPress={() => setOpen(true)}>
        New page
      </Button>
      <Modal.Backdrop className="lk-sheet-backdrop" isOpen={open} onOpenChange={openChange}>
        <Modal.Container size="sm">
          <Modal.Dialog className="lk-sheet" aria-labelledby="new-page-title">
            <form
              className="lk-sheet__form"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <Modal.Header>
                <Modal.Heading id="new-page-title">New page</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <div data-sheet-body>
                  <BoxField
                    name="new-page-name"
                    label="Name"
                    value={values.name}
                    onChange={(v) => set("name", v)}
                    autoComplete="off"
                    autoFocus
                    error={errors.name}
                  />
                  <BoxField
                    name="new-page-username"
                    label="Username"
                    prefix="linkee.bio/"
                    value={values.username}
                    onChange={(v) => set("username", v.toLowerCase().replace(/\s/g, ""))}
                    maxLength={30}
                    autoComplete="off"
                    error={errors.username}
                  />
                </div>
              </Modal.Body>
              <SheetFooter onCancel={() => openChange(false)} isPending={pending} />
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
