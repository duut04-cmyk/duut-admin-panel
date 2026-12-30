import type {
  ProviderCostReviewDetail,
  ProviderCostReviewFilter,
  ProviderCostReviewQueueItem,
  ProviderCostReviewQueueResponse,
} from "@/data/providerCostReviewTypes";

export type ProviderCostReviewState = {
  filter: ProviderCostReviewFilter;
  page: number;
  items: ProviderCostReviewQueueItem[];
  total: number;
  absorptionCapInr: number | null;
  loading: boolean;
  loadError: string | null;
  selectedBookingId: string | null;
  detail: ProviderCostReviewDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  queueRequestVersion: number;
  detailRequestVersion: number;
};

export const initialProviderCostReviewState: ProviderCostReviewState = {
  filter: "all",
  page: 1,
  items: [],
  total: 0,
  absorptionCapInr: null,
  loading: true,
  loadError: null,
  selectedBookingId: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  queueRequestVersion: 0,
  detailRequestVersion: 0,
};

export type ProviderCostReviewAction =
  | { type: "FILTER_CHANGED"; filter: ProviderCostReviewFilter }
  | { type: "PAGE_CHANGED"; page: number }
  | { type: "QUEUE_RETRY" }
  | {
      type: "QUEUE_LOAD_SUCCESS";
      data: ProviderCostReviewQueueResponse;
      requestVersion: number;
    }
  | {
      type: "QUEUE_LOAD_FAILURE";
      message: string;
      requestVersion: number;
    }
  | { type: "SELECT_BOOKING"; bookingId: string }
  | { type: "DETAIL_RETRY" }
  | {
      type: "DETAIL_LOAD_SUCCESS";
      data: ProviderCostReviewDetail;
      requestVersion: number;
    }
  | {
      type: "DETAIL_LOAD_FAILURE";
      message: string;
      requestVersion: number;
    }
  | { type: "ACTION_REFRESH_STARTED" };

export function providerCostReviewReducer(
  state: ProviderCostReviewState,
  action: ProviderCostReviewAction,
): ProviderCostReviewState {
  switch (action.type) {
    case "FILTER_CHANGED": {
      if (state.filter === action.filter && state.page === 1) {
        return state;
      }
      return {
        ...state,
        filter: action.filter,
        page: 1,
        loading: true,
        loadError: null,
        queueRequestVersion: state.queueRequestVersion + 1,
      };
    }
    case "PAGE_CHANGED": {
      if (action.page === state.page) {
        return state;
      }
      return {
        ...state,
        page: action.page,
        loading: true,
        loadError: null,
        queueRequestVersion: state.queueRequestVersion + 1,
      };
    }
    case "QUEUE_RETRY": {
      return {
        ...state,
        loading: true,
        loadError: null,
        queueRequestVersion: state.queueRequestVersion + 1,
      };
    }
    case "QUEUE_LOAD_SUCCESS": {
      if (action.requestVersion !== state.queueRequestVersion) {
        return state;
      }
      return {
        ...state,
        items: action.data.items,
        total: action.data.total,
        absorptionCapInr: action.data.absorptionCapInr,
        loading: false,
        loadError: null,
      };
    }
    case "QUEUE_LOAD_FAILURE": {
      if (action.requestVersion !== state.queueRequestVersion) {
        return state;
      }
      return {
        ...state,
        loadError: action.message,
        items: [],
        total: 0,
        loading: false,
      };
    }
    case "SELECT_BOOKING": {
      if (state.selectedBookingId === action.bookingId) {
        return state;
      }
      return {
        ...state,
        selectedBookingId: action.bookingId,
        detail: null,
        detailLoading: true,
        detailError: null,
        detailRequestVersion: state.detailRequestVersion + 1,
      };
    }
    case "DETAIL_RETRY": {
      if (!state.selectedBookingId) {
        return state;
      }
      return {
        ...state,
        detailLoading: true,
        detailError: null,
        detailRequestVersion: state.detailRequestVersion + 1,
      };
    }
    case "DETAIL_LOAD_SUCCESS": {
      if (
        action.requestVersion !== state.detailRequestVersion ||
        !state.selectedBookingId
      ) {
        return state;
      }
      return {
        ...state,
        detail: action.data,
        detailLoading: false,
        detailError: null,
      };
    }
    case "DETAIL_LOAD_FAILURE": {
      if (
        action.requestVersion !== state.detailRequestVersion ||
        !state.selectedBookingId
      ) {
        return state;
      }
      return {
        ...state,
        detail: null,
        detailLoading: false,
        detailError: action.message,
      };
    }
    case "ACTION_REFRESH_STARTED": {
      return {
        ...state,
        loading: true,
        loadError: null,
        queueRequestVersion: state.queueRequestVersion + 1,
        ...(state.selectedBookingId
          ? {
              detailLoading: true,
              detailError: null,
              detailRequestVersion: state.detailRequestVersion + 1,
            }
          : {}),
      };
    }
    default: {
      return state;
    }
  }
}

export type RequestGate = {
  begin(): number;
  invalidate(): void;
  isLatest(requestId: number): boolean;
};

export function createRequestGate(): RequestGate {
  let latestRequestId = 0;
  return {
    begin() {
      latestRequestId += 1;
      return latestRequestId;
    },
    invalidate() {
      latestRequestId += 1;
    },
    isLatest(requestId: number) {
      return requestId === latestRequestId;
    },
  };
}

/**
 * Runs a fetch and only delivers its result when it is still the latest request
 * for the gate. Effect cleanup calls gate.invalidate() on dependency change and
 * unmount, so stale or unmounted responses are ignored.
 */
export async function runLatestRequest<T>(
  gate: RequestGate,
  request: () => Promise<T>,
  onLatest: (result: T) => void,
): Promise<void> {
  const requestId = gate.begin();
  const result = await request();
  if (!gate.isLatest(requestId)) {
    return;
  }
  onLatest(result);
}
