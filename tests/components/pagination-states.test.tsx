import { describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Pagination } from "@/components/shared/pagination";
import { renderWithIntl } from "@/test/render";

describe("Pagination", () => {
  const baseMeta = { page: 1, limit: 20, total: 45, totalPages: 3 };

  it("shows range summary and disables previous on the first page", () => {
    const { getByText, getByRole } = renderWithIntl(
      <Pagination meta={baseMeta} onPageChange={vi.fn()} />,
    );
    expect(getByText("Showing 1–20 of 45")).toBeInTheDocument();
    expect(getByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(getByRole("button", { name: "Next page" })).toBeEnabled();
  });

  it("emits the next page on click", async () => {
    const onPageChange = vi.fn();
    const user = userEvent.setup();
    const { getByRole } = renderWithIntl(
      <Pagination meta={baseMeta} onPageChange={onPageChange} />,
    );
    await user.click(getByRole("button", { name: "Next page" }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("jumps to a numbered page", async () => {
    const onPageChange = vi.fn();
    const user = userEvent.setup();
    const { getByRole } = renderWithIntl(
      <Pagination meta={baseMeta} onPageChange={onPageChange} />,
    );
    await user.click(getByRole("button", { name: "Go to page 3" }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it("disables next on the last page", () => {
    const { getByRole } = renderWithIntl(
      <Pagination meta={{ ...baseMeta, page: 3 }} onPageChange={vi.fn()} />,
    );
    expect(getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  it("collapses long page ranges with ellipsis", () => {
    const { getAllByText } = renderWithIntl(
      <Pagination
        meta={{ page: 10, limit: 10, total: 200, totalPages: 20 }}
        onPageChange={vi.fn()}
      />,
    );
    expect(getAllByText("…").length).toBeGreaterThan(0);
  });
});

describe("State components", () => {
  it("renders empty state content", () => {
    const { getByText } = renderWithIntl(
      <EmptyState title="No employees" description="Add your first team member." />,
    );
    expect(getByText("No employees")).toBeInTheDocument();
    expect(getByText("Add your first team member.")).toBeInTheDocument();
  });

  it("renders error state with retry callback", async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    const { getByRole, getByText } = renderWithIntl(
      <ErrorState title="Could not load" description="Try again." onRetry={onRetry} retryLabel="Retry" />,
    );
    expect(getByRole("alert")).toBeInTheDocument();
    await user.click(getByText("Retry"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
