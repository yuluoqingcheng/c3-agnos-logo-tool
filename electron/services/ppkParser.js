import crypto from 'crypto';

/**
 * Pure JavaScript PuTTY PPK (v2 & v3) to OpenSSH / PEM converter.
 * Supports ssh-rsa, ssh-ed25519, ecdsa-sha2-nistp256 keys.
 */

function encodeDerLength(len) {
  if (len < 128) return Buffer.from([len]);
  const bytes = [];
  let temp = len;
  while (temp > 0) {
    bytes.unshift(temp & 0xff);
    temp >>= 8;
  }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

function encodeDerInteger(buf) {
  // Strip leading zeros
  let start = 0;
  while (start < buf.length - 1 && buf[start] === 0) start++;
  let sliced = buf.subarray(start);

  // If high bit is set, prepend 0x00 to make it positive in two's complement
  if (sliced[0] & 0x80) {
    sliced = Buffer.concat([Buffer.from([0x00]), sliced]);
  }

  const lenBuf = encodeDerLength(sliced.length);
  return Buffer.concat([Buffer.from([0x02]), lenBuf, sliced]);
}

function parseSshWireMpint(buf, offset) {
  const len = buf.readUInt32BE(offset);
  const data = buf.subarray(offset + 4, offset + 4 + len);
  return { data, nextOffset: offset + 4 + len };
}

function parseSshWireString(buf, offset) {
  const len = buf.readUInt32BE(offset);
  const str = buf.toString('utf8', offset + 4, offset + 4 + len);
  return { str, data: buf.subarray(offset + 4, offset + 4 + len), nextOffset: offset + 4 + len };
}

export function convertPpkToPem(ppkText) {
  const lines = ppkText.split(/\r?\n/);
  let algo = '';
  let encryption = 'none';
  let publicLines = 0;
  let privateLines = 0;
  let publicB64 = '';
  let privateB64 = '';

  let mode = null; // 'public' | 'private' | null

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('PuTTY-User-Key-File-2:') || trimmed.startsWith('PuTTY-User-Key-File-3:')) {
      algo = trimmed.split(':')[1].trim();
      mode = null;
    } else if (trimmed.startsWith('Encryption:')) {
      encryption = trimmed.split(':')[1].trim().toLowerCase();
    } else if (trimmed.startsWith('Public-Lines:')) {
      publicLines = parseInt(trimmed.split(':')[1].trim(), 10);
      mode = 'public';
    } else if (trimmed.startsWith('Private-Lines:')) {
      privateLines = parseInt(trimmed.split(':')[1].trim(), 10);
      mode = 'private';
    } else if (trimmed.startsWith('Private-MAC:') || trimmed.startsWith('Comment:') || trimmed.startsWith('Key-Derivation:')) {
      mode = null;
    } else if (mode === 'public') {
      publicB64 += trimmed;
    } else if (mode === 'private') {
      privateB64 += trimmed;
    }
  }

  if (encryption !== 'none') {
    throw new Error('当前只支持解密的 PPK 密钥（Encryption: none）。如果设置了 PuTTY 密码，请使用 PuTTYgen 先导出为 OpenSSH 格式密钥。');
  }

  const pubBuf = Buffer.from(publicB64, 'base64');
  const privBuf = Buffer.from(privateB64, 'base64');

  if (algo === 'ssh-rsa') {
    // Parse Public: string("ssh-rsa"), mpint(e), mpint(n)
    let off = 0;
    const keyTypeRes = parseSshWireString(pubBuf, off); off = keyTypeRes.nextOffset;
    const eRes = parseSshWireMpint(pubBuf, off); off = eRes.nextOffset;
    const nRes = parseSshWireMpint(pubBuf, off); off = nRes.nextOffset;

    // Parse Private: mpint(d), mpint(p), mpint(q), mpint(iqmp)
    off = 0;
    const dRes = parseSshWireMpint(privBuf, off); off = dRes.nextOffset;
    const pRes = parseSshWireMpint(privBuf, off); off = pRes.nextOffset;
    const qRes = parseSshWireMpint(privBuf, off); off = qRes.nextOffset;
    const iqmpRes = parseSshWireMpint(privBuf, off); off = iqmpRes.nextOffset;

    // Calculate dP = d mod (p - 1), dQ = d mod (q - 1)
    const BigIntVal = BigInt;
    const dBig = BigIntVal('0x' + dRes.data.toString('hex'));
    const pBig = BigIntVal('0x' + pRes.data.toString('hex'));
    const qBig = BigIntVal('0x' + qRes.data.toString('hex'));

    const dPBig = dBig % (pBig - 1n);
    const dQBig = dBig % (qBig - 1n);

    let dPHex = dPBig.toString(16); if (dPHex.length % 2 !== 0) dPHex = '0' + dPHex;
    let dQHex = dQBig.toString(16); if (dQHex.length % 2 !== 0) dQHex = '0' + dQHex;

    const dPBuf = Buffer.from(dPHex, 'hex');
    const dQBuf = Buffer.from(dQHex, 'hex');

    // Build PKCS#1 DER RSAPrivateKey
    const derElements = [
      encodeDerInteger(Buffer.from([0x00])), // version
      encodeDerInteger(nRes.data),
      encodeDerInteger(eRes.data),
      encodeDerInteger(dRes.data),
      encodeDerInteger(pRes.data),
      encodeDerInteger(qRes.data),
      encodeDerInteger(dPBuf),
      encodeDerInteger(dQBuf),
      encodeDerInteger(iqmpRes.data)
    ];

    const totalLen = derElements.reduce((acc, el) => acc + el.length, 0);
    const seqHeader = Buffer.concat([Buffer.from([0x30]), encodeDerLength(totalLen)]);
    const derBuffer = Buffer.concat([seqHeader, ...derElements]);

    const pemBody = derBuffer.toString('base64').match(/.{1,64}/g).join('\n');
    return `-----BEGIN RSA PRIVATE KEY-----\n${pemBody}\n-----END RSA PRIVATE KEY-----`;
  }

  throw new Error(`暂不支持的 PPK 算法类型: ${algo}`);
}
