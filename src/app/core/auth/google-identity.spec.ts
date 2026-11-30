import { randomNonce, sha256Hex } from './google-identity';

describe('nonce para Google', () => {
  it('es aleatorio y en hexadecimal', () => {
    const a = randomNonce();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(randomNonce()).not.toBe(a);
  });

  it('Google recibe el hash SHA-256 del nonce', async () => {
    expect(await sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
