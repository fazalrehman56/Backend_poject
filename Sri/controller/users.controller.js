import asyncHandler from "../utilities/asynchandler.js";
import ApiError from "../utilities/apierrors.js";
import { User } from "../models/user.models.js";
import { uploadCloudinary } from "../utilities/cloudinary.js";
import { ApiResponse } from "../utilities/ResponseApi.js";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

const option = {
     httpOnly: true,
     secure: process.env.NODE_ENV === "production",
     sameSite: "lax"
}

const generateAccessAndRefresgToken = async (user_id) => {
     try {

          const user = await User.findById(user_id)
          const accessToken = user.generateAccessToken()
          const refreshToken = user.generateRefreshToken()
          user.refreshToken = refreshToken
          await user.save({ validateBeforeSave: false })

          return { accessToken, refreshToken }


          // console.log("ENV CHECK:", {
          //      accessExpire: process.env.ACCESS_TOKEN_EXPIRE,
          //      refreshExpire: process.env.REFRESH_TOKEN_EXPIRE,
          //      accessSecretSet: !!process.env.ACCESS_TOKEN_SECRATE,
          //      refreshSecretSet: !!process.env.REFRESH_TOKEN_SECRATE,
          // })


     } catch (error) {
          console.log(error) // so you can see the real error in the terminal
          throw new ApiError(500, error.message)
     }
}
const registerUsers = asyncHandler(async (req, res) => {
     // take user details from frontend
     // validation - no empty
     //check if user already exsit
     //check for img & avator
     //upload them to cloudinary
     //create user object & create entry in data base
     // remove password and refresh token 
     // return repsonse
     // cont a,b,c = 10
     const { fullName, email, username, password } = req.body
     console.log("email is ", email)

     if ([fullName, email, username, password].some((fileds) =>
          !fileds?.trim()
     )) {
          throw new ApiError(400, "All Fields are requird")
     }

     const existedUSer = await User.findOne({
          $or: [{ username: username.toLowerCase() }, { email: email.toLowerCase() }]
     })
     if (existedUSer) {
          throw new ApiError(409, "THE User is Already Exist BROOO")
     }
     const localAvatorPath = req.files?.avatar?.[0]?.path;
     console.log(req.files)
     const localCoverImgPath = req.files?.coverImage?.[0]?.path

     if (!localAvatorPath) {
          throw new ApiError(400, "avator field requird")
     }
     const avatar = await uploadCloudinary(localAvatorPath)
     const CoverImg = await uploadCloudinary(localCoverImgPath)

     if (!avatar) {
          throw new ApiError(500, "avator upload failed, try again")
     }
     const user = await User.create({
          username,
          fullName,
          password,
          email,
          avatar: avatar.secure_url,
          coverImage: CoverImg?.secure_url || ""

     })
     //user field mae sy password and refresh_Token hta do
     const createdUser = await User.findById(user._id).select(
          "-password -refreshToken"
     )
     if (!createdUser) {
          throw new ApiError(500, "something went worng while register the user")
     }
     res.status(201).json(
          new ApiResponse(201, createdUser, "user register successfully")
     )
})

const loginUser = asyncHandler(async (req, res) => {
     const { email, username, password } = req.body

     if (!username && !email) {
          throw new ApiError(400, "UserName or Email field required")
     }
     if (!password) {
          throw new ApiError(400, "Password field required")
     }

     const user = await User.findOne({
          $or: [
               ...(username ? [{ username: username.toLowerCase() }] : []),
               ...(email ? [{ email: email.toLowerCase() }] : [])
          ]
     })
     if (!user) {
          throw new ApiError(404, "User doesn't exist")
     }

     const isPasswordValid = await user.isPasswordCorrect(password)
     if (!isPasswordValid) {
          throw new ApiError(401, "Password is not valid")
     }

     const { accessToken, refreshToken } = await generateAccessAndRefresgToken(user._id)

     const loggedin = await User.findById(user._id).select("-password -refreshToken")

     return res
          .status(200)
          .cookie("accessToken", accessToken, option)
          .cookie("refreshToken", refreshToken, option)
          .json(new ApiResponse(200, { user: loggedin, accessToken, refreshToken }, "User logged in successfully"))
})

const logoutUser = asyncHandler(async (req, res) => {
     await User.findByIdAndUpdate(
          req.user._id,
          { $unset: { refreshToken: 1 } },
          { new: true }
     );

     return res
          .status(200)
          .clearCookie("accessToken", option)
          .clearCookie("refreshToken", option)
          .json(new ApiResponse(200, {}, "User logged out successfully"));
});

const RefreshAccessToken = asyncHandler(async (req, res) => {
     try {
          const IncommingRefreshToken = req.cookies?.refreshToken ||
               req.body?.refreshToken

          if (!IncommingRefreshToken) {
               throw new ApiError(401, "UnAuthraized Person!")
          }
          const decodedToken = jwt.verify(IncommingRefreshToken, process.env.REFRESH_TOKEN_SECRATE);
          const user = await User.findById(decodedToken._id)

          if (!user) {
               throw new ApiError(401, "invalid Refresh token")
          }
          if (IncommingRefreshToken !== user.refreshToken) {
               throw new ApiError(401, "Refresh Token is expired or Used")
          }
          const { accessToken, refreshToken } = await generateAccessAndRefresgToken(user._id)

          return res
               .status(200)
               .cookie("accessToken", accessToken, option)
               .cookie("refreshToken", refreshToken, option)
               .json(new ApiResponse(200, { accessToken, refreshToken }, "Access Token Refreshed"));

     }
     catch (error) {
          throw new ApiError(401, error?.message || "something went worng")
     }
})
const changeUserPassword = asyncHandler(async (req, res) => {
     const { oldPassword, NewPassword } = req.body
     if (!oldPassword || !NewPassword) {
          throw new ApiError(400, "oldPassword and NewPassword both required")
     }
     const user = await User.findById(req.user._id)
     const isPasswordCorrect = await user.isPasswordCorrect(oldPassword)

     if (!isPasswordCorrect) {
          throw new ApiError(400, "invalid old password")
     }
     user.password = NewPassword
     await user.save({ validateBeforeSave: false })
     return res.status(200)
          .json(new ApiResponse(200, {}, "Password updated Successfully"));

})
const getCurrentUser = asyncHandler(async (req, res) => {
     return res.status(200)
          .json(new ApiResponse(200, req.user, "Current user fatched Successfully"))
})
const upadateUserDetails = asyncHandler(async (req, res) => {
     const { fullName, email } = req.body
     if (!fullName?.trim() || !email?.trim()) {
          throw new ApiError(400, "All fields are required")
     }

     const emailTaken = await User.findOne({
          email:email.toLowerCase(),
          _id : {$ne:req.user._id}
     })
     if(emailTaken){
          throw new ApiError(409,"email is already in use")
     }
     const user = await User.findByIdAndUpdate(
          req.user._id,
          {
               $set: {
                    fullName,
                    email,
                    
               }
          },
          { new: true }
     ).select("-password -refreshToken")
     return res.status(200)
          .json(new ApiResponse(200, user, "User's Account details Updated/changed"))
})
const changeAvator = asyncHandler(async (req, res) => {
     const avatorLocalPath = req.file?.path
     if (!avatorLocalPath) {
          throw new ApiError(400, "All fields are required")
     }
     const avator = await uploadCloudinary(avatorLocalPath)
     if (!avator?.secure_url) {
          throw new ApiError(400, "error while uplaoding file to cloudniary")
     }

     const user = await User.findByIdAndUpdate(
          req.user._id,
          {
               $set: { avatar: avator.secure_url }
          },
          { new: true }
     ).select("-password -refreshToken")
     return res.status(200)
          .json(new ApiResponse(200, user, "User's Account details and avator Updated/changed"))
})
const changeCoverImg = asyncHandler(async (req, res) => {
     const coverImgLocalPath = req.file?.path
     if (!coverImgLocalPath) {
          throw new ApiError(400, "All fields are required")
     }
     const coverImg = await uploadCloudinary(coverImgLocalPath)
     if (!coverImg?.secure_url) {
          throw new ApiError(400, "error while uplaoding file to cloudniary")
     }

     const user = await User.findByIdAndUpdate(
          req.user._id,
          {
               $set: { coverImage: coverImg.usecure_url }
          },
          { new: true }
     ).select("-password -refreshToken")
     return res.status(200)
          .json(new ApiResponse(200, user, "User's coverImg  Updated/changed"))
})
const getUserChannelProfile = asyncHandler(async (req, res) => {
     const { username } = req.params
     if (!username?.trim()) {
          throw new ApiError(400, "Username is missing")
     }
     const channel = await User.aggregate([
          {
               $match: {
                    username: username?.toLowerCase()
               }

          },
          {
               $lookup: {
                    from: "subscriptions", //total subscriber
                    localField: "_id",
                    foreignField: "Channel", 
                    as: "subcribers"
               },


          },
          {
               $lookup: {
                    from: "subscriptions", // subscribed to
                    localField: "_id",
                    foreignField: "Subscriber",
                    as: "subcribedTo"
               },
          },
          {
               $addFields: {
                    TotalSubscribers: {
                         $size: "$subcribers"

                    },
                    TotalSubscribedTo: {
                         $size: "$subcribedTo"

                    },

                    isSubscribedCount: {
                         $cond: {
                              if: { $in: [req.user._id, "$subcribers.Subscriber"] },
                              then: true,
                              else: false
                         }
                    }

               }
          },
          {
               $project: {
                    username: 1,
                    fullName: 1,
                    email: 1,
                    coverImage: 1,
                    avatar: 1,
                    TotalSubscribers: 1,
                    TotalSubscribedTo: 1,
                    isSubscribedCount: 1

               }
          }

     ])
     if (!channel?.length) {
          throw new ApiError(404, "channel does not exist")
     }
     return res.status(200)
          .json(new ApiResponse(200, channel[0], "User channel fatched successfully"))
})
const getUserWatchedHistory = asyncHandler(async (req, res) => {
     const user = await User.aggregate([
          {
               $match: {
                    _id: new mongoose.Types.ObjectId(req.user._id)
               }
          },
          {
               $lookup: {
                    from: "videos",
                    localField: "watchHistory",
                    foreignField: "_id",
                    as: "watchHistory", // yaha tak all videos docuumnet mil gaye Ab hamy owner ki details m jana han 
                    pipeline: [{ // pipe line lga k wapis user m gaye owner m jo user ki id thi usky through 
                         $lookup: { 
                              from: "users",
                              localField: "owner",
                              foreignField: "_id",
                              as: "owner", // hamy us user k sab kuch mil gya password tak bhi 
                              pipeline: [{
                                   $project: { // but hamy yaha p ab just user k ye 3 cheezy chaye 
                                        username: 1,
                                        fullName: 1,
                                        avatar: 1,
                                   }
                              }]


                         }
                    },
                    {
                         $addFields:{
                              owner:{
                                   $first:"$owner" // first value of owner arry ke need nhi wasy aeey first lemnyt bhi kr skty thy , to ab reult m arry nhi ayega
                              }
                         }
                    }
                    ]
               }
          }
     ])
     return res.status(200)
     .json(new ApiResponse(200,user[0]?.watchHistory || [],"User's Watched History fetched successfully"))
})

export {
     registerUsers,
     loginUser,
     logoutUser,
     RefreshAccessToken,
     changeUserPassword,
     getCurrentUser,
     upadateUserDetails,
     changeAvator,
     changeCoverImg,
     getUserChannelProfile,
     getUserWatchedHistory
};
