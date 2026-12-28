export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || data.error || "Request failed") as Error & {
      status?: number;
      unavailable?: boolean;
      envVar?: string;
    };
    error.status = response.status;
    error.unavailable = data.unavailable;
    error.envVar = data.envVar;
    throw error;
  }
  return data as T;
}
