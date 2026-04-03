import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";

const DEFAULT_SOCKET_IO_URL = "http://localhost:3001";

function formatTime(ts) {
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString();
  } catch {
    return String(ts);
  }
}

export default function App() {
  const [records, setRecords] = useState([]);
  const [stats, setStats] = useState({
    successRate: 0,
    validTokens: 0,
    totalTokens: 0,
  });

  const socketUrl = useMemo(() => {
    return import.meta.env.VITE_SOCKET_IO_URL || DEFAULT_SOCKET_IO_URL;
  }, []);

  useEffect(() => {
    const socket = io(socketUrl, {
      transports: ["websocket"],
    });

    socket.on("connect", () => {
      // eslint-disable-next-line no-console
      console.log(`[frontend] connected to ${socketUrl}`);
    });

    socket.on("record", (record) => {
      setRecords((prev) => {
        const next = [record, ...prev];
        // Keep UI responsive by capping records.
        return next.slice(0, 200);
      });
    });

    socket.on("stats", (nextStats) => {
      setStats(nextStats || stats);
    });

    socket.on("connect_error", (err) => {
      // eslint-disable-next-line no-console
      console.error("[frontend] socket connect_error:", err?.message || err);
    });

    return () => {
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socketUrl]);

  return (
    <div className="page">
      <header className="header">
        <h1>Encrypted Time Series</h1>
        <div className="stats">
          <div>
            Success Rate: <strong>{stats.successRate}%</strong>
          </div>
          <div>
            Valid: <strong>{stats.validTokens}</strong> / Total:{" "}
            <strong>{stats.totalTokens}</strong>
          </div>
        </div>
      </header>

      <main className="main">
        <h2>Incoming Records</h2>
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Name</th>
                <th>Origin</th>
                <th>Destination</th>
              </tr>
            </thead>
            <tbody>
              {records.length === 0 ? (
                <tr>
                  <td colSpan="4" className="muted">
                    Waiting for data...
                  </td>
                </tr>
              ) : (
                records.map((r, idx) => (
                  <tr key={`${r.name}-${r.timestamp}-${idx}`}>
                    <td>{formatTime(r.timestamp)}</td>
                    <td>{r.name}</td>
                    <td>{r.origin}</td>
                    <td>{r.destination}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}

