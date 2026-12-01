
import { Router } from "express";
import {cancelOrder, getAllOrders, getMyOrders, getOrderById, placeOrder, updateOrder, updateOrderStatus, verifyUPIPayment, updateOrderQuantity,} from "../controller/order.controller.js";
import { authentication, isAdmin } from "../middlewares/authentication.js";


const orderRouter = Router();

// User routes
orderRouter.post("/place-order", authentication, placeOrder);
orderRouter.get("/my-orders", authentication, getMyOrders);
orderRouter.patch("/cancel-order/:orderId", authentication, cancelOrder);
orderRouter.patch("/update-order/:orderId", authentication, updateOrder);
orderRouter.patch("/verify-upi-payment/:orderId", authentication, isAdmin, verifyUPIPayment);
orderRouter.patch("/update-quantity/:orderId", authentication, updateOrderQuantity);

// Admin routes
orderRouter.get("/get-all-orders", authentication, isAdmin, getAllOrders);
orderRouter.patch("/update-order-status/:orderId", authentication, isAdmin, updateOrderStatus);

// Keep this generic route after specific GET routes
orderRouter.get("/:orderId", authentication, getOrderById);

export default orderRouter;
