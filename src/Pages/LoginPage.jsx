import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import AuthForm from "../components/AuthForm";
import { AuthContext } from "../context/AuthContext";
import api from "../utils/api";

const LoginPage = () => {
  const { setIsAuthenticated, setCurrentUser } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogin = async ({ email, otp, action }) => {
    // Step 1: Send OTP
    if (action === "send-otp") {
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        throw new Error("Please enter a valid email address.");
      }
      try {
        const response = await api.post("/users/login", { email });
        return {
          message: response.data.message || "OTP sent to your email",
          devOtp: response.data.data?.devOtp || "",
        };
      } catch (error) {
        throw new Error(
          error.response?.data?.message ||
            "Failed to send OTP. Please try again."
        );
      }
    }

    // Step 2: Verify OTP
    if (action === "verify-otp") {
      try {
        const response = await api.post("/users/verify_otp", {
          email,
          otp,
          fcmToken: "noToken",
        });
        const userData = response.data.data;
        const { accessToken, refreshToken, _id } = userData;
        localStorage.setItem("accessToken", accessToken);
        localStorage.setItem("refreshToken", refreshToken);
        localStorage.setItem("userId", _id);
        localStorage.setItem("isAuthenticated", "true");
        setCurrentUser(userData);
        setIsAuthenticated(true);
        return { message: "Login successful!" };
      } catch (error) {
        throw new Error(
          error.response?.data?.message ||
            "Failed to verify OTP. Please try again."
        );
      }
    }

    throw new Error("Unknown action");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#111b21] px-4">
      <div className="w-full max-w-md space-y-4">
        <AuthForm
          mode="login"
          onSubmit={async (data) => {
            const result = await handleLogin(data);
            if (
              data.action === "verify-otp" &&
              result.message.includes("successful")
            ) {
              navigate("/");
            }
            return result;
          }}
        />
        <p className="text-center text-gray-400 text-sm">
          Don’t have an account?{" "}
          <button
            onClick={() => navigate("/signup")}
            className="text-green-500 underline"
          >
            Sign up
          </button>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
