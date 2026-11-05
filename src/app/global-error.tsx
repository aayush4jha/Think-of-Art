"use client"

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-IN">
      <body style={{ fontFamily: "Georgia, serif", background: "#fbfaf7", color: "#1b1a18", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontWeight: 500 }}>Something went wrong</h1>
          <p style={{ fontFamily: "system-ui, sans-serif", color: "#6f6a62" }}>Please refresh the page.</p>
          <button onClick={reset} style={{ marginTop: 16, padding: "12px 24px", background: "#1b1a18", color: "#fbfaf7", border: 0, cursor: "pointer" }}>Try again</button>
        </div>
      </body>
    </html>
  )
}
