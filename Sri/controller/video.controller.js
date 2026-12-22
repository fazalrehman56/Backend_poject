import ApiError from "../utilities/apierrors.js"
import { uploadCloudinary } from "../utilities/cloudinary.js"
import { Video } from "../models/video.models.js"
import { ApiResponse } from "../utilities/ResponseApi.js"
import asyncHandler from "../utilities/asynchandler.js"
import mongoose, { isValidObjectId } from "mongoose"
import { User } from "../models/user.models.js"
const publishAVideo = asyncHandler(async (req, res) => {
    // 1. title, description req.body se lo, validate karo (khali na hon)
    // 2. videoFile aur thumbnail ke local paths lo, dono check karo
    // 3. dono Cloudinary pe upload karo
    // 4. upload fail ho to error throw karo
    // 5. Video.create({...}): duration kahan se? owner kahan se?
    // 6. 201 ke saath response bhejo

    const { title, description } = req.body
    console.log(title, description)
    if ([title, description].some((field) => !field?.trim())) {
        throw new ApiError(400, "all fields are required")
    }
    const localVideoPath = req.files?.videoFile?.[0]?.path;
    const localThumbnailPath = req.files?.thumbnail?.[0]?.path;

    if (!localVideoPath || !localThumbnailPath) {
        throw new ApiError(400, "Video and thumbnail files are required");
    }
    const thumbnail = await uploadCloudinary(localThumbnailPath)
    const VideoUpload = await uploadCloudinary(localVideoPath)
    if (!thumbnail || !VideoUpload) {
        throw new ApiError(500, "thumbnail or video upload failed, try again")
    }

    const videoCreate = await Video.create({
        title,
        description,
        videoFile: VideoUpload.secure_url,
        thumbnail: thumbnail.secure_url,
        owner: req.user._id,
        duration: VideoUpload.duration
    })

    if (!videoCreate) {
        throw new ApiError(500, "something went worng while upload the video")
    }

    res.status(201).json(new ApiResponse(201, videoCreate, "video uplaod successfully"))


})
const getVideoById = asyncHandler(async (req, res) => {
    // 1. videoId lo: kahan se? (body / query / params?)
    // 2. check karo videoId sahi ObjectId format ka hai → nahi to 400
    //    (hint: isValidObjectId, mongoose se import karna hoga)
    // 3. Video.aggregate([...]) chalao:
    //    a) $match: _id = videoId (string ko ObjectId mein badalna padega,
    //       watch history mein kaise kiya tha?)
    //    b) $lookup: "users" collection se owner ki details lao
    //       andar pipeline mein $project: sirf username, fullName, avatar
    //    c) $addFields: owner ko array se nikaal ke object banao ($first)
    // 4. agar result khaali hai → video mili hi nahi → kaunsa status code?
    // 5. 200 ke saath video bhejo (result array hai, to kaunsa element?)

    const { videoId } = req.params;
    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "videoID is invalid")
    }
    
    // Video.findByIdAndUpdate(videoId, 
    //     {
    //         $inc:{
    //              views: 1
    //              } 
    //     })
    const historyUpdate = User.findByIdAndUpdate(req.user._id, 
        {
            $addToSet:{ 
            watchHistory: videoId 
            } 
        })
        console.log("history update here->",historyUpdate)
        if(historyUpdate.modifiedCount===1){   //modifiedCount === 1 (True): The video ID was not in the user's watchHistory array yet, so MongoDB successfully added it.
          Video.findByIdAndUpdate(videoId,{
            $inc:{
                views:1
            }
          })
        }
        
    const video = await Video.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(videoId)
            }

        },
        {
            $lookup: {
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "ownerdetails",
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
            $addFields: {
                owner: {
                    $first: "$ownerdetails" 
                }
            }
        }
    ])

      if (!video?.length) {
          throw new ApiError(404, "video does not exist")
     }

    return res.status(200).json(new ApiResponse(200,video[0],"videofound succesfully"))


})

export { publishAVideo,getVideoById }