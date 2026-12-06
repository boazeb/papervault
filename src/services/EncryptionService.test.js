// @vitest-environment node
// These tests need Node's global Web Crypto (crypto.subtle); jsdom doesn't provide it.
import { EncryptionService } from './EncryptionService';

const SECRET = 'wallet seed: abandon ability able about above absent absorb abstract absurd abuse access accident';

describe('EncryptionService (v2 vaults)', () => {
    it('round-trips encrypt → split → combine any threshold subset → decrypt', async () => {
        const enc = await EncryptionService.encrypt(SECRET);
        expect(enc.version).toBe('2');
        expect(enc.cipherKey).toMatch(/^[0-9a-f]{64}$/);
        expect(enc.cipherIV).toMatch(/^[0-9a-f]{24}$/);

        const shares = await EncryptionService.splitKey(enc.cipherKey, 3, 2, enc.version);
        expect(shares).toHaveLength(3);

        for (const pair of [[0, 1], [0, 2], [1, 2]]) {
            const key = await EncryptionService.combineShares(pair.map((i) => shares[i]), enc.version);
            expect(key).toBe(enc.cipherKey);
            await expect(
                EncryptionService.decrypt(enc.cipherText, key, enc.cipherIV, enc.version)
            ).resolves.toBe(SECRET);
        }
    });

    it('cannot decrypt with fewer keys than the threshold', async () => {
        const enc = await EncryptionService.encrypt(SECRET);
        const shares = await EncryptionService.splitKey(enc.cipherKey, 5, 3, enc.version);
        const wrongKey = await EncryptionService.combineShares(shares.slice(0, 2), enc.version);
        expect(wrongKey).not.toBe(enc.cipherKey);
        await expect(
            EncryptionService.decrypt(enc.cipherText, wrongKey, enc.cipherIV, enc.version)
        ).rejects.toThrow();
    });

    it('rejects tampered ciphertext (AES-GCM authentication)', async () => {
        const enc = await EncryptionService.encrypt(SECRET);
        const tampered = (enc.cipherText[0] === '0' ? '1' : '0') + enc.cipherText.slice(1);
        await expect(
            EncryptionService.decrypt(tampered, enc.cipherKey, enc.cipherIV, enc.version)
        ).rejects.toThrow();
    });

    it('refuses legacy v1 vault operations and points to the last release that supports them', async () => {
        const key = 'ab'.repeat(32);
        await expect(EncryptionService.decrypt('00'.repeat(32), key, '00'.repeat(16), '1')).rejects.toThrow(/v1 format/);
        await expect(EncryptionService.splitKey(key, 3, 2, '1')).rejects.toThrow(/v1 format/);
        await expect(EncryptionService.combineShares(['0102', '0304'], '1')).rejects.toThrow(/v1 format/);
    });

    it('rejects key splits the Shamir library cannot produce', async () => {
        const key = 'ab'.repeat(32);
        await expect(EncryptionService.splitKey(key, 1, 1)).rejects.toThrow(/numberOfShares/);
        await expect(EncryptionService.splitKey(key, 3, 1)).rejects.toThrow(/threshold/);
    });
});
