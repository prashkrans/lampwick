"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main>
      <section className="card center-text">
        <h2>Something went wrong on this screen</h2>
        <p>Your recorded time is saved. Try again, or reload the page.</p>
        <button className="primary" onClick={reset}>Try again</button>
      </section>
    </main>
  );
}
