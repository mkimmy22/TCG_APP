import type { Metadata } from "next";
import { market } from "@/lib/data";
import { SAMPLE_FX_AS_OF, SAMPLE_FX_RATES } from "@/lib/currency/fx";
import { Settings } from "@/components/profile/settings";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { panelClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Profile & settings" };

export default async function ProfilePage() {
  const sources = await market.listSources();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Profile & settings" description="Guest mode · accounts, selling and notifications are coming soon." />
      <Settings />

      <section id="data-sources" className={`${panelClass} flex flex-col gap-3 p-4 sm:p-5`} aria-labelledby="sources-heading">
        <h2 id="sources-heading" className="font-semibold">
          Data sources & how prices work
        </h2>
        <ul className="flex flex-col gap-2 text-sm">
          {sources.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{s.name}</span>
              <Badge>{s.region === "MY" ? "Malaysia" : "International"}</Badge>
              {s.isSample && <Badge tone="warn">Sample</Badge>}
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2 text-sm text-fg-2">
          <p>
            <strong>Asking price</strong> is what a seller requests. <strong>Sold price</strong> is a completed
            transaction. <strong>Estimated market price</strong> is calculated: the median of recent Malaysian sales when
            there are enough, otherwise the median Malaysian asking price, otherwise an international reference converted to
            RM — always labelled with which one it is.
          </p>
          <p>
            International prices converted to RM are never presented as Malaysian market prices. Every price shows when it
            was collected, and outdated data is marked.
          </p>
          <p>
            All prices currently shown are <strong>illustrative sample data</strong> while real, permitted data feeds are
            connected. Card details in the sample catalog are illustrative too.
          </p>
          <p className="text-xs text-muted">
            Reference FX rates (sample, not live, {SAMPLE_FX_AS_OF}):{" "}
            {Object.entries(SAMPLE_FX_RATES)
              .filter(([c]) => c !== "MYR")
              .map(([c, r]) => `1 ${c} = RM${r}`)
              .join(" · ")}
          </p>
        </div>
      </section>
    </div>
  );
}
