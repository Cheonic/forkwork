import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import "./App.css";
import { supabase } from "./supabaseClient";
import type { MenuItem, Order, OrderStatus, Review, ReviewDraftLine, StaffRole, StaffUser, StoreSettings } from "./types";
import Storefront from "./Storefront";
import Login from "./Login";
import Landing from "./Landing";
import CustomerAuth from "./CustomerAuth";
import Dashboard from "./Dashboard";
import ResetPassword from "./ResetPassword";
import { MENU } from "./menuData";

// --- DB row <-> app type mappers (Postgres uses snake_case columns) ---

function mapMenuItemRow(row: any): MenuItem {
  return {
    id: row.id,
    no: row.no,
    cat: row.cat,
    name: row.name,
    desc: row.description,
    price: Number(row.price),
    inStock: row.in_stock ?? true,
    lowStock: row.low_stock ?? false,
    image: row.image_url ?? null,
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
    gcashRef: row.gcash_ref ?? undefined,
    paymentProofUrl: row.payment_proof_url ?? undefined,
    paymentVerifiedBy: row.payment_verified_by ?? undefined,
    paymentVerifiedAt: row.payment_verified_at ?? undefined,
    customerId: row.customer_id ?? undefined,
    createdAt: row.created_at,
  };
}

function mapStoreSettingsRow(row: any): StoreSettings {
  return {
    isOpen: row.is_open ?? true,
    closedMessage: row.closed_message ?? "",
    reopenAt: row.reopen_at ?? undefined,
  };
}

function mapReviewRow(row: any): Review {
  return {
    id: row.id,
    orderId: row.order_id,
    menuItemId: row.menu_item_id,
    customerId: row.customer_id,
    rating: Number(row.rating),
    comment: row.comment ?? "",
    createdAt: row.created_at,
  };
}

function App() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>({
    isOpen: true,
    closedMessage: "",
    reopenAt: undefined,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [currentUser, setCurrentUser] = useState<StaffUser | null>(null);
  // The realtime subscription effect below only runs once (mount), so its
  // closures would otherwise see a stale `currentUser`. This ref keeps it current.
  const currentUserRef = useRef<StaffUser | null>(null);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Web Audio "ding" played when a new order comes in while staff is logged in —
  // synthesized in-browser so there's no audio file to ship. Lazily created so it's
  // only spun up once actually needed, after the page has already seen a user
  // gesture (logging in), which satisfies browser autoplay policies.
  const audioCtxRef = useRef<AudioContext | null>(null);
  const playNewOrderChime = () => {
    try {
      if (!audioCtxRef.current) {
        const Ctx = window.AudioContext || (window as any).webkitAudioContext;
        audioCtxRef.current = new Ctx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") void ctx.resume();

      const playNote = (freq: number, startAt: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, startAt);
        gain.gain.linearRampToValueAtTime(0.25, startAt + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + duration);
      };

      const now = ctx.currentTime;
      playNote(880, now, 0.18); // two-note "ding-dong" style chime
      playNote(1318.5, now + 0.14, 0.22);
    } catch (err) {
      console.error("Couldn't play new order chime:", err);
    }
  };

  const [loginOpen, setLoginOpen] = useState(false);
  const [showAuth, setShowAuthState] = useState(
    () => localStorage.getItem("fw-show-auth") === "1"
  );
  const setShowAuth = (next: boolean) => {
    setShowAuthState(next);
    localStorage.setItem("fw-show-auth", next ? "1" : "0");
  };

  // --- Customer account (Supabase Auth) ---
  const [customerSession, setCustomerSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  // Set while the user is here via the "reset password" email link, until
  // they finish choosing a new password.
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setCustomerSession(data.session);
      setAuthLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setCustomerSession(session);
      if (event === "PASSWORD_RECOVERY") {
        setPasswordRecovery(true);
      }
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
      const [menuRes, staffRes, ordersRes, reviewsRes, storeRes] = await Promise.all([
        supabase.from("menu_items").select("*").order("id"),
        supabase.from("staff_users").select("*").order("id"),
        supabase.from("orders").select("*").order("created_at", { ascending: false }),
        supabase.from("reviews").select("*"),
        supabase.from("store_settings").select("*").eq("id", 1).maybeSingle(),
      ]);
      if (cancelled) return;

      const firstError = staffRes.error || ordersRes.error || reviewsRes.error || storeRes.error;
      if (firstError) {
        setLoadError(
          "Couldn't reach the database. Check that .env.local has your Supabase URL/key, " +
            "and that supabase_schema.sql has been run. (" + firstError.message + ")"
        );
      }

      if (menuRes.data?.length) {
        setMenuItems(menuRes.data.map(mapMenuItemRow));
      } else {
        // Keep the portfolio menu visible when the connected demo database is empty.
        setMenuItems(MENU.map((item) => ({ ...item, id: -item.id })));
      }
      if (staffRes.data) {
        const staff = staffRes.data.map(mapStaffRow);
        setStaffUsers(staff);
        const savedId = localStorage.getItem("fw-staff-id");
        if (savedId) {
          const restored = staff.find((s) => String(s.id) === savedId);
          if (restored) setCurrentUser(restored);
          else localStorage.removeItem("fw-staff-id");
        }
      }
      if (ordersRes.data) setOrders(ordersRes.data.map(mapOrderRow));
      if (reviewsRes.data) setReviews(reviewsRes.data.map(mapReviewRow));
      if (storeRes.data) setStoreSettings(mapStoreSettingsRow(storeRes.data));
      setLoading(false);
    };

    loadAll();

    const channel = supabase
      .channel("forkwork-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        (payload) => {
          if (payload.eventType === "INSERT" && currentUserRef.current) {
            playNewOrderChime();
          }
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
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reviews" },
        (payload) => {
          setReviews((prev) => {
            if (payload.eventType === "DELETE") {
              return prev.filter((r) => r.id !== (payload.old as any).id);
            }
            const row = mapReviewRow(payload.new);
            const exists = prev.some((r) => r.id === row.id);
            return exists ? prev.map((r) => (r.id === row.id ? row : r)) : [...prev, row];
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "store_settings" },
        (payload) => {
          if (payload.eventType === "DELETE") return;
          setStoreSettings(mapStoreSettingsRow(payload.new));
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
        gcash_ref: order.gcashRef ?? null,
        payment_proof_url: order.paymentProofUrl ?? null,
        customer_id: customerSession?.user.id ?? null,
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
    const target = orders.find((o) => o.id === orderId);
    setOrders((prev) => prev.map((ord) => (ord.id === orderId ? { ...ord, status } : ord)));
    const { error } = await supabase.from("orders").update({ status }).eq("id", orderId);
    if (error) {
      console.error("Failed to update order status:", error.message);
      // revert on failure — without this the UI was silently claiming success
      // (e.g. "Cancelled") even when the write was rejected (RLS, etc.)
      if (target) {
        setOrders((prev) => prev.map((ord) => (ord.id === orderId ? { ...ord, status: target.status } : ord)));
      }
      window.alert(
        `Hindi na-save yung order status: ${error.message}\n\nCheck ang Supabase RLS/UPDATE policy ng "orders" table.`
      );
    }
  };

  const updatePaymentStatus = async (
    orderId: number,
    paymentStatus: Order["paymentStatus"],
    verifiedBy?: string
  ) => {
    // Only "Paid" / "Rejected" are actual verification verdicts — stamp who did it
    // and when. Re-opening back to "Pending verification" clears the old verdict's
    // audit trail since it's no longer valid once someone reviews it again.
    const isVerdict = paymentStatus === "Paid" || paymentStatus === "Rejected";
    const paymentVerifiedBy = isVerdict ? verifiedBy : undefined;
    const paymentVerifiedAt = isVerdict ? new Date().toISOString() : undefined;

    setOrders((prev) =>
      prev.map((ord) =>
        ord.id === orderId ? { ...ord, paymentStatus, paymentVerifiedBy, paymentVerifiedAt } : ord
      )
    );
    const { error } = await supabase
      .from("orders")
      .update({
        payment_status: paymentStatus,
        payment_verified_by: paymentVerifiedBy ?? null,
        payment_verified_at: paymentVerifiedAt ?? null,
      })
      .eq("id", orderId);
    if (error) console.error("Failed to update payment status:", error.message);
  };

  // --- Reviews (submitted once an order is Completed) ---
  const submitReview = async (orderId: number, lines: ReviewDraftLine[], comment: string) => {
    const customerId = customerSession?.user.id;
    if (!customerId) throw new Error("You need to be logged in to leave a review.");

    const rows = lines.map((line) => ({
      order_id: orderId,
      menu_item_id: line.menuItemId,
      customer_id: customerId,
      rating: line.rating,
      comment,
    }));

    const { data, error } = await supabase.from("reviews").insert(rows).select();
    if (error || !data) {
      throw error ?? new Error("Failed to save review");
    }

    const saved = data.map(mapReviewRow);
    setReviews((prev) => [...prev, ...saved]);
  };

  // --- Menu ---
  const addMenuItem = async (item: Omit<MenuItem, "id" | "no">) => {
    const nextNum = menuItems.length
      ? Math.max(...menuItems.map((i) => Number(i.no) || 0)) + 1
      : 1;
    const no = String(nextNum).padStart(2, "0");
    const { data, error } = await supabase
      .from("menu_items")
      .insert({
        no,
        cat: item.cat,
        name: item.name,
        description: item.desc,
        price: item.price,
        in_stock: true,
        low_stock: false,
        image_url: item.image,
      })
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
      .update({
        cat: item.cat,
        name: item.name,
        description: item.desc,
        price: item.price,
        in_stock: item.inStock,
        low_stock: item.lowStock,
        image_url: item.image,
      })
      .eq("id", item.id);
    if (error) console.error("Failed to update menu item:", error.message);
  };

  const toggleMenuItemStock = async (id: number) => {
    const target = menuItems.find((i) => i.id === id);
    if (!target) return;
    const inStock = !target.inStock;
    // Going out of stock also clears the "low stock" flag — nothing to warn about
    // once it's fully out. Coming back in stock starts fresh (not flagged low).
    const lowStock = inStock ? target.lowStock : false;
    setMenuItems((prev) => prev.map((i) => (i.id === id ? { ...i, inStock, lowStock } : i)));
    const { error } = await supabase
      .from("menu_items")
      .update({ in_stock: inStock, low_stock: lowStock })
      .eq("id", id);
    if (error) {
      console.error("Failed to update stock status:", error.message);
      // revert on failure
      setMenuItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, inStock: target.inStock, lowStock: target.lowStock } : i))
      );
      window.alert(
        `Hindi na-save yung stock status: ${error.message}\n\nCheck ang Supabase RLS/UPDATE policy ng "menu_items" table.`
      );
    }
  };

  const toggleMenuItemLowStock = async (id: number) => {
    const target = menuItems.find((i) => i.id === id);
    if (!target || !target.inStock) return; // only meaningful while in stock
    const lowStock = !target.lowStock;
    setMenuItems((prev) => prev.map((i) => (i.id === id ? { ...i, lowStock } : i)));
    const { error } = await supabase.from("menu_items").update({ low_stock: lowStock }).eq("id", id);
    if (error) {
      console.error("Failed to update low stock flag:", error.message);
      // revert on failure
      setMenuItems((prev) => prev.map((i) => (i.id === id ? { ...i, lowStock: !lowStock } : i)));
      window.alert(
        `Hindi na-save yung low stock flag: ${error.message}\n\nCheck ang Supabase RLS/UPDATE policy ng "menu_items" table.`
      );
    }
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

  // --- Store open/closed (any admin can toggle) ---
  const toggleStoreOpen = async (isOpen: boolean, closedMessage?: string, reopenAt?: string | null) => {
    const prev = storeSettings;
    const next: StoreSettings = {
      isOpen,
      closedMessage: closedMessage ?? storeSettings.closedMessage,
      // Opening the store clears any pending reopen time. Otherwise use what was passed in
      // (empty string / null clears it), falling back to whatever was already saved.
      reopenAt: isOpen ? undefined : reopenAt !== undefined ? reopenAt || undefined : storeSettings.reopenAt,
    };
    setStoreSettings(next);
    const { error } = await supabase
      .from("store_settings")
      .update({
        is_open: next.isOpen,
        closed_message: next.closedMessage,
        reopen_at: next.reopenAt ?? null,
      })
      .eq("id", 1);
    if (error) {
      console.error("Failed to update store status:", error.message);
      setStoreSettings(prev);
      window.alert(
        `Hindi na-save yung store status: ${error.message}\n\nCheck ang Supabase RLS/UPDATE policy ng "store_settings" table.`
      );
    }
  };

  const handleLogin = (user: StaffUser) => {
    setCurrentUser(user);
    setLoginOpen(false);
    localStorage.setItem("fw-staff-id", String(user.id));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem("fw-staff-id");
  };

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

  // Customer clicked the "reset password" link in their email — let them
  // set a new password before going anywhere else.
  if (passwordRecovery) {
    return <ResetPassword onDone={() => setPasswordRecovery(false)} />;
  }

  // Staff are logged in through their own username/password screen and
  // don't need a customer account to reach the dashboard.
  if (currentUser) {
    return (
      <Dashboard
        user={currentUser}
        onLogout={handleLogout}
        storeSettings={storeSettings}
        onToggleStoreOpen={toggleStoreOpen}
        orders={orders}
        onUpdateOrderStatus={updateOrderStatus}
        onUpdatePaymentStatus={updatePaymentStatus}
        menuItems={menuItems}
        onAddMenuItem={addMenuItem}
        onUpdateMenuItem={updateMenuItem}
        onToggleMenuItemStock={toggleMenuItemStock}
        onToggleMenuItemLowStock={toggleMenuItemLowStock}
        onDeleteMenuItem={deleteMenuItem}
        staffUsers={staffUsers}
        onAddStaff={addStaff}
        onRemoveStaff={removeStaff}
        onChangeStaffRole={changeStaffRole}
      />
    );
  }

  // Everyone else sees the public landing page (with the menu teaser) first,
  // then registers/logs in with a customer account before reaching the
  // storefront. "Staff login instead" opens the same staff Login modal
  // without needing a customer account.
  if (!customerSession) {
    if (!showAuth) {
      return (
        <>
          <Landing
            menuItems={menuItems}
            onGetStarted={() => setShowAuth(true)}
            onOpenStaffLogin={() => setLoginOpen(true)}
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

    return (
      <>
        <CustomerAuth
          onOpenStaffLogin={() => setLoginOpen(true)}
          onBack={() => setShowAuth(false)}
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

  const customerMeta = (customerSession.user.user_metadata ?? {}) as {
    name?: string;
    phone?: string;
  };

  return (
    <Storefront
      menuItems={menuItems}
      storeSettings={storeSettings}
      orders={orders}
      onPlaceOrder={placeOrder}
      onConfirmReceived={(orderId) => updateOrderStatus(orderId, "Completed")}
      onCancelOrder={(orderId) => updateOrderStatus(orderId, "Cancelled")}
      customerEmail={customerSession.user.email ?? ""}
      customerName={customerMeta.name ?? ""}
      customerPhone={customerMeta.phone ?? ""}
      customerId={customerSession.user.id}
      onCustomerLogout={handleCustomerLogout}
      reviews={reviews}
      onSubmitReview={submitReview}
    />
  );
}

export default App;
