/**
 * Static file server for the kart racer game.
 * Serves the game/ directory files with proper MIME types.
 * Listens on localhost:8080.
 */

import { createReadStream } from 'fs';
import { statSync } from 'fs';
import { createServer } from 'http';
import { dirname, extname, join, normalize, resolve, sep } from 'path';
import { fileURLToPath } from 'url';

// __dirname resolution for ES module
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Game directory - relative to this script (serve.ts is in repo root)
const GAME_DIR = join(__dirname, 'game');

// MIME types mapping
const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
};

/**
 * Normalize a path segment (remove trailing slashes, resolve .., etc.)
 * @param {string} p - Path segment to normalize
 * @returns {string} Normalized path
 */
function normalizePath(p) {
  return normalize(p);
}

/**
 * Check if a path is within the game directory (security).
 * @param {string} filePath - Full path to check
 * @returns {boolean} True if path is within game directory
 */
function isPathInGameDir(filePath) {
  const resolvedGameDir = resolve(GAME_DIR);
  const resolvedFilePath = resolve(filePath);
  return resolvedFilePath.startsWith(resolvedGameDir + sep) || resolvedFilePath === resolvedGameDir;
}

/**
 * Get MIME type for a file extension.
 * @param {string} ext - File extension (including dot)
 * @returns {string} MIME type
 */
function getMIMEType(ext) {
  return MIME_TYPES[ext] || 'application/octet-stream';
}

/**
 * Handle a request and serve the appropriate file.
 * @param {import('http').IncomingMessage} req - HTTP request
 * @param {import('http').ServerResponse} res - HTTP response
 */
function handleRequest(req, res) {
  let pathURL = req.url;

  // Strip query string and hash for file resolution
  if (pathURL) {
    pathURL = pathURL.split('?')[0].split('#')[0];
  }

  // Default to index.html
  if (!pathURL || pathURL === '/') {
    pathURL = '/index.html';
  }

  // Convert to file path
  let filePath = join(GAME_DIR, normalizePath(pathURL));

  // Security: ensure path is within game directory
  if (!isPathInGameDir(filePath)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden: Path outside game directory');
    return;
  }

  // Get file stats
  let stats;
  try {
    stats = statSync(filePath);
  } catch (e) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('File not found');
    return;
  }

  // Check if it's a directory
  if (stats.isDirectory()) {
    // Try to serve index.html from directory
    const indexPath = join(filePath, 'index.html');
    try {
      const indexStats = statSync(indexPath);
      if (indexStats.isFile()) {
        filePath = indexPath;
        stats = indexStats;
      } else {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('Directory access not allowed');
        return;
      }
    } catch (e) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Directory index not found');
      return;
    }
  }

  // Read and serve the file
  const ext = extname(filePath);
  const mimeType = getMIMEType(ext);

  res.writeHead(200, {
    'Content-Type': mimeType,
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
  });

  const fileStream = createReadStream(filePath);
  fileStream.pipe(res);

  fileStream.on('error', (e) => {
    res.writeHead(500);
    res.end('Error reading file');
  });
}

/**
 * Start the static server on localhost:8080.
 * @param {number} port - Port to listen on (default: 8080)
 */
export function startServer(port = 8080) {
  const server = createServer(handleRequest);

  server.listen(port, '127.0.0.1', () => {
    console.log(`Kart Racer server running at http://127.0.0.1:${port}/`);
    console.log(`Serving games from: ${GAME_DIR}`);
  });

  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
      console.log(`Port ${port} is already in use. Try a different port.`);
    } else {
      console.error(`Server error: ${e.message}`);
    }
  });

  return server;
}

// Start the server when run directly
if (import.meta.url === `file://${process.argv[1]}` || import.meta.main) {
  startServer();
}