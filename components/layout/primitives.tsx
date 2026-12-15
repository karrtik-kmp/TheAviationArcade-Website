import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

// Layout only (see AGENTS.md "Layout boundary"): these own display, grid, gap and breakpoints.
// Colours, type, borders and control styling stay in the semantic CSS classes (.field, .btn, …).

type Box = { className?: string; children?: ReactNode };

/** Two-column form grid that stacks below 768px. */
export function FormGrid({ className, ...rest }: ComponentPropsWithoutRef<"div">) {
  return <div className={cn("grid grid-cols-1 gap-5 md:grid-cols-2", className)} {...rest} />;
}

/** Label, control, hint and error stacked. `as="label"` for forms that wrap the control in its label. */
export function Field({
  as: Tag = "div",
  full,
  className,
  children,
}: Box & { as?: "div" | "label"; full?: boolean }) {
  return <Tag className={cn("field flex flex-col gap-2", full && "col-span-full", className)}>{children}</Tag>;
}

/** Row of buttons or links that wraps on narrow screens. */
export function Actions({ className, ...rest }: ComponentPropsWithoutRef<"div">) {
  return <div className={cn("actions flex flex-wrap items-center gap-3", className)} {...rest} />;
}
