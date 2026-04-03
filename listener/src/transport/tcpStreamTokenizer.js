function createTcpStreamTokenizer(socket, onToken) {
  let buffer = "";

  function processBuffer() {
    const parts = buffer.split("|");
    // Keep last part as leftover (it may be incomplete).
    buffer = parts.pop() || "";

    for (const token of parts) {
      if (!token) continue;
      try {
        onToken(token);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(`[listener] onToken error: ${err?.message || err}`);
      }
    }
  }

  socket.on("data", (chunk) => {
    // Encrypted tokens are ASCII-ish (hex/base64), so utf8 decoding is fine here.
    buffer += chunk.toString("utf8");
    processBuffer();
  });

  socket.on("error", (err) => {
    // eslint-disable-next-line no-console
    console.error(`[listener] TCP socket error: ${err?.message || err}`);
  });

  socket.on("end", () => {
    // Process any trailing token without a delimiter.
    if (buffer) {
      try {
        onToken(buffer);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(`[listener] onToken trailing error: ${err?.message || err}`);
      }
    }
  });
}

module.exports = { createTcpStreamTokenizer };

