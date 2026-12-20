import asyncHandler from "../utilities/asynchandler.js";
import { ApiResponse } from "../utilities/ResponseApi.js";

const healthcheck = asyncHandler(async(req,res)=>{
    return res.status(200).json(new ApiResponse(200,{},"server is active"))
})

export{
    healthcheck
}