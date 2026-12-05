# Security Policy

## Security Model

### Cryptographic Implementation

PaperVault.xyz uses industry-standard cryptographic primitives. New vaults (version 2) use the following:

- **Secret Sharing**: Shamir's Secret Sharing over GF(2^8) via [shamir-secret-sharing](https://github.com/privy-io/shamir-secret-sharing)
- **Encryption**: AES-256-GCM for vault data (authenticated encryption) via the Web Crypto API
- **Random Generation**: `crypto.getRandomValues()` (Web Crypto API) for all key, nonce, and salt generation
- **Key Generation**: Direct 256-bit random key

Vaults in the original version 1 format are no longer supported. PaperVault 1.3.0 is the last release that can unlock them; see "Version 1 vaults" below.

### Trust Model

PaperVault operates under the following trust assumptions:

1. **Client-Side Execution**: All cryptographic operations occur in the user's browser
2. **No Network Dependencies**: No external API calls or data transmission
3. **Open Source Verification**: Complete source code available for audit
4. **Physical Security**: Users responsible for physical security of printed keys

### Threat Protection

Your actual security depends on how and where you use PaperVault. For example, using it on an offline (air-gapped) computer can substantially reduce exposure to compromised software or hardware, since there is no way for data to leave the device.

**PaperVault deployed offline protects against:**

- Digital device compromise
- Online data breaches
- Single points of failure
- Partial key loss (up to threshold)

**PaperVault does NOT protect against:**

- Physical compromise of threshold number of keys
- Side-channel attacks during secret entry
- Social engineering attacks

### Security Best Practices

#### Deployment: hosted vs self-hosted

**Recommended:** Clone the repository and run PaperVault locally, ideally on an offline (air-gapped) device.

Using the web version at **papervault.xyz** involves additional supply chain risk: you rely on the hosting provider, CDN, and any other infrastructure that delivers the site. The code is open source and auditable, but when you use the hosted version you do not control the exact code that is served. For maximum security, clone the repo, verify the source, and run offline.

#### For Users

1. **Air-Gapped Usage**: Use on an offline computer for maximum security
2. **Source Verification**: Verify code integrity before use
3. **Test Recovery**: Always test with non-critical data first
4. **Physical Security**: Store keys in separate, secure locations
5. **Threshold Selection**: Choose appropriate M-of-N ratios for your threat model

## Cryptographic Details

### Vault versions

- **Version 2 (current)**: New vaults use AES-256-GCM (Web Crypto API), a 256-bit random key (no KDF), and [shamir-secret-sharing](https://github.com/privy-io/shamir-secret-sharing) for key splitting. RNG is `crypto.getRandomValues()` only. Ciphertext is authenticated (AEAD).
- **Version 1 (retired)**: AES-256-CTR, PBKDF2 with random salt, secrets.js for Shamir. Support was removed after release 1.3.0.

### Shamir's Secret Sharing

- **Field**: GF(2^8) - Galois Field with 256 elements
- **Library**: [shamir-secret-sharing](https://github.com/privy-io/shamir-secret-sharing)

### AES Encryption

- AES-256-GCM (Web Crypto API). 12-byte nonce, 128-bit auth tag. Confidentiality and authenticity.

### Random Number Generation

- `crypto.getRandomValues()` (Web Crypto API) only. No fallback.

### Version 1 vaults

The original v1 format (AES-256-CTR without authentication, keys split with secrets.js) is no longer supported, and its code and dependencies have been removed. [PaperVault 1.3.0](https://github.com/boazeb/papervault/releases/tag/1.3.0) is the last release that can unlock v1 vaults: use it, ideally offline, to unlock a v1 vault, then create a new vault with the current version.

## Reporting Security Vulnerabilities

We take security seriously. If you discover a security vulnerability, please report it responsibly:

### Reporting Process

1. **Email**: Send details to [support@papervault.xyz](mailto:support@papervault.xyz)
2. **Subject**: Include "SECURITY" in the subject line
3. **Details**: Provide detailed reproduction steps
4. **Timeline**: Allow reasonable time for response and fixes

### What to Include

- Description of the vulnerability
- Steps to reproduce the issue
- Potential impact assessment
- Suggested fixes (if any)
- Your contact information

### Responsible Disclosure

We request that you:

- Do not publicly disclose the vulnerability until we've had time to address it
- Do not access or modify data that doesn't belong to you
- Act in good faith to avoid privacy violations or service disruption

## Security Considerations for Self-Hosting

### Deployment Security

- Deploy to an offline device
- Clear device memory after use
- Verify source code integrity
- Use official dependencies only
- Serve over HTTPS

## Security Resources

### Educational Materials

- [Shamir's Secret Sharing Explained](https://en.wikipedia.org/wiki/Shamir%27s_Secret_Sharing)
- [AES Encryption Standard](https://en.wikipedia.org/wiki/Advanced_Encryption_Standard)
- [Web Crypto API Security](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)

### Tools for Verification

- [Online GF(256) Calculator](https://www.ee.unb.ca/cgi-bin/tervo/calc.pl)
- [AES Test Vectors](https://csrc.nist.gov/projects/cryptographic-algorithm-validation-program/block-ciphers)
- [Entropy Testing Tools](https://github.com/dj-on-github/sp800_22_tests)

## Contact

For security-related questions or concerns:

- **General Support**: [support@papervault.xyz](mailto:support@papervault.xyz)
- **GitHub Issues**: For non-security bugs only

---

