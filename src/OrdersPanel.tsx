import type { Order, OrderStatus } from "./types";

const peso = (n: number) => `\u20B1${n.toFixed(0)}`;

const STATUSES: OrderStatus[] = ["New", "Preparing", "Ready", "Completed"];

interface OrdersPanelProps {
  orders: Order[];
  onUpdateStatus: (orderId: number, status: OrderStatus) => void;
}

function OrdersPanel({ orders, onUpdateStatus }: OrdersPanelProps) {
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
              <span
                className={order.paymentStatus === "Paid" ? "fw-paid-tag" : "fw-unpaid-tag"}
              >
                {order.paymentStatus}
              </span>
            </p>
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
