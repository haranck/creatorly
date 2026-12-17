import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close((err) => (err ? reject(err) : resolve(address.port)));
    });
  });
}

function waitForPort(port, host = '127.0.0.1', timeoutMs = 30000) {
  const startedAt = Date.now();

  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.createConnection({ port, host });
      socket.once('connect', () => {
        socket.end();
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() - startedAt > timeoutMs) {
          reject(new Error(`Timed out waiting for mongod on ${host}:${port}`));
          return;
        }
        setTimeout(attempt, 100);
      });
    };
    attempt();
  });
}

export async function startTestMongo() {
  if (process.env.TEST_MONGODB_URI) {
    return {
      uri: process.env.TEST_MONGODB_URI,
      stop: async () => {},
    };
  }

  const port = await getFreePort();
  const dbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-mongo-'));
  const mongod = spawn(
    'mongod',
    [
      '--dbpath',
      dbPath,
      '--port',
      String(port),
      '--bind_ip',
      '127.0.0.1',
      '--wiredTigerCacheSizeGB',
      '0.25',
    ],
    { stdio: 'ignore' }
  );

  await waitForPort(port);

  const uri = `mongodb://127.0.0.1:${port}/purplemerit_test`;

  const stop = async () => {
    if (!mongod.killed) {
      mongod.kill('SIGTERM');
      await new Promise((resolve) => {
        mongod.once('exit', resolve);
        setTimeout(resolve, 3000);
      });
    }
    fs.rmSync(dbPath, { recursive: true, force: true });
  };

  return { uri, stop };
}
