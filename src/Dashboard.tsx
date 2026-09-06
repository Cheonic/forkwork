import { useState } from "react";
import type { MenuItem, Order, OrderStatus, StaffRole, StaffUser } from "./types";
import { ClipboardListIcon, UtensilsIcon, ShieldIcon, LogOutIcon } from "./icons";
import OrdersPanel from "./OrdersPanel";
import MenuPanel from "./MenuPanel";
import StaffPanel from "./StaffPanel";

type Tab = "orders" | "menu" | "staff";

interface DashboardProps {
  user: StaffUser;
  onLogout: () => void;

  orders: Order[];
  onUpdateOrderStatus: (orderId: number, status: OrderStatus) => void;

  menuItems: MenuItem[];
  onAddMenuItem: (item: Omit<MenuItem, "id" | "no">) => void;
  onUpdateMenuItem: (item: MenuItem) => void;
  onDeleteMenuItem: (id: number) => void;

  staffUsers: StaffUser[];
  onAddStaff: (user: Omit<StaffUser, "id">) => void;
  onRemoveStaff: (id: number) => void;
  onChangeStaffRole: (id: number, role: StaffRole) => void;
}

function Dashboard(props: DashboardProps) {
  const { user, onLogout } = props;
  const isSuperAdmin = user.role === "superadmin";
  const [tab, setTab] = useState<Tab>("orders");

  const newOrderCount = props.orders.filter((o) => o.status === "New").length;

  return (
    <div className="fw-page">
      <header className="fw-nav fw-dash-nav">
        <div className="fw-logo">FORKWORK</div>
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
            {newOrderCount > 0 && <span className="fw-tab-badge">{newOrderCount}</span>}
          </button>
          <button
            className={`fw-tab-btn${tab === "menu" ? " fw-tab-btn-active" : ""}`}
            onClick={() => setTab("menu")}
          >
            <UtensilsIcon size={16} />
            Menu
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
            <OrdersPanel orders={props.orders} onUpdateStatus={props.onUpdateOrderStatus} />
          )}
          {tab === "menu" && (
            <MenuPanel
              menuItems={props.menuItems}
              onAdd={props.onAddMenuItem}
              onUpdate={props.onUpdateMenuItem}
              onDelete={props.onDeleteMenuItem}
            />
          )}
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
    </div>
  );
}

export default Dashboard;
