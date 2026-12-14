import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-6 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-primary text-lg font-black text-white">
        S
      </span>
      <h1 className="mt-5 text-2xl font-bold">That campus route is not here</h1>
      <p className="mt-2 text-sm text-muted">
        The shell only knows the three registered feature paths. Check the tab
        bar or head back to the dashboard.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-pill bg-primary px-5 text-sm font-semibold text-white"
      >
        Back to dashboard
      </Link>
    </div>
  );
}
