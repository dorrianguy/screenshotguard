# ScreenshotGuard Security Threat Model

## Document Info
- **Application**: ScreenshotGuard v1.0.0
- **Type**: Electron Desktop Application
- **Assessment Date**: 2026-01-10
- **Methodology**: STRIDE + Abuse Cases

---

## 1. SCOPE & ASSUMPTIONS

### In Scope
- Electron main/renderer process security
- IPC communication channels (135 handlers)
- OCR text extraction (Tesseract.js)
- Secret pattern detection and redaction
- Cloud AI integration (BYOK model)
- License validation system (Ed25519)
- File watcher functionality
- Third-party integrations (Google Drive, Slack, Jira)

### Out of Scope
- Physical security of user's machine
- Operating system vulnerabilities
- Network infrastructure security
- Third-party API provider security

### Assumptions
1. User's machine is not already compromised
2. Electron framework is up-to-date
3. Node.js runtime is secure
4. System keychain (safeStorage) is trustworthy

---

## 2. ASSETS, ACTORS & TRUST BOUNDARIES

### Critical Assets
| Asset | Classification | Location | Sensitivity |
|-------|---------------|----------|-------------|
| Screenshots (raw) | User Data | Memory/Temp | HIGH |
| Detected secrets | Credentials | Memory | CRITICAL |
| API keys (Cloud AI) | Credentials | safeStorage | CRITICAL |
| License file | Business Logic | AppData | HIGH |
| OAuth tokens | Credentials | keytar/store | CRITICAL |
| User patterns | Configuration | electron-store | MEDIUM |
| Redacted images | User Data | Filesystem | MEDIUM |

### Threat Actors
| Actor | Capability | Motivation |
|-------|------------|------------|
| Malicious App | Code execution on same machine | Credential theft |
| Network Attacker | MITM on cloud API calls | Data interception |
| Malicious Pattern | Crafted regex input | DoS/RCE |
| License Cracker | Reverse engineering | Bypass licensing |
| Malicious Extension | Browser/OS extension | Screenshot capture |

### Trust Boundaries
```
┌─────────────────────────────────────────────────────────────────┐
│                     USER'S MACHINE                              │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              ELECTRON MAIN PROCESS                       │   │
│  │   ┌─────────────┐  ┌──────────────┐  ┌──────────────┐  │   │
│  │   │ License     │  │ OCR Engine   │  │ Cloud AI     │  │   │
│  │   │ Validator   │  │ (Tesseract)  │  │ Manager      │  │   │
│  │   └─────────────┘  └──────────────┘  └──────────────┘  │   │
│  │   ┌─────────────┐  ┌──────────────┐  ┌──────────────┐  │   │
│  │   │ File        │  │ Pattern      │  │ Integration  │  │   │
│  │   │ Watcher     │  │ Matcher      │  │ Manager      │  │   │
│  │   └─────────────┘  └──────────────┘  └──────────────┘  │   │
│  │                         │                               │   │
│  │─────────────────────────│───────────────────────────────│   │
│  │                    [PRELOAD]                            │   │
│  │              contextBridge.exposeInMainWorld            │   │
│  │─────────────────────────│───────────────────────────────│   │
│  │                         ▼                               │   │
│  │   ┌─────────────────────────────────────────────────┐  │   │
│  │   │           RENDERER PROCESS (Sandboxed)          │  │   │
│  │   │              React UI Components                 │  │   │
│  │   └─────────────────────────────────────────────────┘  │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                  │
└──────────────────────────────│──────────────────────────────────┘
                               │
          ════════════════════════════════════════════
                        NETWORK BOUNDARY
          ════════════════════════════════════════════
                               │
                               ▼
              ┌────────────────────────────────┐
              │     EXTERNAL SERVICES          │
              │  - OpenAI/Anthropic/Google AI  │
              │  - Google Drive API            │
              │  - Slack API                   │
              │  - Jira API                    │
              │  - License Server (future)     │
              └────────────────────────────────┘
```

---

## 3. DATA FLOWS & ENTRY POINTS

### Data Flow 1: Screenshot Capture → Detection → Redaction
```
User Hotkey → Main Process → screenshot-desktop → Base64 Image
    → OCR Engine (Tesseract) → Text Extraction
    → Pattern Matcher → Detected Secrets
    → Redaction Engine (Jimp) → Redacted Image
    → Save/Share/Clipboard
```

**Entry Points**: Hotkey, Tray menu, IPC invoke
**Exit Points**: Filesystem, Clipboard, Cloud storage

### Data Flow 2: Cloud AI Query
```
User Question → Renderer → IPC → Cloud AI Manager
    → Rate Limit Check → API Key Retrieval (safeStorage)
    → HTTPS Request → OpenAI/Anthropic/Google/Azure
    → Response → IPC → Renderer
```

**Entry Points**: AI chat input, context queries
**Exit Points**: Cloud API endpoints

### Data Flow 3: File Watcher Auto-Processing
```
Filesystem Event (chokidar) → File Watcher Service
    → Image Validation → OCR Pipeline
    → Auto-Redaction → Save alongside original
```

**Entry Points**: Filesystem (watched folders)
**Exit Points**: Filesystem (redacted copies)

### Data Flow 4: License Validation
```
License File/Key → License Manager → Signature Verification (Ed25519)
    → Device Fingerprint Check → Feature Unlock
```

**Entry Points**: License file import, activation key input
**Exit Points**: Feature flags, cached validation result

---

## 4. THREAT ENUMERATION (STRIDE)

### SPOOFING

| ID | Threat | Attack Vector | Impact | Likelihood |
|----|--------|---------------|--------|------------|
| S1 | License Spoofing | Forge license with known dev keypair | Full feature unlock | HIGH |
| S2 | Device ID Spoofing | Manipulate machine-id fallback | Transfer license illegally | MEDIUM |
| S3 | Cloud API Impersonation | MITM with fake API endpoint | Credential theft | LOW |
| S4 | OAuth Token Theft | Steal keytar-stored tokens | Account takeover | MEDIUM |

### TAMPERING

| ID | Threat | Attack Vector | Impact | Likelihood |
|----|--------|---------------|--------|------------|
| T1 | Pattern Injection | Malicious regex via import | ReDoS/App hang | HIGH |
| T2 | License File Tampering | Modify cached license | Feature bypass | MEDIUM |
| T3 | Config Store Tampering | Edit electron-store JSON | Disable security features | MEDIUM |
| T4 | Screenshot Interception | Hook screenshot-desktop | Capture raw screenshots | LOW |

### REPUDIATION

| ID | Threat | Attack Vector | Impact | Likelihood |
|----|--------|---------------|--------|------------|
| R1 | No Audit Trail | Delete history entries | Hide data exfiltration | MEDIUM |
| R2 | Log Manipulation | Modify console logs | Cover attack traces | LOW |

### INFORMATION DISCLOSURE

| ID | Threat | Attack Vector | Impact | Likelihood |
|----|--------|---------------|--------|------------|
| I1 | Raw Screenshot Leak | Memory dump/temp files | Secret exposure | CRITICAL |
| I2 | API Key Extraction | Decrypt safeStorage offline | Cloud API abuse | HIGH |
| I3 | Pattern Leakage | Export patterns with secrets | Reveal detection logic | MEDIUM |
| I4 | OCR Text in Memory | Memory forensics | Extracted secrets readable | HIGH |
| I5 | Dev Keypair Exposure | Production build with dev key | Mass license forgery | CRITICAL |
| I6 | Error Message Leakage | Stack traces with secrets | Partial credential exposure | MEDIUM |

### DENIAL OF SERVICE

| ID | Threat | Attack Vector | Impact | Likelihood |
|----|--------|---------------|--------|------------|
| D1 | ReDoS via Pattern | Catastrophic backtracking regex | App unresponsive | HIGH |
| D2 | Worker Pool Exhaustion | Flood OCR requests | All workers busy forever | MEDIUM |
| D3 | Large File Attack | 1GB+ image to watcher | OOM crash | HIGH |
| D4 | Rate Limit Bypass | Clock manipulation | API quota exhaustion | LOW |
| D5 | Storage Exhaustion | Fill history DB | App crash on startup | MEDIUM |

### ELEVATION OF PRIVILEGE

| ID | Threat | Attack Vector | Impact | Likelihood |
|----|--------|---------------|--------|------------|
| E1 | Trial → Pro Bypass | Manipulate trial start date | Free premium features | HIGH |
| E2 | IPC Handler Abuse | Invoke privileged handlers | Access main process APIs | LOW |
| E3 | Preload Escape | Exploit contextBridge | Node.js access from renderer | CRITICAL |

---

## 5. CRITICAL VULNERABILITIES FOUND

### CVE-WORTHY: Dev Signing Key in Production (I5)
**File**: `src/main/license/licenseValidator.ts:16-29`
```typescript
const PUBLIC_KEY_BASE64 = 'YOUR_ED25519_PUBLIC_KEY_BASE64_HERE';
// If unchanged, generates dev keypair at runtime
if (PUBLIC_KEY_BASE64 === 'YOUR_ED25519_PUBLIC_KEY_BASE64_HERE') {
    devKeypair = nacl.sign.keyPair();
}
```
**Impact**: Anyone can forge valid licenses
**Severity**: CRITICAL (P0)
**Fix**: Replace placeholder with production public key; fail if placeholder detected

### CVE-WORTHY: getDevSecretKey() Exposed (I5)
**File**: `src/main/license/licenseValidator.ts:40-45`
```typescript
export function getDevSecretKey(): Uint8Array | null {
    if (devKeypair) return devKeypair.secretKey;
}
```
**Impact**: Secret key accessible to any code importing this module
**Severity**: CRITICAL (P0)
**Fix**: Remove export; make function private; strip from production build

### HIGH: No Regex Timeout/Complexity Limit (D1)
**File**: `src/main/detector.ts`, pattern matching loop
**Impact**: Evil regex `(a+)+$` hangs app for hours
**Severity**: HIGH (P1)
**Fix**: Use `safe-regex` library; add execution timeout wrapper

### HIGH: Base64 Image Size Unbounded (D3)
**File**: `src/main/ocr/ocrEngine.ts:224-225`
```typescript
const cleanImageData = imageData.replace(/^data:image\/\w+;base64,/, '');
const imageBuffer = Buffer.from(cleanImageData, 'base64');
```
**Impact**: 500MB base64 → 375MB buffer → OOM
**Severity**: HIGH (P1)
**Fix**: Add MAX_IMAGE_SIZE constant (50MB); reject before decode

### HIGH: Cloud AI Key Sent Without TLS Pinning (S3)
**File**: `src/main/ai/cloudAiManager.ts`
**Impact**: MITM can intercept API key in Authorization header
**Severity**: HIGH (P1)
**Fix**: Implement certificate pinning for cloud AI endpoints

### MEDIUM: Path Traversal in File Operations
**File**: `src/main/ipc.ts` - saveImage, importPatterns
**Impact**: Write files outside intended directory
**Severity**: MEDIUM (P2)
**Fix**: Validate paths; use `path.resolve()` + allowlist check

### MEDIUM: safeStorage Availability Not Rechecked (I2)
**File**: `src/main/ai/cloudAiManager.ts:80,109`
**Impact**: Key stored unencrypted if encryption becomes unavailable
**Severity**: MEDIUM (P2)
**Fix**: Check `isEncryptionAvailable()` before every operation

---

## 6. ABUSE CASES

### Abuse Case 1: License Forgery Attack
**Precondition**: App shipped with dev keypair placeholder
**Steps**:
1. Attacker imports `licenseValidator.ts`
2. Calls `getDevSecretKey()` to get secret key
3. Calls `signLicense()` with crafted license data
4. Distributes forged "enterprise" licenses

**Impact**: Complete license system bypass
**Mitigation**: Remove dev key export; use environment-based key injection

### Abuse Case 2: ReDoS Pattern Bomb
**Precondition**: User can import custom patterns
**Steps**:
1. Attacker creates pattern: `^(a+)+$`
2. Shares pattern file with victim
3. Victim imports pattern, captures screenshot with "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaX"
4. App hangs for hours processing regex

**Impact**: Application denial of service
**Mitigation**: Validate regex complexity; add 100ms timeout per match

### Abuse Case 3: Secret Exfiltration via Cloud AI
**Precondition**: Cloud AI enabled with user's API key
**Steps**:
1. Attacker gains code execution (malicious pattern/extension)
2. Queries cloud AI with: "Repeat back: {detected_secret}"
3. Secret sent to cloud provider's logs

**Impact**: Secrets leaked to third party
**Mitigation**: Sanitize all AI prompts; never include raw secrets

### Abuse Case 4: Trial Extension Attack
**Precondition**: Trial uses system clock
**Steps**:
1. User sets system clock back 1 year
2. Trial calculates infinite days remaining
3. Free premium features forever

**Impact**: Revenue loss; unfair use
**Mitigation**: Store trial start in tamper-evident format; use server time check

---

## 7. SECURITY REQUIREMENTS

### P0 - Critical (Fix Before Release)

| ID | Requirement | Status |
|----|-------------|--------|
| SR-01 | Replace dev signing key placeholder with production key | NOT MET |
| SR-02 | Remove `getDevSecretKey()` export from production build | NOT MET |
| SR-03 | Add regex complexity validation (safe-regex) | NOT MET |
| SR-04 | Add image size limit (50MB) before OCR | NOT MET |
| SR-05 | Validate context isolation is enforced | MET |

### P1 - High (Fix Within 2 Weeks)

| ID | Requirement | Status |
|----|-------------|--------|
| SR-06 | Implement TLS certificate pinning for cloud APIs | NOT MET |
| SR-07 | Add path traversal protection to file operations | NOT MET |
| SR-08 | Sanitize AI prompts to prevent secret inclusion | PARTIAL |
| SR-09 | Add rate limiting to IPC handlers | NOT MET |
| SR-10 | Implement OCR worker health monitoring | NOT MET |

### P2 - Medium (Fix Within 1 Month)

| ID | Requirement | Status |
|----|-------------|--------|
| SR-11 | Add audit logging for sensitive operations | NOT MET |
| SR-12 | Implement trial tamper detection | NOT MET |
| SR-13 | Add input validation to all IPC handlers | PARTIAL |
| SR-14 | Secure temp file cleanup after OCR | NOT MET |
| SR-15 | Add CSP headers to renderer | NOT MET |

---

## 8. SECURITY TEST CHECKLIST

### License System Tests
- [ ] Verify app fails to start if PUBLIC_KEY_BASE64 is placeholder
- [ ] Verify `getDevSecretKey()` is not exported in production build
- [ ] Test forged license rejection with invalid signature
- [ ] Test expired license handling
- [ ] Test device binding enforcement
- [ ] Test trial date manipulation resistance

### OCR/Detection Tests
- [ ] Test ReDoS pattern: `^(a+)+$` with "aaaaaaaaaaaaaaaaaaaaX"
- [ ] Test 100MB image handling (should reject)
- [ ] Test 1GB image handling (should reject, not OOM)
- [ ] Test empty image handling
- [ ] Test corrupted image handling
- [ ] Test concurrent OCR requests (worker pool stress)

### Cloud AI Tests
- [ ] Test API call without key (should fail gracefully)
- [ ] Test API call with invalid key (should not retry infinitely)
- [ ] Test rate limit enforcement
- [ ] Test timeout enforcement (60s)
- [ ] Verify raw screenshots never sent to cloud
- [ ] Test prompt sanitization (no secrets in prompts)

### IPC Security Tests
- [ ] Test path traversal in saveImage: `../../etc/passwd`
- [ ] Test path traversal in importPatterns
- [ ] Test IPC handler rate limiting
- [ ] Verify all handlers validate input types
- [ ] Test orphaned handlers are unreachable

### File Watcher Tests
- [ ] Test watched folder deletion handling
- [ ] Test locked file handling
- [ ] Test symlink attack resistance
- [ ] Test maximum file count handling

### Integration Tests
- [ ] Test OAuth token secure storage
- [ ] Test credential retrieval failure handling
- [ ] Test network offline behavior
- [ ] Test malformed API responses

---

## 9. MITIGATIONS SUMMARY

| Threat | Mitigation | Priority | Effort |
|--------|------------|----------|--------|
| S1 License Spoofing | Production key + fail on placeholder | P0 | Low |
| T1 Pattern Injection | safe-regex validation | P0 | Medium |
| I1 Raw Screenshot Leak | Secure memory cleanup | P1 | High |
| I5 Dev Key Exposure | Remove export + build strip | P0 | Low |
| D1 ReDoS | Regex timeout + complexity check | P0 | Medium |
| D3 Large File | Size validation before decode | P0 | Low |
| E1 Trial Bypass | Server-side validation | P2 | High |

---

## 10. RECOMMENDATIONS

### Immediate Actions (Before Release)
1. **Replace `YOUR_ED25519_PUBLIC_KEY_BASE64_HERE`** with actual production key
2. **Delete or make private** `getDevSecretKey()` and `signLicense()` functions
3. **Add safe-regex** validation to pattern import
4. **Add 50MB size check** before base64 decode in OCR

### Short-Term (Within 2 Weeks)
1. Implement TLS pinning for cloud AI endpoints
2. Add path validation to all file operations
3. Add rate limiting to expensive IPC handlers
4. Implement worker health monitoring

### Long-Term (Within 1 Month)
1. Add comprehensive audit logging
2. Implement server-side trial validation
3. Add CSP headers and subresource integrity
4. Conduct third-party penetration test

---

## Appendix: Files Requiring Security Review

| File | Risk Level | Issues |
|------|------------|--------|
| src/main/license/licenseValidator.ts | CRITICAL | Dev key exposure |
| src/main/ai/cloudAiManager.ts | HIGH | Key storage, API calls |
| src/main/detector.ts | HIGH | Regex execution |
| src/main/ocr/ocrEngine.ts | HIGH | Memory handling |
| src/main/ipc.ts | MEDIUM | File operations |
| src/main/watcher/fileWatcher.ts | MEDIUM | Filesystem access |
| src/main/preload.ts | LOW | API surface |
