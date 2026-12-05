/**
 * EnviroX Mac -> Cloud (Render/Vercel) Dual-Tunnel Bridge (Option A)
 *
 * Exposes two local Mac/LAN services over free HTTPS Cloudflare Tunnels:
 *   1. Raspberry Pi Camera MJPG-Streamer (default: http://ossie.local:8080)
 *   2. Local YOLO11 AI Inference Server  (default: http://127.0.0.1:8001)
 *
 * If RENDER_API_URL (or --render <url>) is provided, it automatically registers
 * both live HTTPS URLs on your Render backend so the Vercel Tab updates instantly!
 *
 * Usage:
 *   npm run bridge:cloud
 *   npm run bridge:cloud -- --render https://your-app.onrender.com
 */

import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputFile = path.resolve(__dirname, '../cloud_tunnels.json');

const renderArgIdx = process.argv.indexOf('--render');
const aiOnlyFlag = process.argv.includes('--ai-only');
const renderApiUrl = (
    (renderArgIdx !== -1 ? process.argv[renderArgIdx + 1] : null) ||
    process.env.RENDER_API_URL ||
    'https://iotrex.onrender.com'
).trim().replace(/\/+$/, '');

const cameraLocalUrl = (process.env.CAMERA_LOCAL_URL || 'http://ossie.local:8080').trim().replace(/\/+$/, '');
const aiLocalUrl = (process.env.AI_LOCAL_URL || 'http://127.0.0.1:8001').trim().replace(/\/+$/, '');

async function isReachable(url, timeoutMs = 2500) {
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        const res = await fetch(url, { method: 'GET', signal: controller.signal });
        clearTimeout(timer);
        return res.ok || res.status < 500;
    } catch {
        return false;
    }
}

const tunnels = {
    camera: { name: 'Raspberry Pi Camera (MJPG-Streamer)', target: cameraLocalUrl, url: null, streamUrl: null },
    ai: { name: 'YOLO11 AI Inference Server', target: aiLocalUrl, url: null }
};

async function syncTunnelsToMongo() {
    if (!process.env.MONGODB_URI) return;
    try {
        const { getMongoDb } = await import('../server/mongoDb.js');
        const db = await getMongoDb();
        if (!db) return;
        const update = { updatedAt: new Date().toISOString() };
        if (tunnels.camera.streamUrl) update.cameraStreamUrl = tunnels.camera.streamUrl;
        if (tunnels.ai.url) update.aiServerUrl = tunnels.ai.url;
        await db.collection('system_runtime_config').updateOne(
            { _id: 'cloud_tunnels' },
            { $set: update },
            { upsert: true }
        );
        console.log('🍃 [MongoDB Sync] Saved live Cloudflare tunnel URLs to IOTrex.system_runtime_config');
    } catch (err) {
        console.warn(`⚠️  [MongoDB Sync Warning] ${err.message}`);
    }
}

async function registerOnRender(key, tunnelUrl) {
    await syncTunnelsToMongo();
    if (!renderApiUrl) return;
    const apiKey = process.env.ENVIROX_API_KEY || '';
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers['X-API-Key'] = apiKey;
    try {
        if (key === 'camera') {
            const streamUrl = `${tunnelUrl}/?action=stream`;
            const res = await fetch(`${renderApiUrl}/api/camera/stream-url`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ streamUrl })
            });
            console.log(`☁️  [Render Sync] Camera stream registered (${res.status}): ${streamUrl}`);
        } else if (key === 'ai') {
            const res = await fetch(`${renderApiUrl}/api/ai/server-url`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ url: tunnelUrl })
            });
            console.log(`☁️  [Render Sync] YOLO11 AI server registered (${res.status}): ${tunnelUrl}`);
        }
    } catch (err) {
        console.warn(`⚠️  [Render Sync Warning] Could not register ${key} on ${renderApiUrl}: ${err.message}`);
    }
}

function startTunnel(key, cfg) {
    console.log(`🚀 Starting Cloudflare Tunnel for ${cfg.name} -> ${cfg.target}`);
    const proc = spawn('npx', ['-y', 'cloudflared', 'tunnel', '--url', cfg.target], {
        stdio: ['ignore', 'pipe', 'pipe']
    });

    const handleOutput = (data) => {
        const text = data.toString();
        const match = text.match(/https:\/\/(?!api\.)[a-zA-Z0-9-]+\.trycloudflare\.com/);
        if (match && !tunnels[key].url) {
            const url = match[0];
            tunnels[key].url = url;
            if (key === 'camera') {
                tunnels[key].streamUrl = `${url}/?action=stream`;
            }

            console.log('\n==============================================================');
            console.log(`✅ [${cfg.name}] LIVE HTTPS URL: ${url}`);
            if (key === 'camera') {
                console.log(`📹 Render Env -> ESP32_CAM_URL=${url}/?action=stream`);
            } else {
                console.log(`🤖 Render Env -> AI_SERVER_URL=${url}`);
            }
            console.log('==============================================================\n');

            fs.writeFileSync(outputFile, JSON.stringify({
                updatedAt: new Date().toISOString(),
                renderApiUrl: renderApiUrl || null,
                ...tunnels
            }, null, 2));

            registerOnRender(key, url);
        }
    };

    proc.stdout.on('data', handleOutput);
    proc.stderr.on('data', handleOutput);
    proc.on('close', (code) => {
        console.log(`Tunnel [${cfg.name}] exited with code ${code}`);
    });

    return proc;
}

console.log('==============================================================');
console.log('🌐 EnviroX Mac -> Cloud Dual-Tunnel Bridge (Cross-Wi-Fi Ready)');
console.log(`📹 Local Camera Target : ${cameraLocalUrl}`);
console.log(`🤖 Local AI Target     : ${aiLocalUrl}`);
console.log(`☁️  Render Auto-Sync    : ${renderApiUrl}`);
console.log('==============================================================\n');

const activeProcs = [];

async function main() {
    const camReachable = !aiOnlyFlag && (await isReachable(`${cameraLocalUrl}/?action=snapshot`, 2500));
    if (camReachable) {
        console.log(`✅ Local Raspberry Pi camera reachable on LAN (${cameraLocalUrl}) — starting Camera + AI tunnels.`);
        activeProcs.push(startTunnel('camera', tunnels.camera));
    } else {
        console.log('ℹ️  Raspberry Pi camera is not on this Wi-Fi (or --ai-only set).');
        console.log('   Keeping Pi\'s autonomous cloud camera tunnel untouched in MongoDB Atlas,');
        console.log('   and tunneling Mac YOLO11 AI server only!');
    }

    activeProcs.push(startTunnel('ai', tunnels.ai));
}

main();

process.on('SIGINT', () => {
    console.log('\nStopping cloud tunnels...');
    for (const p of activeProcs) {
        try { p.kill(); } catch {}
    }
    process.exit(0);
});
