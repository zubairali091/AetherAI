const API_URL = "http://127.0.0.1:8000";

export async function checkBackend() {
  const response = await fetch(`${API_URL}/api/status`);
  if (!response.ok) {
    throw new Error("Backend connection failed");
  }
  return await response.json();
}

export async function sendChatMessage(message, tool = "chat") {
  const response = await fetch(`${API_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message, tool }), // Ab "message" (singular)
  });

  if (!response.ok) {
    throw new Error("AI response failed");
  }

  return await response.json();
}