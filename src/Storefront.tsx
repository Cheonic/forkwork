import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CATEGORIES } from "./menuData";
import type {
  Category,
  CartState,
  MenuItem,
  Order,
  OrderForm,
  OrderStatus,
  Review,
  ReviewDraftLine,
  StoreSettings,
} from "./types";
import {
  ShoppingBagIcon,
  PlusIcon,
  MinusIcon,
  XIcon,
  MapPinIcon,
  ClockIcon,
  PhoneIcon,
  CheckIcon,
  BanknoteIcon,
  SmartphoneIcon,
  CreditCardIcon,
  UtensilsIcon,
  BellIcon,
  LogOutIcon,
  ClipboardListIcon,
  RepeatIcon,
  StarIcon,
  DownloadIcon,
} from "./icons";
import gcashQr from "./assets/gcash-qr.png";
import { supabase } from "./supabaseClient";
import HeroShowcase from "./HeroShowcase";

const peso = (n: number) => `\u20B1${n.toFixed(0)}`;

const formatOrderDate = (iso: string) =>
  new Date(iso).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

// Rough kitchen/delivery estimates — adjust these if actual prep/delivery
// times run faster or slower in practice.
const PREP_MINUTES = 15;
const DELIVERY_MIN_MINUTES = 25;
const DELIVERY_MAX_MINUTES = 40;

const formatTime = (date: Date) =>
  date.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });

const estimatedReadyTime = (createdAt: string) => {
  const ready = new Date(new Date(createdAt).getTime() + PREP_MINUTES * 60_000);
  return formatTime(ready);
};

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
    case "Cancelled":
      return <XIcon size={size} color="#1E1B16" />;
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
    case "Cancelled":
      return "Order cancelled.";
  }
}

interface StorefrontProps {
  menuItems: MenuItem[];
  storeSettings: StoreSettings;
  orders: Order[];
  onPlaceOrder: (order: Order) => Promise<Order>;
  onConfirmReceived: (orderId: number) => void;
  onCancelOrder: (orderId: number) => void;
  customerEmail: string;
  customerName: string;
  customerPhone: string;
  customerId: string;
  onCustomerLogout: () => void;
  reviews: Review[];
  onSubmitReview: (orderId: number, lines: ReviewDraftLine[], comment: string) => Promise<void>;
}

function Storefront({
  menuItems,
  storeSettings,
  orders,
  onPlaceOrder,
  onConfirmReceived,
  onCancelOrder,
  customerEmail,
  customerName,
  customerPhone,
  customerId,
  onCustomerLogout,
  reviews,
  onSubmitReview,
}: StorefrontProps) {
  const [activeCat, setActiveCat] = useState<Category>("rice");
  const [cart, setCart] = useState<CartState>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [placed, setPlaced] = useState<Order | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ title: string; message: string } | null>(null);
  const [paying, setPaying] = useState(false);
  const [placeError, setPlaceError] = useState("");
  const [form, setForm] = useState<OrderForm>({
    name: customerName,
    phone: customerPhone,
    mode: "Pickup",
    notes: "",
    paymentMethod: "Cash",
  });
  const [gcashRef, setGcashRef] = useState("");
  const [paymentProof, setPaymentProof] = useState<File | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");
  const [confirmingReceipt, setConfirmingReceipt] = useState(false);
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(null);

  // --- Ratings & reviews ---
  const [ratingOrder, setRatingOrder] = useState<Order | null>(null);
  const [draftRatings, setDraftRatings] = useState<Record<number, number>>({});
  const [draftComment, setDraftComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const lastSeenRef = useRef<{
    id: number;
    status: OrderStatus;
    paymentStatus: Order["paymentStatus"];
  } | null>(null);
  const trackerRestoredRef = useRef(false);

  const myOrder = useMemo(
    () => (activeOrderId ? orders.find((o) => o.id === activeOrderId) ?? null : null),
    [orders, activeOrderId]
  );

  const myOrders = useMemo(
    () =>
      orders
        .filter((o) => o.customerId === customerId)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [orders, customerId]
  );

  // Restore the order tracker after login/reload — activeOrderId only lives
  // in memory, so without this a customer loses sight of an in-progress
  // order the moment they log out and back in. Runs once per mount: find
  // this account's most recent not-yet-completed order from the (already
  // loaded) orders list and pick that back up.
  useEffect(() => {
    if (trackerRestoredRef.current) return;
    trackerRestoredRef.current = true;
    const mine = orders
      .filter((o) => o.customerId === customerId && o.status !== "Completed" && o.status !== "Cancelled")
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    if (mine[0]) setActiveOrderId(mine[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Watch the tracked order for order-status AND payment-status changes and
  // let the customer know — both with an in-page toast and, if they've
  // allowed it, a real browser notification. This only works while this
  // tab/session is the one that both placed the order and staff are
  // updating (no backend/SMS is wired up here yet, so it can't reach a
  // customer's own phone on its own).
  useEffect(() => {
    if (!myOrder) {
      lastSeenRef.current = null;
      return;
    }
    const seen = lastSeenRef.current;
    if (!seen || seen.id !== myOrder.id) {
      lastSeenRef.current = {
        id: myOrder.id,
        status: myOrder.status,
        paymentStatus: myOrder.paymentStatus,
      };
      return;
    }

    const notify = (title: string, message: string) => {
      setToast({ title, message });
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        new Notification(`Order #${myOrder.orderNo} — ${title}`, { body: message });
      }
    };

    if (seen.status !== myOrder.status) {
      lastSeenRef.current = { ...seen, status: myOrder.status };
      notify(myOrder.status, statusMessage(myOrder.status, myOrder.mode));
    }

    if (seen.paymentStatus !== myOrder.paymentStatus) {
      lastSeenRef.current = {
        id: myOrder.id,
        status: myOrder.status,
        paymentStatus: myOrder.paymentStatus,
      };
      if (myOrder.paymentStatus === "Paid") {
        notify(
          "Payment confirmed",
          "Na-verify na ng staff ang bayad mo — kasama na ito sa pag-proseso ng order mo."
        );
      } else if (myOrder.paymentStatus === "Rejected") {
        notify(
          "Payment issue",
          "May isyu sa na-submit mong bayad. Pakitingnan yung order mo o makipag-ugnayan sa amin."
        );
      }
    }
  }, [myOrder]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  // Drop the "confirming…" state once we've moved on to a different order
  // (or none), so it doesn't linger stuck if the customer starts a new one.
  useEffect(() => {
    setConfirmingReceipt(false);
  }, [myOrder?.id]);

  const itemsById = useMemo(
    () => Object.fromEntries(menuItems.map((m) => [m.id, m])),
    [menuItems]
  );

  // Average rating + review count per menu item, from everyone's reviews —
  // shown next to each item in the browse list.
  const ratingByItem = useMemo(() => {
    const totals = new Map<number, { sum: number; count: number }>();
    for (const r of reviews) {
      const entry = totals.get(r.menuItemId) ?? { sum: 0, count: 0 };
      entry.sum += r.rating;
      entry.count += 1;
      totals.set(r.menuItemId, entry);
    }
    const out = new Map<number, { avg: number; count: number }>();
    totals.forEach((v, k) => out.set(k, { avg: v.sum / v.count, count: v.count }));
    return out;
  }, [reviews]);

  // This customer's own reviews, so we know which items in a completed
  // order they've already rated (and can hide the prompt once they have).
  const myReviewedItemIdsByOrder = useMemo(() => {
    const out = new Map<number, Set<number>>();
    for (const r of reviews) {
      if (r.customerId !== customerId) continue;
      const set = out.get(r.orderId) ?? new Set<number>();
      set.add(r.menuItemId);
      out.set(r.orderId, set);
    }
    return out;
  }, [reviews, customerId]);

  const openRatingModal = (order: Order) => {
    setReviewError("");
    setDraftComment("");
    const alreadyRated = myReviewedItemIdsByOrder.get(order.id) ?? new Set<number>();
    const initial: Record<number, number> = {};
    order.items.forEach((line) => {
      if (!alreadyRated.has(line.menuItemId)) initial[line.menuItemId] = 0;
    });
    setDraftRatings(initial);
    setRatingOrder(order);
  };

  const submitOrderReview = async () => {
    if (!ratingOrder) return;
    const lines: ReviewDraftLine[] = Object.entries(draftRatings)
      .filter(([, rating]) => rating > 0)
      .map(([menuItemId, rating]) => ({ menuItemId: Number(menuItemId), rating }));

    if (lines.length === 0) {
      setReviewError("Rate at least one item.");
      return;
    }

    setSubmittingReview(true);
    setReviewError("");
    try {
      await onSubmitReview(ratingOrder.id, lines, draftComment.trim());
      setRatingOrder(null);
    } catch (err: any) {
      setReviewError(err?.message ?? "Failed to save your review. Please try again.");
    } finally {
      setSubmittingReview(false);
    }
  };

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
  const featuredItem = menuItems.find((item) => item.inStock && item.image) ?? menuItems.find((item) => item.inStock);

  const addToCart = (id: number) =>
    setCart((c) => ({ ...c, [id]: (c[id] || 0) + 1 }));

  const removeFromCart = (id: number) =>
    setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] || 0) - 1) }));

  // Reorder: refill the cart with a past order's items (skipping anything
  // that's no longer on the menu), then close History and pop the cart open
  // so the customer can review before checking out again.
  const reorderFromHistory = (order: Order) => {
    setCart((c) => {
      const next = { ...c };
      order.items.forEach((line) => {
        const menuItem = itemsById[line.menuItemId];
        if (!menuItem || !menuItem.inStock) return;
        next[line.menuItemId] = (next[line.menuItemId] || 0) + line.qty;
      });
      return next;
    });
    setHistoryOpen(false);
    setCartOpen(true);
  };

  // Customer taps "Confirm order received" once staff has marked it Ready —
  // closes the loop from our end without waiting on staff to mark it
  // Completed themselves.
  const confirmReceived = (orderId: number) => {
    setConfirmingReceipt(true);
    onConfirmReceived(orderId);
  };

  // Customer can only cancel while the order is still "New" — once staff
  // starts preparing it, cancellation is no longer allowed here.
  const cancelOrder = (orderId: number) => {
    if (!window.confirm("Cancel this order?")) return;
    setCancellingOrderId(orderId);
    onCancelOrder(orderId);
    // Customer already confirmed via the dialog above, so there's no need
    // to keep showing the tracker/notification for an order they just
    // cancelled themselves — dismiss it right away instead of waiting for
    // them to tap the "X".
    setActiveOrderId(null);
    setToast(null);
  };

  const buildOrder = (paymentStatus: Order["paymentStatus"], proofUrl?: string): Order => ({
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
    gcashRef: form.paymentMethod === "GCash" ? gcashRef.trim() : undefined,
    paymentProofUrl: form.paymentMethod === "GCash" ? proofUrl : undefined,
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
      const detail =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err && "message" in err
          ? String((err as { message: unknown }).message)
          : String(err);
      setPlaceError(`Couldn't place your order: ${detail}`);
    } finally {
      setPaying(false);
    }
  };

  const submitOrder = (e: FormEvent) => {
    e.preventDefault();
    if (!storeSettings.isOpen || !form.name || !form.phone || cartCount === 0) return;

    if (form.paymentMethod === "Cash") {
      void finishOrder(buildOrder("Pay on pickup/delivery"));
      return;
    }

    if (form.paymentMethod === "GCash") {
      // No payment gateway wired up — the customer scans our QR and pays
      // manually in their own GCash app, then gives us the reference number
      // and a screenshot so staff can check both against the vendor's GCash
      // transaction history and mark the order paid from the dashboard.
      if (gcashRef.trim().length !== 13 || !paymentProof) {
        setProofError(!paymentProof ? "Please attach a screenshot of your GCash payment." : "");
        if (gcashRef.trim().length !== 13) setPlaceError("GCash reference number must be 13 digits.");
        return;
      }
      setPlaceError("");
      setProofError("");
      void (async () => {
        setUploadingProof(true);
        try {
          const ext = paymentProof.name.split(".").pop() || "jpg";
          const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
          const { error: uploadError } = await supabase.storage
            .from("payment-proofs")
            .upload(path, paymentProof);
          if (uploadError) throw uploadError;
          const { data: urlData } = supabase.storage.from("payment-proofs").getPublicUrl(path);
          await finishOrder(buildOrder("Pending verification", urlData.publicUrl));
        } catch (err) {
          console.error("Failed to upload payment proof:", err);
          setProofError("Couldn't upload your screenshot — check your connection and try again.");
        } finally {
          setUploadingProof(false);
        }
      })();
      return;
    }

    // Card: simulate a payment step. No real gateway is called — wire this
    // up to a payment provider's API from a backend before going live.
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
    setGcashRef("");
    setPaymentProof(null);
    setProofError("");
    setCardNumber("");
    setCardExpiry("");
    setCardCvc("");
  };

  return (
    <div className="fw-page">
      {/* NAV */}
      <header className="fw-nav">
        <div className="fw-brand-lockup">
          <span className="fw-brand-mark" aria-hidden="true">F</span>
          <span className="fw-brand-copy"><span className="fw-logo">FORKWORK</span><small>FUSION KITCHEN</small></span>
        </div>
        <div className="fw-nav-actions">
          <span className="fw-customer-email" title={customerEmail}>
            {customerEmail}
          </span>
          <button className="fw-staff-link" onClick={onCustomerLogout}>
            <LogOutIcon size={14} />
            Log out
          </button>
          <button className="fw-staff-link" onClick={() => setHistoryOpen(true)}>
            <ClipboardListIcon size={14} />
            History
          </button>
          <button className="fw-cart-btn" onClick={() => setCartOpen(true)}>
            <ShoppingBagIcon size={18} />
            <span className="fw-cart-btn-label">Order</span>
            {cartCount > 0 && <span className="fw-cart-badge">{cartCount}</span>}
          </button>
        </div>
      </header>

      {!storeSettings.isOpen && (
        <div className="fw-closed-banner">
          <div>
            {storeSettings.closedMessage?.trim() ||
              "Currently closed — we're not accepting orders right now. Please check back later."}
          </div>
        </div>
      )}

      {/* HERO */}
      <section className="fw-hero fw-marketing-hero">
        <div className="fw-hero-inner">
          <div className="fw-hero-copy-block">
            <div className="fw-eyebrow"><span className="fw-eyebrow-dot" /> Japanese kanto menu concept</div>
            <h1 className="fw-h1">GOOD FOOD.<br /><span>GOOD MOOD.</span></h1>
            <p className="fw-hero-copy">
              A portfolio concept inspired by Japan's lively neighborhood food
              stalls: comforting rice bowls, noodles, and street-side bites.
            </p>
            <div className="fw-hero-actions">
              <a href="#menu" className="fw-btn fw-btn-primary">Explore the menu</a>
              <a href="#location" className="fw-btn fw-btn-outline">Store hours &amp; location</a>
            </div>
            <div className="fw-hero-proof"><span>FRESH OFF THE PAN</span><i /> <span>MADE WITH SARAP</span></div>
          </div>
          <HeroShowcase item={featuredItem} />
        </div>
      </section>

      <div className="fw-demo-note" role="status">
        Portfolio demo — orders are for demonstration and will not be prepared or delivered.
      </div>

      {/* MENU */}
      <section id="menu" className="fw-menu">
        <div className="fw-section-heading">
          <div><span className="fw-section-kicker">Fresh from our kitchen</span><h2 className="fw-h2">The menu</h2></div>
          <p className="fw-menu-sub">Pick your cravings. We’ll handle the rest.</p>
        </div>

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
            filtered.map((item) => (
              <div
                key={item.id}
                className={`fw-item-row${item.inStock ? "" : " fw-item-row-oos"}`}
              >
                <div className="fw-item-no">{item.no}</div>
                {item.image ? (
                  <img src={item.image} alt={item.name} className="fw-item-photo" />
                ) : <div className={`fw-item-photo-placeholder fw-item-photo-${item.cat}`} aria-hidden="true"><span>{item.cat === "inumin" ? "SIP" : item.cat === "street" ? "KANTO" : item.cat === "noodles" ? "SLURP" : "SULIT"}</span></div>}
                <div className="fw-item-body">
                  <h3 className="fw-item-name">
                    {item.name}
                    {!item.inStock && <span className="fw-soldout-badge">Sold out</span>}
                    {item.inStock && item.lowStock && (
                      <span className="fw-lowstock-badge">Limited stock</span>
                    )}
                  </h3>
                  {ratingByItem.get(item.id) && (
                    <span className="fw-item-rating">
                      <StarIcon size={12} color="#E8A93B" />
                      {ratingByItem.get(item.id)!.avg.toFixed(1)}
                      <span className="fw-item-rating-count">
                        ({ratingByItem.get(item.id)!.count})
                      </span>
                    </span>
                  )}
                  <p className="fw-item-desc">{item.desc}</p>
                </div>
                <div className="fw-item-side">
                  <span className="fw-item-price">{peso(item.price)}</span>
                  {!storeSettings.isOpen ? (
                    <button className="fw-add-btn fw-add-btn-disabled" disabled>
                      Closed
                    </button>
                  ) : item.inStock ? (
                    <button className="fw-add-btn" onClick={() => addToCart(item.id)}>
                      <PlusIcon size={14} /> Add
                    </button>
                  ) : (
                    <button className="fw-add-btn fw-add-btn-disabled" disabled>
                      Sold out
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
        <p className="fw-photo-credit">
          Sample food photography via <a href="https://www.pexels.com/" target="_blank" rel="noreferrer">Pexels</a> and <a href="https://unsplash.com/" target="_blank" rel="noreferrer">Unsplash</a>.
        </p>
      </section>

      {/* FOOTER */}
      <footer id="location" className="fw-footer">
        <div className="fw-footer-grid">
          <div>
            <MapPinIcon size={20} color="#E8A93B" />
            <p className="fw-footer-text">
              Japanese kanto menu concept
              <br />
              Forkwork portfolio project
            </p>
          </div>
          <div>
            <ClockIcon size={20} color="#E8A93B" />
            <p className="fw-footer-text">
              Ordering flow prototype
              <br />
              No live store operations
            </p>
          </div>
          <div>
            <PhoneIcon size={20} color="#E8A93B" />
            <p className="fw-footer-text">
              Built with React and Supabase
              <br />
              Sample menu photography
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
                disabled={cartCount === 0 || !storeSettings.isOpen}
                onClick={() => {
                  setCartOpen(false);
                  setCheckoutOpen(true);
                }}
                className="fw-btn fw-btn-primary fw-full"
              >
                {storeSettings.isOpen ? "Checkout" : "Store closed"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ORDER HISTORY DRAWER */}
      {historyOpen && (
        <div className="fw-overlay">
          <div className="fw-overlay-bg" onClick={() => setHistoryOpen(false)} />
          <div className="fw-drawer">
            <div className="fw-drawer-head">
              <span className="fw-drawer-title">Order History</span>
              <button onClick={() => setHistoryOpen(false)} className="fw-icon-btn">
                <XIcon size={20} />
              </button>
            </div>

            <div className="fw-drawer-body">
              {myOrders.length === 0 ? (
                <p className="fw-empty">No past orders yet &mdash; your orders will show up here.</p>
              ) : (
                myOrders.map((order) => (
                  <div key={order.id} className="fw-history-item">
                    <div className="fw-history-head">
                      <strong>Order #{order.orderNo}</strong>
                      <span className="fw-history-status">
                        {statusIcon(order.status, 14)}
                        {order.status}
                      </span>
                    </div>
                    <p className="fw-history-meta">
                      {formatOrderDate(order.createdAt)} &middot; {order.mode}
                    </p>
                    <div className="fw-history-items">
                      {order.items.map((line) => (
                        <div key={line.menuItemId} className="fw-history-line">
                          <span>
                            {line.qty}&times; {line.name}
                          </span>
                          <span>{peso(line.price * line.qty)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="fw-history-foot">
                      <span className="fw-history-payment">
                        {order.paymentMethod}
                        {order.paymentStatus === "Pending verification"
                          ? " \u2014 pending verification"
                          : order.paymentStatus === "Pay on pickup/delivery"
                          ? " \u2014 due on pickup/delivery"
                          : order.paymentStatus === "Rejected"
                          ? " \u2014 payment rejected, please contact us"
                          : " \u2014 paid"}
                      </span>
                      <span className="fw-history-total">{peso(order.total)}</span>
                    </div>
                    <button
                      type="button"
                      className="fw-reorder-btn"
                      disabled={!order.items.some((line) => itemsById[line.menuItemId])}
                      onClick={() => reorderFromHistory(order)}
                      title={
                        order.items.some((line) => itemsById[line.menuItemId])
                          ? "Add these items to your cart"
                          : "These items are no longer on the menu"
                      }
                    >
                      <RepeatIcon size={14} />
                      Order again
                    </button>
                    {order.status === "New" && (
                      <button
                        type="button"
                        className="fw-cancel-order-btn fw-cancel-order-btn-sm"
                        disabled={cancellingOrderId === order.id}
                        onClick={() => cancelOrder(order.id)}
                      >
                        <XIcon size={14} />
                        {cancellingOrderId === order.id ? "Cancelling\u2026" : "Cancel order"}
                      </button>
                    )}
                    {order.status === "Completed" &&
                      (() => {
                        const rated = myReviewedItemIdsByOrder.get(order.id) ?? new Set<number>();
                        const allRated = order.items.every((line) => rated.has(line.menuItemId));
                        return allRated ? (
                          <span className="fw-reviewed-badge">
                            <StarIcon size={13} color="#E8A93B" />
                            You rated this order
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="fw-rate-order-btn"
                            onClick={() => openRatingModal(order)}
                          >
                            <StarIcon size={14} color="#1E1B16" />
                            Rate this order
                          </button>
                        );
                      })()}
                  </div>
                ))
              )}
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
                <div className="fw-gcash-box">
                  <img
                    src={gcashQr}
                    alt="GCash QR code — scan to pay"
                    className="fw-gcash-qr"
                  />
                  <a
                    href={gcashQr}
                    download="forkwork-gcash-qr.png"
                    className="fw-gcash-save-link"
                  >
                    <DownloadIcon size={14} />
                    Save QR code
                  </a>
                  <p className="fw-gcash-account">FORKWORK</p>
                  <p className="fw-pay-note">
                    Scan the QR in your GCash app and send exactly{" "}
                    <strong>{peso(cartTotal)}</strong>. Then enter the reference
                    number from your GCash receipt below so we can verify it.
                  </p>
                  <p className="fw-pay-note fw-gcash-onephone-note">
                    Iisa lang ang phone mo? I-save mo muna itong QR sa gallery
                    mo, pagkatapos sa GCash app, pindutin ang scan icon &rarr;{" "}
                    <strong>upload from gallery</strong> at piliin yung na-save
                    mong QR para makapagbayad.
                  </p>
                </div>

                <label className="fw-label">GCash reference number</label>
                <input
                  required
                  value={gcashRef}
                  onChange={(e) => setGcashRef(e.target.value.replace(/\D/g, "").slice(0, 13))}
                  className="fw-input"
                  placeholder="e.g. 1234567890123"
                  inputMode="numeric"
                  maxLength={13}
                />

                <label className="fw-label">Screenshot of payment</label>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    setPaymentProof(e.target.files?.[0] ?? null);
                    setProofError("");
                  }}
                  className="fw-input"
                />
                {proofError && <p className="fw-error">{proofError}</p>}

                <p className="fw-pay-note">
                  We'll confirm your payment against this reference and
                  screenshot before preparing your order.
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

            <button
              type="submit"
              disabled={paying || uploadingProof}
              className="fw-btn fw-btn-primary fw-full"
            >
              {uploadingProof
                ? "Uploading screenshot\u2026"
                : paying
                ? "Processing payment\u2026"
                : form.paymentMethod === "Card"
                ? `Pay ${peso(cartTotal)} & place order`
                : "Place order"}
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
                : placed.paymentStatus === "Pending verification"
                ? "GCash payment noted — we're verifying it now."
                : "Payment due on pickup/delivery"}
            </p>
            <div className="fw-confirm-status">
              {statusIcon((myOrder ?? placed).status, 15)}
              <span>Status: {(myOrder ?? placed).status}</span>
            </div>
            {(myOrder ?? placed).status === "New" && (
              <p className="fw-confirm-eta">
                Estimated ready by {estimatedReadyTime((myOrder ?? placed).createdAt)}
              </p>
            )}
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
          {(myOrder.status === "New" || myOrder.status === "Preparing") && (
            <p className="fw-tracker-eta">
              Estimated ready by {estimatedReadyTime(myOrder.createdAt)}
            </p>
          )}
          {myOrder.status === "Ready" && myOrder.mode === "Delivery" && (
            <p className="fw-tracker-eta">
              Estimated delivery time: {DELIVERY_MIN_MINUTES}&ndash;{DELIVERY_MAX_MINUTES} mins
            </p>
          )}
          {myOrder.status === "Ready" && (
            <button
              type="button"
              className="fw-confirm-received-btn"
              disabled={confirmingReceipt}
              onClick={() => confirmReceived(myOrder.id)}
            >
              <CheckIcon size={16} color="#F4EEDD" />
              {confirmingReceipt ? "Confirming\u2026" : "Confirm order received"}
            </button>
          )}
          {myOrder.status === "New" && (
            <button
              type="button"
              className="fw-cancel-order-btn"
              disabled={cancellingOrderId === myOrder.id}
              onClick={() => cancelOrder(myOrder.id)}
            >
              <XIcon size={16} color="#1E1B16" />
              {cancellingOrderId === myOrder.id ? "Cancelling\u2026" : "Cancel order"}
            </button>
          )}
        </div>
      )}

      {/* STATUS TOAST */}
      {toast && myOrder && (
        <div className="fw-toast">
          <span className="fw-toast-icon">
            <BellIcon size={16} color="#1E1B16" />
          </span>
          <div className="fw-toast-copy">
            <strong>Order #{myOrder.orderNo}: {toast.title}</strong>
            <p>{toast.message}</p>
          </div>
          <button className="fw-icon-btn fw-toast-close" onClick={() => setToast(null)} aria-label="Dismiss">
            <XIcon size={14} />
          </button>
        </div>
      )}

      {/* RATE ORDER MODAL */}
      {ratingOrder && (
        <div className="fw-modal-wrap">
          <div
            className="fw-overlay-bg"
            onClick={() => !submittingReview && setRatingOrder(null)}
          />
          <div className="fw-modal">
            <button
              type="button"
              onClick={() => setRatingOrder(null)}
              className="fw-icon-btn fw-modal-close"
              disabled={submittingReview}
            >
              <XIcon size={18} />
            </button>
            <h3 className="fw-h3">Rate order #{ratingOrder.orderNo}</h3>
            <p className="fw-modal-subcopy">How was each item?</p>

            <div className="fw-rate-items">
              {ratingOrder.items
                .filter((line) => draftRatings[line.menuItemId] !== undefined)
                .map((line) => (
                  <div key={line.menuItemId} className="fw-rate-item-row">
                    <span className="fw-rate-item-name">{line.name}</span>
                    <div className="fw-star-picker">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          className="fw-star-btn"
                          aria-label={`Rate ${n} star${n > 1 ? "s" : ""}`}
                          onClick={() =>
                            setDraftRatings((prev) => ({ ...prev, [line.menuItemId]: n }))
                          }
                        >
                          <StarIcon
                            size={20}
                            color="#E8A93B"
                            filled={(draftRatings[line.menuItemId] ?? 0) >= n}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
            </div>

            <textarea
              className="fw-textarea"
              placeholder="Optional comment about your order\u2026"
              value={draftComment}
              onChange={(e) => setDraftComment(e.target.value)}
              rows={3}
            />

            {reviewError && <p className="fw-error">{reviewError}</p>}

            <button
              type="button"
              className="fw-btn fw-btn-primary fw-full"
              disabled={submittingReview}
              onClick={submitOrderReview}
            >
              {submittingReview ? "Submitting\u2026" : "Submit review"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Storefront;
