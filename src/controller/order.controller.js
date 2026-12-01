import Order from "../modules/order.model.js";
import Cart from "../modules/cart.model.js";
import Product from "../modules/product.model.js";

export const placeOrder = async (req, res) => {
  const updatedProducts = [];
  let createdOrder = null;

  try {
    const userId = req.user._id;

    const {
      fullName,
      phone,
      address,
      city,
      state,
      pincode,
      paymentMethod = "COD",
      upiTransactionId,
    } = req.body;

    // Validate payment method
    if (!["COD", "UPI"].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method",
      });
    }

    // UPI transaction ID required
    if (
      paymentMethod === "UPI" &&
      (typeof upiTransactionId !== "string" ||
        !upiTransactionId.trim() ||
        upiTransactionId.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid UPI transaction ID is required",
      });
    }

    // Validate shipping details
    const shippingFields = {
      fullName,
      phone,
      address,
      city,
      state,
      pincode,
    };

    const missingField = Object.values(shippingFields).some(
      (value) => typeof value !== "string" || !value.trim(),
    );

    if (missingField) {
      return res.status(400).json({
        success: false,
        message: "Please provide complete shipping details",
      });
    }

    // Find user's cart
    const cart = await Cart.findOne({ userId });

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty",
      });
    }

    // Validate products and calculate total
    let subtotal = 0;
    const orderItems = [];

    for (const item of cart.items) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        return res.status(400).json({
          success: false,
          message: "Invalid product quantity",
        });
      }

      const product = await Product.findById(item.productId);

      if (!product) {
        return res.status(400).json({
          success: false,
          message: "A product in your cart no longer exists",
        });
      }

      if (product.stock < item.quantity) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for ${product.name}`,
        });
      }

      subtotal += product.price * item.quantity;

      orderItems.push({
        productId: product._id,
        name: product.name,
        price: product.price,
        quantity: item.quantity,
        image: product.image || "",
      });
    }

    // Calculate shipping
    const shippingFee = subtotal >= 999 ? 0 : 50;
    const totalAmount = subtotal + shippingFee;

    // Reserve stock
    for (const item of orderItems) {
      const result = await Product.updateOne(
        {
          _id: item.productId,
          stock: { $gte: item.quantity },
        },
        {
          $inc: { stock: -item.quantity },
        },
      );

      if (result.modifiedCount !== 1) {
        throw new Error("Stock changed during checkout. Please try again.");
      }

      updatedProducts.push(item);
    }

    // Create order
    createdOrder = await Order.create({
      userId,
      items: orderItems,
      shippingAddress: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        pincode: pincode.trim(),
      },
      subtotal,
      shippingFee,
      totalAmount,
      paymentMethod,
      paymentStatus:
        paymentMethod === "UPI" ? "Verification Pending" : "Pending",
      paymentDetails:
        paymentMethod === "UPI"
          ? {
              upiTransactionId: upiTransactionId.trim(),
              submittedAt: new Date(),
            }
          : {},
      orderStatus: "Placed",
    });

    // Clear cart after successful order
    cart.items = [];
    await cart.save();

    // ==================================
    // SOCKET.IO - NEW ORDER NOTIFICATION
    // ==================================

    const io = req.app.get("io");

    if (io) {
      io.to("admins").emit("newOrder", {
        message: "New order received!",
        orderId: createdOrder._id,
        totalAmount: createdOrder.totalAmount,
        paymentMethod: createdOrder.paymentMethod,
        orderStatus: createdOrder.orderStatus,
        createdAt: createdOrder.createdAt,
      });
    }

    // Send successful response
    return res.status(201).json({
      success: true,
      message:
        paymentMethod === "UPI"
          ? "Order submitted. UPI payment verification is pending."
          : "Order placed successfully",
      data: createdOrder,
    });
  } catch (error) {
    console.error("Place order error:", error);

    // Restore stock if checkout failed
    for (const item of updatedProducts) {
      try {
        await Product.updateOne(
          { _id: item.productId },
          { $inc: { stock: item.quantity } },
        );
      } catch (rollbackError) {
        console.error("Stock rollback failed:", rollbackError);
      }
    }

    // Delete created order if checkout failed
    if (createdOrder) {
      try {
        await Order.findByIdAndDelete(createdOrder._id);
      } catch (rollbackError) {
        console.error("Order rollback failed:", rollbackError);
      }
    }

    return res.status(500).json({
      success: false,
      message: "Failed to place order",
    });
  }
};

export const getMyOrders = async (req, res) => {
  try {
    const userId = req.user._id;

    const orders = await Order.find({ userId })
      .populate("items.productId", "name price image")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Your orders fetched successfully",
      totalOrders: orders.length,
      data: orders,
    });
  } catch (error) {
    console.error("Get my orders error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch your orders",
    });
  }
};

import mongoose from "mongoose";
export const getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      userId: req.user._id,
    }).populate("items.productId", "name price image");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Order details fetched successfully",
      data: order,
    });
  } catch (error) {
    console.error("Get order by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch order details",
    });
  }
};


export const cancelOrder = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      userId: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (order.orderStatus !== "Placed") {
      return res.status(400).json({
        success: false,
        message: "Only placed orders can be cancelled",
      });
    }

    // Restore stock
    for (const item of order.items) {
      await Product.updateOne(
        { _id: item.productId },
        { $inc: { stock: item.quantity } }
      );
    }

    order.orderStatus = "Cancelled";
    await order.save();

    // Real-time notification to admins
    const io = req.app.get("io");

    if (io) {
      io.to("admins").emit("orderUpdated", {
        message: "Customer cancelled an order",
        orderId: order._id,
        orderStatus: order.orderStatus,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Order cancelled successfully",
      data: order,
    });
  } catch (error) {
    console.error("Cancel order error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel order",
    });
  }
};


export const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .sort({ createdAt: -1 })
      .populate("userId", "username email");

    return res.status(200).json({
      success: true,
      message: "All orders fetched successfully",
      totalOrders: orders.length,
      data: orders,
    });
  } catch (error) {
    console.error("Get all orders error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch all orders",
    });
  }
};


export const updateOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user._id;

    const { fullName, phone, pincode, address, city, state } = req.body;

    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const shippingFields = {
      fullName,
      phone,
      pincode,
      address,
      city,
      state,
    };

    const hasField = Object.values(shippingFields).some(
      (value) => value !== undefined
    );

    if (!hasField) {
      return res.status(400).json({
        success: false,
        message: "At least one field is required to update",
      });
    }

    for (const [key, value] of Object.entries(shippingFields)) {
      if (
        value !== undefined &&
        (typeof value !== "string" || !value.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: `Invalid ${key}`,
        });
      }
    }

    const order = await Order.findOne({
      _id: orderId,
      userId,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (order.orderStatus !== "Placed") {
      return res.status(400).json({
        success: false,
        message: "Only placed orders can be updated",
      });
    }

    for (const [key, value] of Object.entries(shippingFields)) {
      if (value !== undefined) {
        order.shippingAddress[key] = value.trim();
      }
    }

    await order.save();

    // Real-time update for Admin Orders page
    const io = req.app.get("io");

    if (io) {
      io.to("admins").emit("orderUpdated", {
        message: "Shipping address updated",
        orderId: order._id,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Shipping details updated successfully",
      data: order,
    });
  } catch (error) {
    console.error("Update order error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update shipping details",
    });
  }
};


export const updateOrderQuantity = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { productId, quantity } = req.body;
    const userId = req.user._id;

    // Validate order ID
    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    // Validate product ID and quantity
    if (
      !mongoose.isValidObjectId(productId) ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid product ID and quantity are required",
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      userId,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    // Only placed COD orders can be edited
    if (order.orderStatus !== "Placed" || order.paymentMethod !== "COD") {
      return res.status(400).json({
        success: false,
        message: "Quantity can only be edited for placed COD orders",
      });
    }

    const item = order.items.find(
      (i) => String(i.productId) === String(productId),
    );

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Product not found in this order",
      });
    }

    const difference = quantity - item.quantity;

    if (difference === 0) {
      return res.status(200).json({
        success: true,
        message: "Quantity is already the same",
        data: order,
      });
    }

    // Update product stock
    const stockUpdate =
      difference > 0
        ? await Product.updateOne(
            {
              _id: productId,
              stock: { $gte: difference },
            },
            {
              $inc: { stock: -difference },
            },
          )
        : await Product.updateOne(
            { _id: productId },
            {
              $inc: { stock: -difference },
            },
          );

    if (stockUpdate.modifiedCount !== 1) {
      return res.status(400).json({
        success: false,
        message:
          difference > 0
            ? "Not enough stock available"
            : "Product stock could not be updated",
      });
    }

    try {
      // Update order quantity
      item.quantity = quantity;

      // Recalculate subtotal and total
      order.subtotal = order.items.reduce(
        (sum, i) => sum + i.price * i.quantity,
        0,
      );

      order.shippingFee = order.subtotal >= 999 ? 0 : 50;
      order.totalAmount = order.subtotal + order.shippingFee;

      await order.save();
      const io = req.app.get("io");

      if (io) {
        io.to("admins").emit("orderUpdated", {
          message: "Order quantity updated",
          orderId: order._id,
          totalAmount: order.totalAmount,
          items: order.items,
          orderStatus: order.orderStatus,
        });
      }
    } catch (saveError) {
      // Roll back stock if order save fails
      await Product.updateOne(
        { _id: productId },
        { $inc: { stock: difference } },
      );

      throw saveError;
    }

    return res.status(200).json({
      success: true,
      message: "Order quantity updated successfully",
      data: order,
    });
  } catch (error) {
    console.error("Update order quantity error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update order quantity",
    });
  }
};

// admin update order



export const updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { orderStatus } = req.body;

    const allowedStatuses = [
      "Placed",
      "Processing",
      "Shipped",
      "Delivered",
      "Cancelled",
    ];

    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    if (!allowedStatuses.includes(orderStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status",
      });
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (order.orderStatus === "Cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cancelled orders cannot be updated",
      });
    }

    if (
      orderStatus === "Cancelled" &&
      ["Shipped", "Delivered"].includes(order.orderStatus)
    ) {
      return res.status(400).json({
        success: false,
        message: "Shipped or delivered orders cannot be cancelled",
      });
    }

    // Restore stock if admin cancels the order
    if (orderStatus === "Cancelled") {
      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.productId },
          { $inc: { stock: item.quantity } }
        );
      }
    }

    // Update order status
    order.orderStatus = orderStatus;
    await order.save();

    // Real-time update for Admin + Customer
    const io = req.app.get("io");

    if (io) {
      const updateData = {
        message: "Order status updated",
        orderId: order._id.toString(),
        orderStatus: order.orderStatus,
      };

      // Notify all connected admins
      io.to("admins").emit("orderUpdated", updateData);

      // Notify the customer who placed this order
      if (order.userId) {
        io.to(`user:${order.userId.toString()}`).emit(
          "orderUpdated",
          updateData
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully",
      data: order,
    });

  } catch (error) {
    console.error("Admin order status update error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update order status",
    });
  }
};




export const verifyUPIPayment = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { paymentStatus } = req.body;

    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    if (!["Paid", "Failed"].includes(paymentStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status",
      });
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (order.paymentMethod !== "UPI") {
      return res.status(400).json({
        success: false,
        message: "This order does not use UPI",
      });
    }

    if (order.paymentStatus !== "Verification Pending") {
      return res.status(400).json({
        success: false,
        message: "Payment is not awaiting verification",
      });
    }

    if (order.orderStatus === "Cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cancelled orders cannot be verified",
      });
    }

    order.paymentStatus = paymentStatus;
    order.paymentDetails.verifiedAt = new Date();
    order.paymentDetails.verifiedBy = req.user._id;

    await order.save();

    // Real-time update for all connected admins
    const io = req.app.get("io");

    if (io) {
      io.to("admins").emit("orderUpdated", {
        message: `UPI payment ${paymentStatus}`,
        orderId: order._id,
        paymentStatus: order.paymentStatus,
      });
    }

    return res.status(200).json({
      success: true,
      message:
        paymentStatus === "Paid"
          ? "UPI payment marked as paid"
          : "UPI payment marked as failed",
      data: order,
    });
  } catch (error) {
    console.error("UPI verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to verify UPI payment",
    });
  }
};
