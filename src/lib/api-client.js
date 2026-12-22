export function createApiClient({baseUrl = "", getHeaders = () => ({}), fetchImpl = fetch} = {}) {
  return async function request(path, options = {}) {
    const response = await fetchImpl(baseUrl + path, {
      ...options,
      headers: { ...getHeaders(), ...(options.headers || {}) },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Ошибка запроса");
    return payload;
  };
}
