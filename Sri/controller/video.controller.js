import ApiError from "../utilities/apierrors.js"
import { uploadCloudinary } from "../utilities/cloudinary.js"
import  {Video}  from "../models/video.models.js"
import { ApiResponse } from "../utilities/ResponseApi.js"
import asyncHandler from "../utilities/asynchandler.js"
const publishAVideo = asyncHandler(async (req, res) => {
     // 1. title, description req.body se lo, validate karo (khali na hon)
     // 2. videoFile aur thumbnail ke local paths lo, dono check karo
     // 3. dono Cloudinary pe upload karo
     // 4. upload fail ho to error throw karo
     // 5. Video.create({...}): duration kahan se? owner kahan se?
     // 6. 201 ke saath response bhejo

     const {title,description} = req.body
     console.log(title,description)
     if([title,description].some((field)=> !field?.trim() )){
        throw new ApiError(400,"all fields are required")
     }
     const localVideoPath = req.files?.videoFile?.[0]?.path;
     const localThumbnailPath = req.files?.thumbnail?.[0]?.path;
     console.log(localThumbnailPath,localVideoPath)
     if (!localVideoPath || !localThumbnailPath) {
    throw new ApiError(400, "Video and thumbnail files are required");
}
  const thumbnail = await uploadCloudinary(localThumbnailPath)
    const VideoUpload = await uploadCloudinary(localVideoPath)
     if (!thumbnail ||! VideoUpload ) {
              throw new ApiError(500, "thumbnail or video upload failed, try again")
         }
         console.log("video details",VideoUpload)
         const videoCreate = await Video.create({
            title,
            description,
            videoFile:VideoUpload.secure_url,
            thumbnail : thumbnail.secure_url,
            owner : req.user._id,
            duration:VideoUpload.duration
         })

         if(!videoCreate){
           throw new ApiError(500, "something went worng while upload the video")
         }
            
         res.status(201).json(new ApiResponse(201,videoCreate,"video uplaod successfully"))


})

export {publishAVideo}