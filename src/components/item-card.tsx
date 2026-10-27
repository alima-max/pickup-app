import Link from "@/lib/navigation";
import { TruckIcon } from "@heroicons/react/24/outline";
import { Badge } from "@figma-demos/pickup-design-system";

import { ConditionBadge } from "@/components/condition-badge";
import { ItemImage } from "@/components/item-image";
import { SaveButton } from "@/components/save-button";
import { HOME, distanceKm, formatDistance, formatPrice } from "@/lib/geo";
import type { Item } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ItemCard({
  item,
  className,
  showSave = true,
}: {
  item: Item;
  className?: string;
  showSave?: boolean;
}) {
  const kilometres = distanceKm(item.location, HOME);

  return (
    <Link
      href={`/item/${item.id}`}
      className={cn(
        "group relative flex flex-col gap-4 border-r border-b p-4 transition-colors hover:bg-card-hover",
        className,
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <p className="line-clamp-1 font-medium">{item.title}</p>
          <p className="flex items-center gap-2 type-label-small text-muted-foreground">
            <span>{formatPrice(item.price)}</span>
            <span aria-hidden className="text-muted-foreground">
              ·
            </span>
            <span>{formatDistance(kilometres)}</span>
            {item.deliveryAvailable && (
              <TruckIcon
                className="size-4 shrink-0 text-muted-foreground"
                aria-label="Delivery available"
              />
            )}
          </p>
        </div>

        <ConditionBadge condition={item.condition} />
      </div>

      <div className="relative aspect-square">
        <ItemImage
          src={item.images[0]}
          alt={item.title}
          fill
          sizes="(max-width: 768px) 50vw, 25vw"
          className="object-contain p-3 transition-transform duration-300 group-hover:scale-[1.02]"
        />
        {item.status === "sold" && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70">
            <Badge>Sold</Badge>
          </div>
        )}
        {showSave && (
          <SaveButton
            itemId={item.id}
            className="absolute right-0 bottom-0"
          />
        )}
      </div>
    </Link>
  );
}
