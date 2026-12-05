// Only use a stored guest token for the specific order it belongs to.
// New orders have no order ID yet and must not inherit a previous token.
export function guestTokenForOrder(order, stored) {
  if (order?.guestAccessToken) return order.guestAccessToken;
  if (!order?.orderId || !stored?.orderId || stored.orderId !== order.orderId) return '';
  return stored.token || '';
}
