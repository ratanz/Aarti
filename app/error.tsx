"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-8 text-center">
      <div>
        <h2 className="text-2xl font-bold mb-4">Something went wrong</h2>
        <button
          onClick={() => reset()}
          className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black rounded-full font-medium transition-colors"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
