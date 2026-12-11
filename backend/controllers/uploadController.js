// Signed direct uploads to Cloudinary. The browser asks for a signature, then
// sends the file straight to Cloudinary, so files never pass through Express
// and the API secret never leaves the server.
import { v2 as cloudinary } from 'cloudinary';

// every upload lands in one folder per user
const folderFor = (userId) => `tastebudds/posts/${userId}`;

/**
 * POST /api/uploads/signature
 * 200 with { cloudName, apiKey, timestamp, folder, signature }.
 * The client posts the file to
 * https://api.cloudinary.com/v1_1/<cloudName>/image/upload with those fields.
 * A signature is only valid for about an hour (Cloudinary checks timestamp).
 */
async function signUpload(req, res) {
  const { cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret } = cloudinary.config();
  if (!cloudName || !apiKey || !apiSecret) {
    return res.status(503).json({ error: 'Image uploads are not configured' });
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = folderFor(req.user.id);
  // only these signed params are accepted with the upload; the client can't
  // change the folder without breaking the signature
  const signature = cloudinary.utils.api_sign_request({ timestamp, folder }, apiSecret);
  res.status(200).json({ cloudName, apiKey, timestamp, folder, signature });
}

export { signUpload };
