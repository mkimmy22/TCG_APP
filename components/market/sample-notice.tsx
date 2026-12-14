import Link from "next/link";
import { formatDate } from "@/lib/format";
import { SAMPLE_AS_OF } from "@/lib/data/seed/meta";
import { InfoIcon } from "@/components/ui/icons";

/** Persistent, non-dismissable disclosure shown wherever sample prices appear. */
export function SampleDataNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div role="note" className="flex items-start gap-2.5 rounded-lg bg-warn-bg px-3 py-2.5 text-sm text-warn-fg">
      <InfoIcon size={18} className="mt-px shrink-0" />
      <p>
        <strong className="font-semibold">Illustrative sample data.</strong>{" "}
        {compact ? (
          <>Prices are not real market data.</>
        ) : (
          <>
            Prices, listings and sales shown are generated for development (as of {formatDate(SAMPLE_AS_OF)}) and are
            not real market data. Card details are illustrative.
          </>
        )}{" "}
        <Link href="/profile#data-sources" className="underline underline-offset-2">
          About data
        </Link>
      </p>
    </div>
  );
}
