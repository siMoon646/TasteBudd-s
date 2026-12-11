// Load backend/.env first, so CLOUDINARY_URL is set before Cloudinary reads its config
import 'dotenv/config';
import express from 'express';
// Cloudinary SDK; configures itself from CLOUDINARY_URL
import { v2 as cloudinary } from 'cloudinary';
import prisma from './lib/db.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const app = express();

app.use(express.json()); // Parse JSON request bodies into req.body (needed by POST/PATCH handlers)

// Example: test the connection
app.get('/api/users', async (req, res) => {
  const users = await prisma.user.findMany();
  res.json(users);
});

app.use('/api', routes);
app.use(notFound, errorHandler);

cloudinary.api.ping().then(console.log).catch(console.error);

app.listen(3000, () => console.log('Server running on port 3000'));