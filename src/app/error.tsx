"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="studio min-h-screen grid place-items-center"><div>
    <h1 className="text-3xl mb-6">Unable to load this page.</h1>
    <button className="action" onClick={reset}>Try again</button>
    <a className="ml-6" href="/">Home</a>
  </div></main>;
}
