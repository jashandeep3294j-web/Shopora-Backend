import { Router } from "express";
import { authentication } from "../middlewares/authentication.js";
import { addToCart, clearCart, getMyCart, removeFromCart, updateCartQuantity } from "../controller/cart.controller.js";


const router = Router()


router.post("/add-to-cart", authentication, addToCart)
router.get("/get-my-cart", authentication, getMyCart)
router.patch("/update-cart/:productId", authentication, updateCartQuantity)
router.delete("/remove-cart/:productId", authentication, removeFromCart )
router.delete("/clear-cart", authentication, clearCart)

export default router

