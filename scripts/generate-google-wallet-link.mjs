import { createSign, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

async function loadLocalEnv() {
  for (const fileName of ['.env', '.env.local']) {
    try {
      const envPath = resolve(process.cwd(), fileName);
      const content = await readFile(envPath, 'utf8');

      for (const rawLine of content.split(/\r?\n/u)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;

        const separator = line.indexOf('=');
        if (separator < 1) continue;

        const key = line.slice(0, separator).trim();
        let value = line.slice(separator + 1).trim();
        if (
          (value.startsWith('"') && value.endsWith('"'))
          || (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }

        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }
  }
}

function requireEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Falta ${name}. Agrégala a .env o al entorno del proceso.`);
  }
  return value;
}

function validateHttpsImage(name, value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} debe ser una URL HTTPS pública válida.`);
  }

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/gu, '').replace(/\.$/u, '');
  const ipv4 = hostname.split('.').map(Number);
  const isPrivateIpv4 = isIP(hostname) === 4 && (
    ipv4[0] === 0
    || ipv4[0] === 10
    || ipv4[0] === 127
    || (ipv4[0] === 169 && ipv4[1] === 254)
    || (ipv4[0] === 172 && ipv4[1] >= 16 && ipv4[1] <= 31)
    || (ipv4[0] === 192 && ipv4[1] === 168)
  );
  const isLocalHostname = hostname === 'localhost'
    || ['.localhost', '.local', '.internal', '.test', '.invalid'].some((suffix) => hostname.endsWith(suffix));
  const isLocalIpv6 = isIP(hostname) === 6
    && (hostname === '::1' || hostname === '::' || /^(fc|fd|fe[89ab])/iu.test(hostname));

  if (
    url.protocol !== 'https:'
    || url.username
    || url.password
    || isLocalHostname
    || isPrivateIpv4
    || isLocalIpv6
  ) {
    throw new Error(`${name} debe usar HTTPS público. No se permiten localhost ni direcciones locales.`);
  }

  return url.toString();
}

function validateSuffix(name, value, maxLength = 64) {
  if (
    value.length > maxLength
    || !/^[A-Za-z0-9_-][A-Za-z0-9._-]*$/u.test(value)
  ) {
    throw new Error(`${name} solo puede contener letras, números, punto, guion y guion bajo (máximo ${maxLength} caracteres).`);
  }
  return value;
}

function normalizePrivateKey(value) {
  const key = value.replace(/\\r\\n/gu, '\n').replace(/\\n/gu, '\n').replace(/\r\n/gu, '\n');
  if (!key.includes('BEGIN PRIVATE KEY') && !key.includes('BEGIN RSA PRIVATE KEY')) {
    throw new Error('WALLET_PRIVATE_KEY no contiene una clave privada PEM válida.');
  }
  return key;
}

function base64Url(value) {
  return Buffer.from(value)
    .toString('base64')
    .replace(/\+/gu, '-')
    .replace(/\//gu, '_')
    .replace(/=+$/u, '');
}

await loadLocalEnv();

const issuerId = requireEnv('WALLET_ISSUER_ID');
const serviceAccountEmail = requireEnv('WALLET_SERVICE_ACCOUNT_EMAIL');
const privateKey = normalizePrivateKey(requireEnv('WALLET_PRIVATE_KEY'));
if (!/^\d+$/u.test(issuerId)) {
  throw new Error('WALLET_ISSUER_ID debe contener solo dígitos.');
}
const classSuffix = validateSuffix('WALLET_CLASS_SUFFIX', requireEnv('WALLET_CLASS_SUFFIX'));
const objectSuffixPrefix = validateSuffix('WALLET_OBJECT_SUFFIX', requireEnv('WALLET_OBJECT_SUFFIX'), 27);
const objectSuffix = validateSuffix('sufijo único del objeto', `${objectSuffixPrefix}_${randomUUID()}`);

// Google Wallet fetches images remotely; localhost and data:image URLs are not usable.
const logoUrl = validateHttpsImage(
  'WALLET_LOGO_URL',
  process.env.WALLET_LOGO_URL?.trim()
    || 'https://placehold.co/400x400/png?text=PassCore',
);
const heroUrl = validateHttpsImage(
  'WALLET_HERO_URL',
  process.env.WALLET_HERO_URL?.trim()
    || 'https://placehold.co/1032x336/png?text=PassCore+Loyalty',
);

const classId = `${issuerId}.${classSuffix}`;
const objectId = `${issuerId}.${objectSuffix}`;

const loyaltyClass = {
  id: classId,
  issuerName: 'PassCore',
  reviewStatus: 'UNDER_REVIEW',
  programName: 'Pase de fidelidad PassCore',
  programLogo: {
    sourceUri: {
      uri: logoUrl,
    },
  },
  hexBackgroundColor: '#16181D',
  heroImage: {
    sourceUri: {
      uri: heroUrl,
    },
  },
};

const loyaltyObject = {
  id: objectId,
  classId,
  state: 'ACTIVE',
  accountId: 'DEMO-PASSCORE-001',
  accountName: 'Sucursal demo',
  loyaltyPoints: {
    label: 'Sellos',
    balance: {
      int: '3',
    },
  },
  textModulesData: [
    {
      header: 'Recompensa',
      body: '1 producto gratis',
      id: 'reward',
    },
  ],
  barcode: {
    type: 'QR_CODE',
    value: 'https://example.invalid/passcore/demo',
    alternateText: 'DEMO-PASSCORE-001',
  },
};

const now = Math.floor(Date.now() / 1000);
const header = {
  alg: 'RS256',
  typ: 'JWT',
};
const payload = {
  iss: serviceAccountEmail,
  aud: 'google',
  typ: 'savetowallet',
  iat: now,
  exp: now + 3600,
  origins: [],
  payload: {
    loyaltyClasses: [loyaltyClass],
    loyaltyObjects: [loyaltyObject],
  },
};

const encodedHeader = base64Url(JSON.stringify(header));
const encodedPayload = base64Url(JSON.stringify(payload));
const unsignedToken = `${encodedHeader}.${encodedPayload}`;

const signer = createSign('RSA-SHA256');
signer.update(unsignedToken);
signer.end();

const signature = signer.sign(privateKey).toString('base64')
  .replace(/\+/gu, '-')
  .replace(/\//gu, '_')
  .replace(/=+$/u, '');

const url = `https://pay.google.com/gp/v/save/${unsignedToken}.${signature}`;

console.log('\nGoogle Wallet demo link:');
console.log(url);
console.log('\nClass ID:', classId);
console.log('Object ID:', objectId);
console.log('Issuer:', issuerId);
console.log('Class review status: UNDER_REVIEW');
console.log('Logo URL:', logoUrl);
console.log('Hero URL:', heroUrl);
console.log('JWT link length:', url.length, 'characters');
if (url.length > 1800) {
  console.warn('Advertencia: Google recomienda mantener el enlace JWT por debajo de 1800 caracteres.');
}
console.log('El sufijo del objeto se genera de nuevo en cada ejecución para evitar colisiones.');
console.log('Origins: []');
console.log('No compartas el enlace: contiene el JWT firmado para guardar este pase.');
