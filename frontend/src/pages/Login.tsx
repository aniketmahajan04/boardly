import { useNavigate } from "react-router-dom";
import axios from "axios";
import { authService } from "../services/auth";
import { AuthLayout } from "../components/auth/auth-layout";
import {
  LoginFooter,
  LoginForm,
  type LoginValues,
} from "../components/auth/login-form";

export function getErrorMessage(err: unknown) {
  if (axios.isAxiosError(err)) {
    if (!err.response)
      return "Can't reach the server. Check your connection and try again.";
    return err.response.data?.message ?? "Email or password is incorrect.";
  }
  return "Something went wrong. Try again.";
}

export default function Login() {
  const navigate = useNavigate();

  async function handleLogin(values: LoginValues) {
    try {
      await authService.login(values);
      navigate("/canvas");
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      description="Pick up where you left off and keep your ideas moving."
      footer={<LoginFooter />}
    >
      <LoginForm onSubmit={handleLogin} />
    </AuthLayout>
  );
}
