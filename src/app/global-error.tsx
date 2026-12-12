"use client";

/** Last-resort boundary (the root layout itself failed). Self-contained: no app CSS or components can be assumed. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#0a0e14",
          color: "#e6e8ec",
          fontFamily: "system-ui, sans-serif",
          padding: "1.5rem",
        }}
      >
        <div role="alert" style={{ maxWidth: "28rem" }}>
          <h1 style={{ fontSize: "1.75rem", margin: 0 }}>Something went wrong</h1>
          <p style={{ color: "#9aa4b5", lineHeight: 1.6 }}>
            The site couldn&apos;t be displayed. Please try again in a moment.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              background: "#00e5a0",
              color: "#0a0e14",
              border: 0,
              borderRadius: 6,
              padding: "0.7rem 1.2rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
