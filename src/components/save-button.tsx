import { HeartIcon as HeartOutline } from "@heroicons/react/24/outline";
import { HeartIcon as HeartSolid } from "@heroicons/react/24/solid";
import { Button, IconButton } from "@figma-demos/pickup-design-system";

import { useHydrated, useStore } from "@/lib/store";

type Props = {
  itemId: string;
  /** `icon` is the floating overlay on cards; `full` is the labelled button. */
  variant?: "icon" | "full";
  /** Sizing for the `icon` variant; cards use the compact 32px form. */
  size?: "default" | "compact";
  className?: string;
};

export function SaveButton({
  itemId,
  variant = "icon",
  size = "compact",
  className,
}: Props) {
  const hydrated = useHydrated();
  const saved = useStore((s) => s.savedIds.includes(itemId));
  const toggleSaved = useStore((s) => s.toggleSaved);
  const isSaved = hydrated && saved;
  const Icon = isSaved ? HeartSolid : HeartOutline;

  function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    toggleSaved(itemId);
  }

  if (variant === "full") {
    return (
      <Button
        type="button"
        variant="overlay"
        onClick={onClick}
        aria-pressed={isSaved}
        className={className}
      >
        <Icon data-icon="inline-start" />
        {isSaved ? "Saved" : "Save"}
      </Button>
    );
  }

  return (
    <IconButton
      type="button"
      size={size}
      variant="overlay"
      icon={Icon}
      onClick={onClick}
      aria-label={isSaved ? "Remove from saved" : "Save item"}
      aria-pressed={isSaved}
      className={className}
    />
  );
}
