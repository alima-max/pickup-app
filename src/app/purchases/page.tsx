import Link from "@/lib/navigation";
import { ShoppingBagIcon } from "@heroicons/react/24/outline";
import {
  Button,
  EmptyState,
  PageContainer,
  Skeleton,
  SummaryCard,
  SummaryCardBody,
  SummaryCardImage,
} from "@figma-demos/pickup-design-system";

import { PageHeader } from "@/components/page-header";
import { useClock } from "@/lib/clock";
import { progressFor, stageAt } from "@/lib/delivery";
import { formatPrice } from "@/lib/geo";
import { findItem, useHydrated, useStore } from "@/lib/store";
import type { Order } from "@/lib/types";

export default function PurchasesPage() {
  const hydrated = useHydrated();
  const orders = useStore((s) => s.orders);

  return (
    <PageContainer width="narrow" className="pb-10">
      <PageHeader title="Purchases" fallbackHref="/you" />
      {!hydrated ? (
        <div className="flex flex-col gap-4 p-4 md:px-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBagIcon}
          title="No purchases yet"
          description="Your orders and delivery status will appear here."
          action={
            <Button asChild>
              <Link href="/">Browse items</Link>
            </Button>
          }
        />
      ) : (
        <ul className="flex flex-col gap-4 p-4 md:px-6">
          {orders.map((order) => (
            <PurchaseRow key={order.id} order={order} />
          ))}
        </ul>
      )}
    </PageContainer>
  );
}

function PurchaseRow({ order }: { order: Order }) {
  const listings = useStore((s) => s.listings);
  const now = useClock();
  const item = findItem(order.itemId, listings);
  if (!item) return null;

  const stage =
    order.fulfillment === "pickup"
      ? "Pickup arranged"
      : stageAt(progressFor(order, now)).label;

  return (
    <li>
      <SummaryCard>
        <SummaryCardImage
          src={item.images[0]}
          alt={item.title}
          backgroundColor={item.backgroundColor}
        />
        <SummaryCardBody className="flex flex-col">
          <p className="truncate">{item.title}</p>
          <p className="text-muted-foreground">
            {order.id} · {formatPrice(order.total)} total
          </p>
          <p className="text-foreground">{stage}</p>
          <div className="mt-1">
            <Button asChild variant="outline" size="compact">
              <Link href={`/delivery/${order.id}`}>
                {order.fulfillment === "delivery"
                  ? "Track delivery"
                  : "View order"}
              </Link>
            </Button>
          </div>
        </SummaryCardBody>
      </SummaryCard>
    </li>
  );
}
