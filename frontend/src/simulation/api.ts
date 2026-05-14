export const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";
export const WS_URL = API_URL.replace(/^http/, "ws") + "/ws/simulation";

export type ControlPayload = {
  paused?: boolean;
  speed?: number;
  influence?: {
    action: string;
    amount?: number;
  };
};

export async function postControl(payload: ControlPayload) {
  await fetch(`${API_URL}/api/control`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function postReset(seed?: number) {
  const response = await fetch(`${API_URL}/api/reset`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ seed }),
  });
  return response.json();
}
