"use client";

import Link from "next/link";
import { useState } from "react";
import type { ConditionCode } from "@/types/catalog";
import type { CardRef } from "@/lib/user-data/mutations";
import { Dialog } from "@/components/ui/dialog";
import { BellIcon, CheckIcon, CollectionIcon, ListIcon, TagIcon } from "@/components/ui/icons";
import { buttonClass } from "@/components/ui/styles";
import { AddToCollectionForm } from "@/components/collection/add-to-collection-form";
import { AddToListForm } from "@/components/lists/add-to-list-form";
import { PriceAlertForm } from "@/components/lists/price-alert-form";

type Panel = "collection" | "list" | "alert" | "sell" | null;

export interface CardActionsProps {
  cardRef: CardRef;
  variantLabel: string;
  condition: ConditionCode;
  estimateMyr: number | null;
}

export function CardActions(props: CardActionsProps) {
  const [panel, setPanel] = useState<Panel>(null);
  const [done, setDone] = useState<{ message: string; href: string; linkLabel: string } | null>(null);
  const close = () => setPanel(null);
  const finish = (message: string, href: string, linkLabel: string) => {
    setPanel(null);
    setDone({ message, href, linkLabel });
  };

  const subtitle = (
    <>
      {props.cardRef.cardName} · {props.variantLabel}
    </>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setPanel("collection")} className={buttonClass("primary")}>
          <CollectionIcon size={18} /> Add to collection
        </button>
        <button type="button" onClick={() => setPanel("list")} className={buttonClass("secondary")}>
          <ListIcon size={18} /> Want to buy
        </button>
        <button type="button" onClick={() => setPanel("sell")} className={buttonClass("secondary")}>
          <TagIcon size={18} /> Sell this card
        </button>
        <button type="button" onClick={() => setPanel("alert")} className={buttonClass("secondary")}>
          <BellIcon size={18} /> Price alert
        </button>
      </div>

      {done && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-gain/40 px-3 py-2 text-sm">
          <CheckIcon size={18} className="shrink-0 text-gain" />
          <span className="flex-1">{done.message}</span>
          <Link href={done.href} className="font-medium text-accent underline-offset-2 hover:underline">
            {done.linkLabel}
          </Link>
        </p>
      )}

      <Dialog open={panel === "collection"} onClose={close} title="Add to collection" description={subtitle}>
        <AddToCollectionForm
          cardRef={props.cardRef}
          defaultCondition={props.condition}
          onDone={(qty) => finish(`Added ${qty}× to your collection.`, "/collection", "View collection")}
          onCancel={close}
        />
      </Dialog>

      <Dialog open={panel === "list"} onClose={close} title="Add to purchase list" description={subtitle}>
        <AddToListForm
          cardRef={props.cardRef}
          defaultCondition={props.condition}
          estimateMyr={props.estimateMyr}
          onDone={(listName) => finish(`Added to “${listName}”.`, "/lists", "View lists")}
          onCancel={close}
        />
      </Dialog>

      <Dialog open={panel === "alert"} onClose={close} title="Set a price alert" description={subtitle}>
        <PriceAlertForm
          cardRef={props.cardRef}
          condition={props.condition}
          estimateMyr={props.estimateMyr}
          onDone={() => finish("Price alert saved.", "/profile#alerts", "Manage alerts")}
          onCancel={close}
        />
      </Dialog>

      <Dialog open={panel === "sell"} onClose={close} title="Sell this card" description={subtitle}>
        <div className="flex flex-col gap-4 text-sm text-fg-2">
          <p>
            Selling lists and marketplace listings are part of an upcoming release. Listings will be created from cards
            in your collection, so you won&apos;t need to re-enter details.
          </p>
          <p>
            For now, add the card to your collection and tick <strong>Available for sale</strong> — it will be ready to
            list when selling launches.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={close} className={buttonClass("ghost")}>
              Close
            </button>
            <button type="button" onClick={() => setPanel("collection")} className={buttonClass("primary")}>
              Add to collection
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
