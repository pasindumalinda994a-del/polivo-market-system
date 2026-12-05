import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PartyLayerContext, type PartyExtraLayer } from "./party-layer-context";
import { PartyIdentitySelector } from "./PartyIdentitySelector";

afterEach(() => {
  cleanup();
});

const buyer = {
  id: "buyer-1",
  shortCode: "KA",
  displayName: "Kamal",
  contactNumber: null,
  locality: null,
  isActive: true,
  revision: 1,
  registrationClassification: "permanent" as const,
  normalizedCode: "KA",
  createdAt: "2026-12-02T00:00:00.000Z",
  updatedAt: "2026-12-02T00:00:00.000Z",
};

function renderSelector(client: {
  suggest: ReturnType<typeof vi.fn>;
  resolve: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  createTemporary: ReturnType<typeof vi.fn>;
}) {
  let escape: ((layer: PartyExtraLayer) => void) | null = null;
  const onCommit = vi.fn();
  render(
    <PartyLayerContext.Provider
      value={{
        setLayer: () => undefined,
        registerEscape: (handler) => {
          escape = handler;
        },
      }}
    >
      <PartyIdentitySelector kind="buyer" disabled={false} onCommit={onCommit} client={client} />
    </PartyLayerContext.Provider>,
  );
  return {
    onCommit,
    escape: () => escape,
  };
}

describe("PartyIdentitySelector", () => {
  it("lists suggestions after two characters and commits the highlighted row on Enter", async () => {
    const user = userEvent.setup();
    const suggest = vi.fn(async () => ({ ok: true as const, data: { items: [buyer] } }));
    const view = renderSelector({
      suggest,
      resolve: vi.fn(),
      create: vi.fn(),
      createTemporary: vi.fn(),
    });
    await user.type(screen.getByLabelText("Buyer short code"), "KA");
    expect(await screen.findByRole("option", { name: /KA — Kamal/ })).toBeTruthy();
    expect(suggest).toHaveBeenCalledWith("KA");
    await user.keyboard("{Enter}");
    expect(view.onCommit).toHaveBeenCalledWith(buyer);
  });

  it("opens inline registration for an unknown code and saves through the permanent create", async () => {
    const user = userEvent.setup();
    const create = vi.fn(async () => ({ ok: true as const, data: { ...buyer, shortCode: "NI" } }));
    const view = renderSelector({
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
      resolve: vi.fn(async () => ({ ok: false as const, code: "NOT_FOUND", message: "missing" })),
      create,
      createTemporary: vi.fn(),
    });
    await user.type(screen.getByLabelText("Buyer short code"), "NI");
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Party not found")).toBeTruthy();
    await user.type(screen.getByLabelText("Name"), "Nimal");
    await user.keyboard("{Enter}");
    expect(create).toHaveBeenCalledTimes(1);
    expect(view.onCommit).toHaveBeenCalled();
  });

  it("prepares a temporary identity on escape from the inline panel and skips the panel for a dotted code", async () => {
    const user = userEvent.setup();
    const createTemporary = vi.fn(async (input: { shortCode: string }) => ({
      ok: true as const,
      data: { ...buyer, shortCode: input.shortCode, registrationClassification: "temporary" as const },
    }));
    const view = renderSelector({
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
      resolve: vi.fn(async () => ({ ok: false as const, code: "NOT_FOUND", message: "missing" })),
      create: vi.fn(),
      createTemporary,
    });
    const code = screen.getByLabelText("Buyer short code");
    await user.type(code, "SU");
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Party not found")).toBeTruthy();
    view.escape()?.("inline");
    expect(createTemporary).toHaveBeenCalledWith({ shortCode: "SU", displayName: undefined }, expect.any(String));

    await user.clear(code);
    await user.type(code, "KA.");
    await user.keyboard("{Enter}");
    expect(createTemporary).toHaveBeenCalledWith({ shortCode: "KA.", displayName: undefined }, expect.any(String));
  });
});
