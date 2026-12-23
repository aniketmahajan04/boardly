import { useNavigate } from "react-router-dom";
import {
  RegisterFooter,
  RegisterForm,
  type RegisterValues,
} from "../components/auth/register-form";
import { AuthLayout } from "../components/auth/auth-layout";
import { authService } from "../services/auth";
import { getErrorMessage } from "./Login";

export default function Register() {
  const navigate = useNavigate();

  async function handleSignup({ username, email, password }: RegisterValues) {
    try {
      await authService.register({ username, email, password });
      navigate("/login");
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }

  return (
    <AuthLayout
      title="Make room for ideas."
      description="Create an account and start sketching, planning and thinking together."
      footer={<RegisterFooter />}
    >
      <RegisterForm onSubmit={handleSignup} />
    </AuthLayout>
  );
}
