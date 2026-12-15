import { Workflow } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "../../lib/utils";
import { ModeToggle } from "../mode-toggle";

export function Logo({
    className,
    inverted,
}: {
    className?: string;
    inverted?: boolean;
}) {
    return (
        <Link
            to="/"
            className={cn(
                "inline-flex items-center gap-2.5 font-bold tracking-tight",
                className,
            )}
        >
            <span
                className={cn(
                    "grid h-9 w-9 place-items-center rounded-xl",
                    inverted
                        ? "bg-cyan-400 text-slate-950"
                        : "bg-primary text-primary-foreground",
                )}
            >
                <Workflow className="h-5 w-5" />
            </span>
            <span className="text-lg">FlowAgent</span>
        </Link>
    );
}

function BrandPanel() {
    return (
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand p-10 text-white lg:flex xl:p-14">
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_85%_0%,hsl(190_90%_45%/0.2),transparent)]"
            />
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 [background-image:radial-gradient(hsl(0_0%_100%/0.07)_1px,transparent_1px)] [background-size:22px_22px]"
            />

            <Logo inverted className="relative text-white" />

            <div className="relative space-y-10">
                <div className="max-w-md space-y-3">
                    <h2 className="text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
                        Build agent workflows you can watch run.
                    </h2>
                    <p className="text-base leading-relaxed text-slate-300">
                        Chain LLM calls, HTTP requests and approvals on a canvas, then
                        follow every step, token and cost as it executes.
                    </p>
                </div>
            </div>

            <p className="relative text-sm text-slate-400">
                Open source under the MIT license.
            </p>
        </aside>
    );
}

type AuthLayoutProps = {
    title: string;
    description: string;
    children: React.ReactNode;
    footer: React.ReactNode;
};

export function AuthLayout({
    title,
    description,
    children,
    footer,
}: AuthLayoutProps) {
    return (
        <div className="grid min-h-dvh lg:grid-cols-[5fr_6fr]">
            <BrandPanel />

            <div className="flex min-h-dvh flex-col">
                <header className="flex items-center justify-between px-5 py-4 sm:px-8 lg:justify-end">
                    <Logo className="lg:hidden" />
                    <ModeToggle />
                </header>

                <main className="flex flex-1 items-center justify-center px-5 pb-10 sm:px-8">
                    <div className="w-full max-w-md sm:rounded-2xl sm:border sm:bg-card sm:p-8 sm:shadow-sm">
                        <div className="mb-8 space-y-2">
                            <h1 className="text-2xl font-bold tracking-tight sm:text-[1.65rem]">
                                {title}
                            </h1>
                            <p className="text-sm leading-relaxed text-muted-foreground">
                                {description}
                            </p>
                        </div>
                        {children}
                        <p className="mt-6 text-center text-sm text-muted-foreground">
                            {footer}
                        </p>
                    </div>
                </main>
            </div>
        </div>
    );
}