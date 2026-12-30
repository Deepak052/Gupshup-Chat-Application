import { useState, useRef } from "react";
import { ArrowLeft } from "lucide-react";

const AuthForm = ({ mode = "login", onSubmit }) => {
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [step, setStep] = useState(1);
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [devOtp, setDevOtp] = useState("");

  const otpRefs = useRef([]);

  const handleOtpChange = (index, value) => {
    const cleaned = value.replace(/\D/g, "");
    if (!cleaned) {
      const updatedOtp = [...otpDigits];
      updatedOtp[index] = "";
      setOtpDigits(updatedOtp);
      return;
    }

    // Support pasting multiple digits
    if (cleaned.length > 1) {
      const updatedOtp = [...otpDigits];
      for (let i = 0; i < 6 && i + index < 6; i++) {
        if (cleaned[i]) updatedOtp[index + i] = cleaned[i];
      }
      setOtpDigits(updatedOtp);
      const nextIndex = Math.min(index + cleaned.length, 5);
      otpRefs.current[nextIndex]?.focus();
      return;
    }

    const updatedOtp = [...otpDigits];
    updatedOtp[index] = cleaned;
    setOtpDigits(updatedOtp);

    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const updatedOtp = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i++) {
      updatedOtp[i] = pasted[i];
    }
    setOtpDigits(updatedOtp);
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleOtpKeyDown = (e, index) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
    if (e.key === "Enter" && otpDigits.join("").length === 6) {
      handleSubmit(e);
    }
  };

  const handleResendOtp = async () => {
    setError("");
    setInfo("");
    setLoading(true);
    const isSignup = mode === "signup";
    try {
      const res = await onSubmit({
        email,
        firstName: isSignup ? firstName : undefined,
        lastName: isSignup ? lastName : undefined,
        action: "send-otp",
      });
      setOtpDigits(["", "", "", "", "", ""]);
      setInfo(res?.message || "A new OTP has been sent.");
      if (res?.devOtp) setDevOtp(res.devOtp);
      otpRefs.current[0]?.focus();
    } catch (err) {
      setError(err?.message || "Failed to resend OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    const isSignup = mode === "signup";
    setLoading(true);

    try {
      if (step === 1) {
        if (!email.trim() || (isSignup && (!firstName.trim() || !lastName.trim()))) {
          setError("Please fill all fields.");
          setLoading(false);
          return;
        }
        const res = await onSubmit({
          email: email.trim(),
          firstName: isSignup ? firstName.trim() : undefined,
          lastName: isSignup ? lastName.trim() : undefined,
          action: "send-otp",
        });
        setStep(2);
        setInfo(res?.message || "OTP sent successfully.");
        if (res?.devOtp) setDevOtp(res.devOtp);
        setLoading(false);
        return;
      }

      if (step === 2) {
        const otp = otpDigits.join("");
        if (otp.length !== 6) {
          setError("Please enter all 6 digits of OTP");
          setLoading(false);
          return;
        }
        const res = await onSubmit({
          email: email.trim(),
          otp,
          firstName: isSignup ? firstName.trim() : undefined,
          lastName: isSignup ? lastName.trim() : undefined,
          action: "verify-otp",
        });
        setInfo(res?.message || "Success!");
        setLoading(false);
      }
    } catch (err) {
      setError(err?.message || "Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[#202c33] p-6 rounded-xl shadow-lg w-full max-w-sm mx-auto space-y-4"
    >
      <div className="flex items-center justify-center relative">
        {step === 2 && (
          <button
            type="button"
            onClick={() => {
              setStep(1);
              setOtpDigits(["", "", "", "", "", ""]);
              setError("");
              setInfo("");
              setDevOtp("");
            }}
            className="absolute left-0 text-gray-300 hover:text-white"
            title="Change email"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <h2 className="text-xl font-semibold text-white text-center">
          {mode === "login" ? "Login to Gupshup" : "Create your Gupshup account"}
        </h2>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/40 text-red-400 text-center text-sm px-3 py-2 rounded-md">
          {error}
        </div>
      )}

      {info && !error && (
        <div className="bg-green-500/10 border border-green-500/40 text-green-400 text-center text-sm px-3 py-2 rounded-md">
          {info}
        </div>
      )}

      {step === 2 && devOtp && (
        <div className="bg-yellow-500/10 border border-yellow-500/40 text-yellow-300 text-center text-xs px-3 py-2 rounded-md">
          Dev Mode OTP: <span className="font-mono font-bold tracking-widest">{devOtp}</span>
        </div>
      )}

      {step === 1 && (
        <>
          {mode === "signup" && (
            <>
              <div>
                <label className="block text-sm text-gray-300 mb-1">
                  First Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter your first name"
                  className="w-full px-4 py-2 bg-[#111b21] text-white rounded-md focus:outline-none focus:ring-1 focus:ring-green-500"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  disabled={loading}
                />
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-1">
                  Last Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter your last name"
                  className="w-full px-4 py-2 bg-[#111b21] text-white rounded-md focus:outline-none focus:ring-1 focus:ring-green-500"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  disabled={loading}
                />
              </div>
            </>
          )}
          <div>
            <label className="block text-sm text-gray-300 mb-1">Email</label>
            <input
              type="email"
              required
              placeholder="Enter your email address"
              className="w-full px-4 py-2 bg-[#111b21] text-white rounded-md focus:outline-none focus:ring-1 focus:ring-green-500"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
          </div>
        </>
      )}

      {step === 2 && (
        <div>
          <p className="text-xs text-gray-400 text-center mb-3">
            Enter the 6-digit code for <span className="text-white">{email}</span>
          </p>
          <div className="flex justify-between space-x-2" onPaste={handleOtpPaste}>
            {otpDigits.map((digit, index) => (
              <input
                key={index}
                type="text"
                inputMode="numeric"
                maxLength={1}
                className="w-10 h-12 text-center text-lg bg-[#111b21] text-white rounded-md focus:outline-none focus:ring-1 focus:ring-green-500"
                value={digit}
                onChange={(e) => handleOtpChange(index, e.target.value)}
                onKeyDown={(e) => handleOtpKeyDown(e, index)}
                ref={(el) => (otpRefs.current[index] = el)}
                disabled={loading}
                autoFocus={index === 0}
              />
            ))}
          </div>
          <div className="text-center mt-3">
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={loading}
              className="text-xs text-green-400 hover:underline disabled:opacity-50"
            >
              Resend OTP
            </button>
          </div>
        </div>
      )}

      <button
        type="submit"
        className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white font-medium py-2 rounded-md transition duration-200"
        disabled={loading}
      >
        {loading ? "Please wait..." : step === 1 ? "Send OTP" : "Verify OTP"}
      </button>
    </form>
  );
};

export default AuthForm;
