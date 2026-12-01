import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#060b14] p-6 text-center text-slate-100">
      <h1 className="text-2xl font-bold text-white">404 &mdash; Sector Not Found</h1>
      <p className="mt-2 text-sm text-slate-300">
        The requested DisasterAI route does not exist.
      </p>
      <Link
        href="/"
        className="mt-4 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400"
      >
        Return to Command Dashboard
      </Link>
    </main>
  );
}
