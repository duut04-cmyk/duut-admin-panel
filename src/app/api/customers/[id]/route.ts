import {
  handleCustomerDetailGet,
  handleCustomerUpdatePatch,
} from "@/lib/bff/customerHandlers";
import { isValidCustomerId } from "@/lib/bff/customers";
import type { UpdateCustomerInput } from "@/data/customerTypes";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  return handleCustomerDetailGet(id);
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidCustomerId(id)) {
    return handleCustomerUpdatePatch(id, {} as UpdateCustomerInput);
  }
  const body = (await request.json()) as UpdateCustomerInput;
  return handleCustomerUpdatePatch(id, body);
}
