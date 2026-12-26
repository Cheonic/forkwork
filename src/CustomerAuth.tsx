import { useRef, useState, type FormEvent } from "react";
import { supabase } from "./supabaseClient";
import { UserPlusIcon } from "./icons";

type AuthMode = "login" | "register" | "forgot";

interface CustomerAuthProps {
  onOpenStaffLogin: () => void;
  onBack?: () => void;
}

function CustomerAuth({ onOpenStaffLogin, onBack }: CustomerAuthProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [signupConfirmation, setSignupConfirmation] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError("");
    setInfo("");
    setSignupConfirmation(false);
    setPassword("");
    setConfirmPassword("");
  };

  const submitForgot = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    });
    setLoading(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setInfo(
      `If ${email.trim()} has an account, we've sent a link to reset the password. Check your inbox (and spam folder).`
    );
  };

  const handleResend = async () => {
    if (!email) return;
    setError("");
    setInfo("");
    setLoading(true);
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
    });
    setLoading(false);
    if (resendError) {
      setError(resendError.message);
    } else {
      setSignupConfirmation(true);
      setInfo("If this email still needs confirmation, a link should arrive shortly. Check your inbox and spam folder.");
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
      setSignupConfirmation(true);
      setInfo(`If an account can be created with ${email.trim()}, a confirmation link should arrive shortly. Open it to finish signup. No numeric code is used. Check your spam folder too. If you already signed up, log in or use Forgot password.`);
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

  // Hidden staff/admin entry point: click the logo 3x within 600ms.
  const logoClicksRef = useRef(0);
  const logoClickTimerRef = useRef<number | null>(null);
  const handleLogoClick = () => {
    logoClicksRef.current += 1;
    if (logoClicksRef.current >= 3) {
      logoClicksRef.current = 0;
      if (logoClickTimerRef.current) window.clearTimeout(logoClickTimerRef.current);
      onOpenStaffLogin();
      return;
    }
    if (logoClickTimerRef.current) window.clearTimeout(logoClickTimerRef.current);
    logoClickTimerRef.current = window.setTimeout(() => {
      logoClicksRef.current = 0;
    }, 600);
  };

  return (
    <div className="fw-page fw-auth-page">
      <div className="fw-auth-wrap">
        <div className="fw-auth-card">
          <div className="fw-logo fw-auth-logo" onClick={handleLogoClick}>FORKWORK</div>

          {onBack && (
            <button type="button" className="fw-auth-link fw-forgot-back" onClick={onBack}>
              &larr; Back to menu
            </button>
          )}

          {mode !== "forgot" && (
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
          )}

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

              <button
                type="button"
                className="fw-auth-link fw-forgot-link"
                onClick={() => switchMode("forgot")}
              >
                Forgot password?
              </button>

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
              {info && (signupConfirmation ? (
                <div className="fw-auth-info fw-auth-info-confirmation" role="status">
                  <span className="fw-auth-info-icon" aria-hidden="true">✉</span>
                  <div>
                    <strong>Check your inbox</strong>
                    <p>{info}</p>
                    <button type="button" className="fw-auth-link" onClick={handleResend} disabled={loading}>
                      {loading ? "Requesting..." : "Didn't get it? Resend email"}
                    </button>
                  </div>
                </div>
              ) : <div className="fw-auth-info" role="status"><p>{info}</p></div>)}

              <button type="submit" disabled={loading} className="fw-btn fw-btn-primary fw-full">
                {loading ? "Logging in\u2026" : "Log in"}
              </button>
            </form>
          ) : mode === "forgot" ? (
            <form onSubmit={submitForgot}>
              <p className="fw-login-sub">
                Enter your account email and we'll send you a link to reset your password.
              </p>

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

              {error && <p className="fw-error">{error}</p>}
              {info && <p className="fw-auth-info">{info}</p>}

              <button type="submit" disabled={loading} className="fw-btn fw-btn-primary fw-full">
                {loading ? "Sending\u2026" : "Send reset link"}
              </button>

              <button
                type="button"
                className="fw-auth-link fw-forgot-back"
                onClick={() => switchMode("login")}
              >
                Back to log in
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
        </div>
      </div>
    </div>
  );
}

export default CustomerAuth;
