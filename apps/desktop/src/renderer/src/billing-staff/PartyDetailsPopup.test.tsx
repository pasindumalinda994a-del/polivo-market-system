import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PartyDetailsPopup } from "./PartyDetailsPopup";

const permanentBuyer = {
  id: "buyer-1",
  shortCode: "KA",
  displayName: "Kamal",
  contactNumber: "0771234567",
  locality: "Dambulla",
  isActive: true,
  revision: 1,
  registrationClassification: "permanent" as const,
  normalizedCode: "KA",
  createdAt: "2026-12-11T00:00:00.000Z",
  updatedAt: "2026-12-11T00:00:00.000Z",
};

const temporaryBuyer = {
  ...permanentBuyer,
  id: "buyer-temp-1",
  shortCode: "T1.",
  displayName: "T1.",
  contactNumber: null,
  locality: null,
  registrationClassification: "temporary" as const,
  normalizedCode: "T1",
};

afterEach(() => {
  cleanup();
  delete (window as unknown as Record<string, unknown>).polivoBuyers;
});

describe("PartyDetailsPopup", () => {
  it("lists both registered and temporary parties, switches type filter, and allows creating a temporary code", async () => {
    const user = userEvent.setup();
    const list = vi.fn(async () => ({
      ok: true as const,
      data: { items: [permanentBuyer, temporaryBuyer] },
    }));
    const createTemporary = vi.fn(async (input: { shortCode: string; displayName?: string }) => ({
      ok: true as const,
      data: {
        ...temporaryBuyer,
        id: "buyer-temp-2",
        shortCode: input.shortCode,
        displayName: input.displayName ?? input.shortCode,
      },
    }));

    (window as unknown as Record<string, unknown>).polivoBuyers = {
      list,
      create: vi.fn(),
      createTemporary,
      update: vi.fn(),
      changeStatus: vi.fn(),
    };

    render(
      <PartyDetailsPopup
        kind="buyer"
        hostAvailable
        signedIn
        canManage
        canViewAccounts
        staffKey="staff-1"
      />,
    );

    expect(await screen.findByText("Kamal")).toBeTruthy();
    expect(screen.getAllByText("T1.").length).toBeGreaterThan(0);
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ active: "active", classification: "all" }),
    );

    await user.click(screen.getByRole("button", { name: "Temporary" }));
    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(expect.objectContaining({ classification: "temporary" })),
    );

    await user.click(screen.getByRole("button", { name: "Temporary (walk-in)" }));
    await user.type(screen.getByLabelText("Short code"), "W2");
    await user.click(screen.getByRole("button", { name: "Create temporary buyer" }));

    await waitFor(() =>
      expect(createTemporary).toHaveBeenCalledWith(
        { shortCode: "W2.", displayName: undefined },
        expect.any(String),
      ),
    );
    expect(await screen.findByText(/Temporary buyer W2\. is ready for billing\./)).toBeTruthy();
  });
});
