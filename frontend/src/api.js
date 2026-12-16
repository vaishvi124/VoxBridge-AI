export const API =
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:8080";

export async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, options);

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));

    throw new Error(
      data.error || `Request failed: ${response.status}`
    );
  }

  return response;
}

export async function postJSON(path, data) {
  const response = await request(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  return response.json();
}