const express = require('express');
const axios = require('axios');
const crypto = require('crypto');
const helmet = require('helmet');
const cors = require('cors');

const app = express();
const PORT = process.env.FORWARDER_PORT || 3000;

// Security middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Environment variables
const META_ACCESS_TOKEN = process.env.META_ACCESS_TOKEN;
const META_PIXEL_ID = process.env.META_PIXEL_ID;
const MATOMO_URL = process.env.MATOMO_URL || 'http://matomo:80';

if (!META_ACCESS_TOKEN || !META_PIXEL_ID) {
    console.error('Missing required environment variables: META_ACCESS_TOKEN and META_PIXEL_ID');
    process.exit(1);
}

// Meta Conversions API endpoint
const META_CAPI_URL = `https://graph.facebook.com/v18.0/${META_PIXEL_ID}/events`;

// Hash function for PII data
function hashData(data) {
    return crypto.createHash('sha256').update(data.toLowerCase().trim()).digest('hex');
}

// Map Matomo events to Meta CAPI format
function mapMatomoToMeta(matomoData) {
    const timestamp = Math.floor(Date.now() / 1000);
    
    const eventData = {
        event_name: 'PageView',
        event_time: timestamp,
        action_source: 'website',
        event_source_url: matomoData.url || '',
        user_data: {}
    };

    // Map common event types
    if (matomoData.e_a) {
        switch (matomoData.e_a.toLowerCase()) {
            case 'purchase':
                eventData.event_name = 'Purchase';
                if (matomoData.revenue) {
                    eventData.custom_data = {
                        value: parseFloat(matomoData.revenue),
                        currency: matomoData.currency || 'USD'
                    };
                }
                break;
            case 'add_to_cart':
                eventData.event_name = 'AddToCart';
                break;
            case 'lead':
                eventData.event_name = 'Lead';
                break;
            case 'complete_registration':
                eventData.event_name = 'CompleteRegistration';
                break;
            default:
                eventData.event_name = 'CustomEvent';
                eventData.custom_data = {
                    event_category: matomoData.e_c || '',
                    event_action: matomoData.e_a || '',
                    event_name: matomoData.e_n || ''
                };
        }
    }

    // Hash and add user data if available
    if (matomoData.uid) {
        eventData.user_data.external_id = hashData(matomoData.uid);
    }
    
    if (matomoData.cip) {
        eventData.user_data.client_ip_address = matomoData.cip;
    }
    
    if (matomoData.ua) {
        eventData.user_data.client_user_agent = matomoData.ua;
    }

    // Add click ID if available (for attribution)
    if (matomoData.fbclid) {
        eventData.user_data.fbp = matomoData.fbclid;
    }

    return eventData;
}

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Main forwarding endpoint
app.post('/forward', async (req, res) => {
    try {
        console.log('Received Matomo data:', JSON.stringify(req.body, null, 2));

        const matomoData = req.body;
        const metaEvent = mapMatomoToMeta(matomoData);

        const payload = {
            data: [metaEvent],
            access_token: META_ACCESS_TOKEN
        };

        console.log('Sending to Meta CAPI:', JSON.stringify(payload, null, 2));

        const response = await axios.post(META_CAPI_URL, payload, {
            headers: {
                'Content-Type': 'application/json'
            },
            timeout: 10000
        });

        console.log('Meta CAPI response:', response.data);

        res.json({
            success: true,
            meta_response: response.data,
            events_received: response.data.events_received || 0,
            events_processed: response.data.events_processed || 0
        });

    } catch (error) {
        console.error('Error forwarding to Meta CAPI:', error.response?.data || error.message);
        
        res.status(500).json({
            success: false,
            error: error.response?.data || error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Batch forwarding endpoint
app.post('/forward/batch', async (req, res) => {
    try {
        const { events } = req.body;
        
        if (!Array.isArray(events)) {
            return res.status(400).json({ error: 'Events must be an array' });
        }

        const metaEvents = events.map(event => mapMatomoToMeta(event));

        const payload = {
            data: metaEvents,
            access_token: META_ACCESS_TOKEN
        };

        const response = await axios.post(META_CAPI_URL, payload, {
            headers: {
                'Content-Type': 'application/json'
            },
            timeout: 15000
        });

        res.json({
            success: true,
            meta_response: response.data,
            events_sent: metaEvents.length,
            events_received: response.data.events_received || 0,
            events_processed: response.data.events_processed || 0
        });

    } catch (error) {
        console.error('Error in batch forwarding:', error.response?.data || error.message);
        
        res.status(500).json({
            success: false,
            error: error.response?.data || error.message
        });
    }
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meta CAPI Forwarder running on port ${PORT}`);
    console.log(`Pixel ID: ${META_PIXEL_ID}`);
    console.log(`Matomo URL: ${MATOMO_URL}`);
});