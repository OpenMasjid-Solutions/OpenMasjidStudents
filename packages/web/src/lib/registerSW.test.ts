// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { describe, expect, it } from 'vitest';
import { canTrustCertificate } from './registerSW';

describe('where a service worker is worth asking for', () => {
  it('skips the masjid network, where the self-signed certificate is always refused', () => {
    for (const host of ['192.168.1.31', '10.0.0.5', '[fe80::1]', 'openmasjid.local', 'masjid-server', 'server.lan']) {
      expect(canTrustCertificate(host), host).toBe(false);
    }
  });

  it('still registers where a parent installs the app, or the install button disappears', () => {
    for (const host of ['students.masjid.org', 'masjid.org', 'localhost', '127.0.0.1']) {
      expect(canTrustCertificate(host), host).toBe(true);
    }
  });
});
