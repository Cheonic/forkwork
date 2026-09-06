export type Category = "rice" | "noodles" | "street" | "inumin";

export interface MenuItem {
  id: number;
  no: string;
  cat: Category;
  name: string;
  desc: string;
  price: number;
}

export type CartState = Record<number, number>;

export type OrderMode = "Pickup" | "Delivery";

export type PaymentMethod = "Cash" | "GCash" | "Card";

export type PaymentStatus = "Pay on pickup/delivery" | "Paid";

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

export type OrderStatus = "New" | "Preparing" | "Ready" | "Completed";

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
  createdAt: string;
}
