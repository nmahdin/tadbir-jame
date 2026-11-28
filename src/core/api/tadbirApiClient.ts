import { ApiActionResult } from '../types';

const API_BASE_URL = (import.meta.env.VITE_TADBIR_API_BASE_URL as string | undefined)?.trim() ?? '';

export function isLiveBackendConfigured(): boolean {
  return API_BASE_URL.length > 0;
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

/**
 * Authoritative Backend mutation executor.
 * - When VITE_TADBIR_API_BASE_URL is configured, sends the real HTTP request to Laravel Backend.
 * - When not configured in AI Studio sandbox, NEVER fabricates a successful payment, subscription
 *   activation, organization creation, invitation, role edit, or security mutation.
 *   Returns an explicit, truthful BACKEND_UNAVAILABLE result citing the exact required endpoint.
 */
export async function executeBackendOperation<T = unknown>(params: {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  endpoint: string;
  body?: Record<string, unknown>;
  operationLabelFa: string;
}): Promise<ApiActionResult<T>> {
  const { method, endpoint, body, operationLabelFa } = params;

  if (!isLiveBackendConfigured()) {
    return {
      ok: false,
      code: 'BACKEND_UNAVAILABLE',
      endpoint,
      method,
      message: `عملیات «${operationLabelFa}» نیازمند اتصال مستقیم به بک‌اند تدبیر (${method} ${endpoint}) است و در حالت آداپتور توسعه شبیه‌سازی نمی‌شود.`,
    };
  }

  try {
    const response = await fetch(`${API_BASE_URL.replace(/\/+$/, '')}${endpoint}`, {
      method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (response.status === 403) {
      return {
        ok: false,
        code: 'FORBIDDEN',
        endpoint,
        method,
        message: 'سرور مجوز انجام این عملیات را برای حساب کاربری فعلی تأیید نکرد (403 Forbidden).',
      };
    }

    if (response.status === 409) {
      return {
        ok: false,
        code: 'CONFLICT',
        endpoint,
        method,
        message: 'تعارض در وضعیت رکورد رخ داده است. لطفاً اطلاعات را بازخوانی کنید (409 Conflict).',
      };
    }

    if (response.status === 422) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        endpoint,
        method,
        message: 'اطلاعات ارسالی با قوانین اعتبارسنجی سرور مطابقت ندارد (422 Unprocessable Entity).',
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        code: 'BACKEND_UNAVAILABLE',
        endpoint,
        method,
        message: `پاسخ غیرمنتظره از بک‌اند تدبیر دریافت شد (HTTP ${response.status}).`,
      };
    }

    const json = (await response.json().catch(() => null)) as T;
    return {
      ok: true,
      code: 'OK',
      endpoint,
      method,
      message: `عملیات «${operationLabelFa}» با تأیید سرور انجام شد.`,
      data: json,
    };
  } catch {
    return {
      ok: false,
      code: 'BACKEND_UNAVAILABLE',
      endpoint,
      method,
      message: `ارتباط با سرور بک‌اند (${endpoint}) برقرار نشد. وضعیت عملیات بدون تأیید سرور تغییر نکرد.`,
    };
  }
}
