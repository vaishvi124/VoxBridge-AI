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

export async function streamChat(data, onToken, signal) {
    const response = await request("/api/chat/stream", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
      signal,
    });
  
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
  
    let buffer = "";
    let result = null;
  
    function processLine(line) {
      if (!line.trim()) return;
  
      const event = JSON.parse(line);
  
      if (event.type === "token") {
        onToken(event.token);
      }
  
      if (event.type === "error") {
        throw new Error(event.error);
      }
  
      if (event.type === "done") {
        result = event;
      }
    }
  
    try {
      while (true) {
        const { done, value } = await reader.read();
  
        if (done) break;
  
        buffer += decoder.decode(value, {
          stream: true,
        });
  
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
  
        for (const line of lines) {
          processLine(line);
        }
      }
  
      buffer += decoder.decode();
  
      if (buffer.trim()) {
        processLine(buffer);
      }
  
      if (!result) {
        throw new Error("Response stream interrupted");
      }
  
      return result;
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  }
  