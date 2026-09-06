import { useState, type FormEvent } from "react";
import { supabase } from "./supabaseClient";
import { ShieldIcon, UserPlusIcon } from "./icons";

type AuthMode = "login" | "register";

interface CustomerAuthProps {
  onOpenStaffLogin: () => void;
}

function CustomerAuth({ onOpenStaffLogin }: CustomerAuthProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError("");
    setInfo("");
    setPassword("");
    setConfirmPassword("");
  };

  const handleResend = async () => {
    if (!email) return;
    setError("");
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
    });
    if (resendError) {
      setError(resendError.message);
    } else {
      setInfo("Verification email re-sent. Check your inbox (and spam folder).");
    }
  };

  const submitLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (signInError) {
      if (signInError.message.toLowerCase().includes("email not confirmed")) {
        setError("Please verify your email first — check your inbox for the confirmation link.");
      } else if (signInError.message.toLowerCase().includes("invalid login credentials")) {
        setError("Wrong email or password.");
      } else {
        setError(signInError.message);
      }
    }
    // On success, the onAuthStateChange listener in App.tsx takes over.
  };

  const submitRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }

    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { name: name.trim(), phone: phone.trim() },
        // Send the customer straight back to this site after they click the
        // confirmation link, instead of Supabase's default confirmation page.
        emailRedirectTo: window.location.origin,
      },
    });
    setLoading(false);

    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    if (data.user && !data.session) {
      // Email confirmation is required before a session is issued.
      setInfo(
        `We sent a verification link to ${email.trim()}. Confirm your email, then log in below.`
      );
      switchModeKeepEmail();
      return;
    }
    // If confirmations are disabled, data.session is already set and
    // onAuthStateChange in App.tsx will move the user into the storefront.
  };

  const switchModeKeepEmail = () => {
    setMode("login");
    setPassword("");
    setConfirmPassword("");
    setName("");
    setPhone("");
  };

  return (
    <div className="fw-page fw-auth-page">
      <div className="fw-auth-wrap">
        <div className="fw-auth-card">
          <div className="fw-logo fw-auth-logo">FORKWORK</div>

          <div className="fw-auth-tabs">
            <button
              type="button"
              className={`fw-auth-tab${mode === "login" ? " fw-auth-tab-active" : ""}`}
              onClick={() => switchMode("login")}
            >
              Log in
            </button>
            <button
              type="button"
              className={`fw-auth-tab${mode === "register" ? " fw-auth-tab-active" : ""}`}
              onClick={() => switchMode("register")}
            >
              Register
            </button>
          </div>

          {mode === "login" ? (
            <form onSubmit={submitLogin}>
              <p className="fw-login-sub">Log in to your account to place an order.</p>

              <label className="fw-label">Email</label>
              <input
                required
                type="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="fw-input"
                placeholder="juan@email.com"
              />

              <label className="fw-label">Password</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="fw-input"
                placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
              />

              {error && (
                <p className="fw-error">
                  {error}{" "}
                  {error.toLowerCase().includes("verify your email") && (
                    <button type="button" className="fw-auth-link" onClick={handleResend}>
                      Resend email
                    </button>
                  )}
                </p>
              )}
              {info && <p className="fw-auth-info">{info}</p>}

              <button type="submit" disabled={loading} className="fw-btn fw-btn-primary fw-full">
                {loading ? "Logging in\u2026" : "Log in"}
              </button>
            </form>
          ) : (
            <form onSubmit={submitRegister}>
              <p className="fw-login-sub">Create an account to start ordering.</p>

              <label className="fw-label">Full name</label>
              <input
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="fw-input"
                placeholder="Juan Dela Cruz"
              />

              <label className="fw-label">Contact number</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="fw-input"
                placeholder="09XX XXX XXXX"
              />

              <label className="fw-label">Email</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="fw-input"
                placeholder="juan@email.com"
              />

              <label className="fw-label">Password</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="fw-input"
                placeholder="At least 6 characters"
              />

              <label className="fw-label">Confirm password</label>
              <input
                required
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="fw-input"
                placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
              />

              {error && <p className="fw-error">{error}</p>}
              {info && <p className="fw-auth-info">{info}</p>}

              <button type="submit" disabled={loading} className="fw-btn fw-btn-primary fw-full">
                <UserPlusIcon size={14} /> {loading ? "Creating account\u2026" : "Create account"}
              </button>
            </form>
          )}

          <button type="button" className="fw-auth-staff-link" onClick={onOpenStaffLogin}>
            <ShieldIcon size={13} />
            Staff login instead
          </button>
        </div>
      </div>
    </div>
  );
}

export default CustomerAuth;
