export const CURRENT_VAULT_VERSION = '2';

export const VAULT_VERSIONS = {
    '2': {
        algorithm: 'AES-256-GCM',
        kdf: 'none',
    }
};

// Vaults in the original v1 format (AES-256-CTR via crypto-js, keys split with
// secrets.js) are no longer supported. This is the last release that unlocks them.
export const LAST_V1_RELEASE_URL = 'https://github.com/boazeb/papervault/releases/tag/1.3.0';

/**
 * Returns a user-facing explanation when this build can't unlock a vault of the
 * given format, or null when it can. Vault QR codes without a version are v1.
 */
export function getUnsupportedVaultMessage(version) {
    const v = version === undefined || version === null ? '' : String(version);
    if (v === '' || v === '1') {
        return 'This vault uses the original PaperVault v1 format, which this version can no longer unlock. ' +
            `PaperVault 1.3.0 can still unlock it: ${LAST_V1_RELEASE_URL}`;
    }
    if (!VAULT_VERSIONS[v]) {
        return 'This vault was created with a newer version of PaperVault.xyz. Please update your software.';
    }
    return null;
}
