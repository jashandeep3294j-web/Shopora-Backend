import { connect } from "mongoose";
import "dotenv/config"

const connectDB = async()=>{
    try {
        await connect(process.env.MONGO_URI)
        console.log('mongodb connected successfully');
    } catch (error) {
        console.error('error connecting to db');
        process.exit(1)
    }
}


export default connectDB


