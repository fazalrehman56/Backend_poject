import fs from 'fs';
import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

 export const uploadCloudinary = async (localFile) => {
    try {
        if (!localFile) return null;

        const uploadResult = await cloudinary.uploader.upload(localFile, {
            resource_type: "auto"
        });

        console.log("File uploaded on Cloudinary:", uploadResult.secure_url);
        fs.unlinkSync(localFile);
        return uploadResult;

    } catch (error) {
        fs.unlinkSync(localFile);
        console.log(error,"error while uploading to cloudnirary");
        return null;
    }
};

export const deleteFromCloudinary = async (publicId, resourceType = "image") => {
    
   try {
     // 1. publicId nahi hai → null return karo
     if(!publicId){
         return null
     }
     // 2. cloudinary.uploader.______(publicId, { resource_type: resourceType })
     //    (Google: "cloudinary uploader destroy")
     const result = await cloudinary.uploader.destroy(publicId,{
         resource_type:resourceType
     })
     return result
     // 3. try/catch → error aaye to console.error aur null return
   } catch (error) {
    console.log(error)
    return null
   }
}
