import http from 'http';
import dotenv from 'dotenv';
import { createApiMiddleware } from './apiBridge.js';
import { closeMongo } from './mongoDb.js';

dotenv.config();

const PORT = process.env.PORT || 5000;
const apiMiddleware = createApiMiddleware();

const server = http.createServer((req, res) => {
    if (req.url === '/' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
            status: 'online',
            service: 'IOTrex API Bridge',
            cloudMode: process.env.CLOUD_MODE === 'true' || Boolean(process.env.RENDER)
        }));
    }

    apiMiddleware(req, res, () => {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'error', message: 'Not found' }));
    });
});

server.requestTimeout = 30000;
server.headersTimeout = 15000;

server.on('error', (err) => {
    console.error('❌ [Standalone Server Error]:', err.message);
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`🌐 IOTrex API Bridge running on http://0.0.0.0:${PORT}`);
    console.log(`🍃 Primary Storage (MongoDB): ${process.env.MONGODB_DB_NAME || 'IOTrex'}`);
    console.log(`🤖 AI Inference Target: ${process.env.AI_SERVER_URL || 'http://127.0.0.1:8001'}`);
});

let shuttingDown = false;
function gracefulShutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n🛑 Received ${signal}. Shutting down IOTrex API Bridge...`);
    const forceExitTimer = setTimeout(() => {
        console.error('⚠️ Graceful shutdown timed out; forcing exit.');
        process.exit(1);
    }, 10000);
    if (forceExitTimer.unref) forceExitTimer.unref();

    server.close(async () => {
        try {
            await closeMongo();
        } catch (_err) { }
        clearTimeout(forceExitTimer);
        process.exit(0);
    });
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
