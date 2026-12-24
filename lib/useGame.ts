"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";

/** One socket per screen. `hello` runs on every (re)connect to re-establish identity. */
export function useGame<S extends { serverNow: number }>(hello: (s: Socket) => void) {
  const [state, setState] = useState<S | null>(null);
  const [online, setOnline] = useState(false);
  const socket = useRef<Socket | null>(null);
  const offset = useRef(0); // server clock minus this device's clock
  const helloRef = useRef(hello);
  helloRef.current = hello;

  useEffect(() => {
    const s = io({ transports: ["websocket", "polling"] });
    socket.current = s;
    s.on("connect", async () => {
      setOnline(true);
      // half the round trip is the best estimate of one-way delay
      const sent = Date.now();
      const { now } = await s.emitWithAck("time", {});
      offset.current = now + (Date.now() - sent) / 2 - Date.now();
      helloRef.current(s);
    });
    s.on("disconnect", () => setOnline(false));
    s.on("state", (v: S) => setState(v));
    return () => { s.disconnect(); };
  }, []);

  const send = useCallback(async (event: string, payload: object = {}): Promise<any> => {
    try {
      return await socket.current!.timeout(8000).emitWithAck(event, payload);
    } catch {
      return { error: "No connection. Try again." };
    }
  }, []);

  return { state, setState, online, send, socket, offset };
}

export function useSecondsLeft(endsAt: number | null | undefined, pausedMs: number | null | undefined, offset: { current: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(id);
  }, []);
  const ms = pausedMs ?? (endsAt ? endsAt - (Date.now() + offset.current) : 0);
  return Math.max(0, Math.ceil(ms / 1000));
}
