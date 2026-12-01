import { Schema, model } from "mongoose";

const categorySchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true},
    description: { type: String, default: "", trim: true},
    image: { type: String, default: null},
    color: { type: String, default: "#E8ECFA"},
    isActive: { type: Boolean, default: true},
  },{ timestamps: true });


const Category = model("Category", categorySchema);

export default Category;
