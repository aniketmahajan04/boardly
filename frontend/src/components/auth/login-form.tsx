import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { Field, FormAlert, PasswordInput } from "./auth-fields";
import { Button } from "../ui/button";
import { Input } from "../ui/input";

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Enter your email")
    .email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
export type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm({
  onSubmit,
}: {
  onSubmit: (values: LoginValues) => Promise<void>;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const submit = handleSubmit(
    async (values: { email: string; password: string }) => {
      setServerError(null);
      try {
        await onSubmit(values);
      } catch (err) {
        setServerError(
          err instanceof Error
            ? err.message
            : "Something went wrong. Try again.",
        );
      }
    },
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {serverError && <FormAlert message={serverError} />}

      <Field label="Email" htmlFor="email" error={errors.email?.message}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@company.com"
          autoFocus
          className="h-11"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        error={errors.password?.message}
      >
        <PasswordInput
          id="password"
          autoComplete="current-password"
          placeholder="Your password"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
      </Field>

      <Button
        type="submit"
        size="lg"
        className="h-11 w-full rounded-full bg-[#171717] text-base font-semibold text-white hover:bg-[#333] dark:bg-[#f5f4f0] dark:text-[#171b22] dark:hover:bg-white"
        disabled={isSubmitting}
      >
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isSubmitting ? "Logging" : "Login"}
      </Button>
    </form>
  );
}

export function LoginFooter() {
  return (
    <>
      New to Boardly?{" "}
      <Link
        to="/register"
        className="font-semibold text-[#171717] underline-offset-4 hover:underline dark:text-white"
      >
        Create an account
      </Link>
    </>
  );
}
