import ApiError from "../utilities/apierrors.js"
import { uploadCloudinary, deleteFromCloudinary } from "../utilities/cloudinary.js"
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
                as: "owner",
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
                    $first: "$owner"
                }
            }
        }
    ])

    if (!video?.length) {
        throw new ApiError(404, "video does not exist")
    }
    // agar video unpublished hai AUR dekhne wala owner nahi hai → ?
    const checkValidUser = video[0].owner._id.equals(req.user._id)
    if (!video[0].isPublished && !checkValidUser) {
        throw new ApiError(403, "this video is private ");
    }

    const historyUpdate = await User.updateOne({ _id: req.user._id },
        {
            $addToSet: {
                watchHistory: videoId
            }

        }, { timestamps: false })

    if (historyUpdate.modifiedCount === 1) {   //modifiedCount === 1 (True): The video ID was not in the user's watchHistory array yet, so MongoDB successfully added it.
        await Video.findByIdAndUpdate({ _id: videoId },
            {
                $inc: {
                    views: 1
                }
            })
    }

    return res.status(200).json(new ApiResponse(200, video[0], "videofound succesfully"))


})
const updateVideo = asyncHandler(async (req, res) => {
    // 1. videoId lo (kahan se? getVideoById jaisa) aur isValidObjectId check → 400
    const { videoId } = req.params;
    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "videoID is invalid")
    }
    // 2. title, description req.body se lo
    //    thumbnail ka local path req.file se lo (req.files nahi!)
    const { title, description } = req.body
    const thumbnail = req.file?.path

    // 3. kam se kam EK cheez aani chahiye (title, description ya thumbnail)
    //    teeno khaali hain → 400 "Nothing to update"
    if (!title?.trim() && !description?.trim() && !thumbnail) {
        throw new ApiError(400, "Nothing to update, at least one field required");
    }

    // 4. video dhoondo: Video.findById(videoId)
    //    (yahan aggregate ki zaroorat nahi, owner ki details nahi chahiye)
    //    nahi mili → 404
    const video = await Video.findById(videoId)
    if (!video) {
        throw new ApiError(404, "video id not found")
    }
    // 5. OWNERSHIP CHECK 🔐
    //    video.owner aur req.user._id same hain?
    //    (=== kaam nahi karega, .equals() ya .toString() use karo)
    //    nahi → 403 "You are not allowed to edit this video"
    const checkValidUser = video.owner.equals(req.user._id)
    if (!checkValidUser) {
        throw new ApiError(403, "You are not authorized to update this video");
    }
    // 6. agar naya thumbnail aaya hai → Cloudinary pe upload karo
    //    upload fail → 500
    let thumbnailUpload = null;
    if (thumbnail) {
        thumbnailUpload = await uploadCloudinary(thumbnail)

        if (!thumbnailUpload?.secure_url) {
            throw new ApiError(500, "error while uplaoding file to cloudniary")
        }
    }


    // 7. jo jo field aayi hai, sirf wahi update karo:

    //    if (title) video.title = title
    if (title?.trim()) {
        video.title = title?.trim()
    }
    //    if (description) video.description = description
    if (description?.trim()) {
        video.description = description?.trim()
    }
    //    if (thumbnailUpload) video.thumbnail = thumbnailUpload.secure_url
    if (thumbnail) {
        video.thumbnail = thumbnailUpload.secure_url
    }
    //    phir: await video.save()
    await video.save()


    // 8. 200 ke saath updated video bhejo
    return res.status(200)
        .json(new ApiResponse(200, video, "video's details Updated/changed"))
})
const deleteVideo = asyncHandler(async (req, res) => {
    // 1. videoId lo + isValidObjectId → 400
    const { videoId } = req.params;
    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "videoID is invalid")
    }

    // 2. Video.findById → nahi mili → 404
    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(404, "Video not found");
    }
    // 3. OWNERSHIP CHECK → 403 (updateVideo jaisa, copy kar sakte ho)
    const checkValidUser = video.owner.equals(req.user._id)
    if (!checkValidUser) {
        throw new ApiError(403, "You are not authorized to delete this video");
    }
    // 4. video aur thumbnail ke URLs se publicId nikaalo
    // 4. URLs se publicId nikaalo
    const videoPublicId = video.videoFile.split("/").pop().split(".")[0]
    const thumbnailPublicId = video.thumbnail.split("/").pop().split(".")[0]
    // 5. Cloudinary se dono delete karo
    //    video → resourceType "video", thumbnail → "image"
    await deleteFromCloudinary(thumbnailPublicId);
    await deleteFromCloudinary(videoPublicId, "video");
    // 6. Database se video delete karo (findByIdAndDelete)
    await Video.findByIdAndDelete(videoId)
    // 7. 🧹 SAFAI: jin users ki watchHistory mein ye video hai, wahan se hatao
    //    (sochne wala: ek user nahi, SAB users, to updateOne ya updateMany?
    //     array se cheez nikaalne ka operator? $addToSet ka ulta)
    // 7. SAFAI: Sab users ki watchHistory se ye videoId hatao
    await User.updateMany(
        { watchHistory: videoId },          // Filter: sirf woh users jinke array mein ye videoId hai
        { $pull: { watchHistory: videoId } } // Update: array se is videoId ko nikaal do
    );
    return res.status(200).json(new ApiResponse(200, {}, "Video deleted successfully",))

    // 8. 200 + "Video deleted successfully"
})
const togglePublishStatus = asyncHandler(async (req, res) => {
    // 1. videoId lo + isValidObjectId → 400
    const { videoId } = req.params;
    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "videoID is invalid")
    }
    // 2. Video.findById → nahi mili → 404
    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(404, "Video not found");
    }
    // 3. OWNERSHIP CHECK → 403 (sirf owner hi publish/unpublish kare)
    const checkValidUser = await video.owner.equals(req.user._id)
    if (!checkValidUser) {
        throw new ApiError(403, "You are not authorized to publish/unpublish this video");
    }
    // 4. isPublished ko ulta karo: true → false, false → true
    //    (ek line: video.isPublished = ______ )
    video.isPublished = !video.isPublished;


    // 5. video.save()
    await video.save()
    return res.status(200).json(
        new ApiResponse(
            200,
            { isPublished: video.isPublished },
            video.isPublished ? "Video published" : "Video unpublished"
        )
    );
    // 6. 200 + response mein { isPublished: video.isPublished }
    //    message bhi status ke hisaab se: "Video published" ya "Video unpublished"
})
const getAllVideos = asyncHandler(async (req, res) => {
    // 1. req.query se lo: page = 1, limit = 10, query, sortBy, sortType, userId
    //    (sir ke repo mein ye line already hai, defaults ke saath)
    const { page = 1, limit = 10, query, sortBy, sortType, userId } = req.query

    // 2. ek khaali pipeline array banao: const pipeline = []
    const pipeline = []
     //it will become this
     //pipeline = [
  //{ $match: { isPublished: true } },
  //{ $match: { $or: [...] } },
  //{ $sort: { views: -1 } },
  //{ $lookup: { from: "users", localField: "owner", foreignField: "_id", as: "ownerDetails", pipeline: [...] } },
  //{ $addFields: { owner: { $first: "$ownerDetails" } } },
  //{ $project: { ownerDetails: 0 } }
//   ]


    // 3. SIRF published videos: pipeline.push({ $match: { isPublished: true } })
    pipeline.push({
        $match: {
            isPublished: true
        }
    })
    // 4. agar "query" aayi hai → title ya description mein dhoondo
    //    pipeline.push({ $match: { $or: [
    //        { title: { $regex: query, $options: "i" } },
    //        { description: { ... same ... } }
    //    ] } })
    //    ($regex = "isme ye shabd hai?", "i" = capital/small farq na pade)
    if (query) {
        pipeline.push({
            $match: {
                $or: [
                    { title: { $regex: query, $options: "i" } },
                    { description: { $regex: query, $options: "i" } },
                ]
            }
        })
    }
    // 5. agar "userId" aayi hai → sirf us channel ki videos
    //    pehle isValidObjectId check → 400
    //    phir $match owner: new mongoose.Types.ObjectId(userId)
    //    (aggregate hai, to string → ObjectId khud karna padega, yaad hai?)
    if (userId) {
        if (!isValidObjectId(userId)) {
            throw new ApiError(400, "Invalid userId");
        }
        pipeline.push({
            $match: {
                owner: new mongoose.Types.ObjectId(userId)
            }
        })
    }

    // 6. sort: agar sortBy aur sortType aaye hain → unke hisaab se
    //    warna default: naye pehle (createdAt: -1)
    //    pipeline.push({ $sort: { [sortBy]: sortType === "asc" ? 1 : -1 } })
    //    ([sortBy] = variable ki value ko key banana, jaise "views")
    if (sortBy) {
        pipeline.push({
            $sort: {
                [sortBy]: sortType === "asc" ? 1 : -1
            }
        })
    }
    else {
      pipeline.push({
            $sort: {
                createdAt: -1
            }
        })
    }

    // 7. owner ki details: $lookup + $project + $addFields $first
    //    (getVideoById se copy kar lo!)
    pipeline.push(
        {
            $lookup: {
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "ownerDetails",
                pipeline: [
                    {
                        $project: {
                            username: 1,
                            fullName: 1,
                            avatar: 1
                        }
                    }
                ]
            }
        },
        {
            $addFields: {
                owner: {
                    $first: "$ownerDetails"
                }
            }
        },
        {
            $project: {
                ownerDetails: 0 // extra array field ko clean karne ke liye
            }
        }
    );

    // 8. paginate karo:
    //    const result = await Video.aggregatePaginate(
    //        Video.aggregate(pipeline),
    //        { page: parseInt(page), limit: parseInt(limit) }
    //    )
    const videos = await Video.aggregatePaginate(
        Video.aggregate(pipeline),
        { page: parseInt(page), limit: parseInt(limit) }
    );
    return res.status(200).json(new ApiResponse(200, videos, "here your results/videos"))

    // 9. 200 + result
})

export { publishAVideo, getVideoById, updateVideo, deleteVideo, togglePublishStatus, getAllVideos }