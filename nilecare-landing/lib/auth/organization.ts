import type { NeonAuthInstance } from "./server";

export type ClinicOrganization = {
  id: string;
  name: string;
  slug: string;
};

type OrganizationResult<T = unknown> = {
  data?: T;
  error?: unknown;
};

export type NeonOrganizationApi = {
  create(input: { name: string; slug: string }): Promise<OrganizationResult>;
  list(): Promise<OrganizationResult<ClinicOrganization[]>>;
  setActive(input: { organizationId: string }): Promise<OrganizationResult>;
};

export function getOrganizationApi(auth: NeonAuthInstance): NeonOrganizationApi {
  return auth.organization as NeonOrganizationApi;
}
