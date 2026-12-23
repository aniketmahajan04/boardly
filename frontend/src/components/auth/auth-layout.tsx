import { ArrowLeft, Sparkles, Workflow } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "../../lib/utils";
import { ModeToggle } from "../mode-toggle";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      className={cn("inline-flex items-center gap-2.5 font-bold tracking-tight", className)}
    >
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#171717] text-white">
        <Workflow className="h-5 w-5" />
      </span>
      <span className="text-lg">Boardly</span>
    </Link>
  );
}

type AuthLayoutProps = {
  title: string;
  description: string;
  children: React.ReactNode;
  footer: React.ReactNode;
};

export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="min-h-dvh bg-[#fffef9] text-[#171717] dark:bg-[#171b22] dark:text-[#f5f4f0]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-9 sm:py-5">
        <Logo />
        <div className="flex items-center gap-3">
          <Link to="/" className="hidden items-center gap-1 text-xs font-medium text-[#66635c] hover:text-[#171717] dark:text-[#c0c1c4] dark:hover:text-white sm:inline-flex">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to home
          </Link>
          <ModeToggle />
        </div>
      </header>

      <main className="relative mx-auto flex min-h-[calc(100dvh-76px)] max-w-6xl items-center justify-center overflow-hidden px-5 py-10 sm:px-9">
        <div aria-hidden className="pointer-events-none absolute left-[8%] top-[12%] hidden h-24 w-24 rotate-[-10deg] rounded-2xl border border-[#e8b1d5] bg-[#ffd9f0] sm:block" />
        <div aria-hidden className="pointer-events-none absolute bottom-[13%] right-[8%] hidden h-20 w-20 rotate-[12deg] rounded-full border-2 border-[#202020] bg-[#a6e4d0] sm:block" />
        <section className="relative z-[1] w-full max-w-md rounded-2xl border border-[#171717]/15 bg-white p-6 shadow-[0_22px_70px_-38px_rgba(23,23,23,.35)] sm:p-9 dark:border-white/15 dark:bg-[#20242c]">
          <div className="mb-7 space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff0a8] px-3 py-1 text-[10px] font-semibold text-[#171717] sm:text-xs">
              <Sparkles className="h-3 w-3" /> A little space for big ideas
            </span>
            <h1 className="text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">{title}</h1>
            <p className="text-sm leading-6 text-[#66635c] dark:text-[#c0c1c4]">{description}</p>
          </div>
          {children}
          <p className="mt-6 text-center text-sm text-[#66635c] dark:text-[#c0c1c4]">{footer}</p>
        </section>
      </main>
    </div>
  );
}
