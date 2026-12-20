import { Router } from "express";
import { healthcheck } from "../controller/healthcheck.controller";



const healthCheckRoute = Router();
healthCheckRoute.route("/isActive",).get(healthcheck)


export default healthCheckRoute;