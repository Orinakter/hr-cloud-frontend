import type {
  Organization,
  OrganizationSettings,
  UpdateOrganizationInput,
  UpdateOrganizationSettingsInput,
} from "@/types/api";
import { apiGet, apiPatch } from "./client";

export function getOrganization(): Promise<Organization> {
  return apiGet<Organization>("/organization");
}

export function updateOrganization(input: UpdateOrganizationInput): Promise<Organization> {
  return apiPatch<Organization>("/organization", input);
}

export function getOrganizationSettings(): Promise<OrganizationSettings> {
  return apiGet<OrganizationSettings>("/organization/settings");
}

export function updateOrganizationSettings(
  input: UpdateOrganizationSettingsInput,
): Promise<OrganizationSettings> {
  return apiPatch<OrganizationSettings>("/organization/settings", input);
}
