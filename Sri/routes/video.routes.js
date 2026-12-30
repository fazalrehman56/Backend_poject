import { Router } from 'express';
import { publishAVideo,getVideoById,updateVideo,deleteVideo,togglePublishStatus, getAllVideos } from '../controller/video.controller.js';
import { jwtVerify } from '../middlewear/Auth.js';
import { upload } from '../middlewear/multer.js';

const routerVideo = Router();
routerVideo.use(jwtVerify); // Apply verifyJWT middleware to all routes in this file

routerVideo.route("/").get(getAllVideos)
    .post(
        upload.fields([
            {
                name: "videoFile",
                maxCount: 1,
            },
            {
                name: "thumbnail",
                maxCount: 1,
            },
            
        ]),
        publishAVideo 
    )
    routerVideo.route("/:videoId").get(getVideoById)
    routerVideo.route("/:videoId").patch(upload.single("thumbnail"),updateVideo).delete(deleteVideo)

//routerVideo.route("/:videoId").get(getVideoById).delete(deleteVideo).patch(upload.single("thumbnail"), updateVideo);

routerVideo.route("/toggle/publish/:videoId").patch(togglePublishStatus);

export default routerVideo