"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { TriangleAlert, X } from "lucide-react";
import { Button } from "./button";

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  confirmTone = "destructive",
  disabled = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  confirmTone?: "destructive" | "default";
  disabled?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-[70] bg-slate-950/45 backdrop-blur-[2px] transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <AlertDialog.Viewport className="fixed inset-0 z-[71] flex items-center justify-center p-4">
          <AlertDialog.Popup className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl outline-none transition data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 sm:p-6">
            <div className="flex items-start gap-3">
              <span
                className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
                  confirmTone === "destructive"
                    ? "bg-red-100 text-red-700"
                    : "bg-blue-100 text-blue-700"
                }`}
              >
                <TriangleAlert className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <AlertDialog.Title className="text-lg font-bold text-slate-950">
                  {title}
                </AlertDialog.Title>
                <AlertDialog.Description className="mt-2 text-sm leading-6 text-slate-600">
                  {description}
                </AlertDialog.Description>
              </div>
              <AlertDialog.Close
                aria-label="Close confirmation"
                className="-mr-1 -mt-1 flex size-8 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" />
              </AlertDialog.Close>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <AlertDialog.Close className="inline-flex h-9 items-center justify-center rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-100">
                Cancel
              </AlertDialog.Close>
              <Button
                type="button"
                variant={confirmTone === "destructive" ? "destructive" : "default"}
                disabled={disabled}
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Viewport>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
