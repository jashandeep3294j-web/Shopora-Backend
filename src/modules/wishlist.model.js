
import { Schema, model } from "mongoose";

const wishlistSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate products in the same user's wishlist
wishlistSchema.index(
  { userId: 1, productId: 1 },
  { unique: true }
);

const Wishlist = model("Wishlist", wishlistSchema);

export default Wishlist;
