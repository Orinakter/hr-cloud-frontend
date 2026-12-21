import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import {
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  HISTORY_EVENT_TYPES,
  isEmployeeSortBy,
  isEmploymentStatus,
  isEmploymentType,
  isHistoryEventType,
} from "@/features/employees/employee-config";
import { createEmployeeSchema, createHistorySchema } from "@/features/employees/employee-schemas";
import {
  employeeDisplayName,
  employeeToFormValues,
  formValuesToCreateInput,
  formValuesToHistoryInput,
  formValuesToUpdateInput,
  toHistoryRecordEntries,
} from "@/features/employees/employee-utils";
import { resolveEmployeeError } from "@/features/employees/employee-errors";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getVisibleNavGroups } from "@/lib/navigation";
import type { Employee } from "@/types/api";

const t = createTranslator<Record<string, unknown>, "employees">({
  locale: "en",
  messages: enMessages,
  namespace: "employees",
});

const employeeFixture: Employee = {
  id: "emp-1",
  employeeCode: "EMP-001",
  firstName: "Ayesha",
  lastName: "Rahman",
  fullName: "Ayesha Rahman",
  email: "ayesha@example.com",
  phone: "+880 1700 000000",
  dateOfBirth: "1994-05-10",
  gender: "FEMALE",
  dateOfJoining: "2024-01-15",
  dateOfLeaving: null,
  employmentStatus: "ACTIVE",
  employmentType: "FULL_TIME",
  departmentId: "dep-1",
  department: { id: "dep-1", name: "People Operations" },
  designationId: "des-1",
  designation: { id: "des-1", title: "HR Specialist" },
  managerId: null,
  manager: null,
  shiftId: null,
  shift: null,
  userId: null,
  user: null,
  address: "House 12, Road 5",
  city: "Dhaka",
  state: "Dhaka",
  country: "Bangladesh",
  postalCode: "1207",
  emergencyContactName: "Karim Rahman",
  emergencyContactPhone: "+880 1700 000001",
  createdAt: "2024-01-15T00:00:00.000Z",
  updatedAt: "2024-01-15T00:00:00.000Z",
  deletedAt: null,
};

const validForm = {
  employeeCode: " EMP-002 ",
  firstName: " Rahim ",
  lastName: " Uddin ",
  email: " RAHIM@Example.com ",
  phone: " ",
  dateOfBirth: "",
  gender: "" as const,
  dateOfJoining: "2026-01-10",
  dateOfLeaving: "",
  employmentStatus: "ACTIVE" as const,
  employmentType: "FULL_TIME" as const,
  departmentId: "",
  designationId: "",
  managerId: "",
  shiftId: "",
  userId: "",
  address: "",
  city: "",
  state: "",
  country: "",
  postalCode: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  effectiveDate: "",
};

describe("employee config guards", () => {
  it("recognizes enumerated status, type, sort and history values", () => {
    expect(EMPLOYMENT_STATUSES).toContain("ACTIVE");
    expect(EMPLOYMENT_TYPES).toContain("CONTRACT");
    expect(HISTORY_EVENT_TYPES).toContain("SALARY_CHANGE");
    expect(isEmploymentStatus("ON_LEAVE")).toBe(true);
    expect(isEmploymentStatus("UNKNOWN")).toBe(false);
    expect(isEmploymentType("INTERN")).toBe(true);
    expect(isEmploymentType("FREELANCE")).toBe(false);
    expect(isEmployeeSortBy("dateOfJoining")).toBe(true);
    expect(isEmployeeSortBy("salary")).toBe(false);
    expect(isHistoryEventType("PROMOTED")).toBe(true);
    expect(isHistoryEventType("UNKNOWN")).toBe(false);
  });

  it("exposes my profile navigation only with employee:self and core_hr", () => {
    const visible = getVisibleNavGroups({
      permissions: [PERMISSIONS.EMPLOYEE_SELF],
      features: ["core_hr"],
    });
    expect(visible.flatMap((group) => group.items.map((item) => item.key))).toContain(
      "myProfile",
    );
    const hidden = getVisibleNavGroups({
      permissions: [PERMISSIONS.EMPLOYEE_SELF],
      features: [],
    });
    expect(hidden.flatMap((group) => group.items.map((item) => item.key))).not.toContain(
      "myProfile",
    );
  });
});

describe("employee schemas", () => {
  it("requires identity fields and a valid joining date", () => {
    const schema = createEmployeeSchema(t);
    const result = schema.safeParse({
      ...validForm,
      employeeCode: " ",
      firstName: "",
      lastName: "",
      dateOfJoining: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toContain("employeeCode");
      expect(paths).toContain("firstName");
      expect(paths).toContain("lastName");
      expect(paths).toContain("dateOfJoining");
    }
  });

  it("rejects invalid email, dates and impossible calendar dates", () => {
    const schema = createEmployeeSchema(t);
    const result = schema.safeParse({
      ...validForm,
      email: "not-an-email",
      dateOfJoining: "2026-02-30",
      dateOfBirth: "2024-13-01",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toContain("email");
      expect(paths).toContain("dateOfJoining");
      expect(paths).toContain("dateOfBirth");
    }
  });

  it("enforces date ordering for leaving and birth dates", () => {
    const schema = createEmployeeSchema(t);
    const result = schema.safeParse({
      ...validForm,
      dateOfJoining: "2024-06-01",
      dateOfLeaving: "2024-05-31",
      dateOfBirth: "2024-06-02",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toContain("dateOfLeaving");
      expect(paths).toContain("dateOfBirth");
    }
  });

  it("enforces backend max lengths", () => {
    const schema = createEmployeeSchema(t);
    const result = schema.safeParse({
      ...validForm,
      employeeCode: "A".repeat(41),
      firstName: "B".repeat(81),
      email: `${"c".repeat(250)}@example.com`,
      phone: "1".repeat(31),
      postalCode: "1".repeat(21),
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toEqual(
        expect.arrayContaining([
          "employeeCode",
          "firstName",
          "email",
          "phone",
          "postalCode",
        ]),
      );
    }
  });

  it("accepts a valid create payload and validates history records", () => {
    const schema = createEmployeeSchema(t);
    expect(schema.safeParse(validForm).success).toBe(true);

    const historySchema = createHistorySchema(t);
    const invalid = historySchema.safeParse({
      eventType: "PROMOTED",
      title: "A",
      effectiveDate: "not-a-date",
      description: "x".repeat(1001),
    });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const paths = invalid.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toEqual(expect.arrayContaining(["title", "effectiveDate", "description"]));
    }

    const valid = historySchema.safeParse({
      eventType: "PROMOTED",
      title: "Promoted to team lead",
      effectiveDate: "2026-04-01",
      description: "",
    });
    expect(valid.success).toBe(true);
  });
});

describe("employee form serialization", () => {
  it("trims values, lowercases email and converts empty optionals to null", () => {
    const input = formValuesToCreateInput(validForm);
    expect(input).toMatchObject({
      employeeCode: "EMP-002",
      firstName: "Rahim",
      lastName: "Uddin",
      email: "rahim@example.com",
      phone: null,
      dateOfBirth: null,
      gender: null,
      dateOfJoining: "2026-01-10",
      dateOfLeaving: null,
      departmentId: null,
      designationId: null,
      managerId: null,
      shiftId: null,
      userId: null,
      address: null,
      city: null,
      state: null,
      country: null,
      postalCode: null,
      emergencyContactName: null,
      emergencyContactPhone: null,
    });
    expect("effectiveDate" in input).toBe(false);

    expect(formValuesToCreateInput({ ...validForm, email: "  " }).email).toBeNull();
    expect(formValuesToCreateInput({ ...validForm, gender: "OTHER" }).gender).toBe("OTHER");
  });

  it("maps an existing employee into editable form defaults", () => {
    const values = employeeToFormValues(employeeFixture);
    expect(values).toMatchObject({
      employeeCode: "EMP-001",
      firstName: "Ayesha",
      lastName: "Rahman",
      email: "ayesha@example.com",
      phone: "+880 1700 000000",
      dateOfBirth: "1994-05-10",
      gender: "FEMALE",
      dateOfJoining: "2024-01-15",
      dateOfLeaving: "",
      employmentStatus: "ACTIVE",
      employmentType: "FULL_TIME",
      departmentId: "dep-1",
      designationId: "des-1",
      managerId: "",
      shiftId: "",
      userId: "",
      address: "House 12, Road 5",
      city: "Dhaka",
      state: "Dhaka",
      country: "Bangladesh",
      postalCode: "1207",
      emergencyContactName: "Karim Rahman",
      emergencyContactPhone: "+880 1700 000001",
    });
    expect(values.effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(employeeToFormValues(null).employmentStatus).toBe("ACTIVE");
    expect(employeeToFormValues(null).employmentType).toBe("FULL_TIME");
    expect(employeeDisplayName(employeeFixture)).toBe("Ayesha Rahman");
  });

  it("builds update payloads with effective date and termination handling", () => {
    const base = formValuesToUpdateInput(
      { ...validForm, effectiveDate: "2026-05-01" },
      employeeFixture,
    );
    expect(base.effectiveDate).toBe("2026-05-01");
    expect(base.dateOfLeaving).toBeNull();

    const terminateWithoutDate = formValuesToUpdateInput(
      { ...validForm, employmentStatus: "TERMINATED", effectiveDate: "2026-05-01" },
      employeeFixture,
    );
    expect("dateOfLeaving" in terminateWithoutDate).toBe(false);
    expect(terminateWithoutDate.effectiveDate).toBe("2026-05-01");

    const terminateWithExistingDate = formValuesToUpdateInput(
      { ...validForm, employmentStatus: "TERMINATED" },
      { ...employeeFixture, dateOfLeaving: "2025-12-31" },
    );
    expect(terminateWithExistingDate.dateOfLeaving).toBeNull();
    expect("effectiveDate" in terminateWithExistingDate).toBe(false);
  });

  it("serializes history form values and snapshot entries", () => {
    expect(
      formValuesToHistoryInput({
        eventType: "DEPARTMENT_CHANGE",
        title: "  Moved to Engineering  ",
        effectiveDate: "2026-06-01",
        description: "  ",
      }),
    ).toEqual({
      eventType: "DEPARTMENT_CHANGE",
      title: "Moved to Engineering",
      effectiveDate: "2026-06-01",
      description: null,
    });

    expect(
      toHistoryRecordEntries({
        department: "People Operations",
        level: 2,
        active: true,
        manager: null,
      }),
    ).toEqual([
      { key: "department", value: "People Operations" },
      { key: "level", value: "2" },
      { key: "active", value: "true" },
      { key: "manager", value: "—" },
    ]);
    expect(toHistoryRecordEntries(null)).toEqual([]);
    expect(toHistoryRecordEntries(["a", "b"])).toEqual([]);
  });
});

describe("employee error resolution", () => {
  it("localizes mapped API codes", () => {
    const error = new ApiError({
      status: 409,
      code: "EMPLOYEE_CODE_TAKEN",
      message: "An employee with this code already exists",
    });
    expect(resolveEmployeeError(error, t)).toBe(enMessages.employees.errors.codes.EMPLOYEE_CODE_TAKEN);
  });

  it("formats plan limit details when present", () => {
    const error = new ApiError({
      status: 403,
      code: "PLAN_LIMIT_REACHED",
      message: "Plan limit reached",
      errors: { limitType: "EMPLOYEES", current: 10, limit: 10, planCode: "FREE" },
    });
    expect(resolveEmployeeError(error, t)).toContain("10");
  });

  it("shows a feature upgrade message and network fallback", () => {
    const featureError = new ApiError({
      status: 403,
      code: "FEATURE_NOT_AVAILABLE",
      message: "Feature not available",
    });
    expect(resolveEmployeeError(featureError, t)).toBe(
      enMessages.employees.access.featureDescription,
    );
    expect(resolveEmployeeError(new NetworkError(), t)).toBe(enMessages.employees.errors.network);
  });

  it("falls back to authoritative backend messages and generic copy", () => {
    const customError = new ApiError({
      status: 400,
      code: "SOME_NEW_CODE",
      message: "Backend detail message",
    });
    expect(resolveEmployeeError(customError, t)).toBe("Backend detail message");
    expect(resolveEmployeeError(new Error("unexpected"), t)).toBe(enMessages.employees.errors.generic);
  });
});
