"use client";

import { useMemo, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Check, ChevronsUpDown } from "lucide-react";
import type { LabeledOption } from "@/lib/types";

interface DependentComboboxProps {
  id: string;
  label: string;
  value: string;
  options: Array<string | LabeledOption>;
  placeholder?: string;
  disabled?: boolean;
  allowCustom?: boolean;
  onChange: (value: string) => void;
  error?: string;
}

export function DependentCombobox({
  id,
  label,
  value,
  options,
  placeholder = "Select option...",
  disabled = false,
  allowCustom = true,
  onChange,
  error,
}: DependentComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const normalized = useMemo<LabeledOption[]>(
    () =>
      options.map((opt) =>
        typeof opt === "string" ? { value: opt, label: opt } : opt
      ),
    [options]
  );

  const selectedLabel = useMemo(() => {
    if (!value) return "";
    const hit = normalized.find((o) => o.value === value);
    return hit ? hit.label : value;
  }, [normalized, value]);

  const trimmed = search.trim();
  const hasExactMatch = normalized.some(
    (opt) =>
      opt.value.toLowerCase() === trimmed.toLowerCase() ||
      opt.label.toLowerCase() === trimmed.toLowerCase()
  );

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="sticker-label block">
        {label}
      </label>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-expanded={open}
            aria-invalid={Boolean(error)}
            className={`flex min-h-11 w-full items-center justify-between rounded-[2px] border bg-surface px-3 text-left text-base transition-colors sm:text-sm ${
              error ? "border-danger" : "border-hairline hover:border-frame"
            } ${disabled ? "cursor-not-allowed opacity-50" : "text-ink"}`}
          >
            <span
              className={
                selectedLabel ? "truncate font-medium text-ink" : "truncate text-ink-muted"
              }
            >
              {selectedLabel || placeholder}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
          </button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={12}
            className="z-50 w-[var(--radix-popover-trigger-width)] min-w-[230px] max-w-[calc(100vw-24px)] rounded-[2px] border-2 border-frame bg-surface shadow-lg"
          >
            <Command className="flex flex-col">
              <div className="border-b border-hairline px-3 py-1.5">
                <Command.Input
                  value={search}
                  onValueChange={setSearch}
                  placeholder={`Search ${label.toLowerCase()}...`}
                  className="h-9 w-full bg-transparent text-base text-ink placeholder:text-ink-muted focus:outline-none sm:text-sm"
                />
              </div>
              <Command.List className="max-h-60 overflow-y-auto p-1">
                <Command.Empty className="px-3 py-2.5 text-sm text-ink-muted">
                  No matching option found.
                </Command.Empty>

                {allowCustom && trimmed && !hasExactMatch && (
                  <Command.Item
                    value={`__custom__${trimmed}`}
                    onSelect={() => {
                      onChange(trimmed);
                      setSearch("");
                      setOpen(false);
                    }}
                    className="flex min-h-11 cursor-pointer items-center justify-between rounded-[2px] px-3 py-2 text-sm text-accent-text data-[selected=true]:bg-subtle"
                  >
                    <span>Use &ldquo;{trimmed}&rdquo;</span>
                  </Command.Item>
                )}

                {normalized.map((opt) => (
                  <Command.Item
                    key={opt.value}
                    value={`${opt.label} ${opt.value}`}
                    onSelect={() => {
                      onChange(opt.value);
                      setSearch("");
                      setOpen(false);
                    }}
                    className="flex min-h-10 cursor-pointer items-center justify-between rounded-[2px] px-3 py-2 text-sm text-ink data-[selected=true]:bg-subtle"
                  >
                    <span className="truncate">{opt.label}</span>
                    {value === opt.value && (
                      <Check className="h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
                    )}
                  </Command.Item>
                ))}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
