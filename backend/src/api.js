// frontend/src/api.js
import { io } from "socket.io-client";

export const API_BASE = "http://localhost:5000/api";

// socket client (single shared)
export const socket = io("http://localhost:5000");

// small helper
export async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) return null;
  return res.json();
}

export async function apiPost(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}
