import { handleCustomersListGet } from "@/lib/bff/customerHandlers";

export async function GET(request: Request) {
  return handleCustomersListGet(request);
}
