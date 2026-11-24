import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputFile = path.resolve(__dirname, '../dual_tunnels.json');

const tunnels = {
    web1: { name: 'Main Platform (FINAL-SIH-WEB)', port: 5173, url: null },
    web2: { name: 'Hardware Test Dashboard', port: 5174, url: null }
};

function startTunnel(key, cfg) {
    console.log(`Starting Cloudflare Tunnel for ${cfg.name} on port ${cfg.port}...`);
    const proc = spawn('npx', ['-y', 'cloudflared', 'tunnel', '--url', `http://127.0.0.1:${cfg.port}`], {
        stdio: ['ignore', 'pipe', 'pipe']
    });

    const checkOutput = (data) => {
        const text = data.toString();
        const match = text.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
        if (match && !tunnels[key].url) {
            tunnels[key].url = match[0];
            console.log(`\n======================================================`);
            console.log(`🚀 [${cfg.name}] LIVE URL: ${match[0]}`);
            console.log(`======================================================\n`);
            fs.writeFileSync(outputFile, JSON.stringify(tunnels, null, 2));
        }
    };

    proc.stdout.on('data', checkOutput);
    proc.stderr.on('data', checkOutput);

    proc.on('close', (code) => {
        console.log(`Tunnel for ${cfg.name} exited with code ${code}`);
    });

    return proc;
}

const p1 = startTunnel('web1', tunnels.web1);
const p2 = startTunnel('web2', tunnels.web2);

process.on('SIGINT', () => {
    p1.kill();
    p2.kill();
    process.exit();
});
