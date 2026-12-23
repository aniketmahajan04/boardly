import {
  ArrowDown,
  ArrowRight,
  Check,
  Circle,
  Copy,
  MousePointer2,
  Pencil,
  Share2,
  Shapes,
  Sparkles,
  Square,
  Workflow,
} from "lucide-react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { Logo } from "./components/auth/auth-layout";
import { ModeToggle } from "./components/mode-toggle";
import CanvasPage from "./pages/CanvasPage";
import Login from "./pages/Login";
import Register from "./pages/Register";
import { MovingLine } from "./components/hero/moving_line";

function CanvasPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[790px] text-left">
      {/*<div className="absolute -left-10 top-8 hidden h-20 w-20 rotate-[-12deg] items-center justify-center rounded-[45%_55%_48%_52%] bg-[#ff684f] text-white shadow-lg sm:flex">
        <Pencil className="h-7 w-7" />
      </div> */}
      {/* <div className="absolute -right-8 top-20 hidden h-16 w-16 rotate-12 items-center justify-center rounded-full bg-[#ae72ee] text-white shadow-lg sm:flex">
         <Sparkles className="h-6 w-6" />
      </div> */}
      <div className="overflow-hidden rounded-2xl border-[1px] border-foreground/90 bg-card shadow-[0_22px_70px_-30px_rgba(0,0,0,.32)]">
        <div className="flex h-11 items-center justify-between border-b px-3 sm:px-4">
          <div className="flex items-center gap-2">
            <span className="flex gap-1">
              <i className="h-2 w-2 rounded-full bg-[#ff684f]" />
              <i className="h-2 w-2 rounded-full bg-[#ffd34f]" />
              <i className="h-2 w-2 rounded-full bg-[#5ad49a]" />
            </span>
            <span className="ml-2 text-[10px] font-semibold sm:text-xs">
              A few ideas for Friday
            </span>
          </div>
          <div className="flex items-center gap-1 rounded-lg border px-2 py-1 text-[9px] font-medium">
            <Share2 className="h-3 w-3" /> Share board
          </div>
        </div>
        <div className="relative h-[250px] overflow-hidden bg-[#fffef9] [background-image:radial-gradient(#d7d3c8_0.7px,transparent_0.7px)] [background-size:14px_14px] sm:h-[330px]">
          <div className="absolute left-3 top-3 flex items-center gap-0.5 rounded-xl border bg-white p-1 shadow-md sm:left-4 sm:top-4">
            <span className="rounded-lg bg-[#dff7ef] p-2 text-[#248567]">
              <MousePointer2 className="h-3.5 w-3.5" />
            </span>
            <span className="p-2 text-slate-600">
              <Pencil className="h-3.5 w-3.5" />
            </span>
            <span className="p-2 text-slate-600">
              <Square className="h-3.5 w-3.5" />
            </span>
            <span className="p-2 text-slate-600">
              <Circle className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="absolute left-[12%] top-[33%] w-[34%] rotate-[-4deg] rounded-sm border border-[#e8b1d5] bg-[#ffd9f0] p-3 shadow-sm sm:p-4">
            <span className="text-[8px] font-bold uppercase tracking-widest text-[#a24c85]">
              Big idea
            </span>
            <p className="mt-1 text-xs font-semibold text-slate-800 sm:text-base">
              Make it feel simple ✨
            </p>
            <div className="mt-3 h-1 w-4/5 rounded bg-[#e8a4d0]" />
            <div className="mt-1.5 h-1 w-1/2 rounded bg-[#e8a4d0]" />
          </div>
          <div className="absolute right-[12%] top-[20%] flex h-[82px] w-[82px] rotate-[8deg] items-center justify-center rounded-full border-[3px] border-[#202020] bg-[#a6e4d0] text-2xl sm:h-[112px] sm:w-[112px] sm:text-4xl">
            ☀️
          </div>
          <div className="absolute bottom-[12%] left-[29%] rotate-[3deg] rounded-lg border border-[#e2d293] bg-[#fff0a8] px-3 py-2 shadow-sm sm:px-4 sm:py-3">
            <p className="text-[9px] font-bold uppercase tracking-widest text-[#947d20]">
              Next up
            </p>
            <p className="mt-1 text-[11px] font-semibold text-slate-800 sm:text-sm">
              Sketch the first draft
            </p>
          </div>
          <div className="absolute bottom-[17%] right-[14%] rotate-[-5deg] rounded-lg border border-[#9bc7ec] bg-[#d9edff] px-3 py-2 shadow-sm sm:px-4 sm:py-3">
            <p className="text-[10px] font-semibold text-slate-800">
              Love this direction!
            </p>
            <div className="mt-1 flex items-center gap-1 text-[8px] text-slate-500">
              <span className="grid h-4 w-4 place-items-center rounded-full bg-[#ff8c6b] text-white">
                M
              </span>
              Maya · just now
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between border-t px-3 py-2 text-[9px] text-muted-foreground sm:px-4">
          <span>
            Untitled board <span className="mx-1">·</span> Changes saved
          </span>
          <span>− &nbsp; 100% &nbsp; +</span>
        </div>
      </div>
    </div>
  );
}

function Home() {
  return (
    <div className="min-h-dvh px-0 py-0 dark:bg-[#171b22] sm:px-6 sm:py-7 lg:px-10 lg:py-4">
      <div className="mx-auto max-w-[1440px] overflow-hidden bg-[#fffef9] text-[#171717] shadow-sky-900/15 dark:bg-[#171b22] dark:text-[#f5f4f0]">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-9 sm:py-5">
          <Logo className="text-[#171717] dark:text-[#f5f4f0]" />
          <nav className="flex items-center gap-2 sm:gap-5">
            <a
              href="#features"
              className="hidden text-xs font-medium hover:opacity-60 sm:block"
            >
              Explore
            </a>
            <Link
              to="/login"
              className="hidden text-xs font-medium hover:opacity-60 sm:block"
            >
              Log in
            </Link>
            <Link
              to="/canvas"
              className="rounded-full border border-[#171717] px-3 py-2 text-[10px] font-semibold transition hover:bg-[#171717] hover:text-white dark:border-white/50 dark:hover:bg-white dark:hover:text-[#171b22] sm:px-4 sm:text-xs"
            >
              Open a board <ArrowRight className="ml-1 inline h-3 w-3" />
            </Link>
            <ModeToggle />
          </nav>
        </header>
        <main>
          <section className="relative overflow-hidden px-5 pb-12 pt-10 text-center sm:px-10 sm:pb-16 sm:pt-14 lg:pt-16">
            <div
              className="pointer-events-none absolute inset-x-0 top-[220px] h-[330px] opacity-35 sm:top-[230px]"
              aria-hidden
            >
              <MovingLine />
            </div>
            <div className="relative z-[1] mx-auto max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff0a8] px-3 py-1 text-[10px] font-semibold text-[#171717] sm:text-xs">
                <Sparkles className="h-3 w-3" /> A little space for big ideas
              </span>
              <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-semibold leading-[1.06] tracking-[-0.05em] sm:text-6xl lg:text-7xl">
                Think together.
                <br />
                Make{" "}
                <span className="relative inline-block">
                  something{" "}
                  <span className="absolute inset-x-0 bottom-1 -z-10 h-[35%] -rotate-1 bg-[#ffe36e] sm:bottom-2" />
                </span>{" "}
                great.
              </h1>
              <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-[#56534d] dark:text-[#c0c1c4] sm:mt-5 sm:text-base">
                A shared whiteboard for sketches, plans and the wonderfully
                unfinished ideas in between.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                <Link
                  to="/canvas"
                  className="rounded-full bg-[#171717] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#333] dark:bg-[#f5f4f0] dark:text-[#171b22] dark:hover:bg-white sm:px-6 sm:text-sm"
                >
                  Start a board <ArrowRight className="ml-2 inline h-4 w-4" />
                </Link>
                <Link
                  to="/register"
                  className="rounded-full border border-[#171717]/35 px-5 py-3 text-xs font-semibold transition hover:bg-white dark:border-white/35 dark:hover:bg-white/10 sm:px-6 sm:text-sm"
                >
                  Create an account
                </Link>
              </div>
            </div>
            <div className="relative z-[1] mx-auto mt-10 max-w-4xl sm:mt-14">
              <CanvasPreview />
            </div>
            <a
              href="#features"
              className="mt-9 inline-flex items-center gap-2 text-[10px] font-medium text-[#6e6b64] hover:text-black dark:text-[#b3b3b3] dark:hover:text-white"
            >
              Take a look around <ArrowDown className="h-3 w-3" />
            </a>
          </section>

          <section className="mx-auto grid max-w-5xl items-center gap-8 px-6 py-16 sm:px-10 md:grid-cols-2 md:gap-16 md:py-24">
            <div className="order-2 md:order-1">
              <div className="relative mx-auto max-w-md rounded-2xl bg-[#be83f3] p-5 sm:p-7">
                <div className="rounded-xl border-2 border-[#202020] bg-[#fffef9] p-4 shadow-lg sm:p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#202020]">
                      Your boards
                    </span>
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-[#be83f3] text-white">
                      +
                    </span>
                  </div>
                  {[
                    "Client launch",
                    "Weekend ideas",
                    "Team planning",
                    "Untitled board",
                  ].map((name, i) => (
                    <div
                      key={name}
                      className={`mb-2 flex items-center gap-2 rounded-lg px-3 py-2 text-[10px] font-medium ${i === 0 ? "bg-[#e9defa]" : "text-slate-500"}`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${["bg-[#ff745c]", "bg-[#f2c94c]", "bg-[#5ac9a2]", "bg-[#71bce8]"][i]}`}
                      />
                      <span className="text-[#202020] font-semibold">
                        {" "}
                        {name}
                      </span>
                      {i === 0 && (
                        <Check className="ml-auto h-3 w-3 text-[#202020]" />
                      )}
                    </div>
                  ))}
                  <div className="mt-4 flex items-center gap-2 border-t pt-3">
                    <div className="grid h-7 w-7 place-items-center rounded-full bg-[#ff856b] text-[9px] font-bold text-white">
                      A
                    </div>
                    <div>
                      <p className="text-[9px] font-semibold">Alex Morgan</p>
                      <p className="text-[8px] text-slate-500">
                        Your workspace
                      </p>
                    </div>
                    <Copy className="ml-auto h-3.5 w-3.5 text-slate-400" />
                  </div>
                </div>
                <span className="absolute -bottom-3 -right-3 rotate-6 rounded-md bg-[#fff0a8] px-3 py-1.5 text-[10px] font-semibold shadow-sm">
                  Keep it all together
                </span>
              </div>
            </div>
            <div className="order-1 md:order-2">
              <span className="rounded bg-[#f6e3ff] px-2 py-1 text-[10px] font-semibold text-[#171717]">
                Your space
              </span>
              <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">
                A board for every little spark.
              </h2>
              <p className="mt-3 max-w-md text-sm leading-6 text-[#66635c] dark:text-[#c0c1c4]">
                Keep ideas in their own place. Pick up where you left off, or
                share a board and bring someone into the picture.
              </p>
              <Link
                to="/canvas"
                className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#171717] px-4 py-2 text-[11px] font-semibold transition hover:bg-[#171717] hover:text-white dark:border-white/50 dark:hover:bg-white dark:hover:text-[#171b22]"
              >
                See how it works <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </section>

          <section
            id="features"
            className="bg-[#fff9e4] px-5 py-16 dark:bg-[#22242a] sm:px-10 sm:py-20"
          >
            <div className="mx-auto max-w-5xl">
              <div className="mx-auto mb-10 max-w-xl text-center">
                <span className="rounded bg-[#dff4e9] px-2 py-1 text-[10px] font-semibold text-[#171717]">
                  Made to flow
                </span>
                <h2 className="mt-4 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
                  Room to think out loud.
                </h2>
                <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#66635c] dark:text-[#c0c1c4]">
                  From the first rough sketch to a plan everyone understands,
                  Boardly keeps the process light.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <article className="flex min-h-52 flex-col justify-between overflow-hidden rounded-2xl bg-[#f9dcf2] p-5 sm:flex-row sm:items-center sm:p-7">
                  <div className="max-w-[230px]">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#fff4fc]">
                      <Pencil className="h-4 w-4" />
                    </span>
                    <h3 className="mt-3 text-lg font-semibold">
                      Draw it your way
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-[#57504f]">
                      Sketch freely, add shapes and make the canvas yours.
                    </p>
                  </div>
                  <div className="mt-5 flex -rotate-3 items-center gap-2 self-end rounded-xl border border-[#e6b8d9] bg-white p-3 shadow-sm sm:mt-0">
                    <span className="rounded-lg bg-[#dff7ef] p-2">
                      <MousePointer2 className="h-4 w-4" />
                    </span>
                    <span className="rounded-lg bg-[#fff0a8] p-2">
                      <Pencil className="h-4 w-4" />
                    </span>
                    <span className="rounded-lg bg-[#d9edff] p-2">
                      <Shapes className="h-4 w-4" />
                    </span>
                  </div>
                </article>
                <article className="flex min-h-52 flex-col justify-between overflow-hidden rounded-2xl bg-[#fff0b9] p-5 sm:flex-row sm:items-center sm:p-7">
                  <div className="max-w-[230px]">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#fff9dd]">
                      <Share2 className="h-4 w-4" />
                    </span>
                    <h3 className="mt-3 text-lg font-semibold">
                      Make it a shared thing
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-[#57504f]">
                      Invite someone in and work through an idea side by side.
                    </p>
                  </div>
                  <div className="mt-5 w-40 rotate-2 rounded-xl border border-[#e5d58e] bg-white p-3 shadow-sm sm:mt-0">
                    <div className="flex -space-x-1.5">
                      <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-[#ff856b] text-[9px] font-bold text-white">
                        A
                      </span>
                      <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-[#69c8a8] text-[9px] font-bold text-white">
                        M
                      </span>
                      <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-[#8b9ce8] text-[9px] font-bold text-white">
                        J
                      </span>
                    </div>
                    <p className="mt-2 text-[9px] font-semibold">
                      Your team is here
                    </p>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-[#eee]" />
                    <div className="mt-1 h-1.5 w-2/3 rounded-full bg-[#eee]" />
                  </div>
                </article>
              </div>
            </div>
          </section>
          <section className="px-5 py-16 text-center sm:py-20">
            <div className="mx-auto max-w-xl">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6e6b64] dark:text-[#b3b3b3]">
                <Workflow className="h-3.5 w-3.5" /> Your next idea starts here
              </span>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
                Make room for what’s next.
              </h2>
              <p className="mt-3 text-sm text-[#66635c] dark:text-[#c0c1c4]">
                Open a blank board and see where the idea takes you.
              </p>
              <Link
                to="/canvas"
                className="mt-6 inline-flex items-center rounded-full bg-[#171717] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#333] dark:bg-[#f5f4f0] dark:text-[#171b22] dark:hover:bg-white"
              >
                Open Boardly <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </div>
          </section>
        </main>
        <footer className="flex flex-col items-center justify-between gap-3 border-t border-[#171717]/10 px-5 py-5 text-[10px] text-[#77736b] dark:border-white/10 dark:text-[#b3b3b3] sm:flex-row sm:px-10">
          <Logo className="scale-90 origin-left text-[#171717] dark:text-[#f5f4f0]" />
          <span>A little space for big ideas.</span>
          <div className="flex gap-4">
            <Link to="/login" className="hover:text-black">
              Log in
            </Link>
            <Link to="/register" className="hover:text-black">
              Sign up
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/canvas" element={<CanvasPage />} />
      <Route path="/canvas/:drawingId" element={<CanvasPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
