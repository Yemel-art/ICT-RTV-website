/* Multipart body for POST /api/admin/media: the admin's credit and the original file only.
   Since lot 3a the server cleans every upload itself: sharp converts images to WebP and generates the
   thumbnail (or ffmpeg cleans videos/audios). No client-made derivative is sent any more. */
export async function mediaForm(credit:string,file:File):Promise<FormData>{
 const fd=new FormData();fd.append('credit',credit);fd.append('file',file);
 return fd;
}
