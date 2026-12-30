// src/socket.js
import { io } from "socket.io-client";
import { base_Api_url } from "./utils/constant";

const socketUrl = base_Api_url.replace("/api/v1/", "");

const socket = io(socketUrl, {
  transports: ["websocket", "polling"],
  withCredentials: true,
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,
});

export default socket;
