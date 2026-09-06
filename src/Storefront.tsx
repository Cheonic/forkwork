import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CATEGORIES } from "./menuData";
import type { Category, CartState, MenuItem, Order, OrderForm, OrderStatus } from "./types";
import {
  ShoppingBagIcon,
  PlusIcon,
  MinusIcon,
  XIcon,
  MapPinIcon,
  ClockIcon,
  PhoneIcon,
  CheckIcon,
  ShieldIcon,
  BanknoteIcon,
  SmartphoneIcon,
  CreditCardIcon,
  UtensilsIcon,
  BellIcon,
  LogOutIcon,
} from "./icons";

const peso = (n: number) => `\u20B1${n.toFixed(0)}`;

const STATUS_STEPS: OrderStatus[] = ["New", "Preparing", "Ready", "Completed"];

function statusIcon(status: OrderStatus, size = 16) {
  switch (status) {
    case "New":
      return <ClockIcon size={size} color="#1E1B16" />;
    case "Preparing":
      return <UtensilsIcon size={size} color="#1E1B16" />;
    case "Ready":
      return <ShoppingBagIcon size={size} color="#1E1B16" />;
    case "Completed":
      return <CheckIcon size={size} color="#1E1B16" />;
  }
}

function statusMessage(status: OrderStatus, mode: Order["mode"]) {
  switch (status) {
    case "New":
      return "We got your order and we're getting it queued.";
    case "Preparing":
      return "Your order is being prepped in the kitchen.";
    case "Ready":
      return mode === "Pickup"
        ? "Order's ready — come grab it whenever you're near."
        : "Order's ready and heading out for delivery.";
    case "Completed":
      return "Order completed. Enjoy your meal!";
  }
}

interface StorefrontProps {
  menuItems: MenuItem[];
  orders: Order[];
  onPlaceOrder: (order: Order) => Promise<Order>;
  onOpenStaffLogin: () => void;
  customerEmail: string;
  customerName: string;
  customerPhone: string;
  onCustomerLogout: () => void;
}

function Storefront({
  menuItems,
  orders,
  onPlaceOrder,
  onOpenStaffLogin,
  customerEmail,
  customerName,
  customerPhone,
  onCustomerLogout,
}: StorefrontProps) {
  const [activeCat, setActiveCat] = useState<Category>("rice");
  const [cart, setCart] = useState<CartState>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [placed, setPlaced] = useState<Order | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ status: OrderStatus; message: string } | null>(null);
  const [paying, setPaying] = useState(false);
  const [placeError, setPlaceError] = useState("");
  const [form, setForm] = useState<OrderForm>({
    name: customerName,
    phone: customerPhone,
    mode: "Pickup",
    notes: "",
    paymentMethod: "Cash",
  });
  const [gcashNumber, setGcashNumber] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");

  const lastSeenRef = useRef<{ id: number; status: OrderStatus } | null>(null);

  const myOrder = useMemo(
    () => (activeOrderId ? orders.find((o) => o.id === activeOrderId) ?? null : null),
    [orders, activeOrderId]
  );

  // Watch the tracked order for status changes and let the customer know —
  // both with an in-page toast and, if they've allowed it, a real browser
  // notification. This only works while this tab/session is the one that
  // both placed the order and staff are updating (no backend/SMS is wired
  // up here yet, so it can't reach a customer's own phone on its own).
  useEffect(() => {
    if (!myOrder) {
      lastSeenRef.current = null;
      return;
    }
    const seen = lastSeenRef.current;
    if (!seen || seen.id !== myOrder.id) {
      lastSeenRef.current = { id: myOrder.id, status: myOrder.status };
      return;
    }
    if (seen.status !== myOrder.status) {
      lastSeenRef.current = { id: myOrder.id, status: myOrder.status };
      const message = statusMessage(myOrder.status, myOrder.mode);
      setToast({ status: myOrder.status, message });
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        new Notification(`Order #${myOrder.orderNo} — ${myOrder.status}`, { body: message });
      }
    }
  }, [myOrder]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const itemsById = useMemo(
    () => Object.fromEntries(menuItems.map((m) => [m.id, m])),
    [menuItems]
  );

  const cartEntries = useMemo(
    () => Object.entries(cart).filter(([, qty]) => qty > 0) as [string, number][],
    [cart]
  );
  const cartCount = cartEntries.reduce((s, [, q]) => s + q, 0);
  const cartTotal = cartEntries.reduce(
    (s, [id, q]) => s + itemsById[Number(id)].price * q,
    0
  );
  const filtered = menuItems.filter((m) => m.cat === activeCat);

  const addToCart = (id: number) =>
    setCart((c) => ({ ...c, [id]: (c[id] || 0) + 1 }));

  const removeFromCart = (id: number) =>
    setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] || 0) - 1) }));

  const buildOrder = (paymentStatus: Order["paymentStatus"]): Order => ({
    id: Date.now(),
    orderNo: String(Math.floor(100 + Math.random() * 900)),
    customerName: form.name,
    phone: form.phone,
    mode: form.mode,
    notes: form.notes,
    items: cartEntries.map(([id, qty]) => ({
      menuItemId: Number(id),
      name: itemsById[Number(id)].name,
      price: itemsById[Number(id)].price,
      qty,
    })),
    total: cartTotal,
    status: "New",
    paymentMethod: form.paymentMethod,
    paymentStatus,
    createdAt: new Date().toISOString(),
  });

  const finishOrder = async (order: Order) => {
    setPlaceError("");
    try {
      const saved = await onPlaceOrder(order);
      setPlaced(saved);
      setActiveOrderId(saved.id);
      setCart({});
      setCheckoutOpen(false);
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "default"
      ) {
        Notification.requestPermission();
      }
    } catch (err) {
      console.error("Failed to place order:", err);
      setPlaceError("Couldn't place your order — check your connection and try again.");
    } finally {
      setPaying(false);
    }
  };

  const submitOrder = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.phone || cartCount === 0) return;

    if (form.paymentMethod === "Cash") {
      void finishOrder(buildOrder("Pay on pickup/delivery"));
      return;
    }

    // GCash / Card: simulate a payment step. No real gateway is called —
    // wire this up to a payment provider's API from a backend before going live.
    setPlaceError("");
    setPaying(true);
    setTimeout(() => {
      void finishOrder(buildOrder("Paid"));
    }, 1200);
  };

  const resetAll = () => {
    setPlaced(null);
    setForm({
      name: customerName,
      phone: customerPhone,
      mode: "Pickup",
      notes: "",
      paymentMethod: "Cash",
    });
    setGcashNumber("");
    setCardNumber("");
    setCardExpiry("");
    setCardCvc("");
  };

  return (
    <div className="fw-page">
      {/* NAV */}
      <header className="fw-nav">
        <div className="fw-logo">FORKWORK</div>
        <div className="fw-nav-actions">
          <span className="fw-customer-email" title={customerEmail}>
            {customerEmail}
          </span>
          <button className="fw-staff-link" onClick={onCustomerLogout}>
            <LogOutIcon size={14} />
            Log out
          </button>
          <button className="fw-staff-link" onClick={onOpenStaffLogin}>
            <ShieldIcon size={14} />
            Staff login
          </button>
          <button className="fw-cart-btn" onClick={() => setCartOpen(true)}>
            <ShoppingBagIcon size={18} />
            <span className="fw-cart-btn-label">Order</span>
            {cartCount > 0 && <span className="fw-cart-badge">{cartCount}</span>}
          </button>
        </div>
      </header>

      {/* HERO */}
      <section className="fw-hero">
        <div className="fw-hero-inner">
          <div className="fw-eyebrow">Kanto-style fusion, cooked fresh</div>
          <h1 className="fw-h1">
            THE FORKWORK
            <br />
            FUSION CUISINE
          </h1>
          <p className="fw-hero-copy">
            Sinangag, sisig, and pancit dressed up with flavors from every corner
            we've eaten our way through. Order ahead, skip the line, eat while
            it's hot.
          </p>
          <div className="fw-hero-actions">
            <a href="#menu" className="fw-btn fw-btn-primary">
              Order now
            </a>
            <a href="#location" className="fw-btn fw-btn-outline">
              Store hours &amp; location
            </a>
          </div>
        </div>
      </section>

      {/* MENU */}
      <section id="menu" className="fw-menu">
        <h2 className="fw-h2">The Menu</h2>
        <p className="fw-menu-sub">
          Tap a category, add what you're craving, and place your order below.
        </p>

        <div className="fw-cat-row">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveCat(c.id)}
              className={`fw-cat-btn${activeCat === c.id ? " fw-cat-btn-active" : ""}`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="fw-item-list">
          {filtered.length === 0 ? (
            <p className="fw-empty">No items in this category yet.</p>
          ) : (
            filtered.map((item, idx) => (
              <div
                key={item.id}
                className="fw-item-row"
                style={{
                  borderBottom: idx < filtered.length - 1 ? "1px dashed #C9BC9E" : "none",
                }}
              >
                <div className="fw-item-no">{item.no}</div>
                <div className="fw-item-body">
                  <h3 className="fw-item-name">{item.name}</h3>
                  <p className="fw-item-desc">{item.desc}</p>
                </div>
                <div className="fw-item-side">
                  <span className="fw-item-price">{peso(item.price)}</span>
                  <button className="fw-add-btn" onClick={() => addToCart(item.id)}>
                    <PlusIcon size={14} /> Add
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* FOOTER */}
      <footer id="location" className="fw-footer">
        <div className="fw-footer-grid">
          <div>
            <MapPinIcon size={20} color="#E8A93B" />
            <p className="fw-footer-text">
              Unit 4, Kanto Food Row
              <br />
              Dammam Street corner, Poblacion
            </p>
          </div>
          <div>
            <ClockIcon size={20} color="#E8A93B" />
            <p className="fw-footer-text">
              Tue&ndash;Sun, 11:00 AM&ndash;9:00 PM
              <br />
              Closed Mondays
            </p>
          </div>
          <div>
            <PhoneIcon size={20} color="#E8A93B" />
            <p className="fw-footer-text">
              0917 123 4567
              <br />
              Pickup &amp; delivery
            </p>
          </div>
        </div>
      </footer>

      {/* CART DRAWER */}
      {cartOpen && (
        <div className="fw-overlay">
          <div className="fw-overlay-bg" onClick={() => setCartOpen(false)} />
          <div className="fw-drawer">
            <div className="fw-drawer-head">
              <span className="fw-drawer-title">Your Order</span>
              <button onClick={() => setCartOpen(false)} className="fw-icon-btn">
                <XIcon size={20} />
              </button>
            </div>

            <div className="fw-drawer-body">
              {cartEntries.length === 0 ? (
                <p className="fw-empty">Nothing here yet. Add something from the menu.</p>
              ) : (
                cartEntries.map(([id, qty]) => {
                  const item = itemsById[Number(id)];
                  return (
                    <div key={id} className="fw-cart-line">
                      <div className="fw-cart-line-info">
                        <p className="fw-cart-line-name">{item.name}</p>
                        <p className="fw-cart-line-price">{peso(item.price)} each</p>
                      </div>
                      <div className="fw-qty-controls">
                        <button
                          className="fw-qty-btn"
                          onClick={() => removeFromCart(Number(id))}
                        >
                          <MinusIcon size={12} />
                        </button>
                        <span className="fw-qty-value">{qty}</span>
                        <button className="fw-qty-btn" onClick={() => addToCart(Number(id))}>
                          <PlusIcon size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="fw-drawer-foot">
              <div className="fw-total-row">
                <span>Total</span>
                <span className="fw-total-value">{peso(cartTotal)}</span>
              </div>
              <button
                disabled={cartCount === 0}
                onClick={() => {
                  setCartOpen(false);
                  setCheckoutOpen(true);
                }}
                className="fw-btn fw-btn-primary fw-full"
              >
                Checkout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHECKOUT MODAL */}
      {checkoutOpen && (
        <div className="fw-modal-wrap">
          <div className="fw-overlay-bg" onClick={() => !paying && setCheckoutOpen(false)} />
          <form onSubmit={submitOrder} className="fw-modal">
            <button
              type="button"
              onClick={() => setCheckoutOpen(false)}
              className="fw-icon-btn fw-modal-close"
              disabled={paying}
            >
              <XIcon size={18} />
            </button>
            <h3 className="fw-h3">Confirm order</h3>

            <label className="fw-label">Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="fw-input"
              placeholder="Juan Dela Cruz"
            />

            <label className="fw-label">Contact number</label>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="fw-input"
              placeholder="09XX XXX XXXX"
            />

            <label className="fw-label">Pickup or delivery</label>
            <div className="fw-mode-row">
              {(["Pickup", "Delivery"] as const).map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => setForm({ ...form, mode: m })}
                  className={`fw-mode-btn${form.mode === m ? " fw-mode-btn-active" : ""}`}
                >
                  {m}
                </button>
              ))}
            </div>

            <label className="fw-label">Notes (optional)</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="fw-input fw-textarea"
              rows={2}
              placeholder="Extra sawsawan, less spicy, etc."
            />

            <label className="fw-label">Payment method</label>
            <div className="fw-pay-row">
              <button
                type="button"
                onClick={() => setForm({ ...form, paymentMethod: "Cash" })}
                className={`fw-pay-btn${form.paymentMethod === "Cash" ? " fw-pay-btn-active" : ""}`}
              >
                <BanknoteIcon size={16} />
                Cash
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, paymentMethod: "GCash" })}
                className={`fw-pay-btn${form.paymentMethod === "GCash" ? " fw-pay-btn-active" : ""}`}
              >
                <SmartphoneIcon size={16} />
                GCash
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, paymentMethod: "Card" })}
                className={`fw-pay-btn${form.paymentMethod === "Card" ? " fw-pay-btn-active" : ""}`}
              >
                <CreditCardIcon size={16} />
                Card
              </button>
            </div>

            {form.paymentMethod === "Cash" && (
              <p className="fw-pay-note">
                Bring exact amount if you can &mdash; you'll pay upon{" "}
                {form.mode.toLowerCase()}.
              </p>
            )}

            {form.paymentMethod === "GCash" && (
              <>
                <label className="fw-label">GCash number</label>
                <input
                  required
                  value={gcashNumber}
                  onChange={(e) => setGcashNumber(e.target.value)}
                  className="fw-input"
                  placeholder="09XX XXX XXXX"
                  inputMode="numeric"
                />
                <p className="fw-pay-note">
                  Simulated for now &mdash; connect a real GCash/PayMongo checkout
                  from your backend to actually charge this.
                </p>
              </>
            )}

            {form.paymentMethod === "Card" && (
              <>
                <label className="fw-label">Card number</label>
                <input
                  required
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  className="fw-input"
                  placeholder="4242 4242 4242 4242"
                  inputMode="numeric"
                  maxLength={19}
                />
                <div className="fw-card-row">
                  <div>
                    <label className="fw-label">Expiry</label>
                    <input
                      required
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      className="fw-input"
                      placeholder="MM/YY"
                      maxLength={5}
                    />
                  </div>
                  <div>
                    <label className="fw-label">CVC</label>
                    <input
                      required
                      value={cardCvc}
                      onChange={(e) => setCardCvc(e.target.value)}
                      className="fw-input"
                      placeholder="123"
                      inputMode="numeric"
                      maxLength={4}
                    />
                  </div>
                </div>
                <p className="fw-pay-note">
                  Simulated for now &mdash; connect a real card processor (Stripe,
                  PayMongo, etc.) from your backend to actually charge this.
                </p>
              </>
            )}

            <div className="fw-total-row fw-total-row-modal">
              <span>Total</span>
              <span>{peso(cartTotal)}</span>
            </div>

            {placeError && <p className="fw-error">{placeError}</p>}

            <button type="submit" disabled={paying} className="fw-btn fw-btn-primary fw-full">
              {paying
                ? "Processing payment\u2026"
                : form.paymentMethod === "Cash"
                ? "Place order"
                : `Pay ${peso(cartTotal)} & place order`}
            </button>
          </form>
        </div>
      )}

      {/* ORDER CONFIRMATION */}
      {placed && (
        <div className="fw-modal-wrap">
          <div className="fw-overlay-bg" onClick={resetAll} />
          <div className="fw-modal fw-confirm">
            <div className="fw-confirm-icon">
              <CheckIcon size={26} color="#1E1B16" />
            </div>
            <h3 className="fw-h3">Order #{placed.orderNo} received</h3>
            <p className="fw-confirm-copy">
              Thanks, {placed.customerName}. We'll text you to confirm your{" "}
              {placed.mode.toLowerCase()} order of {peso(placed.total)}.
            </p>
            <p className="fw-confirm-payment">
              {placed.paymentStatus === "Paid"
                ? `Paid via ${placed.paymentMethod}`
                : "Payment due on pickup/delivery"}
            </p>
            <div className="fw-confirm-status">
              {statusIcon((myOrder ?? placed).status, 15)}
              <span>Status: {(myOrder ?? placed).status}</span>
            </div>
            <p className="fw-confirm-note">
              We'll keep you posted right here as it moves along
              {typeof window !== "undefined" && "Notification" in window
                ? " — and with a browser notification, if you allow it."
                : "."}
            </p>
            <button onClick={resetAll} className="fw-btn fw-btn-dark fw-full">
              Back to menu
            </button>
          </div>
        </div>
      )}

      {/* LIVE ORDER TRACKER (stays after the confirmation modal is closed) */}
      {myOrder && !placed && (
        <div className="fw-tracker">
          <div className="fw-tracker-row">
            <span className="fw-tracker-status-icon">{statusIcon(myOrder.status)}</span>
            <div className="fw-tracker-copy">
              <strong>Order #{myOrder.orderNo}</strong>
              <span className="fw-tracker-status">{myOrder.status}</span>
            </div>
            <button
              className="fw-icon-btn fw-tracker-close"
              onClick={() => setActiveOrderId(null)}
              aria-label="Dismiss order tracker"
            >
              <XIcon size={14} />
            </button>
          </div>
          <div className="fw-tracker-steps">
            {STATUS_STEPS.map((s, i) => (
              <span
                key={s}
                className={`fw-tracker-step${STATUS_STEPS.indexOf(myOrder.status) >= i ? " fw-tracker-step-done" : ""}`}
              />
            ))}
          </div>
        </div>
      )}

      {/* STATUS TOAST */}
      {toast && myOrder && (
        <div className="fw-toast">
          <span className="fw-toast-icon">
            <BellIcon size={16} color="#1E1B16" />
          </span>
          <div className="fw-toast-copy">
            <strong>Order #{myOrder.orderNo}: {toast.status}</strong>
            <p>{toast.message}</p>
          </div>
          <button className="fw-icon-btn fw-toast-close" onClick={() => setToast(null)} aria-label="Dismiss">
            <XIcon size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export default Storefront;
