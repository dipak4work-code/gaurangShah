import { cn } from "@/lib/utils";

const STYLE = {
  new: "bg-saffron/25 text-foreground",
  contacted: "bg-secondary text-brand",
  closed: "bg-muted text-muted-foreground",
} as const;

export function EnquiryStatusBadge({
  status,
  label,
}: {
  status: keyof typeof STYLE;
  label: string;
}) {
  return (
    <span
      className={cn(
        "h-fit shrink-0 rounded-full px-2.5 py-0.5 text-sm font-semibold",
        STYLE[status],
      )}
    >
      {label}
    </span>
  );
}
