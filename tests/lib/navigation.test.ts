import { describe, expect, it } from "vitest";
import { PERMISSIONS } from "@/lib/auth/permissions";
import {
  NAV_GROUPS,
  buildSearchEntries,
  getActiveNavHref,
  getBreadcrumbTrail,
  getVisibleNavGroups,
  isNavItemVisible,
  isPathActive,
} from "@/lib/navigation";

describe("navigation visibility", () => {
  it("shows only items allowed by permissions and plan features", () => {
    const visible = getVisibleNavGroups({
      permissions: [PERMISSIONS.EMPLOYEE_READ, PERMISSIONS.PAYROLL_READ],
      features: ["core_hr"],
    });
    const keys = visible.flatMap((group) => group.items.map((item) => item.key));
    expect(keys).toContain("dashboard");
    expect(keys).toContain("employees");
    expect(keys).not.toContain("payroll");
    expect(keys).not.toContain("platform");
  });

  it("gates designations navigation on designation:read and core_hr", () => {
    const withoutFeature = getVisibleNavGroups({
      permissions: [PERMISSIONS.DESIGNATION_READ],
      features: [],
    }).flatMap((group) => group.items.map((item) => item.key));
    expect(withoutFeature).not.toContain("designations");

    const withFeature = getVisibleNavGroups({
      permissions: [PERMISSIONS.DESIGNATION_READ],
      features: ["core_hr"],
    }).flatMap((group) => group.items.map((item) => item.key));
    expect(withFeature).toContain("designations");
  });

  it("gates shifts navigation on shift:read and the attendance feature", () => {
    const withoutFeature = getVisibleNavGroups({
      permissions: [PERMISSIONS.SHIFT_READ],
      features: [],
    }).flatMap((group) => group.items.map((item) => item.key));
    expect(withoutFeature).not.toContain("shifts");

    const withFeature = getVisibleNavGroups({
      permissions: [PERMISSIONS.SHIFT_READ],
      features: ["attendance"],
    }).flatMap((group) => group.items.map((item) => item.key));
    expect(withFeature).toContain("shifts");
  });

  it("gates holidays navigation on holiday:read and the attendance feature", () => {
    const withoutFeature = getVisibleNavGroups({
      permissions: [PERMISSIONS.HOLIDAY_READ],
      features: [],
    }).flatMap((group) => group.items.map((item) => item.key));
    expect(withoutFeature).not.toContain("holidays");

    const withFeature = getVisibleNavGroups({
      permissions: [PERMISSIONS.HOLIDAY_READ],
      features: ["attendance"],
    }).flatMap((group) => group.items.map((item) => item.key));
    expect(withFeature).toContain("holidays");
  });

  it("gates leave type navigation on leave-type:read and the leave feature", () => {
    const withoutFeature = getVisibleNavGroups({
      permissions: [PERMISSIONS.LEAVE_TYPE_READ],
      features: [],
    }).flatMap((group) => group.items.map((item) => item.key));
    expect(withoutFeature).not.toContain("leaveTypes");

    const withFeature = getVisibleNavGroups({
      permissions: [PERMISSIONS.LEAVE_TYPE_READ],
      features: ["leave"],
    }).flatMap((group) => group.items.map((item) => item.key));
    expect(withFeature).toContain("leaveTypes");
  });

  it("gates leave and leave balance navigation on the leave feature", () => {
    const withoutFeature = getVisibleNavGroups({
      permissions: [PERMISSIONS.LEAVE_READ, PERMISSIONS.LEAVE_BALANCE_MANAGE],
      features: [],
    }).flatMap((group) => group.items.map((item) => item.key));
    expect(withoutFeature).not.toContain("leave");
    expect(withoutFeature).not.toContain("leaveBalances");

    const withFeature = getVisibleNavGroups({
      permissions: [PERMISSIONS.LEAVE_READ, PERMISSIONS.LEAVE_BALANCE_MANAGE],
      features: ["leave"],
    }).flatMap((group) => group.items.map((item) => item.key));
    expect(withFeature).toContain("leave");
    expect(withFeature).toContain("leaveBalances");
  });

  it("reveals feature-gated items when the plan includes the feature", () => {
    const visible = getVisibleNavGroups({
      permissions: [PERMISSIONS.PAYROLL_READ],
      features: ["payroll"],
    });
    const keys = visible.flatMap((group) => group.items.map((item) => item.key));
    expect(keys).toContain("payroll");
    expect(keys).toContain("payrollRuns");
  });

  it("hides groups without visible items", () => {
    const visible = getVisibleNavGroups({ permissions: [], features: [] });
    expect(visible.map((group) => group.key)).toEqual(["overview", "administration"]);
  });

  it("evaluates individual item visibility", () => {
    const analytics = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.key === "analytics");
    expect(analytics).toBeDefined();
    if (!analytics) return;
    expect(
      isNavItemVisible(analytics, {
        permissions: [PERMISSIONS.ANALYTICS_ADVANCED],
        features: ["advanced_analytics"],
      }),
    ).toBe(true);
    expect(
      isNavItemVisible(analytics, {
        permissions: [PERMISSIONS.ANALYTICS_ADVANCED],
        features: [],
      }),
    ).toBe(false);
  });
});

describe("navigation path matching", () => {
  it("matches nested routes but not dashboard for other routes", () => {
    expect(isPathActive("/dashboard", "/dashboard")).toBe(true);
    expect(isPathActive("/dashboard", "/organization")).toBe(false);
    expect(isPathActive("/organization/departments", "/organization")).toBe(true);
    expect(isPathActive("/organization/departments", "/organization/departments")).toBe(true);
    expect(isPathActive("/organization", "/organization/departments")).toBe(false);
  });

  it("selects the most specific active navigation item", () => {
    const groups = getVisibleNavGroups({
      permissions: [PERMISSIONS.ORG_READ, PERMISSIONS.DEPARTMENT_READ],
      features: ["core_hr"],
    });
    expect(getActiveNavHref("/organization/departments", groups)).toBe(
      "/organization/departments",
    );
    expect(getActiveNavHref("/organization", groups)).toBe("/organization");
    expect(getActiveNavHref("/unknown", groups)).toBeNull();
  });

  it("builds ordered breadcrumb trails and search entries", () => {
    const groups = getVisibleNavGroups({
      permissions: [PERMISSIONS.ORG_READ, PERMISSIONS.DEPARTMENT_READ],
      features: ["core_hr"],
    });
    expect(getBreadcrumbTrail("/organization/departments", groups)).toEqual([
      { key: "organization", href: "/organization" },
      { key: "departments", href: "/organization/departments" },
    ]);
    const entries = buildSearchEntries(
      groups,
      (key) => `group:${key}`,
      (key) => `item:${key}`,
    );
    expect(entries).toContainEqual({
      key: "people-departments",
      href: "/organization/departments",
      label: "item:departments",
      groupLabel: "group:people",
    });
  });
});
