import { NextResponse } from "next/server";
import {
  proxyBackendJsonGet,
  proxyBackendJsonPatch,
  type ProxyBackendJsonDeps,
} from "./proxyBackendJson";
import {
  customerDetailBackendPath,
  isValidCustomerId,
} from "./customers";
import type { CustomerDetail, PaginatedCustomers, UpdateCustomerInput } from "@/data/customerTypes";

const INVALID_CUSTOMER_ID_MESSAGE = "Invalid customer id.";

function rejectInvalidCustomerId(): NextResponse {
  return NextResponse.json(
    { success: false, error: INVALID_CUSTOMER_ID_MESSAGE },
    { status: 400 },
  );
}

export async function handleCustomersListGet(
  request: Request,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  const url = new URL(request.url);
  const query = url.searchParams.toString();
  const path = query ? `/api/v1/admin/customers?${query}` : "/api/v1/admin/customers";
  return proxyBackendJsonGet<PaginatedCustomers>(
    path,
    "Failed to load customers.",
    deps,
  );
}

export async function handleCustomerDetailGet(
  customerId: string,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  if (!isValidCustomerId(customerId)) {
    return rejectInvalidCustomerId();
  }
  return proxyBackendJsonGet<CustomerDetail>(
    customerDetailBackendPath(customerId),
    "Failed to load customer.",
    deps,
  );
}

export async function handleCustomerUpdatePatch(
  customerId: string,
  body: UpdateCustomerInput,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  if (!isValidCustomerId(customerId)) {
    return rejectInvalidCustomerId();
  }
  return proxyBackendJsonPatch<CustomerDetail>(
    customerDetailBackendPath(customerId),
    body,
    "Failed to update customer.",
    deps,
  );
}
