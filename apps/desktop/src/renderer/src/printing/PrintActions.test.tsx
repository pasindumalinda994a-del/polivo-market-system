import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PrintActions } from "./PrintActions";

const printerConfig = {
  printerSystemName: "Microsoft Print to PDF",
  displayLabel: "Microsoft Print to PDF",
  paperProfile: "thermal-80mm-test" as const,
  copyCount: 1 as const,
};

const attempt = {
  id: "attempt-1",
  classification: "reprint",
  outcome: "accepted_by_print_system",
  preparedAt: "2026-12-19T08:06:17.230Z",
  reprintReason: "no",
};

function installPrintApi(options?: { config?: typeof printerConfig | null }): {
  print: ReturnType<typeof vi.fn>;
} {
  const print = vi.fn(async () => ({
    ok: true as const,
    data: { outcome: "accepted_by_print_system" },
  }));
  (window as { polivoPrint?: unknown }).polivoPrint = {
    flushPendingOutcome: vi.fn(async () => ({ ok: true as const })),
    getConfig: vi.fn(async () => ({
      ok: true as const,
      data: options?.config === undefined ? printerConfig : options.config,
    })),
    listAttempts: vi.fn(async () => ({ ok: true as const, data: { attempts: [attempt] } })),
    preview: vi.fn(async () => ({ ok: true as const, data: {} })),
    print,
  };
  return { print };
}

afterEach(() => {
  cleanup();
  delete (window as { polivoPrint?: unknown }).polivoPrint;
});

describe("PrintActions", () => {
  it("shows printer diagnostics and attempt history by default", async () => {
    installPrintApi();
    render(<PrintActions documentKind="buyer_bill" documentId="bill-1" />);

    expect(await screen.findByText("Microsoft Print to PDF")).toBeInTheDocument();
    expect(
      screen.getByText("Paper profile: thermal-80mm-test · Explicit Print only (no auto-print)"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("2026-12-19T08:06:17.230Z: reprint → accepted_by_print_system (no)"),
    ).toBeInTheDocument();
  });

  it("hides printer diagnostics on compact billing tabs and keeps print actions", async () => {
    const user = userEvent.setup();
    const { print } = installPrintApi();
    render(<PrintActions documentKind="farmer_bill" documentId="bill-2" showDiagnostics={false} />);

    expect(await screen.findByRole("button", { name: "Print" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Preview" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reprint" })).toBeInTheDocument();
    expect(screen.queryByText("Microsoft Print to PDF")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Paper profile: thermal-80mm-test · Explicit Print only (no auto-print)"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("2026-12-19T08:06:17.230Z: reprint → accepted_by_print_system (no)"),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Print" }));
    await waitFor(() => {
      expect(print).toHaveBeenCalled();
    });
    expect(
      screen.queryByText(
        "Accepted by the Windows print system. This is not proof that paper physically printed.",
      ),
    ).not.toBeInTheDocument();
  });

  it("keeps the Windows accepted message when diagnostics are shown", async () => {
    const user = userEvent.setup();
    installPrintApi();
    render(<PrintActions documentKind="buyer_bill" documentId="bill-3" />);

    await screen.findByText("Microsoft Print to PDF");
    await user.click(screen.getByRole("button", { name: "Print" }));
    expect(
      await screen.findByText(
        "Accepted by the Windows print system. This is not proof that paper physically printed.",
      ),
    ).toBeInTheDocument();
  });

  it("shows a settings prompt on compact tabs when no printer is configured", async () => {
    installPrintApi({ config: null });
    render(<PrintActions documentKind="buyer_bill" documentId="bill-4" showDiagnostics={false} />);

    expect(
      await screen.findByText("Printer is not configured. Open Settings to choose a printer."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Printer:")).not.toBeInTheDocument();
  });
});
