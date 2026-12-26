import { useState } from "react";
import type { MenuItem, Order, OrderStatus, StaffRole, StaffUser, StoreSettings } from "./types";
import { ClipboardListIcon, UtensilsIcon, ShieldIcon, LogOutIcon, TrendingUpIcon, XIcon } from "./icons";
import OrdersPanel from "./OrdersPanel";
import MenuPanel from "./MenuPanel";
import StaffPanel from "./StaffPanel";
import AnalyticsPanel from "./AnalyticsPanel";

type Tab = "orders" | "menu" | "analytics" | "staff";

// Default note shown to customers when a reopen time is picked. The exact date/time
// is shown separately (as a structured line) in the storefront banner, so we don't
// bake it into this text too — that would just repeat the same info twice.
const DEFAULT_CLOSED_MESSAGE = "Currently closed — we're not accepting orders right now.";

interface DashboardProps {
  user: StaffUser;
  onLogout: () => void;

  storeSettings: StoreSettings;
  onToggleStoreOpen: (isOpen: boolean, closedMessage?: string, reopenAt?: string | null) => void;

  orders: Order[];
  onUpdateOrderStatus: (orderId: number, status: OrderStatus) => void;
  onUpdatePaymentStatus: (orderId: number, paymentStatus: Order["paymentStatus"], verifiedBy?: string) => void;

  menuItems: MenuItem[];
  onAddMenuItem: (item: Omit<MenuItem, "id" | "no">) => void;
  onUpdateMenuItem: (item: MenuItem) => void;
  onToggleMenuItemStock: (id: number) => void;
  onToggleMenuItemLowStock: (id: number) => void;
  onDeleteMenuItem: (id: number) => void;

  staffUsers: StaffUser[];
  onAddStaff: (user: Omit<StaffUser, "id">) => void;
  onRemoveStaff: (id: number) => void;
  onChangeStaffRole: (id: number, role: StaffRole) => void;
}

function Dashboard(props: DashboardProps) {
  const { user, onLogout } = props;
  const isSuperAdmin = user.role === "superadmin";
  const [tab, setTabState] = useState<Tab>(
    () => (localStorage.getItem("fw-dash-tab") as Tab | null) ?? "orders"
  );
  const setTab = (next: Tab) => {
    setTabState(next);
    localStorage.setItem("fw-dash-tab", next);
  };

  const newOrderCount = props.orders.filter((o) => o.status === "New").length;
  const lowStockCount = props.menuItems.filter((i) => i.inStock && i.lowStock).length;

  // --- Close-store modal (set closed note + optional reopen time) ---
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [reopenAtInput, setReopenAtInput] = useState(""); // datetime-local value
  const [messageInput, setMessageInput] = useState("");

  const openCloseModal = () => {
    // Pre-fill with whatever's already saved, so editing the note doesn't lose it.
    setReopenAtInput(props.storeSettings.reopenAt ? props.storeSettings.reopenAt.slice(0, 16) : "");
    setMessageInput(props.storeSettings.closedMessage || DEFAULT_CLOSED_MESSAGE);
    setCloseModalOpen(true);
  };

  const confirmClose = () => {
    setCloseModalOpen(false);
    props.onToggleStoreOpen(false, messageInput.trim(), reopenAtInput || null);
  };

  return (
    <div className="fw-page">
      <header className="fw-nav fw-dash-nav">
        <div className="fw-brand-lockup">
          <span className="fw-brand-mark" aria-hidden="true">F</span>
          <span className="fw-brand-copy"><span className="fw-logo">FORKWORK</span><small>FUSION KITCHEN</small></span>
        </div>
        <button
          className={`fw-store-toggle${props.storeSettings.isOpen ? " fw-store-toggle-open" : " fw-store-toggle-closed"}`}
          onClick={() => {
            if (props.storeSettings.isOpen) {
              openCloseModal();
            } else {
              props.onToggleStoreOpen(true);
            }
          }}
          title="Toggle store open/closed"
        >
          <span className="fw-store-dot" />
          Store: {props.storeSettings.isOpen ? "OPEN" : "CLOSED"}
        </button>
        {!props.storeSettings.isOpen && (
          <button className="fw-store-edit-note" onClick={openCloseModal} title="Edit closed note / reopen time">
            Edit note
          </button>
        )}
        <div className="fw-dash-user">
          <span className={`fw-role-badge fw-role-${user.role}`}>
            <ShieldIcon size={12} />
            {isSuperAdmin ? "Super Admin" : "Admin"}
          </span>
          <span className="fw-dash-username">{user.name}</span>
          <button className="fw-icon-btn" onClick={onLogout} title="Log out">
            <LogOutIcon size={18} />
          </button>
        </div>
      </header>

      <div className="fw-dash-body">
        <nav className="fw-tab-row">
          <button
            className={`fw-tab-btn${tab === "orders" ? " fw-tab-btn-active" : ""}`}
            onClick={() => setTab("orders")}
          >
            <ClipboardListIcon size={16} />
            Orders
            {newOrderCount > 0 && (
              <span className="fw-tab-badge fw-tab-badge-pulse">{newOrderCount}</span>
            )}
          </button>
          <button
            className={`fw-tab-btn${tab === "menu" ? " fw-tab-btn-active" : ""}`}
            onClick={() => setTab("menu")}
          >
            <UtensilsIcon size={16} />
            Menu
            {lowStockCount > 0 && (
              <span className="fw-tab-badge fw-tab-badge-warn">{lowStockCount}</span>
            )}
          </button>
          <button
            className={`fw-tab-btn${tab === "analytics" ? " fw-tab-btn-active" : ""}`}
            onClick={() => setTab("analytics")}
          >
            <TrendingUpIcon size={16} />
            Analytics
          </button>
          {isSuperAdmin && (
            <button
              className={`fw-tab-btn${tab === "staff" ? " fw-tab-btn-active" : ""}`}
              onClick={() => setTab("staff")}
            >
              <ShieldIcon size={16} />
              Staff
            </button>
          )}
        </nav>

        <div className="fw-dash-panel">
          {tab === "orders" && (
            <OrdersPanel
              orders={props.orders}
              onUpdateStatus={props.onUpdateOrderStatus}
              onUpdatePaymentStatus={props.onUpdatePaymentStatus}
              currentStaffName={user.name}
            />
          )}
          {tab === "menu" && (
            <MenuPanel
              menuItems={props.menuItems}
              onAdd={props.onAddMenuItem}
              onUpdate={props.onUpdateMenuItem}
              onToggleStock={props.onToggleMenuItemStock}
              onToggleLowStock={props.onToggleMenuItemLowStock}
              onDelete={props.onDeleteMenuItem}
            />
          )}
          {tab === "analytics" && <AnalyticsPanel orders={props.orders} />}
          {tab === "staff" && isSuperAdmin && (
            <StaffPanel
              staffUsers={props.staffUsers}
              currentUserId={user.id}
              onAdd={props.onAddStaff}
              onRemove={props.onRemoveStaff}
              onChangeRole={props.onChangeStaffRole}
            />
          )}
        </div>
      </div>

      {closeModalOpen && (
        <div className="fw-modal-wrap">
          <div className="fw-overlay-bg" onClick={() => setCloseModalOpen(false)} />
          <div className="fw-modal">
            <button className="fw-icon-btn fw-modal-close" onClick={() => setCloseModalOpen(false)}>
              <XIcon size={18} />
            </button>
            <h3 className="fw-h3">Isara ang store</h3>
            <p className="fw-modal-subcopy">
              Piliin kung kailan bubukas ulit (optional) — awtomatikong ipapakita ito sa customer, hiwalay sa note sa
              baba.
            </p>

            <label className="fw-label" htmlFor="fw-reopen-at">
              Bubukas ulit sa (optional)
            </label>
            <input
              id="fw-reopen-at"
              type="datetime-local"
              className="fw-input"
              value={reopenAtInput}
              onChange={(e) => setReopenAtInput(e.target.value)}
            />

            <label className="fw-label" htmlFor="fw-closed-note">
              Note na makikita ng customer
            </label>
            <textarea
              id="fw-closed-note"
              className="fw-input"
              rows={3}
              placeholder="Currently closed — we're not accepting orders right now. Please check back later."
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
            />

            <button className="fw-btn fw-btn-primary fw-full" onClick={confirmClose}>
              Isara ang store
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
