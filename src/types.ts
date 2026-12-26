export type Category = "rice" | "noodles" | "street" | "inumin";

export interface MenuItem {
  id: number;
  no: string;
  cat: Category;
  name: string;
  desc: string;
  price: number;
  inStock: boolean;
  lowStock: boolean;
  image: string | null;
}

export type CartState = Record<number, number>;

export type OrderMode = "Pickup" | "Delivery";

export type PaymentMethod = "Cash" | "GCash" | "Card";

export type PaymentStatus =
  | "Pay on pickup/delivery"
  | "Pending verification"
  | "Paid"
  | "Rejected";

export interface OrderForm {
  name: string;
  phone: string;
  mode: OrderMode;
  notes: string;
  paymentMethod: PaymentMethod;
}

export interface PlacedOrder {
  orderNo: string;
  name: string;
  mode: OrderMode;
  total: number;
}

// --- Store open/closed status ---

export interface StoreSettings {
  isOpen: boolean;
  closedMessage: string;
  /** ISO datetime string (e.g. from <input type="datetime-local">) for when the store expects to reopen. Optional. */
  reopenAt?: string;
}

// --- Roles & staff accounts ---

export type Role = "user" | "admin" | "superadmin";

export type StaffRole = Exclude<Role, "user">;

export interface StaffUser {
  id: number;
  name: string;
  username: string;
  password: string;
  role: StaffRole;
}

// --- Orders (as seen by staff dashboards) ---

export interface OrderLine {
  menuItemId: number;
  name: string;
  price: number;
  qty: number;
}

export type OrderStatus = "New" | "Preparing" | "Ready" | "Completed" | "Cancelled";

export interface Order {
  id: number;
  orderNo: string;
  customerName: string;
  phone: string;
  mode: OrderMode;
  notes: string;
  items: OrderLine[];
  total: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  gcashRef?: string;
  paymentProofUrl?: string;
  paymentVerifiedBy?: string;
  paymentVerifiedAt?: string;
  customerId?: string;
  createdAt: string;
}

// --- Ratings & reviews (one row per menu item per completed order) ---

export interface Review {
  id: number;
  orderId: number;
  menuItemId: number;
  customerId: string;
  rating: number; // 1-5
  comment: string;
  createdAt: string;
}

// What the customer submits from the "rate your order" modal, before
// it's split into one `reviews` row per item.
export interface ReviewDraftLine {
  menuItemId: number;
  rating: number;
}
