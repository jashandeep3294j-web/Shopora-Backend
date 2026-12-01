import { Router } from "express";
import { addProduct, deleteProduct, getAllProduct, getProductById, updateProduct } from "../controller/product.controller.js";
import { authentication, isAdmin } from "../middlewares/authentication.js";

const router =Router()


router.post("/add-product", authentication, isAdmin ,addProduct)
router.get("/get-all-products", getAllProduct)
router.get("/get-product-by-id/:productId",  getProductById)
router.patch("/update-product/:productId", authentication, isAdmin, updateProduct)
router.delete("/delete-product/:productId", authentication, isAdmin, deleteProduct)

export default router  