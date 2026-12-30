import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import AuthForm from "../components/AuthForm";
import { AuthContext } from "../context/AuthContext";
import api from "../utils/api";

const SignupPage = () => {
  const { setIsAuthenticated, setCurrentUser } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleSignup = async ({ email, firstName, lastName, otp, action }) => {
    // STEP 1: Send OTP
    if (action === "send-otp") {
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        throw new Error("Please enter a valid email address.");
      }
      if (!firstName || !lastName) {
        throw new Error("Please enter both first name and last name.");
      }
      try {
        const response = await api.post("/users/signup", {
          email,
          firstName,
          lastName,
        });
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

    // STEP 2: Verify OTP
    if (action === "verify-otp") {
      if (!firstName || !lastName) {
        throw new Error("Please enter both first name and last name.");
      }
      try {
        const response = await api.post("/users/signup-verify", {
          email,
          otp,
          firstName,
          lastName,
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
        navigate("/");
        return { message: "Account created successfully!" };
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
        <AuthForm mode="signup" onSubmit={handleSignup} />
        <p className="text-center text-gray-400 text-sm">
          Already have an account?{" "}
          <button
            onClick={() => navigate("/login")}
            className="text-green-500 underline"
          >
            Login
          </button>
        </p>
      </div>
    </div>
  );
};

export default SignupPage;
