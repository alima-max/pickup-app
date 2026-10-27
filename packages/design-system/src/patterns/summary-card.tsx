import { Card } from "../components/card";
import { cn } from "../lib/utils";

export function SummaryCard({
  className,
  ...props
}: React.ComponentProps<typeof Card>) {
  return (
    <Card className={cn("flex-row gap-4 p-4", className)} {...props} />
  );
}

export function SummaryCardImage({
  src,
  alt,
  size = "default",
  backgroundColor,
}: {
  src: string;
  alt: string;
  size?: "default" | "compact";
  backgroundColor?: string;
}) {
  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-lg bg-muted",
        size === "default" ? "size-20" : "size-16",
      )}
      style={backgroundColor ? { backgroundColor } : undefined}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        className="absolute inset-0 size-full object-contain p-2"
      />
    </div>
  );
}

export function SummaryCardBody({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("flex min-w-0 flex-1 flex-col gap-1", className)}
      {...props}
    />
  );
}
