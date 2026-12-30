import { getBackendApiUrl } from "../backendClient";
import type { IntegrationsStatus } from "@/data/integrationTypes";
import {
  buildProxyErrorResponse,
  buildProxySuccessResponse,
  fetchBackendJson,
  type ProxyBackendJsonDeps,
} from "./proxyBackendJson";

function enrichWebhookUrls(data: IntegrationsStatus): IntegrationsStatus {
  const baseUrl = getBackendApiUrl()?.replace(/\/$/, "") ?? "";

  return {
    ...data,
    categories: data.categories.map((category) => ({
      ...category,
      items: category.items.map((item) => {
        const webhookPath = item.metadata.webhookPath;
        if (!webhookPath) {
          return item;
        }

        return {
          ...item,
          webhookUrl: baseUrl ? `${baseUrl}${webhookPath}` : webhookPath,
        };
      }),
    })),
  };
}

export async function handleIntegrationsStatusGet(
  deps?: ProxyBackendJsonDeps,
) {
  const result = await fetchBackendJson<IntegrationsStatus>(
    "/api/v1/admin/integrations/status",
    {},
    deps,
  );
  if (!result.response.ok || !result.data.success || !result.data.data) {
    return buildProxyErrorResponse(result, "Failed to load integrations status.");
  }
  return buildProxySuccessResponse(result, enrichWebhookUrls(result.data.data));
}
