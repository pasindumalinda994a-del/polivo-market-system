import { cleanup, render, screen, waitFor } from "@testing-library/react";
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

function renderSelector(
  client: {
    suggest: ReturnType<typeof vi.fn>;
    resolve: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    createTemporary: ReturnType<typeof vi.fn>;
  },
  options: {
    registrationMode?: "inline" | "popup";
    onCancelRegistration?: ReturnType<typeof vi.fn>;
    kind?: "buyer" | "farmer";
    initialQuery?: string;
  } = {},
) {
  let escape: ((layer: PartyExtraLayer) => void) | null = null;
  let escapeOwner: string | null = null;
  const onCommit = vi.fn();
  const kind = options.kind ?? "buyer";
  render(
    <PartyLayerContext.Provider
      value={{
        setLayer: () => undefined,
        registerEscape: (handler, ownerId) => {
          if (handler === null) {
            if (escapeOwner === ownerId) {
              escape = null;
              escapeOwner = null;
            }
            return;
          }
          escape = handler;
          escapeOwner = ownerId;
        },
      }}
    >
      <PartyIdentitySelector
        kind={kind}
        disabled={false}
        onCommit={onCommit}
        client={client}
        registrationMode={options.registrationMode}
        onCancelRegistration={options.onCancelRegistration}
        initialQuery={options.initialQuery}
      />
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
      data: {
        ...buyer,
        shortCode: input.shortCode,
        registrationClassification: "temporary" as const,
      },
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
    expect(createTemporary).toHaveBeenCalledWith(
      { shortCode: "SU", displayName: undefined },
      expect.any(String),
    );

    await user.clear(code);
    await user.type(code, "KA.");
    await user.keyboard("{Enter}");
    expect(createTemporary).toHaveBeenCalledWith(
      { shortCode: "KA.", displayName: undefined },
      expect.any(String),
    );
  });

  it("opens a Party not found popup, focuses Name, and saves a blank name as the short code", async () => {
    const user = userEvent.setup();
    const create = vi.fn(async (input: { shortCode: string; displayName: string }) => ({
      ok: true as const,
      data: { ...buyer, shortCode: input.shortCode, displayName: input.displayName },
    }));
    const view = renderSelector(
      {
        suggest: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
        resolve: vi.fn(async () => ({
          ok: false as const,
          code: "NOT_FOUND",
          message: "missing",
        })),
        create,
        createTemporary: vi.fn(),
      },
      { registrationMode: "popup" },
    );
    await user.type(screen.getByLabelText("Buyer short code"), "ZX");
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "Party not found" });
    expect(dialog).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByLabelText("Name")).toHaveFocus();
    });
    await user.keyboard("{Enter}");
    expect(create).toHaveBeenCalledWith({ shortCode: "ZX", displayName: "ZX" }, expect.any(String));
    expect(view.onCommit).toHaveBeenCalledWith(
      expect.objectContaining({ shortCode: "ZX", displayName: "ZX" }),
    );
    expect(screen.queryByRole("dialog", { name: "Party not found" })).toBeNull();
  });

  it("cancels popup registration on Esc without creating and invokes onCancelRegistration", async () => {
    const user = userEvent.setup();
    const create = vi.fn();
    const createTemporary = vi.fn();
    const onCancelRegistration = vi.fn();
    const view = renderSelector(
      {
        suggest: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
        resolve: vi.fn(async () => ({
          ok: false as const,
          code: "NOT_FOUND",
          message: "missing",
        })),
        create,
        createTemporary,
      },
      { registrationMode: "popup", onCancelRegistration },
    );
    await user.type(screen.getByLabelText("Buyer short code"), "QY");
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("dialog", { name: "Party not found" })).toBeTruthy();
    view.escape()?.("inline");
    expect(create).not.toHaveBeenCalled();
    expect(createTemporary).not.toHaveBeenCalled();
    expect(onCancelRegistration).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Party not found" })).toBeNull();
    });
  });

  it("seeds the short-code field from initialQuery on mount", () => {
    renderSelector(
      {
        suggest: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
        resolve: vi.fn(),
        create: vi.fn(),
        createTemporary: vi.fn(),
      },
      { kind: "farmer", initialQuery: "SU" },
    );
    expect(screen.getByLabelText("Farmer short code")).toHaveValue("SU");
  });

  it("keeps the active buyer registration escape handler when a sibling farmer selector is mounted", async () => {
    const user = userEvent.setup();
    let escape: ((layer: PartyExtraLayer) => void) | null = null;
    let escapeOwner: string | null = null;
    const createTemporary = vi.fn();
    const onCancelRegistration = vi.fn();
    const client = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
      resolve: vi.fn(async () => ({
        ok: false as const,
        code: "NOT_FOUND",
        message: "missing",
      })),
      create: vi.fn(),
      createTemporary,
    };
    render(
      <PartyLayerContext.Provider
        value={{
          setLayer: () => undefined,
          registerEscape: (handler, ownerId) => {
            if (handler === null) {
              if (escapeOwner === ownerId) {
                escape = null;
                escapeOwner = null;
              }
              return;
            }
            escape = handler;
            escapeOwner = ownerId;
          },
        }}
      >
        <PartyIdentitySelector
          kind="buyer"
          disabled={false}
          registrationMode="popup"
          onCancelRegistration={onCancelRegistration}
          onCommit={vi.fn()}
          client={client}
        />
        <PartyIdentitySelector kind="farmer" disabled={false} onCommit={vi.fn()} client={client} />
      </PartyLayerContext.Provider>,
    );
    await user.type(screen.getByLabelText("Buyer short code"), "AB");
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("dialog", { name: "Party not found" })).toBeTruthy();
    expect(escape).not.toBeNull();
    escape?.("inline");
    expect(createTemporary).not.toHaveBeenCalled();
    expect(onCancelRegistration).toHaveBeenCalledTimes(1);
  });
});
