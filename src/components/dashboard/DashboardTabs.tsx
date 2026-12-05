import { useRef, type ComponentProps } from "react";
import { Tabs, TabsList } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/**
 * Tabs for the dashboards (specialist, My Space, client, organisation).
 *
 * - The tab bar is one row that scrolls sideways and stays pinned under the
 *   site header, so it never wraps into a block of a different height and is
 *   always in reach.
 * - Changing tab moves the page only when the reader had scrolled into the
 *   panel, and jumps straight to its top instead of animating towards a
 *   target that moves while the new panel loads.
 * - Panels keep a minimum height, so switching to a short tab does not
 *   collapse the page under the reader.
 */
export function DashboardTabs({
  className,
  onValueChange,
  ...props
}: ComponentProps<typeof Tabs>) {
  const anchor = useRef<HTMLDivElement>(null);

  const handleChange = (value: string) => {
    onValueChange?.(value);
    requestAnimationFrame(() => {
      const top = anchor.current;
      if (!top) return;
      if (top.getBoundingClientRect().top < 0)
        top.scrollIntoView({ block: "start" });
      const list =
        top.parentElement?.querySelector<HTMLElement>('[role="tablist"]');
      const active = list?.querySelector<HTMLElement>(
        '[role="tab"][data-state="active"]',
      );
      if (!list || !active) return;
      const l = list.getBoundingClientRect();
      const a = active.getBoundingClientRect();
      if (a.left < l.left) list.scrollLeft -= l.left - a.left + 16;
      else if (a.right > l.right) list.scrollLeft += a.right - l.right + 16;
    });
  };

  return (
    <div className="min-w-0">
      <div ref={anchor} className="scroll-mt-16 lg:scroll-mt-20" />
      <Tabs
        className={cn("space-y-6 [&>[role=tabpanel]]:min-h-[60vh]", className)}
        onValueChange={handleChange}
        {...props}
      />
    </div>
  );
}

export function DashboardTabsList({
  className,
  ...props
}: ComponentProps<typeof TabsList>) {
  return (
    <TabsList
      className={cn(
        "sticky top-16 z-30 flex h-auto w-full flex-nowrap justify-start gap-1 overflow-x-auto overscroll-x-contain shadow-sm [scrollbar-width:thin] lg:top-20",
        className,
      )}
      {...props}
    />
  );
}
