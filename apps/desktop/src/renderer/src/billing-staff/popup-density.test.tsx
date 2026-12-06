import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  Button,
  DensityProvider,
  Input,
  Label,
  ScrollPanel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@polivo/ui";

afterEach(() => {
  cleanup();
});

describe("popup compact density", () => {
  it("keeps default control sizes outside the provider", () => {
    render(
      <>
        <Button type="button">Save</Button>
        <Input aria-label="Name" />
      </>,
    );
    expect(screen.getByRole("button", { name: "Save" }).className).toContain("h-10");
    expect(screen.getByRole("textbox", { name: "Name" }).className).toContain("h-11");
  });

  it("compacts buttons, inputs and labels inside the provider", () => {
    render(
      <DensityProvider value="compact">
        <Label htmlFor="name">Name</Label>
        <Input id="name" />
        <Button type="button">Save</Button>
        <Button type="button" size="xs">
          F2 Buyer bill
        </Button>
      </DensityProvider>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.className).toContain("h-8");
    expect(button.className).toContain("text-sm");
    expect(button.className).not.toContain("h-10");

    const input = screen.getByRole("textbox", { name: "Name" });
    expect(input.className).toContain("h-8");
    expect(input.className).toContain("text-sm");
    expect(input.className).not.toContain("h-11");

    expect(screen.getByText("Name").className).toContain("text-muted-foreground");
    expect(screen.getByRole("button", { name: "F2 Buyer bill" }).className).toContain("h-7");
  });

  it("keeps entry fields a step larger inside the provider", () => {
    render(
      <DensityProvider value="compact">
        <Input aria-label="Gross kg" fieldSize="entry" />
      </DensityProvider>,
    );
    const input = screen.getByRole("textbox", { name: "Gross kg" });
    expect(input.className).toContain("h-9");
    expect(input.className).toContain("text-base");
    expect(input.hasAttribute("fieldSize")).toBe(false);
  });

  it("marks the subtree so tables pick up compact rows", () => {
    render(
      <DensityProvider value="compact">
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Row</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </DensityProvider>,
    );
    const cell = screen.getByRole("cell", { name: "Row" });
    expect(cell.closest("[data-density='compact']")).not.toBeNull();
    expect(cell.className).toContain("in-data-[density=compact]:h-8");
  });

  it("scrolls a filled table inside its frame with a sticky compact header", () => {
    render(
      <DensityProvider value="compact">
        <TableContainer fill data-testid="frame">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bill</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>Row</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </DensityProvider>,
    );
    const frame = screen.getByTestId("frame");
    expect(frame.className).toContain("flex-1");
    expect(frame.className).toContain("min-h-0");
    const scroller = frame.querySelector("[data-table-scroll]") as HTMLElement;
    expect(scroller.className).toContain("overflow-y-auto");
    expect(scroller.className).toContain("flex-1");
    const head = screen.getByRole("columnheader", { name: "Bill" }).closest("thead") as HTMLElement;
    expect(head.className).toContain("in-data-[density=compact]:sticky");
  });

  it("gives ScrollPanel the remaining height and its own scroll", () => {
    render(<ScrollPanel data-testid="panel">Content</ScrollPanel>);
    const panel = screen.getByTestId("panel");
    expect(panel.className).toContain("flex-1");
    expect(panel.className).toContain("overflow-y-auto");
  });
});
