import { HttpError } from "./http-error.js";

// All calls to SSLCommerz are in this file. The store password stays on the server.
const baseUrl =
  process.env.SSLCOMMERZ_IS_LIVE === "true"
    ? "https://securepay.sslcommerz.com"
    : "https://sandbox.sslcommerz.com";

const store = () => ({
  store_id: process.env.SSLCOMMERZ_STORE_ID,
  store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD,
});

async function callGateway(path, options) {
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      signal: AbortSignal.timeout(15000), // stop waiting after 15 seconds
    });
    return await response.json();
  } catch (error) {
    // Only the error name. The URL contains the store password, so never log it.
    console.error("SSLCommerz did not answer:", error.name);
    throw new HttpError(502, "GATEWAY_UNAVAILABLE", "The payment gateway did not answer. Please try again.");
  }
}

const readFromGateway = (path, params) =>
  callGateway(`${path}?${new URLSearchParams({ ...params, ...store(), v: 1, format: "json" })}`);

// Starts a payment and returns the address of the gateway page
export async function createSession(values) {
  const result = await callGateway("/gwprocess/v4/api.php", {
    method: "POST",
    body: new URLSearchParams({ ...values, ...store() }),
  });
  if (result.status !== "SUCCESS" || !result.GatewayPageURL) {
    console.error("SSLCommerz refused the session:", result.failedreason);
    throw new HttpError(502, "GATEWAY_REFUSED", "The payment page could not be opened. Please try again.");
  }
  return result.GatewayPageURL;
}

// The validation API. Its answer is the only proof that money was received.
export function validatePayment(valId) {
  return readFromGateway("/validator/api/validationserverAPI.php", { val_id: valId });
}

// Asks if a payment with our own transaction id was successful. Returns its val_id or undefined.
export async function findValId(tranId) {
  const result = await readFromGateway("/validator/api/merchantTransIDvalidationAPI.php", {
    tran_id: tranId,
  });
  // One transaction can have several attempts, for example a refused card and then a good one
  const attempts = Array.isArray(result.element) ? result.element : [];
  return attempts.find(({ status }) => status === "VALID" || status === "VALIDATED")?.val_id;
}
