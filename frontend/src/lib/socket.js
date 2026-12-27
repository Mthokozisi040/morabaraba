import { io } from "socket.io-client";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  undefined;

export async function createSocket(getToken) {
  return io(SOCKET_URL, {
    transports: ["polling", "websocket"],
    withCredentials: true,
    auth: (cb) => {
      Promise.resolve(typeof getToken === "function" ? getToken() : null)
        .then((token) => cb({ token: token || null }))
        .catch(() => cb({ token: null }));
    },
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });
}