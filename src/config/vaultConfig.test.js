// @vitest-environment node
import { CURRENT_VAULT_VERSION, LAST_V1_RELEASE_URL, getUnsupportedVaultMessage } from './vaultConfig';

describe('getUnsupportedVaultMessage', () => {
    it('accepts the current vault format', () => {
        expect(getUnsupportedVaultMessage(CURRENT_VAULT_VERSION)).toBeNull();
        expect(getUnsupportedVaultMessage(2)).toBeNull();
    });

    it('sends v1 vaults (no version field, or "1") to the last release that can unlock them', () => {
        for (const version of [undefined, null, '', '1', 1]) {
            const message = getUnsupportedVaultMessage(version);
            expect(message).toMatch(/v1 format/);
            expect(message).toContain(LAST_V1_RELEASE_URL);
        }
    });

    it('asks the user to update for unknown, newer formats', () => {
        expect(getUnsupportedVaultMessage('3')).toMatch(/newer version/);
    });
});
