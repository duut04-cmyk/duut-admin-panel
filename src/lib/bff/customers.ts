const CUSTOMER_ID_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidCustomerId(customerId: string): boolean {
  const trimmed = customerId.trim();
  if (trimmed !== customerId || trimmed.length === 0) {
    return false;
  }
  if (trimmed.includes("/") || trimmed.includes("..")) {
    return false;
  }
  return CUSTOMER_ID_UUID_PATTERN.test(trimmed);
}

export function customerDetailBackendPath(customerId: string): string {
  return `/api/v1/admin/customers/${encodeURIComponent(customerId)}`;
}
