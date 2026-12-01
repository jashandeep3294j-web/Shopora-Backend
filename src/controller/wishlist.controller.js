
import Wishlist from "../modules/wishlist.model.js";
import Product from "../modules/product.model.js";
import mongoose from "mongoose";

// 1. Add product to wishlist
export const addToWishlist = async (req, res) => {
  try {
    const { productId } = req.params;
    const userId = req.user._id;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const product = await Product.findById(productId);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const existingItem = await Wishlist.findOne({
      userId,
      productId,
    });

    if (existingItem) {
      return res.status(409).json({
        success: false,
        message: "Product already exists in wishlist",
      });
    }

    const wishlistItem = await Wishlist.create({
      userId,
      productId,
    });

    return res.status(201).json({
      success: true,
      message: "Product added to wishlist",
      data: wishlistItem,
    });
  } catch (error) {
    console.error("Add to wishlist error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Product already exists in wishlist",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to add product to wishlist",
    });
  }
};


// 2. Get logged-in user's wishlist
export const getMyWishlist = async (req, res) => {
  try {
    const userId = req.user._id;

    const wishlist = await Wishlist.find({ userId })
      .populate("productId")
      .sort({ createdAt: -1 });

    // Remove products that may have been deleted
    const validWishlist = wishlist.filter(
      (item) => item.productId !== null
    );

    return res.status(200).json({
      success: true,
      message: "Wishlist fetched successfully",
      totalItems: validWishlist.length,
      data: validWishlist,
    });
  } catch (error) {
    console.error("Get wishlist error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch wishlist",
    });
  }
};


// 3. Remove product from wishlist
export const removeFromWishlist = async (req, res) => {
  try {
    const { productId } = req.params;
    const userId = req.user._id;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const wishlistItem = await Wishlist.findOneAndDelete({
      userId,
      productId,
    });

    if (!wishlistItem) {
      return res.status(404).json({
        success: false,
        message: "Product not found in wishlist",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Product removed from wishlist",
    });
  } catch (error) {
    console.error("Remove wishlist error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove product from wishlist",
    });
  }
};


// 4. Check whether product exists in wishlist
export const checkWishlist = async (req, res) => {
  try {
    const { productId } = req.params;
    const userId = req.user._id;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const exists = await Wishlist.exists({
      userId,
      productId,
    });

    return res.status(200).json({
      success: true,
      inWishlist: Boolean(exists),
    });
  } catch (error) {
    console.error("Check wishlist error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to check wishlist",
    });
  }
};
