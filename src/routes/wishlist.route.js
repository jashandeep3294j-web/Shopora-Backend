import { Router } from "express";
import {addToWishlist, getMyWishlist, removeFromWishlist, checkWishlist} from "../controller/wishlist.controller.js";
import { authentication } from "../middlewares/authentication.js";

const wishlistRouter = Router();


wishlistRouter.post("/add-to-wishlist/:productId", authentication, addToWishlist,);
wishlistRouter.get("/my-wishlist", authentication, getMyWishlist);
wishlistRouter.delete("/remove-from-wishlist/:productId", authentication, removeFromWishlist,);
wishlistRouter.get("/check/:productId", authentication, checkWishlist);

export default wishlistRouter;
