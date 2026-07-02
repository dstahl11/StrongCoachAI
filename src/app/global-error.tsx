"use client";

// Catches errors thrown by the root layout itself; must render its own <html>.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          display: "flex",
          minHeight: "100vh",
          alignItems: "center",
          justifyContent: "center",
          background: "#f3f4f6",
          color: "#111827",
        }}
      >
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 18, fontWeight: 700 }}>StrongCoach hit an error</h1>
          <p style={{ marginTop: 8, fontSize: 14, color: "#6b7280" }}>
            {error.digest ? `Digest ${error.digest}. ` : ""}Try reloading.
          </p>
          <button
            onClick={reset}
            style={{
              marginTop: 16,
              padding: "8px 16px",
              borderRadius: 8,
              background: "#1d54d6",
              color: "#fff",
              fontSize: 14,
              fontWeight: 600,
              border: 0,
              cursor: "pointer",
            }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
