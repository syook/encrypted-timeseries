const { Server } = require("socket.io");

function createSocketIoServer(httpServer, { corsOrigin = "*" } = {}) {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
    },
  });

  io.on("connection", (socket) => {
    // eslint-disable-next-line no-console
    console.log(`[listener] frontend connected: ${socket.id}`);
  });

  return io;
}

module.exports = { createSocketIoServer };

