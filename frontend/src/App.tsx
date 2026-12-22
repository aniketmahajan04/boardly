import { Link, Navigate, Route, Routes } from "react-router-dom";
import { Logo } from "./components/auth/auth-layout";
import { ModeToggle } from "./components/mode-toggle";
import { Button } from "./components/ui/button";
import CanvasPage from "./pages/CanvasPage";
import Login from "./pages/Login";
import Register from "./pages/Register";
import { MovingLine } from "./components/hero/moving_line";

function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <Logo />
        <ModeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-5 pb-16 sm:px-8">
        <div className="w-full max-w-xl space-y-8 text-center">
          <div className="space-y-4">
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
              Build agent workflows you can watch run.
            </h1>
            <p className="mx-auto max-w-md text-base text-muted-foreground sm:text-lg">
              Chain LLM calls, HTTP requests and approvals on a canvas, then
              follow every step as it executes.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button size="lg" className="h-11 px-8 text-base font-semibold">
              <Link to="/canvas">Open canvas</Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-11 px-8 text-base font-semibold"
            >
              <Link to="/login">Login</Link>
            </Button>
          </div>
          <MovingLine />
        </div>
      </main>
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
