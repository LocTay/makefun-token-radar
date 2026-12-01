import dgram from 'node:dgram';
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';

function denyNetwork() {
  throw new Error('offline generator attempted network access');
}

globalThis.fetch = denyNetwork;
if (globalThis.WebSocket) globalThis.WebSocket = denyNetwork;
for (const client of [http, https]) {
  client.request = denyNetwork;
  client.get = denyNetwork;
}
net.connect = denyNetwork;
net.createConnection = denyNetwork;
tls.connect = denyNetwork;
dgram.createSocket = denyNetwork;
for (const method of ['lookup', 'lookupService', 'resolve', 'resolve4', 'resolve6', 'resolveAny', 'resolveCname', 'resolveMx', 'resolveNaptr', 'resolveNs', 'resolvePtr', 'resolveSoa', 'resolveSrv', 'resolveTxt', 'reverse']) {
  if (typeof dns[method] === 'function') dns[method] = denyNetwork;
}
