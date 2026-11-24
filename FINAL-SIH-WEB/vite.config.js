import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import dotenv from 'dotenv';
import { createApiMiddleware } from './server/apiBridge.js';

dotenv.config();

function localPostgresApiPlugin() {
    return {
        name: 'local-postgres-api-plugin',
        configureServer(server) {
            server.middlewares.use(createApiMiddleware());
        },
        configurePreviewServer(server) {
            server.middlewares.use(createApiMiddleware());
        }
    };
}

export default defineConfig({
    plugins: [
        react(),
        localPostgresApiPlugin()
    ],
    server: {
        port: 5173,
        allowedHosts: true,
        host: true
    },
    preview: {
        allowedHosts: true,
        host: true
    },
    build: {
        chunkSizeWarningLimit: 1200,
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes('node_modules/chart.js')) {
                        return 'vendor-charts';
                    }
                    if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('node_modules/react-router-dom')) {
                        return 'vendor-react';
                    }
                }
            }
        }
    }
});
