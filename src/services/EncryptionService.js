import { split as shamirSplit, combine as shamirCombine } from 'shamir-secret-sharing';
import { CURRENT_VAULT_VERSION, getUnsupportedVaultMessage } from '../config/vaultConfig';
import { LIMITS } from '../config/limits';

import * as bip39 from 'bip39';

const GCM_NONCE_BYTES = 12;

// Validation constants for decrypt inputs
const KEY_BYTES = 32;
const MAX_CIPHERTEXT_HEX_LENGTH = 2 * 1024 * 1024; // 2MB hex = 1MB plaintext max

const HEX_REGEX = /^[0-9a-fA-F]+$/;

/**
 * Cryptographically secure random bytes using Web Crypto API.
 * Required for all key/IV/nonce/salt generation. No fallback to Math.random.
 * @param {number} length - Number of bytes to generate
 * @returns {Uint8Array}
 */
function secureRandomBytes(length) {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        return crypto.getRandomValues(new Uint8Array(length));
    }
    throw new Error('secureRandomBytes: crypto.getRandomValues is not available. Use a supported browser.');
}

function hexToUint8Array(hex) {
    if (typeof hex !== 'string' || hex.length % 2 !== 0) {
        throw new Error('hexToUint8Array: hex string must have even length.');
    }
    const len = hex.length / 2;
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
}

function uint8ArrayToHex(arr) {
    return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
}

function validateHexInput(value, label, exactBytes, maxHexLength) {
    if (typeof value !== 'string' || value.length === 0) {
        throw new Error(`Invalid ${label}: must be a non-empty hex string.`);
    }
    if (!HEX_REGEX.test(value)) {
        throw new Error(`Invalid ${label}: not a valid hex string.`);
    }
    if (value.length % 2 !== 0) {
        throw new Error(`Invalid ${label}: hex string must have even length.`);
    }
    if (exactBytes != null) {
        const expectedLen = exactBytes * 2;
        if (value.length !== expectedLen) {
            throw new Error(`Invalid ${label}: expected ${exactBytes} bytes (${expectedLen} hex chars), got ${value.length / 2} bytes.`);
        }
    }
    if (maxHexLength != null && value.length > maxHexLength) {
        throw new Error(`Invalid ${label}: exceeds maximum allowed size.`);
    }
}

function assertSupportedVersion(version) {
    const message = getUnsupportedVaultMessage(version);
    if (message) {
        throw new Error(message);
    }
}

export class EncryptionService {
    // AES-256-GCM with a fresh random 256-bit key and 96-bit nonce per vault.
    static encrypt = async (dataToEncrypt) => {
        if (typeof dataToEncrypt !== 'string') {
            throw new Error('Secret data must be a string.');
        }
        const keyBytes = secureRandomBytes(KEY_BYTES);
        const nonce = secureRandomBytes(GCM_NONCE_BYTES);
        const key = await crypto.subtle.importKey(
            'raw',
            keyBytes,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt']
        );
        const encoded = new TextEncoder().encode(dataToEncrypt);
        const ciphertextWithTag = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv: nonce, tagLength: 128 },
            key,
            encoded
        );
        return {
            cipherText: uint8ArrayToHex(new Uint8Array(ciphertextWithTag)),
            cipherKey: uint8ArrayToHex(keyBytes),
            cipherIV: uint8ArrayToHex(nonce),
            version: CURRENT_VAULT_VERSION
        };
    };

    static decrypt = async (dataToDecrypt, secretKey, iv, version = CURRENT_VAULT_VERSION) => {
        assertSupportedVersion(version);
        validateHexInput(iv, 'IV', GCM_NONCE_BYTES, null);
        validateHexInput(secretKey, 'key', KEY_BYTES, null);
        validateHexInput(dataToDecrypt, 'ciphertext', null, MAX_CIPHERTEXT_HEX_LENGTH);
        const key = await crypto.subtle.importKey(
            'raw',
            hexToUint8Array(secretKey),
            { name: 'AES-GCM', length: 256 },
            false,
            ['decrypt']
        );
        const plaintext = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: hexToUint8Array(iv), tagLength: 128 },
            key,
            hexToUint8Array(dataToDecrypt)
        );
        return new TextDecoder().decode(plaintext);
    };

    // Shamir's Secret Sharing over GF(2^8); the library needs at least 2 shares and a threshold of at least 2.
    static splitKey = async (secretKey, numberOfShares, threshold, version = CURRENT_VAULT_VERSION) => {
        assertSupportedVersion(version);
        if (typeof secretKey !== 'string' || secretKey.length !== KEY_BYTES * 2 || !HEX_REGEX.test(secretKey)) {
            throw new Error(`splitKey: secretKey must be ${KEY_BYTES}-byte hex (${KEY_BYTES * 2} characters).`);
        }

        const n = Number(numberOfShares);
        const t = Number(threshold);
        if (!Number.isInteger(n) || n < 2 || n > LIMITS.MAX_KEYS) {
            throw new Error(`splitKey: numberOfShares must be an integer from 2 to ${LIMITS.MAX_KEYS}.`);
        }
        if (!Number.isInteger(t) || t < 2 || t > n) {
            throw new Error('splitKey: threshold must be an integer from 2 to numberOfShares.');
        }

        const shareArrays = await shamirSplit(hexToUint8Array(secretKey), n, t);
        return shareArrays.map(arr => uint8ArrayToHex(arr));
    };

    static combineShares = async (shares, version = CURRENT_VAULT_VERSION) => {
        assertSupportedVersion(version);
        const MAX_SHARES = LIMITS.MAX_KEYS;
        const MAX_SHARE_LENGTH = 2048;

        if (!Array.isArray(shares)) {
            throw new Error('combineShares: shares must be an array.');
        }
        if (shares.length === 0) {
            throw new Error('combineShares: at least one share is required.');
        }
        if (shares.length > MAX_SHARES) {
            throw new Error(`combineShares: too many shares (max ${MAX_SHARES}).`);
        }
        for (let i = 0; i < shares.length; i++) {
            const s = shares[i];
            if (typeof s !== 'string' || s.length === 0) {
                throw new Error(`combineShares: share at index ${i} must be a non-empty string.`);
            }
            if (s.length > MAX_SHARE_LENGTH) {
                throw new Error(`combineShares: share at index ${i} exceeds maximum length.`);
            }
            if (s.length % 2 !== 0 || !HEX_REGEX.test(s)) {
                throw new Error(`combineShares: share at index ${i} must be a valid hex string with even length.`);
            }
        }

        try {
            const secret = await shamirCombine(shares.map(hex => hexToUint8Array(hex)));
            return uint8ArrayToHex(secret);
        } catch (error) {
            throw new Error(`Failed to combine shares: ${error.message}`);
        }
    };

    static generateListOfCombinedWords = (amount) => {
        const mnemonic = [];
        for (let i = 0; i < 4; i++) {
            const entropyBytes = secureRandomBytes(16);
            const entropyHex = Array.from(entropyBytes).map(b => b.toString(16).padStart(2, '0')).join('');
            mnemonic.push(bip39.entropyToMnemonic(entropyHex).split(' '));
        }
        let cleanWords = [];

        mnemonic.forEach((row) => {
            row.forEach((word) => {
                    cleanWords.push((word));
            });
        });

        let returnArray = [];
        let c = 0;
        for (let i = 0; i < cleanWords.length; i += 2) {
            const word1 = cleanWords[i];
            const word2 = cleanWords[i + 1];

            const combined = word1+'-' + word2;

            if (c<amount) {
                returnArray.push(combined);
                c++;
            }
        }

        return returnArray;
    }
}
