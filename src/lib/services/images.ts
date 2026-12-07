import { supabase } from '../supabase';

export const ImageService = {
  /**
   * Uploads an image file to a Supabase storage bucket.
   * @param file The image file to upload.
   * @param pathPrefix The prefix for the path within the bucket (e.g., businessId or supplierId).
   * @param userId The ID of the authenticated user, to be set as the owner.
   * @param bucketName The name of the Supabase storage bucket to upload to.
   * @returns The public URL of the uploaded image.
   */
  async uploadImage(file: File, pathPrefix: string, userId: string, bucketName: string): Promise<string> {
    const fileExtension = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExtension}`;
    const filePath = `${pathPrefix}/${fileName}`;

    const { data: uploadData, error } = await supabase.storage
          .from(bucketName)
          .upload(filePath, file, {
            cacheControl: '3600',
            upsert: false,
            metadata: {
              owner: userId,
              owner_id: userId,
            }
          });

        if (error) {
          console.error(`Supabase image upload error for bucket ${bucketName}:`, error);
          throw new Error(`Image upload failed: ${error.message}`);
        }

        const { data: publicUrlData } = supabase.storage
          .from(bucketName)
          .getPublicUrl(uploadData.path);

        if (!publicUrlData || !publicUrlData.publicUrl) {
          throw new Error('Could not get public URL for the uploaded image.');
        }

        return publicUrlData.publicUrl;
  },

  async uploadInventoryItemImage(file: File, businessId: string, userId: string): Promise<string> {
    const bucketName = 'inventory_item_images';
    return this.uploadImage(file, businessId, userId, bucketName);
  },

  // You can add more image-related functions here, e.g., deleteImage, getImageUrl
};
