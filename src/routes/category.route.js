
import { Router } from "express";

import { addCategory, getActiveCategories, getAllCategories, updateCategory, deleteCategory } from "../controller/category.controller.js";
import { authentication, isAdmin } from "../middlewares/authentication.js";

const router = Router();

// Admin routes
router.post("/add-category", authentication, isAdmin, addCategory);
router.get( "/get-all-categories", authentication, isAdmin, getAllCategories );
router.patch( "/update-category/:categoryId", authentication, isAdmin, updateCategory );
router.delete( "/delete-category/:categoryId", authentication, isAdmin, deleteCategory );
// Public route
router.get("/get-active-categories", getActiveCategories);

export default router;
