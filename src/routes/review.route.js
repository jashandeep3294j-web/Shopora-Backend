import { Router } from "express";

import { addReview, getProductReviews, updateReview, deleteReview, getAllReviews} from "../controller/review.controller.js";
import { authentication, isAdmin } from "../middlewares/authentication.js";

const router = Router();

// Admin: Get all reviews
router.get("/all-reviews", authentication, isAdmin, getAllReviews);

// Customer: Review routes
router.get("/product/:productId", getProductReviews);
router.post("/", authentication, addReview);
router.patch("/:reviewId", authentication, updateReview);
router.delete("/:reviewId", authentication, deleteReview);

export default router;