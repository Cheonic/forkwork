import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import "./App.css";
import { supabase } from "./supabaseClient";
import type { MenuItem, Order, OrderStatus, StaffRole, StaffUser } from "./types";
import Storefront from "./Storefront";
import Login from "./Login";
import CustomerAuth from "./CustomerAuth";
import Dashboard from "./Dashboard";

// --- DB row <-> app type mappers (Postgres uses snake_case columns) ---

function mapMenuItemRow(row: any): MenuItem {
  return {
    id: row.id,
    no: row.no,
    cat: row.cat,
    name: row.name,
    desc: row.description,
    price: Number(row.price),
  };
}

function mapStaffRow(row: any): StaffUser {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    password: row.password,
    role: row.role,
  };
}

function mapOrderRow(row: any): Order {
  return {
    id: row.id,
    orderNo: row.order_no,
    customerName: row.customer_name,
    phone: row.phone,
    mode: row.mode,
    notes: row.notes,
    items: row.items ?? [],
    total: Number(row.total),
    status: row.status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    createdAt: row.created_at,
  };
}

function App() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [currentUser, setCurrentUser] = useState<StaffUser | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);

  // --- Customer account (Supabase Auth) ---
  const [customerSession, setCustomerSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setCustomerSession(data.session);
      setAuthLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setCustomerSession(session);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const handleCustomerLogout = () => {
    void supabase.auth.signOut();
  };

  // --- Initial load + realtime sync (customer + staff tabs stay in sync) ---
  useEffect(() => {
    let cancelled = false;

    const loadAll = async () => {
      const [menuRes, staffRes, ordersRes] = await Promise.all([
        supabase.from("menu_items").select("*").order("id"),
        supabase.from("staff_users").select("*").order("id"),
        supabase.from("orders").select("*").order("created_at", { ascending: false }),
      ]);
      if (cancelled) return;

      const firstError = menuRes.error || staffRes.error || ordersRes.error;
      if (firstError) {
        setLoadError(
          "Couldn't reach the database. Check that .env.local has your Supabase URL/key, " +
            "and that supabase_schema.sql has been run. (" + firstError.message + ")"
        );
      }

      if (menuRes.data) setMenuItems(menuRes.data.map(mapMenuItemRow));
      if (staffRes.data) setStaffUsers(staffRes.data.map(mapStaffRow));
      if (ordersRes.data) setOrders(ordersRes.data.map(mapOrderRow));
      setLoading(false);
    };

    loadAll();

    const channel = supabase
      .channel("forkwork-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        (payload) => {
          setOrders((prev) => {
            if (payload.eventType === "DELETE") {
              return prev.filter((o) => o.id !== (payload.old as any).id);
            }
            const row = mapOrderRow(payload.new);
            const exists = prev.some((o) => o.id === row.id);
            const next = exists ? prev.map((o) => (o.id === row.id ? row : o)) : [row, ...prev];
            return [...next].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "menu_items" },
        (payload) => {
          setMenuItems((prev) => {
            if (payload.eventType === "DELETE") {
              return prev.filter((m) => m.id !== (payload.old as any).id);
            }
            const row = mapMenuItemRow(payload.new);
            const exists = prev.some((m) => m.id === row.id);
            return exists ? prev.map((m) => (m.id === row.id ? row : m)) : [...prev, row];
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "staff_users" },
        (payload) => {
          setStaffUsers((prev) => {
            if (payload.eventType === "DELETE") {
              return prev.filter((s) => s.id !== (payload.old as any).id);
            }
            const row = mapStaffRow(payload.new);
            const exists = prev.some((s) => s.id === row.id);
            return exists ? prev.map((s) => (s.id === row.id ? row : s)) : [...prev, row];
          });
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, []);

  // --- Orders ---
  const placeOrder = async (order: Order): Promise<Order> => {
    const { data, error } = await supabase
      .from("orders")
      .insert({
        order_no: order.orderNo,
        customer_name: order.customerName,
        phone: order.phone,
        mode: order.mode,
        notes: order.notes,
        items: order.items,
        total: order.total,
        status: order.status,
        payment_method: order.paymentMethod,
        payment_status: order.paymentStatus,
      })
      .select()
      .single();

    if (error || !data) {
      throw error ?? new Error("Failed to place order");
    }

    const saved = mapOrderRow(data);
    setOrders((prev) => [saved, ...prev]);
    return saved;
  };

  const updateOrderStatus = async (orderId: number, status: OrderStatus) => {
    setOrders((prev) => prev.map((ord) => (ord.id === orderId ? { ...ord, status } : ord)));
    const { error } = await supabase.from("orders").update({ status }).eq("id", orderId);
    if (error) console.error("Failed to update order status:", error.message);
  };

  // --- Menu ---
  const addMenuItem = async (item: Omit<MenuItem, "id" | "no">) => {
    const nextNum = menuItems.length
      ? Math.max(...menuItems.map((i) => Number(i.no) || 0)) + 1
      : 1;
    const no = String(nextNum).padStart(2, "0");
    const { data, error } = await supabase
      .from("menu_items")
      .insert({ no, cat: item.cat, name: item.name, description: item.desc, price: item.price })
      .select()
      .single();
    if (error || !data) {
      console.error("Failed to add menu item:", error?.message);
      return;
    }
    setMenuItems((prev) => [...prev, mapMenuItemRow(data)]);
  };

  const updateMenuItem = async (item: MenuItem) => {
    setMenuItems((prev) => prev.map((i) => (i.id === item.id ? item : i)));
    const { error } = await supabase
      .from("menu_items")
      .update({ cat: item.cat, name: item.name, description: item.desc, price: item.price })
      .eq("id", item.id);
    if (error) console.error("Failed to update menu item:", error.message);
  };

  const deleteMenuItem = async (id: number) => {
    setMenuItems((prev) => prev.filter((i) => i.id !== id));
    const { error } = await supabase.from("menu_items").delete().eq("id", id);
    if (error) console.error("Failed to delete menu item:", error.message);
  };

  // --- Staff (super admin only) ---
  const addStaff = async (user: Omit<StaffUser, "id">) => {
    const { data, error } = await supabase
      .from("staff_users")
      .insert({ name: user.name, username: user.username, password: user.password, role: user.role })
      .select()
      .single();
    if (error || !data) {
      console.error("Failed to add staff:", error?.message);
      return;
    }
    setStaffUsers((prev) => [...prev, mapStaffRow(data)]);
  };

  const removeStaff = async (id: number) => {
    setStaffUsers((prev) => prev.filter((s) => s.id !== id));
    const { error } = await supabase.from("staff_users").delete().eq("id", id);
    if (error) console.error("Failed to remove staff:", error.message);
  };

  const changeStaffRole = async (id: number, role: StaffRole) => {
    setStaffUsers((prev) => prev.map((s) => (s.id === id ? { ...s, role } : s)));
    const { error } = await supabase.from("staff_users").update({ role }).eq("id", id);
    if (error) console.error("Failed to change staff role:", error.message);
  };

  const handleLogin = (user: StaffUser) => {
    setCurrentUser(user);
    setLoginOpen(false);
  };

  const handleLogout = () => setCurrentUser(null);

  if (loading || authLoading) {
    return (
      <div className="fw-loading-screen">
        <p>Loading FORKWORK…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="fw-loading-screen">
        <p className="fw-loading-error">{loadError}</p>
      </div>
    );
  }

  // Staff are logged in through their own username/password screen and
  // don't need a customer account to reach the dashboard.
  if (currentUser) {
    return (
      <Dashboard
        user={currentUser}
        onLogout={handleLogout}
        orders={orders}
        onUpdateOrderStatus={updateOrderStatus}
        menuItems={menuItems}
        onAddMenuItem={addMenuItem}
        onUpdateMenuItem={updateMenuItem}
        onDeleteMenuItem={deleteMenuItem}
        staffUsers={staffUsers}
        onAddStaff={addStaff}
        onRemoveStaff={removeStaff}
        onChangeStaffRole={changeStaffRole}
      />
    );
  }

  // Everyone else must register/log in with a customer account before
  // seeing the storefront. "Staff login instead" on that screen opens the
  // same staff Login modal without needing a customer account.
  if (!customerSession) {
    return (
      <>
        <CustomerAuth onOpenStaffLogin={() => setLoginOpen(true)} />
        {loginOpen && (
          <Login
            staffUsers={staffUsers}
            onClose={() => setLoginOpen(false)}
            onLogin={handleLogin}
          />
        )}
      </>
    );
  }

  const customerMeta = (customerSession.user.user_metadata ?? {}) as {
    name?: string;
    phone?: string;
  };

  return (
    <>
      <Storefront
        menuItems={menuItems}
        orders={orders}
        onPlaceOrder={placeOrder}
        onOpenStaffLogin={() => setLoginOpen(true)}
        customerEmail={customerSession.user.email ?? ""}
        customerName={customerMeta.name ?? ""}
        customerPhone={customerMeta.phone ?? ""}
        onCustomerLogout={handleCustomerLogout}
      />
      {loginOpen && (
        <Login
          staffUsers={staffUsers}
          onClose={() => setLoginOpen(false)}
          onLogin={handleLogin}
        />
      )}
    </>
  );
}

export default App;
