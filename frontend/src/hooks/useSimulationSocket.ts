import { useEffect } from "react";
import { WS_URL } from "../simulation/api";
import type { SimulationSnapshot } from "../simulation/types";
import { useSimulationStore } from "../store/simulationStore";

export function useSimulationSocket() {
  const ingestSnapshot = useSimulationStore((state) => state.ingestSnapshot);
  const setConnection = useSimulationStore((state) => state.setConnection);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let cancelled = false;
    let retry: number | null = null;

    const connect = () => {
      setConnection("connecting");
      socket = new WebSocket(WS_URL);

      socket.onopen = () => setConnection("live");
      socket.onmessage = (event) => {
        const snapshot = JSON.parse(event.data) as SimulationSnapshot;
        ingestSnapshot(snapshot);
      };
      socket.onerror = () => setConnection("offline");
      socket.onclose = () => {
        if (cancelled) {
          return;
        }
        setConnection("offline");
        retry = window.setTimeout(connect, 1400);
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (retry !== null) {
        window.clearTimeout(retry);
      }
      socket?.close();
    };
  }, [ingestSnapshot, setConnection]);
}
