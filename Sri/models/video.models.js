import mongoose from "mongoose";
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2";
const videoSchema = new mongoose.Schema(
    {
     videoFile:{
        type:String,//aws services
        required : true,
    
     },
     thumbnail:{
        type:String, //aws services
        required : true,
       
     },
     owner:{
        type:mongoose.Types.ObjectId,
        ref:"User",
        required:true,
     },
     title:{
        type : String, // from aws kin services
        required : true,
        
     },
      description:{
        type : String, 
        required : true,
        lowercase :true,

     },
     duration:{
        type : Number, 
        required : true,
     },
     views:{
        type:Number,
        required : true,
        default: 0
     },
     isPublished:{
        type:Boolean,
        default:false
     }
   },{timestamps:true})
   
 videoSchema.plugin(mongooseAggregatePaginate)
export const Video = mongoose.model("Video",videoSchema)

