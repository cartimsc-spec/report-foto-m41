import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import multer from "multer";
import cookieSession from "cookie-session";
import { google } from "googleapis";
import axios from "axios";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));
  app.use(cookieSession({
    name: 'session',
    keys: ['warehouse-secret-key'],
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    secure: true,
    sameSite: 'none'
  }));

  const upload = multer({ storage: multer.memoryStorage() });

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.APP_URL}/auth/callback`
  );

  // Auth Routes
  app.get("/api/auth/url", (req, res) => {
    const url = oauth2Client.generateAuthUrl({
      access_type: "offline",
      scope: [
        "https://www.googleapis.com/auth/spreadsheets",
        "https://www.googleapis.com/auth/photoslibrary.appendonly",
        "https://www.googleapis.com/auth/photoslibrary.readonly.appcreateddata",
        "https://www.googleapis.com/auth/userinfo.profile",
        "https://www.googleapis.com/auth/userinfo.email"
      ],
      prompt: "consent"
    });
    res.json({ url });
  });

  app.get("/auth/callback", async (req, res) => {
    const { code } = req.query;
    try {
      const { tokens } = await oauth2Client.getToken(code as string);
      req.session!.tokens = tokens;
      res.send(`
        <html>
          <body>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>Authentication successful. Closing window...</p>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("Error exchanging code for tokens:", error);
      res.status(500).send("Authentication failed");
    }
  });

  app.get("/api/auth/status", (req, res) => {
    res.json({ isAuthenticated: !!req.session?.tokens });
  });

  app.get("/api/history", async (req, res) => {
    if (!req.session?.tokens) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    try {
      oauth2Client.setCredentials(req.session.tokens);
      const sheets = google.sheets({ version: "v4", auth: oauth2Client });
      const spreadsheetId = process.env.GOOGLE_SHEETS_ID;

      if (!spreadsheetId) {
        return res.status(400).json({ error: "Google Sheets ID not configured" });
      }

      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: "Sheet1!A:D",
      });

      const rows = response.data.values || [];
      // Skip header if it exists and map to objects
      const reports = rows.length > 0 ? rows.slice(1).map((row: any) => ({
        projectName: row[0] || '',
        material: row[1] || '',
        description: row[2] || '',
        timestamp: row[3] || '',
      })).reverse() : []; // Show latest first

      res.json({ reports });
    } catch (error: any) {
      console.error("Error fetching history:", error.message);
      res.status(500).json({ error: "Failed to fetch history" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session = null;
    res.json({ success: true });
  });

  // Data Routes
  app.post("/api/report", upload.single('photo'), async (req, res) => {
    if (!req.session?.tokens) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { projectName, material, description } = req.body;
    const photo = req.file;

    if (!photo) {
      return res.status(400).json({ error: "Photo is required" });
    }

    try {
      oauth2Client.setCredentials(req.session.tokens);
      const accessToken = (await oauth2Client.getAccessToken()).token;

      // 1. Upload to Google Photos
      // First, find or create an album for the project
      let albumId = await getOrCreateAlbum(accessToken!, projectName);

      // Upload the photo bytes
      const uploadToken = await uploadToPhotos(accessToken!, photo.buffer, photo.originalname);

      // Create media item in the album
      await createMediaItem(accessToken!, albumId, uploadToken, description);

      // 2. Add to Google Sheets
      const sheets = google.sheets({ version: "v4", auth: oauth2Client });
      const spreadsheetId = process.env.GOOGLE_SHEETS_ID;

      if (spreadsheetId) {
        await sheets.spreadsheets.values.append({
          spreadsheetId,
          range: "Sheet1!A:D",
          valueInputOption: "USER_ENTERED",
          requestBody: {
            values: [[projectName, material, description, new Date().toISOString()]]
          }
        });
      }

      res.json({ success: true });
    } catch (error: any) {
      console.error("Error processing report:", error.response?.data || error.message);
      res.status(500).json({ error: "Failed to process report" });
    }
  });

  // Helper functions for Google Photos API
  async function getOrCreateAlbum(token: string, title: string) {
    // List albums to find one with the same title
    const response = await axios.get("https://photoslibrary.googleapis.com/v1/albums", {
      headers: { Authorization: `Bearer ${token}` }
    });

    const albums = response.data.albums || [];
    const existingAlbum = albums.find((a: any) => a.title === title);

    if (existingAlbum) return existingAlbum.id;

    // Create new album
    const createResponse = await axios.post("https://photoslibrary.googleapis.com/v1/albums", 
      { album: { title } },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return createResponse.data.id;
  }

  async function uploadToPhotos(token: string, buffer: Buffer, filename: string) {
    const response = await axios.post("https://photoslibrary.googleapis.com/v1/uploads", buffer, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-type": "application/octet-stream",
        "X-Goog-Upload-File-Name": filename,
        "X-Goog-Upload-Protocol": "raw"
      }
    });
    return response.data;
  }

  async function createMediaItem(token: string, albumId: string, uploadToken: string, description: string) {
    await axios.post("https://photoslibrary.googleapis.com/v1/mediaItems:batchCreate", {
      albumId,
      newMediaItems: [{
        description,
        simpleMediaItem: { uploadToken }
      }]
    }, {
      headers: { Authorization: `Bearer ${token}` }
    });
  }

  // Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
