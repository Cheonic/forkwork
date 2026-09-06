import { useState, type FormEvent } from "react";
import type { StaffUser } from "./types";
import { XIcon, ShieldIcon } from "./icons";

interface LoginProps {
  staffUsers: StaffUser[];
  onClose: () => void;
  onLogin: (user: StaffUser) => void;
}

function Login({ staffUsers, onClose, onLogin }: LoginProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const match = staffUsers.find(
      (u) => u.username === username.trim() && u.password === password
    );
    if (!match) {
      setError("Wrong username or password.");
      return;
    }
    setError("");
    onLogin(match);
  };

  return (
    <div className="fw-modal-wrap">
      <div className="fw-overlay-bg" onClick={onClose} />
      <form onSubmit={submit} className="fw-modal">
        <button type="button" onClick={onClose} className="fw-icon-btn fw-modal-close">
          <XIcon size={18} />
        </button>

        <div className="fw-login-icon">
          <ShieldIcon size={22} color="#1E1B16" />
        </div>
        <h3 className="fw-h3">Staff login</h3>
        <p className="fw-login-sub">Admin and super admin access only.</p>

        <label className="fw-label">Username</label>
        <input
          required
          autoFocus
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="fw-input"
          placeholder="admin"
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

        {error && <p className="fw-error">{error}</p>}

        <button type="submit" className="fw-btn fw-btn-dark fw-full">
          Log in
        </button>

        <p className="fw-login-hint">
          Demo accounts &mdash; admin / admin123, superadmin / super123
        </p>
      </form>
    </div>
  );
}

export default Login;
