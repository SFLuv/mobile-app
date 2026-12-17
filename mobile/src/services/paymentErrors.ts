/**
 * A payment that was handed over and never confirmed.
 *
 * Not a failure. The money may already have moved, or may move in the next few
 * minutes, so nothing that catches this may offer to send it again: that is how
 * one payment becomes two. Say it is not confirmed, and point at Activity.
 */
export class PaymentUnconfirmedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentUnconfirmedError";
  }
}

/** The payment service answering with an error of its own, as opposed to no answer at all. */
export class RpcError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RpcError";
  }
}

/**
 * What the engine says when it turns an operation away before queueing it.
 *
 * Only these mean nothing was sent. It queues an operation and then holds the
 * request open while its worker sends it, so any other error, a "request
 * timeout" among them, can come back for a payment that goes out anyway. The
 * backend keeps the same list for its own sends (protocol/client.go).
 */
const REFUSED_BEFORE_QUEUEING = new Set([
  "paymaster contract not deployed",
  "invalid user operation",
  "error marshalling user operation",
  "error unmarshalling user operation",
  "invalid entry point address",
  "error missing entry point address",
  "error unmarshalling validity",
  "paymaster signature has expired",
  "paymaster signature is not valid yet",
  "error recovering public key",
  "error getting sponsor key",
  "error converting private key",
  "paymaster signature does not match",
]);

/** Whether submitting a payment failed in a way that proves it was not sent. */
export function provesNothingWasSent(error: unknown): boolean {
  if (!(error instanceof RpcError)) {
    return false;
  }
  const reason = error.message.trim();
  return REFUSED_BEFORE_QUEUEING.has(reason) || reason.startsWith("error persisting user operation");
}
