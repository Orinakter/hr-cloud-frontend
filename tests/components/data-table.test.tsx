import { describe, expect, it } from "vitest";
import { EmptyState } from "@/components/shared/empty-state";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { renderWithIntl } from "@/test/render";

interface Row {
  id: string;
  name: string;
  role: string;
}

const rows: Row[] = [
  { id: "1", name: "Ayesha Rahman", role: "HR Manager" },
  { id: "2", name: "Rohan Mehta", role: "Engineer" },
];

const columns: DataTableColumn<Row>[] = [
  { id: "name", header: "Name", cell: (row) => row.name },
  { id: "role", header: "Role", cell: (row) => row.role, hideOnMobile: true },
];

describe("DataTable", () => {
  it("renders header and rows", () => {
    const { getByRole, getByText } = renderWithIntl(
      <DataTable columns={columns} rows={rows} getRowKey={(row) => row.id} />,
    );
    expect(getByRole("table")).toBeInTheDocument();
    expect(getByText("Name")).toBeInTheDocument();
    expect(getByText("Ayesha Rahman")).toBeInTheDocument();
    expect(getByText("Rohan Mehta")).toBeInTheDocument();
  });

  it("exposes a labelled, keyboard-focusable scroll group when captioned", () => {
    const { getByRole } = renderWithIntl(
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.id}
        caption="Employee directory"
      />,
    );
    const group = getByRole("group", { name: "Employee directory" });
    expect(group).toHaveAttribute("tabindex", "0");
    expect(group).toContainElement(getByRole("table"));
  });

  it("renders loading skeleton rows instead of data", () => {
    const { getAllByRole, queryByText } = renderWithIntl(
      <DataTable columns={columns} rows={[]} getRowKey={(row) => row.id} isLoading loadingRows={3} />,
    );
    expect(getAllByRole("row")).toHaveLength(4);
    expect(queryByText("Ayesha Rahman")).not.toBeInTheDocument();
  });

  it("renders the provided empty state", () => {
    const { getByText } = renderWithIntl(
      <DataTable
        columns={columns}
        rows={[]}
        getRowKey={(row) => row.id}
        emptyState={<EmptyState title="No records" />}
      />,
    );
    expect(getByText("No records")).toBeInTheDocument();
  });

  it("renders the provided error state", () => {
    const { getByText } = renderWithIntl(
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.id}
        errorState={<div>Load failed</div>}
      />,
    );
    expect(getByText("Load failed")).toBeInTheDocument();
  });

  it("renders footer only when data is loaded", () => {
    const { getByText, rerender } = renderWithIntl(
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.id}
        footer={<span>Pagination footer</span>}
      />,
    );
    expect(getByText("Pagination footer")).toBeInTheDocument();

    rerender(
      <DataTable
        columns={columns}
        rows={[]}
        getRowKey={(row) => row.id}
        isLoading
        footer={<span>Pagination footer</span>}
      />,
    );
    expect(() => getByText("Pagination footer")).toThrow();
  });
});
