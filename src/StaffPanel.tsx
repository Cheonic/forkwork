import { useState, type FormEvent } from "react";
import type { StaffRole, StaffUser } from "./types";
import { PlusIcon, Trash2Icon, XIcon } from "./icons";

const emptyDraft = {
  name: "",
  username: "",
  password: "",
  role: "admin" as StaffRole,
};

interface StaffPanelProps {
  staffUsers: StaffUser[];
  currentUserId: number;
  onAdd: (user: Omit<StaffUser, "id">) => void;
  onRemove: (id: number) => void;
  onChangeRole: (id: number, role: StaffRole) => void;
}

function StaffPanel({
  staffUsers,
  currentUserId,
  onAdd,
  onRemove,
  onChangeRole,
}: StaffPanelProps) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [error, setError] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.name || !draft.username || !draft.password) return;
    if (staffUsers.some((u) => u.username === draft.username.trim())) {
      setError("Username is already taken.");
      return;
    }
    onAdd({
      name: draft.name,
      username: draft.username.trim(),
      password: draft.password,
      role: draft.role,
    });
    setDraft(emptyDraft);
    setError("");
    setAdding(false);
  };

  return (
    <div>
      <div className="fw-dash-toolbar">
        <button
          className="fw-btn fw-btn-primary"
          onClick={() => {
            setDraft(emptyDraft);
            setError("");
            setAdding(true);
          }}
        >
          <span className="fw-btn-icon-label">
            <PlusIcon size={14} /> Add staff
          </span>
        </button>
      </div>

      <div className="fw-staff-table">
        {staffUsers.map((u) => (
          <div key={u.id} className="fw-staff-row">
            <div className="fw-item-body">
              <h3 className="fw-item-name">
                {u.name} {u.id === currentUserId && <span className="fw-you-tag">(you)</span>}
              </h3>
              <p className="fw-item-desc">@{u.username}</p>
            </div>
            <div className="fw-item-side">
              <select
                value={u.role}
                onChange={(e) => onChangeRole(u.id, e.target.value as StaffRole)}
                className="fw-role-select"
                disabled={u.id === currentUserId}
              >
                <option value="admin">Admin</option>
                <option value="superadmin">Super Admin</option>
              </select>
              <button
                className="fw-icon-btn-outline fw-icon-btn-danger"
                disabled={u.id === currentUserId}
                onClick={() => onRemove(u.id)}
              >
                <Trash2Icon size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {adding && (
        <div className="fw-modal-wrap">
          <div className="fw-overlay-bg" onClick={() => setAdding(false)} />
          <form onSubmit={submit} className="fw-modal">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="fw-icon-btn fw-modal-close"
            >
              <XIcon size={18} />
            </button>
            <h3 className="fw-h3">Add staff account</h3>

            <label className="fw-label">Full name</label>
            <input
              required
              autoFocus
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="fw-input"
              placeholder="Juan Dela Cruz"
            />

            <label className="fw-label">Username</label>
            <input
              required
              value={draft.username}
              onChange={(e) => setDraft({ ...draft, username: e.target.value })}
              className="fw-input"
              placeholder="jdelacruz"
            />

            <label className="fw-label">Password</label>
            <input
              required
              type="password"
              value={draft.password}
              onChange={(e) => setDraft({ ...draft, password: e.target.value })}
              className="fw-input"
            />

            <label className="fw-label">Role</label>
            <select
              value={draft.role}
              onChange={(e) => setDraft({ ...draft, role: e.target.value as StaffRole })}
              className="fw-input"
            >
              <option value="admin">Admin</option>
              <option value="superadmin">Super Admin</option>
            </select>

            {error && <p className="fw-error">{error}</p>}

            <button type="submit" className="fw-btn fw-btn-primary fw-full">
              Create account
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default StaffPanel;
