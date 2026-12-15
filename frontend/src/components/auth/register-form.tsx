import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { Field, FormAlert, PasswordInput } from "./auth-fields";
import { cn } from "../../lib/utils";
import { Input } from "../ui/input";
import { Button } from "../ui/button";

export const signupSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, "Enter your name")
            .max(100, "Keep it under 100 characters"),
        email: z
            .string()
            .min(1, "Enter your email")
            .email("Enter a valid email address"),
        password: z
            .string()
            .min(8, "Use at least 8 characters")
            .regex(/[A-Za-z]/, "Include at least one letter")
            .regex(/\d/, "Include at least one number"),
        confirmPassword: z.string().min(1, "Confirm your password"),
    })
    .refine((v) => v.password === v.confirmPassword, {
        path: ["confirmPassword"],
        message: "Passwords don't match",
    });
export type SignupValues = z.infer<typeof signupSchema>;

const strengthLabels = ["", "Weak", "Fair", "Good", "Strong"];
const strengthColors = [
    "",
    "bg-destructive",
    "bg-warning",
    "bg-primary",
    "bg-success",
];

function scorePassword(pw: string) {
    if (!pw) return 0;
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score++;
    return Math.max(score, 1);
}

function PasswordStrength({ password }: { password: string }) {
    const score = scorePassword(password);
    if (!score) return null;
    return (
        <div className="space-y-1.5 pt-1">
            <div className="grid grid-cols-4 gap-1.5" aria-hidden>
                {[1, 2, 3, 4].map((i) => (
                    <span
                        key={i}
                        className={cn(
                            "h-1.5 rounded-full bg-muted transition-colors",
                            i <= score && strengthColors[score],
                        )}
                    />
                ))}
            </div>
            <p aria-live="polite" className="text-xs text-muted-foreground">
                Password strength: {strengthLabels[score]}
            </p>
        </div>
    );
}

export function RegisterForm({
    onSubmit,
}: {
    onSubmit: (values: SignupValues) => Promise<void>;
}) {
    const [serverError, setServerError] = useState<string | null>(null);
    const {
        register,
        handleSubmit,
        watch,
        formState: { errors, isSubmitting },
    } = useForm<SignupValues>({ resolver: zodResolver(signupSchema) });

    const submit = handleSubmit(async (values) => {
        setServerError(null);
        try {
            await onSubmit(values);
        } catch (err) {
            setServerError(
                err instanceof Error ? err.message : "Something went wrong. Try again.",
            );
        }
    });

    const describe = (key: keyof SignupValues) =>
        errors[key] ? `${key}-error` : undefined;

    return (
        <form onSubmit={submit} noValidate className="space-y-5">
            {serverError && <FormAlert message={serverError} />}

            <Field label="Full name" htmlFor="name" error={errors.name?.message}>
                <Input
                    id="name"
                    autoComplete="name"
                    placeholder="Aniket Mahajan"
                    autoFocus
                    className="h-11"
                    aria-invalid={!!errors.name}
                    aria-describedby={describe("name")}
                    {...register("name")}
                />
            </Field>

            <Field label="Email" htmlFor="email" error={errors.email?.message}>
                <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="you@company.com"
                    className="h-11"
                    aria-invalid={!!errors.email}
                    aria-describedby={describe("email")}
                    {...register("email")}
                />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
                <div>
                    <Field
                        label="Password"
                        htmlFor="password"
                        error={errors.password?.message}
                    >
                        <PasswordInput
                            id="password"
                            autoComplete="new-password"
                            placeholder="8+ characters"
                            aria-invalid={!!errors.password}
                            aria-describedby={describe("password")}
                            {...register("password")}
                        />
                    </Field>
                </div>
                <Field
                    label="Confirm password"
                    htmlFor="confirmPassword"
                    error={errors.confirmPassword?.message}
                >
                    <PasswordInput
                        id="confirmPassword"
                        autoComplete="new-password"
                        placeholder="Repeat password"
                        aria-invalid={!!errors.confirmPassword}
                        aria-describedby={describe("confirmPassword")}
                        {...register("confirmPassword")}
                    />
                </Field>
            </div>
            <div className="-mt-2">
                <PasswordStrength password={watch("password") ?? ""} />
            </div>

            <Button
                type="submit"
                size="lg"
                className="h-11 w-full text-base font-semibold"
                disabled={isSubmitting}
            >
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isSubmitting ? "Creating account" : "Create account"}
            </Button>
        </form>
    );
}

export function RegisterFooter() {
    return (
        <>
            Already have an account?{" "}
            <Link
                to="/login"
                className="font-semibold text-primary underline-offset-4 hover:underline"
            >
                Sign in
            </Link>
        </>
    );
}

