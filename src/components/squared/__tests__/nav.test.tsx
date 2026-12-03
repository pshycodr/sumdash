import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createAppRouter } from "@/router";

describe("Squared navigation & page turn", () => {
  it("switches between Practise, Progress, and Settings tabs", async () => {
    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/"] }));
    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Practise" })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Progress" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Progress" })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Settings" })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Practise" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Practise" })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    );
  });
});
