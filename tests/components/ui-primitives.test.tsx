import { describe, expect, it, vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { StatCard } from "@/components/shared/stat-card";
import { renderWithIntl } from "@/test/render";
import { Users } from "lucide-react";

describe("Button", () => {
  it("renders a button and invokes onClick", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    const { getByRole } = renderWithIntl(<Button onClick={onClick}>Save changes</Button>);
    const button = getByRole("button", { name: "Save changes" });
    expect(button).toHaveAttribute("type", "button");
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("supports asChild rendering an anchor", () => {
    const { getByRole } = renderWithIntl(
      <Button asChild>
        <a href="https://example.com/pricing">Pricing</a>
      </Button>,
    );
    const link = getByRole("link", { name: "Pricing" });
    expect(link).toHaveAttribute("href", "https://example.com/pricing");
    expect(link.className).toContain("bg-primary");
  });

  it("does not fire onClick when disabled", () => {
    const onClick = vi.fn();
    const { getByRole } = renderWithIntl(
      <Button disabled onClick={onClick}>
        Disabled
      </Button>,
    );
    fireEvent.click(getByRole("button", { name: "Disabled" }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("Badge & Alert", () => {
  it("applies semantic badge variants", () => {
    const { getByText } = renderWithIntl(<Badge variant="success">Approved</Badge>);
    expect(getByText("Approved").className).toContain("text-success-strong");
  });

  it("renders an alert with role=alert", () => {
    const { getByRole, getByText } = renderWithIntl(
      <Alert tone="warning">
        <AlertTitle>Heads up</AlertTitle>
        <AlertDescription>Check this field</AlertDescription>
      </Alert>,
    );
    expect(getByRole("alert")).toBeInTheDocument();
    expect(getByText("Heads up")).toBeInTheDocument();
  });
});

describe("Progress", () => {
  it("exposes progressbar semantics and clamps values", () => {
    const { getByRole } = renderWithIntl(<Progress value={150} max={100} />);
    const bar = getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "100");
    expect(bar).toHaveAttribute("aria-valuemax", "100");
  });
});

describe("StatCard", () => {
  it("renders label, value and hint", () => {
    const { getByText } = renderWithIntl(
      <StatCard label="Employees" value="128" hint="Active headcount" icon={Users} />,
    );
    expect(getByText("Employees")).toBeInTheDocument();
    expect(getByText("128")).toBeInTheDocument();
    expect(getByText("Active headcount")).toBeInTheDocument();
  });
});
