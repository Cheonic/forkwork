import { useState, type ChangeEvent, type FormEvent } from "react";
import { supabase } from "./supabaseClient";
import { CATEGORIES } from "./menuData";
import type { Category, MenuItem } from "./types";
import { PlusIcon, Edit2Icon, Trash2Icon, XIcon } from "./icons";

const stockLabel = (inStock: boolean) => (inStock ? "In stock" : "Out of stock");

const peso = (n: number) => `\u20B1${n.toFixed(0)}`;

const emptyDraft = {
  name: "",
  desc: "",
  price: "",
  cat: "rice" as Category,
  image: null as string | null,
};

// Uploads to the "menu-photos" Storage bucket and returns a public URL.
async function uploadMenuPhoto(file: File): Promise<string> {
  const ext = file.name.split(".").pop() || "jpg";
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from("menu-photos").upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from("menu-photos").getPublicUrl(path);
  return data.publicUrl;
}

interface MenuPanelProps {
  menuItems: MenuItem[];
  onAdd: (item: Omit<MenuItem, "id" | "no">) => void;
  onUpdate: (item: MenuItem) => void;
  onToggleStock: (id: number) => void;
  onToggleLowStock: (id: number) => void;
  onDelete: (id: number) => void;
}

function MenuPanel({ menuItems, onAdd, onUpdate, onToggleStock, onToggleLowStock, onDelete }: MenuPanelProps) {
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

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
      image: item.image,
    });
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError("");
    setUploading(true);
    try {
      const url = await uploadMenuPhoto(file);
      setDraft((d) => ({ ...d, image: url }));
    } catch (err: any) {
      setUploadError(err?.message || "Upload failed. Check the menu-photos bucket setup.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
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
      onUpdate({
        ...editing,
        name: draft.name,
        desc: draft.desc,
        price,
        cat: draft.cat,
        image: draft.image,
      });
    } else {
      onAdd({
        name: draft.name,
        desc: draft.desc,
        price,
        cat: draft.cat,
        image: draft.image,
        inStock: true,
        lowStock: false,
      });
    }
    closeForm();
  };

  const lowStockItems = menuItems.filter((i) => i.inStock && i.lowStock);

  return (
    <div>
      {lowStockItems.length > 0 && (
        <div className="fw-low-stock-alert">
          <span className="fw-low-stock-alert-title">
            Low stock ({lowStockItems.length}):
          </span>{" "}
          {lowStockItems.map((i) => i.name).join(", ")}
        </div>
      )}
      <div className="fw-dash-toolbar">
        <button className="fw-btn fw-btn-primary" onClick={openAdd}>
          <span className="fw-btn-icon-label">
            <PlusIcon size={14} /> Add item
          </span>
        </button>
      </div>

      <div className="fw-menu-table">
        {menuItems.map((item) => (
          <div
            key={item.id}
            className={`fw-menu-table-row${item.inStock ? "" : " fw-menu-table-row-oos"}`}
          >
            <div className="fw-item-no">{item.no}</div>
            {item.image ? (
              <img src={item.image} alt={item.name} className="fw-item-thumb" />
            ) : (
              <div className="fw-item-thumb fw-item-thumb-empty">No photo</div>
            )}
            <div className="fw-item-body">
              <h3 className="fw-item-name">{item.name}</h3>
              <p className="fw-item-desc">{item.desc}</p>
              <span className="fw-tag">
                {CATEGORIES.find((c) => c.id === item.cat)?.label}
              </span>
              {!item.inStock && <span className="fw-tag fw-tag-oos">Out of stock</span>}
              {item.inStock && item.lowStock && (
                <span className="fw-tag fw-tag-low">Low stock</span>
              )}
            </div>
            <div className="fw-item-side">
              <span className="fw-item-price">{peso(item.price)}</span>
              <button
                type="button"
                role="switch"
                aria-checked={item.inStock}
                className={`fw-stock-toggle${item.inStock ? "" : " fw-stock-toggle-off"}`}
                onClick={() => onToggleStock(item.id)}
                title={item.inStock ? "Mark as out of stock" : "Mark as in stock"}
              >
                <span className="fw-stock-toggle-knob" />
                <span className="fw-stock-toggle-label">{stockLabel(item.inStock)}</span>
              </button>
              {item.inStock && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={item.lowStock}
                  className={`fw-low-stock-toggle${item.lowStock ? " fw-low-stock-toggle-on" : ""}`}
                  onClick={() => onToggleLowStock(item.id)}
                  title={item.lowStock ? "Unmark as low stock" : "Mark as low stock"}
                >
                  {item.lowStock ? "Low stock \u2713" : "Mark as low stock"}
                </button>
              )}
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

            <label className="fw-label">Photo</label>
            {draft.image ? (
              <div className="fw-photo-preview-wrap">
                <img src={draft.image} alt="Preview" className="fw-photo-preview" />
                <button
                  type="button"
                  className="fw-icon-btn-outline fw-icon-btn-danger"
                  onClick={() => setDraft({ ...draft, image: null })}
                >
                  <XIcon size={14} />
                </button>
              </div>
            ) : (
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="fw-input"
                disabled={uploading}
              />
            )}
            {uploading && <p className="fw-hint">Uploading...</p>}
            {uploadError && <p className="fw-error-text">{uploadError}</p>}

            <label className="fw-label">Image URL</label>
            <input
              type="url"
              value={draft.image ?? ""}
              onChange={(e) => setDraft({ ...draft, image: e.target.value || null })}
              className="fw-input"
              placeholder="https://example.com/photo.jpg"
            />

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
