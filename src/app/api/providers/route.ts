import {
  handleProvidersCreatePost,
  handleProvidersListGet,
} from "@/lib/bff/providerHandlers";
import type { CreateProviderInput } from "@/data/providerTypes";

export async function GET() {
  return handleProvidersListGet();
}

export async function POST(request: Request) {
  const body = (await request.json()) as CreateProviderInput;
  return handleProvidersCreatePost(body);
}
