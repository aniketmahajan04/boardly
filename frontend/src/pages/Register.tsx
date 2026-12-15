import { useNavigate } from "react-router-dom";
import { RegisterFooter, RegisterForm } from "../components/auth/register-form";
import { AuthLayout } from "../components/auth/auth-layout";

export default function Register() {
  const navigate = useNavigate();

  async function handleSignup() {
    try {
      await authService.register({ username, email, password });
      navigate("/login");
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }

  return (
    <AuthLayout
      title="Create you account"
      description="just lame"
      footer={<RegisterFooter />}
    >
      <RegisterForm onSubmit={handleSignup} />
    </AuthLayout>
  );
}
