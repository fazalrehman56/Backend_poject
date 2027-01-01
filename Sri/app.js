import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";

const app = express();
//• app.use(): Registers middleware in Express so that every incoming request passes through this configuration before reaching your routes.
// 1. Fixed CORS spelling and variable name
app.use( 
  cors({
    origin: process.env.CORS_ORIGIN,// ham apna react ka url degy cors m env mae
    credentials: true, 
  })
);

//  Parsers & Static Files
app.use(express.json({ limit: "16kb" })); // express.json: request ki JSON body ko parse karke req.body banata hai. limit: "16kb" is liye ke koi 500MB ki JSON bhej kar server ko na giraye.
app.use(express.urlencoded({ extended: true, limit: "16kb" })); // html m jo form sy data bhjta usky liye
//<form action="http://localhost:8000/register" method="POST">
//   <input type="text" name="username" placeholder="Enter username" required />
//   <input type="email" name="email" placeholder="Enter email" required />
//   <button type="submit">Register</button>
// </form>
app.use(express.static("public"));

// Cookie parser MUST come before routes
app.use(cookieParser());

//  Routes
import router from "./routes/user.routes.js";
import healthCheckRoute from "./routes/healthcheck.routes.js";
import routerVideo from "./routes/video.routes.js";
import Subscribe from "./routes/subscription.routes.js";
app.use("/api/v1/user", router);
app.use("/api/v1/videos", routerVideo);
app.use("/api/v1/subscriptions", Subscribe)
app.use("/api/v1/healthcheck",healthCheckRoute)
//global error handler comes after routes
app.use((err,req,res,next)=>{
 const statusCode = err.statusCode || 500;
 const message = err.message || "internal server error"
 return res.status(statusCode).json({
  success:false,
  message:message,
  statusCode:statusCode,
  error:err.error || []
 })
})
export { app };