import { useState, type FormEvent } from "react";
import { supabase } from "./supabaseClient";
import { ShieldIcon } from "./icons";

interface ResetPasswordProps {
  onDone: () => void;
}

function ResetPassword({ onDone }: ResetPasswordProps) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }

    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }
    setDone(true);
  };

  return (
    <div className="fw-page fw-auth-page">
      <div className="fw-auth-wrap">
        <div className="fw-auth-card">
          <div className="fw-logo fw-auth-logo">FORKWORK</div>

          {done ? (
            <>
              <div className="fw-login-icon">
                <ShieldIcon size={22} color="#1E1B16" />
              </div>
              <h3 className="fw-h3">Password updated</h3>
              <p className="fw-login-sub">You can now continue with your new password.</p>
              <button type="button" onClick={onDone} className="fw-btn fw-btn-dark fw-full">
                Continue
              </button>
            </>
          ) : (
            <form onSubmit={submit}>
              <p className="fw-login-sub">Choose a new password for your account.</p>

              <label className="fw-label">New password</label>
              <input
                required
                autoFocus
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="fw-input"
                placeholder="At least 6 characters"
              />

              <label className="fw-label">Confirm new password</label>
              <input
                required
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="fw-input"
                placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
              />

              {error && <p className="fw-error">{error}</p>}

              <button type="submit" disabled={loading} className="fw-btn fw-btn-primary fw-full">
                {loading ? "Saving\u2026" : "Save new password"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default ResetPassword;
