import { useState, type FormEvent } from "react";
import { CATEGORIES } from "./menuData";
import type { Category, MenuItem } from "./types";
import { PlusIcon, Edit2Icon, Trash2Icon, XIcon } from "./icons";

const peso = (n: number) => `\u20B1${n.toFixed(0)}`;

const emptyDraft = {
  name: "",
  desc: "",
  price: "",
  cat: "rice" as Category,
};

interface MenuPanelProps {
  menuItems: MenuItem[];
  onAdd: (item: Omit<MenuItem, "id" | "no">) => void;
  onUpdate: (item: MenuItem) => void;
  onDelete: (id: number) => void;
}

function MenuPanel({ menuItems, onAdd, onUpdate, onDelete }: MenuPanelProps) {
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);

  const openAdd = () => {
    setDraft(emptyDraft);
    setAdding(true);
  };

  const openEdit = (item: MenuItem) => {
    setEditing(item);
    setDraft({
      name: item.name,
      desc: item.desc,
      price: String(item.price),
      cat: item.cat,
    });
  };

  const closeForm = () => {
    setAdding(false);
    setEditing(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const price = Number(draft.price);
    if (!draft.name || !price) return;

    if (editing) {
      onUpdate({ ...editing, name: draft.name, desc: draft.desc, price, cat: draft.cat });
    } else {
      onAdd({ name: draft.name, desc: draft.desc, price, cat: draft.cat });
    }
    closeForm();
  };

  return (
    <div>
      <div className="fw-dash-toolbar">
        <button className="fw-btn fw-btn-primary" onClick={openAdd}>
          <span className="fw-btn-icon-label">
            <PlusIcon size={14} /> Add item
          </span>
        </button>
      </div>

      <div className="fw-menu-table">
        {menuItems.map((item) => (
          <div key={item.id} className="fw-menu-table-row">
            <div className="fw-item-no">{item.no}</div>
            <div className="fw-item-body">
              <h3 className="fw-item-name">{item.name}</h3>
              <p className="fw-item-desc">{item.desc}</p>
              <span className="fw-tag">
                {CATEGORIES.find((c) => c.id === item.cat)?.label}
              </span>
            </div>
            <div className="fw-item-side">
              <span className="fw-item-price">{peso(item.price)}</span>
              <div className="fw-row-actions">
                <button className="fw-icon-btn-outline" onClick={() => openEdit(item)}>
                  <Edit2Icon size={14} />
                </button>
                <button
                  className="fw-icon-btn-outline fw-icon-btn-danger"
                  onClick={() => onDelete(item.id)}
                >
                  <Trash2Icon size={14} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {(adding || editing) && (
        <div className="fw-modal-wrap">
          <div className="fw-overlay-bg" onClick={closeForm} />
          <form onSubmit={submit} className="fw-modal">
            <button type="button" onClick={closeForm} className="fw-icon-btn fw-modal-close">
              <XIcon size={18} />
            </button>
            <h3 className="fw-h3">{editing ? "Edit item" : "Add item"}</h3>

            <label className="fw-label">Name</label>
            <input
              required
              autoFocus
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="fw-input"
              placeholder="Sisig Quesadilla"
            />

            <label className="fw-label">Description</label>
            <textarea
              value={draft.desc}
              onChange={(e) => setDraft({ ...draft, desc: e.target.value })}
              className="fw-input fw-textarea"
              rows={2}
              placeholder="Short description shown on the menu"
            />

            <label className="fw-label">Category</label>
            <select
              value={draft.cat}
              onChange={(e) => setDraft({ ...draft, cat: e.target.value as Category })}
              className="fw-input"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <label className="fw-label">Price (&#8369;)</label>
            <input
              required
              type="number"
              min={1}
              value={draft.price}
              onChange={(e) => setDraft({ ...draft, price: e.target.value })}
              className="fw-input"
              placeholder="150"
            />

            <button type="submit" className="fw-btn fw-btn-primary fw-full">
              {editing ? "Save changes" : "Add to menu"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default MenuPanel;
