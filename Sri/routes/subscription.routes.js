import { Router } from 'express';
import { jwtVerify } from '../middlewear/Auth.js';
import { toggleSubscription } from '../controller/subscription.controller.js';
const Subscribe = Router();
Subscribe.use(jwtVerify)

Subscribe.route("/c/:channelId").post(toggleSubscription) 

export default Subscribe