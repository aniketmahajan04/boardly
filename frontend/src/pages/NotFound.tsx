import { ArrowRight, ArrowLeft } from "lucide-react";
import { Logo } from "../components/auth/auth-layout";
import { ModeToggle } from "../components/mode-toggle";
import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="min-h-dvh bg-[#fffef9] px-5 text-[#171717] dark:bg-[#171b22] dark:text-[#f5f4f0] sm:px-8">
      <header className="mx-auto flex max-w-6xl items-center justify-between py-4 sm:py-5">
        <Logo className="text-[#171717] dark:text-[#f5f4f0]" />
        <ModeToggle />
      </header>
      <main className="relative mx-auto flex min-h-[calc(90dvh-74px)] max-w-6xl items-center justify-center overflow-hidden py-12 text-center">
        <div
          aria-hidden
          className="pointer-events-none absolute left-[12%] top-[17%] hidden h-24 w-24 rotate-[-10deg] rounded-2xl border border-[#e8b1d5] bg-[#ffd9f0] sm:block"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-[16%] right-[12%] hidden h-20 w-20 rotate-[12deg] rounded-full border-2 border-[#202020] bg-[#a6e4d0] sm:block"
        />
        <section className="relative z-[1] max-w-lg">
          <span className="inline-flex items-center rounded-full text-[#171717] bg-[#fff0a8] px-3 py-1 text-xs font-semibold">
            404 · Lost your place?
          </span>
          <h1 className="mt-5 text-6xl font-semibold tracking-[-0.07em] sm:text-8xl">
            Oops!
          </h1>
          <p className="mt-3 text-xl font-semibold tracking-tight sm:text-2xl">
            This page isn’t on the board.
          </p>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[#66635c] dark:text-[#c0c1c4]">
            The link may be out of date, or this address might not exist. Let’s
            get you back to your ideas.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/"
              className="rounded-full bg-[#171717] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#333] dark:bg-[#f5f4f0] dark:text-[#171b22] dark:hover:bg-white"
            >
              <ArrowLeft className="mr-2 inline h-4 w-4" /> Back to home
            </Link>
            <Link
              to="/canvas"
              className="rounded-full border border-[#171717]/35 px-5 py-3 text-sm font-semibold transition hover:bg-white dark:border-white/35 dark:hover:bg-white/10"
            >
              Open a board <ArrowRight className="ml-2 inline h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
