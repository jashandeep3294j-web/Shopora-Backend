import { Schema, model } from "mongoose";


const productSchema = new Schema({
  name:{type:String, required:true, trim:true},
  description:{type:String, default:null},
  price:{type:Number, required:true, min:0},
  category:{type:String, required:true, trim:true},
  image:{type:String, default:null},
  stock:{type:Number, default:0, min:0, validate:{validator: Number.isInteger,  message: "Stock must be a whole number",}},
},{timestamps:true})

const Product = model("Product", productSchema)

export default Product
