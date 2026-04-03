const net = require("net");

function createTcpClient({ host, port, reconnectDelayMs = 2000 }) {
  let socket = null;
  let isConnected = false;

  function connect() {
    socket = net.createConnection({ host, port });

    socket.on("connect", () => {
      isConnected = true;
      // Connection-only client; no protocol messages expected from server.
      // Keep socket open and stream writes.
      // eslint-disable-next-line no-console
      console.log(`[emitter] connected to ${host}:${port}`);
    });

    socket.on("error", (err) => {
      isConnected = false;
      // eslint-disable-next-line no-console
      console.error(`[emitter] TCP error: ${err?.message || err}`);
      try {
        socket.destroy();
      } catch {
        // ignore
      }
      scheduleReconnect();
    });

    socket.on("close", () => {
      isConnected = false;
      // eslint-disable-next-line no-console
      console.log("[emitter] TCP connection closed; reconnecting...");
      scheduleReconnect();
    });
  }

  function scheduleReconnect() {
    setTimeout(() => {
      connect();
    }, reconnectDelayMs);
  }

  function write(data) {
    if (!isConnected || !socket) return false;
    socket.write(data);
    return true;
  }

  return {
    connect,
    write,
  };
}

module.exports = { createTcpClient };

