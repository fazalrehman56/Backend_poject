import dotenv from "dotenv";
dotenv.config();//dotenv.config() reads your project's .env file and loads your hidden variables (like DATABASE_URI and PORT) into process.env
// console.log("DATABASE_URI:", process.env.DATABASE_URI);
// console.log("PORT:", process.env.PORT); //PORT values to the terminal so you can verify that Node.js successfully read them from your .env file\
import dns from "dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);

import mongoose from "mongoose";
import  {DB_NAME}  from "../constants.js"; // verify filename/spelling
import ApiError from "../utilities/apierrors.js";



const connectDB = async () => {
  try {
    const database = await mongoose.connect(process.env.DATABASE_URI, {
    dbName: DB_NAME,
    
});

   
  } catch (error) {
    
     console.error("DB connection error:", error.message)
     .catch((err) => {
  console.log("MongoDB Connection Failed:", err);
  process.exit(1); 
});
     
    
  }
};

export default connectDB;