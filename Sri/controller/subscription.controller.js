import { isValidObjectId } from "mongoose"
import ApiError from "../utilities/apierrors.js"
import { ApiResponse } from "../utilities/ResponseApi.js"
import { Subscription } from "../models/subscription.model.js"
import asyncHandler from "../utilities/asynchandler.js"
import { User } from "../models/user.models.js"


const toggleSubscription = asyncHandler(async (req, res) => {
    // 1. channelId lo (params) + isValidObjectId → 400
    const { channelId } = req.params
    if (!isValidObjectId(channelId)) {
        throw new ApiError(400, "videoID is invalid")
    }

    // 2. khud ko subscribe? channelId == req.user._id → 400 "You can't subscribe to yourself"
    if (channelId.equals(req.user._id)) {
        throw new ApiError(400, "You can't subscribe to yourself")
    }
    //    (string vs ObjectId: .equals() ya .toString())
    // 3. channel exist karta hai? User.findById(channelId) → nahi → 404
    const Channel = await findById(channelId)
    if (!Channel) {
        throw new ApiError(404, "user dosent exits")
    }
    // 4. pehle se subscribed hai? Subscription.findOne({ Subscriber: ___, Channel: ___ })
    const isSubscribed = await Subscription.findOne({ Subscriber: req.user._id, Channel: Channel })
    // 5. agar hai → us document ko delete karo
    if (isSubscribed) {
        await Subscription.findByIdAndDelete(isSubscribed._id)
        return res.status(200).json(
            new ApiResponse(200, { subscribed: false }, "Unsubscribed")
        )
    }
    //       → 200, { subscribed: false }, "Unsubscribed"
    //    agar nahi → Subscription.create({ Subscriber: ___, Channel: ___ })
    if (!isSubscribed) {

        await Subscription.create({ Subscriber: req.user._id, Channel: Channel })
        //       → 200, { subscribed: true }, "Subscribed"
        return res.status(200).json(
            new ApiResponse(200, { subscribed: true }, "Subscribed")
        )
    }
})
export {toggleSubscription}