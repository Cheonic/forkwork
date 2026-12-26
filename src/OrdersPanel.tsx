import type { Order, OrderStatus, PaymentStatus } from "./types";

const peso = (n: number) => `\u20B1${n.toFixed(0)}`;

const STATUSES: OrderStatus[] = ["New", "Preparing", "Ready", "Completed"];

interface OrdersPanelProps {
  orders: Order[];
  onUpdateStatus: (orderId: number, status: OrderStatus) => void;
  onUpdatePaymentStatus: (orderId: number, paymentStatus: PaymentStatus, verifiedBy?: string) => void;
  currentStaffName: string;
}

function paymentTagClass(status: PaymentStatus) {
  if (status === "Paid") return "fw-paid-tag";
  if (status === "Pending verification") return "fw-pending-tag";
  if (status === "Rejected") return "fw-rejected-tag";
  return "fw-unpaid-tag";
}

function formatVerifiedAt(iso: string) {
  return new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function OrdersPanel({ orders, onUpdateStatus, onUpdatePaymentStatus, currentStaffName }: OrdersPanelProps) {
  if (orders.length === 0) {
    return (
      <div className="fw-dash-empty">
        <p>No orders yet. New orders from the storefront will show up here.</p>
      </div>
    );
  }

  return (
    <div className="fw-order-list">
      {orders.map((order) => (
        <div key={order.id} className="fw-order-card">
          <div className="fw-order-card-head">
            <div>
              <span className="fw-order-no">#{order.orderNo}</span>
              <span className="fw-order-time">
                {new Date(order.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <span className={`fw-status-badge fw-status-${order.status.toLowerCase()}`}>
              {order.status}
            </span>
          </div>

          <div className="fw-order-card-body">
            <p className="fw-order-customer">
              {order.customerName} &middot; {order.phone} &middot; {order.mode}
            </p>
            <p className="fw-order-payment">
              {order.paymentMethod}
              {" \u2014 "}
              <span className={paymentTagClass(order.paymentStatus)}>{order.paymentStatus}</span>
            </p>
            {order.paymentMethod === "GCash" && order.gcashRef && (
              <p className="fw-order-gcash-ref">GCash ref: {order.gcashRef}</p>
            )}
            {order.paymentMethod === "GCash" && order.paymentProofUrl && (
              <p className="fw-order-gcash-ref">
                <a href={order.paymentProofUrl} target="_blank" rel="noopener noreferrer">
                  View payment screenshot
                </a>
              </p>
            )}
            {order.paymentStatus === "Pending verification" && (
              <div className="fw-verify-actions">
                <button
                  className="fw-btn fw-btn-approve fw-verify-btn"
                  onClick={() => onUpdatePaymentStatus(order.id, "Paid", currentStaffName)}
                >
                  Approve
                </button>
                <button
                  className="fw-btn fw-btn-reject fw-verify-btn"
                  onClick={() => onUpdatePaymentStatus(order.id, "Rejected", currentStaffName)}
                >
                  Reject
                </button>
              </div>
            )}
            {(order.paymentStatus === "Paid" || order.paymentStatus === "Rejected") &&
              order.paymentVerifiedBy &&
              order.paymentVerifiedAt && (
                <p className="fw-verify-audit">
                  {order.paymentStatus === "Paid" ? "Approved" : "Rejected"} by{" "}
                  {order.paymentVerifiedBy} &middot; {formatVerifiedAt(order.paymentVerifiedAt)}
                </p>
              )}
            {order.paymentStatus === "Rejected" && (
              <button
                className="fw-btn fw-btn-dark fw-verify-btn"
                onClick={() => onUpdatePaymentStatus(order.id, "Pending verification")}
              >
                Re-open for verification
              </button>
            )}
            <ul className="fw-order-items">
              {order.items.map((line) => (
                <li key={line.menuItemId}>
                  {line.qty}&times; {line.name}
                </li>
              ))}
            </ul>
            {order.notes && <p className="fw-order-notes">Note: {order.notes}</p>}
          </div>

          <div className="fw-order-card-foot">
            <span className="fw-order-total">{peso(order.total)}</span>
            <div className="fw-status-row">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => onUpdateStatus(order.id, s)}
                  className={`fw-status-btn${order.status === s ? " fw-status-btn-active" : ""}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default OrdersPanel;
