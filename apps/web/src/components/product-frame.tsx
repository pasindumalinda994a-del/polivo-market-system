import type { ReactNode } from "react";

type ProductFrameProps = {
  title: string;
  children: ReactNode;
};

/** Decorative product chrome. Labels match the real app; no invented totals. */
export function ProductFrame({ title, children }: ProductFrameProps) {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-xl border border-border bg-bg-surface shadow-md"
    >
      <div className="flex items-center gap-2 border-b border-border bg-bg-navigation px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-white/40" />
        <span className="h-2 w-2 rounded-full bg-white/40" />
        <span className="h-2 w-2 rounded-full bg-white/40" />
        <p className="ml-2 truncate text-xs font-medium text-text-inverse">{title}</p>
      </div>
      {children}
    </div>
  );
}

export function BillingProductPreview() {
  return (
    <ProductFrame title="Polivo desktop · Buyer bill">
      <div className="grid gap-0 md:grid-cols-[7.5rem_minmax(0,1fr)]">
        <aside className="hidden border-r border-border bg-bg-base p-3 md:block">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Buyers
          </p>
          <div className="mt-2 space-y-1.5">
            <PreviewChip code="KA" />
            <PreviewChip code="NM" />
            <PreviewChip code="RS" active />
          </div>
        </aside>
        <div className="space-y-3 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">Buyer bill</p>
            <span className="rounded-sm bg-bg-selected px-2 py-0.5 font-mono text-xs text-foreground">
              D-·····
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <PreviewField label="Buyer short code" value="RS" />
            <PreviewField label="Farmer short code" value="GH" />
            <PreviewField label="Vegetable" value="Tomato" />
            <PreviewField label="Package" value="Crate" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <PreviewField label="Gross kg" value="—" />
            <PreviewField label="Price / kg" value="—" />
            <PreviewField label="Package qty" value="—" />
          </div>
          <div className="overflow-hidden rounded-md border border-border">
            <div className="grid grid-cols-4 bg-muted px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <span>Farmer</span>
              <span>Vegetable</span>
              <span className="text-right">Net kg</span>
              <span className="text-right">Amount</span>
            </div>
            <div className="grid grid-cols-4 px-3 py-2 text-xs text-foreground">
              <span className="font-mono">GH</span>
              <span>Tomato</span>
              <span className="text-right tabular-nums">—</span>
              <span className="text-right tabular-nums">—</span>
            </div>
          </div>
        </div>
      </div>
    </ProductFrame>
  );
}

export function ReportProductPreview() {
  return (
    <ProductFrame title="Polivo web · Stall reports">
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-foreground">Overview</p>
          <span className="rounded-sm bg-state-info-bg px-2 py-0.5 text-[11px] font-medium text-state-info">
            Sync freshness shown
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {["Gross sales", "Commission", "Net payments", "Date window"].map((label) => (
            <div key={label} className="rounded-md border border-border bg-bg-base px-3 py-2">
              <p className="text-[11px] text-muted-foreground">{label}</p>
              <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">—</p>
            </div>
          ))}
        </div>
        <div className="overflow-hidden rounded-md border border-border">
          <div className="grid grid-cols-3 bg-muted px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            <span>Date</span>
            <span>Label</span>
            <span>Status</span>
          </div>
          <div className="grid grid-cols-3 px-3 py-2 text-xs text-muted-foreground">
            <span>—</span>
            <span>Synchronized rows</span>
            <span>Read-only</span>
          </div>
        </div>
      </div>
    </ProductFrame>
  );
}

function PreviewChip({ code, active = false }: { code: string; active?: boolean }) {
  return (
    <div
      className={`rounded-md border px-2 py-1.5 font-mono text-xs ${
        active
          ? "border-primary bg-bg-selected text-foreground"
          : "border-border bg-bg-surface text-muted-foreground"
      }`}
    >
      {code}
    </div>
  );
}

function PreviewField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-bg-base px-2.5 py-2">
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}
