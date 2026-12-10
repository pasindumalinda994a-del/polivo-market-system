import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReferenceCombobox, type ReferenceOption } from "./ReferenceCombobox";

afterEach(() => {
  cleanup();
});

describe("ReferenceCombobox", () => {
  it("supports keyboard selection and distinguishes unavailable from empty", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const items: ReferenceOption[] = [
      { id: "1", shortCode: "B1", displayName: "Buyer One", active: true },
      { id: "2", shortCode: "B2", displayName: "Buyer Two", active: true },
    ];
    const search = vi.fn(async () => ({ ok: true as const, items }));

    render(<ReferenceCombobox label="Buyer" value={null} onChange={onChange} search={search} />);

    const input = screen.getByRole("combobox", { name: "Buyer" });
    await user.click(input);
    await user.type(input, "B");
    await waitFor(() => expect(search).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole("option", { name: /B1/ })).toBeInTheDocument());
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenCalledWith(items[1]);
  });

  it("does not present connection failure as no matches", async () => {
    const user = userEvent.setup();
    const search = vi.fn(async () => ({
      ok: false as const,
      code: "UNAVAILABLE",
      message: "Host unreachable",
    }));
    render(
      <ReferenceCombobox label="Farmer" value={null} onChange={() => undefined} search={search} />,
    );
    await user.click(screen.getByRole("combobox", { name: "Farmer" }));
    await waitFor(() =>
      expect(screen.getByText(/Host unreachable|Service unavailable/i)).toBeInTheDocument(),
    );
    expect(screen.queryByText("No matches")).not.toBeInTheDocument();
  });

  it("skips built-in Enter handling when onKeyDown preventDefault", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onKeyDown = vi.fn((event: { key: string; preventDefault: () => void }) => {
      if (event.key === "Enter") {
        event.preventDefault();
      }
    });
    const items: ReferenceOption[] = [
      { id: "1", shortCode: "V1", displayName: "Veg One", active: true },
    ];
    const search = vi.fn(async () => ({ ok: true as const, items }));
    render(
      <ReferenceCombobox
        label="Vegetable"
        value={null}
        onChange={onChange}
        search={search}
        onKeyDown={onKeyDown}
      />,
    );
    const input = screen.getByRole("combobox", { name: "Vegetable" });
    await user.click(input);
    await user.type(input, "V");
    await waitFor(() => expect(screen.getByRole("option", { name: /V1/ })).toBeInTheDocument());
    await user.keyboard("{Enter}");
    expect(onKeyDown).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("clears the input text when parent resets value from a selected option to null", async () => {
    const user = userEvent.setup();
    const items: ReferenceOption[] = [
      { id: "1", shortCode: "TV19", displayName: "Tomato", active: true },
    ];
    const search = vi.fn(async () => ({ ok: true as const, items }));
    const { rerender } = render(
      <ReferenceCombobox
        label="Vegetable"
        value={null}
        onChange={() => undefined}
        search={search}
      />,
    );

    const input = screen.getByRole("combobox", { name: "Vegetable" }) as HTMLInputElement;
    await user.click(input);
    await user.type(input, "TV");
    await waitFor(() => expect(screen.getByRole("option", { name: /TV19/ })).toBeInTheDocument());
    await user.keyboard("{Enter}");

    rerender(
      <ReferenceCombobox
        label="Vegetable"
        value={items[0]!}
        onChange={() => undefined}
        search={search}
      />,
    );
    expect(input.value).toBe("TV19 — Tomato");

    rerender(
      <ReferenceCombobox
        label="Vegetable"
        value={null}
        onChange={() => undefined}
        search={search}
      />,
    );
    await waitFor(() => {
      expect(input.value).toBe("");
    });
  });

  it("filters immediately with debounceMs={0}, navigates with ArrowDown/ArrowUp + scrollIntoView, and cancels blur close on quick refocus", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const allItems: ReferenceOption[] = [
      { id: "1", shortCode: "TV19", displayName: "Tomato", active: true },
      { id: "2", shortCode: "TV20", displayName: "Carrot", active: true },
      { id: "3", shortCode: "CAB1", displayName: "Cabbage", active: true },
    ];
    const scrollIntoView = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    const search = vi.fn(async (q: string) => {
      const needle = q.trim().toLowerCase();
      return {
        ok: true as const,
        items: needle
          ? allItems.filter(
              (item) =>
                item.shortCode.toLowerCase().includes(needle) ||
                item.displayName.toLowerCase().includes(needle),
            )
          : allItems,
      };
    });

    render(
      <ReferenceCombobox
        label="Vegetable"
        value={null}
        onChange={onChange}
        search={search}
        debounceMs={0}
      />,
    );

    const input = screen.getByRole("combobox", { name: "Vegetable" });
    await user.click(input);
    expect(await screen.findByRole("option", { name: /TV19/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /TV20/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /CAB1/ })).toBeInTheDocument();

    // Quick blur + refocus cancels the pending 120ms close timer.
    input.blur();
    input.focus();
    await new Promise((resolve) => window.setTimeout(resolve, 150));
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    // ArrowDown and ArrowUp move highlight and scrollIntoView.
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowUp}");
    expect(screen.getByRole("option", { name: /TV20/ })).toHaveAttribute("aria-selected", "true");
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });

    // Immediate filtering with debounceMs={0} selects the typed code right away on Enter.
    await user.type(input, "CAB1");
    await waitFor(() => {
      expect(screen.getAllByRole("option")).toHaveLength(1);
    });
    await user.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith(allItems[2]);
  });

  it("never shows No matches after blur + value reset to null and renders synchronous options immediately on focus", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const allItems: ReferenceOption[] = [
      { id: "1", shortCode: "TV19", displayName: "Tomato", active: true },
      { id: "2", shortCode: "TV20", displayName: "Carrot", active: true },
    ];

    const { rerender } = render(
      <ReferenceCombobox
        label="Vegetable"
        value={allItems[0]!}
        onChange={onChange}
        options={allItems}
      />,
    );

    const input = screen.getByRole("combobox", { name: "Vegetable" }) as HTMLInputElement;
    // Blur while a value is selected (previously polluted query with "TV19 — Tomato").
    input.focus();
    input.blur();
    await new Promise((resolve) => window.setTimeout(resolve, 150));

    // Parent clears value to null (as after accepting a line).
    rerender(
      <ReferenceCombobox label="Vegetable" value={null} onChange={onChange} options={allItems} />,
    );

    // Re-focusing the empty input immediately shows all options and never "No matches".
    await user.click(input);
    expect(screen.queryByText("No matches")).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: /TV19.*Tomato/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /TV20.*Carrot/ })).toBeInTheDocument();

    // Typing a non-matching filter shows "No matches"; clearing it restores all options.
    await user.type(input, "ZZZ");
    expect(screen.getByText("No matches")).toBeInTheDocument();
    await user.clear(input);
    expect(screen.queryByText("No matches")).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: /TV19.*Tomato/ })).toBeInTheDocument();

    // ArrowDown + Enter selects the second item.
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenCalledWith(allItems[1]);
  });
});
