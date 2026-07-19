import axios from 'axios';
import type { AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL, ROUTES } from '../constants';
import { API_ROUTES } from '../constants/apiRoutes';
import { v4 as uuidv4 } from 'uuid';
import { getAccessToken, setAccessToken, clearAccessToken } from './auth';
import { logger } from '../lib/logger';
import type { ApiResponse } from '../types/common';

const log = logger.child('api');

// The request interceptor stamps a start time on the config so the response
// interceptor can report round-trip latency. Axios's config type doesn't know
// about it, so we widen it locally instead of reaching for `any`.
type TimedRequestConfig = InternalAxiosRequestConfig & { metadata?: { startedAt: number } };

export const apiClient = axios.create({
    baseURL: API_BASE_URL,
    // Send the httpOnly refresh cookie with requests (needed for /admin/refresh).
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Bare client used only for the refresh call, so it doesn't recurse through the
// apiClient response interceptor below.
const refreshClient = axios.create({ baseURL: API_BASE_URL, withCredentials: true });

export const getResumeDownloadUrl = () => {
    return `${API_BASE_URL}${API_ROUTES.PROFILE_RESUME_DOWNLOAD}`;
};

/**
 * Typed façade over `apiClient`. The response interceptor below unwraps every
 * AxiosResponse to its `ApiResponse` envelope (`response.data`), so callers never
 * see an AxiosResponse. We encode that in the return type via axios's third
 * generic (`R`), which lets every call site get real types with zero casting.
 */
export const api = {
    get: <T = unknown>(url: string, config?: AxiosRequestConfig) =>
        apiClient.get<T, ApiResponse<T>>(url, config),
    post: <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
        apiClient.post<T, ApiResponse<T>>(url, data, config),
    put: <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
        apiClient.put<T, ApiResponse<T>>(url, data, config),
    delete: <T = unknown>(url: string, config?: AxiosRequestConfig) =>
        apiClient.delete<T, ApiResponse<T>>(url, config),
};

// Attempt to mint a new access token from the refresh cookie. Returns true on success.
export const tryRefresh = async (): Promise<boolean> => {
    try {
        const resp = await refreshClient.post<ApiResponse<{ access_token?: string }>>(API_ROUTES.ADMIN_REFRESH);
        const token = resp.data?.data?.access_token;
        if (token) {
            setAccessToken(token);
            return true;
        }
        return false;
    } catch {
        clearAccessToken();
        return false;
    }
};

// Download an authenticated file (e.g. CSV export) as a blob and trigger a save.
// Bypasses the JSON-unwrapping flow by requesting responseType 'blob'.
export const downloadFile = async (endpoint: string, filename: string) => {
    // The response interceptor unwraps to response.data; for a blob response
    // that unwrapped value is the Blob itself (encoded via axios's `R` generic).
    const blob = await apiClient.get<Blob, Blob>(endpoint, { responseType: 'blob' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
};

apiClient.interceptors.request.use((config) => {
    // Add correlation ID
    if (!config.headers['X-Correlation-ID']) {
        config.headers['X-Correlation-ID'] = `UI-${uuidv4()}`;
    }

    // Attach the in-memory JWT access token if available
    const token = getAccessToken();
    if (token) {
        config.headers['Authorization'] = `Bearer ${token}`;
    }

    // For file uploads, remove the default application/json Content-Type so the
    // browser sets multipart/form-data WITH the boundary token — otherwise the
    // server can't parse the file and rejects the request (422 Validation failed).
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
        config.headers.delete('Content-Type');
    }

    // Stamp a start time so the response interceptor can report round-trip latency.
    (config as TimedRequestConfig).metadata = { startedAt: performance.now() };
    log.debug(`→ ${config.method?.toUpperCase()} ${config.url}`, {
        correlationId: config.headers['X-Correlation-ID'],
    });

    return config;
}, (error) => {
    log.error('request setup failed', error);
    return Promise.reject(error);
});

apiClient.interceptors.response.use((response) => {
    const startedAt = (response.config as TimedRequestConfig)?.metadata?.startedAt;
    const ms = startedAt ? Math.round(performance.now() - startedAt) : undefined;
    log.debug(
        `← ${response.status} ${response.config.method?.toUpperCase()} ${response.config.url}${ms != null ? ` (${ms}ms)` : ''}`,
    );
    return response.data; // we assume all responses follow APIResponse schema
}, async (error) => {
    const original = error.config || {};
    const status = error.response?.status;
    const url: string = original.url || '';
    const startedAt = (original as TimedRequestConfig)?.metadata?.startedAt;
    const ms = startedAt ? Math.round(performance.now() - startedAt) : undefined;
    const serverMessage = error.response?.data?.message || error.response?.data?.detail || error.message;
    log.warn(
        `✗ ${status ?? 'ERR'} ${original.method?.toUpperCase() ?? ''} ${url}${ms != null ? ` (${ms}ms)` : ''}`,
        { message: serverMessage },
    );
    const isAuthRoute = url.includes(API_ROUTES.ADMIN_REFRESH) || url.includes(API_ROUTES.ADMIN_LOGIN);

    // On a 401, try a one-shot refresh and replay the original request.
    if (status === 401 && !original._retry && !isAuthRoute) {
        original._retry = true;
        const refreshed = await tryRefresh();
        if (refreshed) {
            original.headers = original.headers || {};
            original.headers['Authorization'] = `Bearer ${getAccessToken()}`;
            return apiClient(original);
        }
        // Refresh failed: drop the session and bounce to login for admin routes.
        clearAccessToken();
        if (window.location.pathname.startsWith('/admin') && window.location.pathname !== ROUTES.ADMIN_LOGIN) {
            window.location.href = ROUTES.ADMIN_LOGIN;
        }
    }

    return Promise.reject(new Error(serverMessage || 'An unexpected error occurred'));
});
