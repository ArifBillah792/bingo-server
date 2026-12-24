import { paymentService } from "./payment.service.js";

const ownedBy = (req) => ({ customerId: req.user._id });

export const paymentController = {
  async start(req, res) {
    res.status(201).json({ data: await paymentService.start(ownedBy(req), req.valid.body.requestId) });
  },

  async list(req, res) {
    const { items, meta } = await paymentService.list(ownedBy(req), req.valid.query);
    res.json({ data: items, meta });
  },

  async getOne(req, res) {
    res.json({ data: await paymentService.getOne(ownedBy(req), req.valid.params.tranId) });
  },

  async check(req, res) {
    res.json({ data: await paymentService.check(ownedBy(req), req.valid.params.tranId) });
  },

  // For admins, who may see the payments of every request
  async listByRequest(req, res) {
    res.json({ data: await paymentService.listByRequest(req.valid.params.id) });
  },
};

// The browser opens the result page with GET (303). That page reads the real status from
// our API, so opening its address by hand proves nothing.
const showResult = (req, res) =>
  res.redirect(303, `${process.env.BETTER_AUTH_URL}/dashboard/payments/${req.valid.body.tran_id}`);

// SSLCommerz sends the customer's browser here with a POST form. There is no login check,
// because the form comes from another website.
export const callbackController = {
  async success(req, res) {
    const { tran_id, val_id } = req.valid.body;
    try {
      await paymentService.confirm(tran_id, val_id);
    } catch (error) {
      // The payment stays PENDING. The result page lets the customer check it again.
      console.error(`Payment ${tran_id} was not confirmed:`, error.message);
    }
    showResult(req, res);
  },

  async fail(req, res) {
    const { tran_id, error } = req.valid.body;
    await paymentService.markFailed(tran_id, error || "The payment was not accepted");
    showResult(req, res);
  },

  async cancel(req, res) {
    await paymentService.markFailed(req.valid.body.tran_id, "You cancelled the payment", true);
    showResult(req, res);
  },

  // IPN: SSLCommerz calls this itself, even when the customer has closed the browser.
  // An error here gives a 4xx or 5xx answer, so the gateway knows that it did not work.
  async ipn(req, res) {
    const { tran_id, val_id, status, error } = req.valid.body;
    if (status === "VALID" || status === "VALIDATED") {
      await paymentService.confirm(tran_id, val_id);
    } else if (status === "CANCELLED") {
      await paymentService.markFailed(tran_id, "You cancelled the payment", true);
    } else if (status === "FAILED" || status === "EXPIRED" || status === "UNATTEMPTED") {
      await paymentService.markFailed(tran_id, error || "The payment was not finished");
    }
    res.json({ data: { received: true } });
  },
};
