import express, { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { callbackController, paymentController } from "./payment.controller.js";
import {
  callbackSchema,
  paymentQuerySchema,
  startPaymentSchema,
  tranIdSchema,
} from "./payment.validation.js";

// SSLCommerz calls these four, so they have no token. It sends a form, not JSON.
export const paymentCallbackRoutes = Router();
const readForm = [express.urlencoded({ extended: false }), validate(callbackSchema)];

paymentCallbackRoutes.post("/success", readForm, callbackController.success);
paymentCallbackRoutes.post("/fail", readForm, callbackController.fail);
paymentCallbackRoutes.post("/cancel", readForm, callbackController.cancel);
paymentCallbackRoutes.post("/ipn", readForm, callbackController.ipn);

// routes/index.js mounts this under /payments, where only customers can enter
export const customerPaymentRoutes = Router();
const validateTranId = validate(tranIdSchema, "params");

customerPaymentRoutes.get("/", validate(paymentQuerySchema, "query"), paymentController.list);
customerPaymentRoutes.post("/", validate(startPaymentSchema), paymentController.start);
customerPaymentRoutes.get("/:tranId", validateTranId, paymentController.getOne);
customerPaymentRoutes.post("/:tranId/check", validateTranId, paymentController.check);
