import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Parse JSON bodies
app.use(express.json());

// Serve static files from the root directory with html extension support
app.use(express.static(__dirname, { extensions: ['html', 'htm'] }));

// Direct clean routes for main portals
app.get('/parent-app', (req, res) => res.sendFile(path.join(__dirname, 'parent-app.html')));
app.get('/teacher-app', (req, res) => res.sendFile(path.join(__dirname, 'teacher-app.html')));
app.get('/nursery-admin', (req, res) => res.sendFile(path.join(__dirname, 'nursery-admin.html')));
app.get('/super-admin', (req, res) => res.sendFile(path.join(__dirname, 'super-admin.html')));
app.get('/product', (req, res) => res.sendFile(path.join(__dirname, 'product.html')));
app.get('/marketplace', (req, res) => res.sendFile(path.join(__dirname, 'product.html')));

// Route to proxy shipping requests to AXON EXPRESS (bypassing CORS)
app.post('/api/ship-order', async (req, res) => {
  try {
    const { shopifyPayload, apiKey } = req.body;
    
    if (!shopifyPayload || !apiKey) {
      return res.status(400).json({ error: 'Missing shopifyPayload or apiKey' });
    }
    
    const rawBody = JSON.stringify(shopifyPayload);
    
    // Calculate HMAC-SHA256 signature for X-Shopify-Hmac-Sha256
    const hmacSignature = crypto
      .createHmac('sha256', apiKey)
      .update(rawBody)
      .digest('base64');
      
    const webhookUrl = "https://axon-express.vercel.app/api/shopify-webhook";
    
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": apiKey,
        "X-Shopify-Access-Token": apiKey,
        "X-Shopify-Webhook-Secret": apiKey,
        "X-Shopify-Hmac-Sha256": hmacSignature,
        "Authorization": `Bearer ${apiKey}`
      },
      body: rawBody
    });
    
    if (!response.ok) {
      const responseText = await response.text();
      console.error(`AXON EXPRESS error response (${response.status}):`, responseText);
      return res.status(response.status).json({ error: `AXON EXPRESS returned status code: ${response.status}`, details: responseText });
    }
    
    res.json({ success: true, message: 'Order successfully shipped via AXON EXPRESS' });
  } catch (error) {
    console.error('Error in /api/ship-order proxy:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route handlers for SPA-like navigation or direct access
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Express server running on http://0.0.0.0:${PORT}`);
});
