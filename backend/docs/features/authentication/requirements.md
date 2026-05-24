# Authentication & Authorization Module — Product Requirements Specification

**Version:** 1.0 (V1)
**Scope:** Identity, Security, and Access Control

---

## 1. Module Overview

The Authentication & Authorization module governs identity verification, access control, session integrity, and the full identity lifecycle within the platform. It comprises four primary responsibility domains:

1. **Authentication** — identity verification at the point of access
2. **Authorization** — permission enforcement based on verified identity
3. **Session Security** — continuous trust validation across an active session
4. **Identity Lifecycle** — the complete arc from account creation through deletion

---

## 2. Role-Based Access Control (RBAC)

The platform supports multiple actor types. Access control is implemented using **Role-Based Access Control (RBAC)**, where each role carries a defined set of permissions governing what operations are permissible.

---

### 2.1 Customer Role

A Customer is a buyer-type actor on the platform.

**Permitted operations:**

- Account registration
- Product browsing and search
- Wishlist management
- Cart management
- Order placement
- Review submission for purchased products
- Address management
- Order history access
- Eligible order cancellation
- Profile management

**Prohibited operations:**

- Access to the vendor dashboard
- Product creation
- Seller analytics access
- Admin API access

---

### 2.2 Vendor Role

A Vendor is a seller-type actor on the platform.

**Permitted operations:**

- Store creation
- Product management
- Product media upload
- Inventory management
- View of seller-scoped orders
- Order status updates
- Sales analytics access (seller-scoped)
- Payout account management
- Store profile editing

**Prohibited operations:**

- Platform settings modification
- Access to another vendor's products, orders, or data
- Global analytics access
- Platform user moderation

#### 2.2.1 Tenant Isolation

Vendor-scoped data isolation is a hard requirement. Vendor A must have no access — read or write — to the following resources belonging to Vendor B:

- Products
- Orders
- Revenue data
- Inventory

This isolation **must be enforced at the backend authorization layer**, independent of any frontend restrictions.

**Non-compliant pattern:**

```text
GET /vendor/products
```

(returns all products without scoping)

**Compliant pattern:**

Backend automatically applies ownership filtering:

```sql
WHERE vendor_id = authenticated_vendor_id
```

This filter must apply regardless of whether the request is issued from the UI or constructed manually.

---

### 2.3 Admin Role

An Admin is a platform operator with elevated privileges.

**Permitted operations:**

- Vendor approval and suspension
- Product moderation
- Category management
- Platform-wide analytics access
- Dispute handling
- Order visibility (platform-wide)
- User suspension

Admin-level actors bypass ownership checks by design. Platform-scoped resource access is unrestricted for this role.

---

### 2.4 Support Admin Role _(Optional — V1+)_

A Support Admin is a restricted operator role intended for customer support personnel.

**Permitted operations:**

- Order viewing
- Customer assistance
- Support ticket access

**Prohibited operations:**

- Vendor deletion
- Payment modification
- Commission rate changes

This role demonstrates **fine-grained permission control** — a meaningful architectural signal for platform maturity.

---

## 3. Supported Authentication Methods (V1)

V1 supports the following authentication methods:

1. Email + Password
2. Google Sign-In (OAuth 2.0)

---

## 4. Email + Password Authentication

Email + password authentication covers the following lifecycle steps:

```text
Signup
→ Email verification
→ Login
→ Session creation
→ Token refresh
→ Logout
→ Password recovery
→ Password reset
```

---

## 5. User Signup

### 5.1 Required Fields

#### Full Name

- Minimum length: 2 characters
- Maximum length: 100 characters
- Input must be sanitized prior to storage

---

#### Email

- Must conform to RFC-compliant email format
- Must be normalized to lowercase prior to uniqueness checks and storage

**Example normalization:**

Input: `John@Gmail.Com` → Stored as: `john@gmail.com`

Reason: Prevents duplicate accounts arising from case variation.

---

#### Password

- Minimum length: 8–12 characters
- Must contain at least one uppercase letter
- Must contain at least one lowercase letter
- Must contain at least one numeric digit
- Must contain at least one special character

**Valid example:** `StrongPass@123`
**Invalid example:** `123456`

---

#### Terms Acceptance

The user must explicitly accept the Terms & Conditions and Privacy Policy at signup. The following must be stored:

- `accepted_at` — timestamp of acceptance
- `version` — version of the terms accepted

---

### 5.2 Duplicate Account Prevention

The system must prevent registration with an email address that already exists in the database.

**Required response on duplicate:**

```text
EMAIL_ALREADY_EXISTS
```

**Prohibited response pattern:**

```text
email exists for john@gmail.com
```

The latter constitutes a **user enumeration vulnerability** and must not be used.

---

### 5.3 Email Verification

Email verification is a required security control. Unverified accounts are susceptible to fraudulent registration, spam, and abuse.

#### Verification Flow

Upon successful signup, the account state is set to:

```text
UNVERIFIED
```

A verification email is dispatched containing a **signed, time-limited verification token**, accessible via a URL of the form:

```text
/auth/verify-email?token=abc123
```

#### Token Requirements

- Expiration window: 15–30 minutes
- One-time use only
- Must be cryptographically random

#### Post-Verification State

Upon successful token validation, account state transitions to:

```text
VERIFIED
```

#### Edge Cases

| Scenario                  | Required Behavior                                |
| ------------------------- | ------------------------------------------------ |
| Resend verification email | Rate-limited to 1 request per minute per account |
| Expired token             | Token regeneration must be available             |
| Already-verified account  | Must be handled gracefully without error         |

---

## 6. Login

### 6.1 Supported Credentials

Login is supported via email and password combination.

---

### 6.2 Login Validation Sequence

Prior to password evaluation, the following checks must be performed in order:

#### 1. User existence check

If no account is found for the provided email, return a generic error.

- **Non-compliant:** `Email not found`
- **Compliant:** `Invalid credentials`

Reason: Specific messages enable account enumeration.

---

#### 2. Email verification status

If the account is unverified:

```text
Please verify your email address to proceed.
```

---

#### 3. Account suspension status

Suspended accounts must be blocked from login.

---

#### 4. Password verification

Passwords must be compared against the stored hash using a secure algorithm.

Preferred: Argon2id
Acceptable fallback: bcrypt

Plain password hashing is not permitted.

---

### 6.3 Brute Force Protection

Failed login attempts must be tracked per account:

- `failed_attempts` — cumulative count
- `last_failed_at` — timestamp of most recent failure

**Lockout policy:**

After 5 consecutive failed attempts, the account must be locked for a minimum of 15 minutes, or a CAPTCHA challenge must be issued.

---

### 6.4 Login Metadata

The following metadata must be recorded at each successful login:

- IP address
- Device type
- Browser
- Operating system
- Location _(optional)_
- Timestamp

This data supports suspicious activity detection.

---

### 6.5 Successful Login Flow

On successful authentication:

1. A session record is created
2. An access token is issued
3. A refresh token is issued

---

## 7. Google Authentication

### 7.1 OAuth 2.0 Flow

The client initiates a Google Sign-In flow. Google returns an **ID Token** to the frontend. The frontend forwards this token to the backend.

The backend must independently verify:

- Token signature
- Issuer (`accounts.google.com`)
- Audience / Client ID match
- Token expiration

Frontend-provided token values must not be trusted without backend verification.

---

### 7.2 Account Linking

If an account already exists for the Google-authenticated email address (e.g., registered via email + password), the system must **link the Google provider to the existing account** rather than creating a duplicate.

---

### 7.3 Auth Provider Tracking

The system must track which authentication providers are associated with each account:

```text
EMAIL_PASSWORD
GOOGLE
BOTH
```

This supports future scenarios where a user adds an additional login method to an existing account.

---

## 8. JWT Token Architecture

### 8.1 Access Token

**Purpose:** Short-lived credential for authenticated requests.

**Payload:**

```json
{
  "userId": "",
  "role": "",
  "sessionId": "",
  "permissions": []
}
```

**Expiry:** 15 minutes

A short expiry limits the blast radius if a token is compromised.

---

### 8.2 Refresh Token

**Purpose:** Obtaining a new access token without re-authentication.

**Expiry:** 7–30 days

Refresh tokens must be stored securely. Storage in `localStorage` is explicitly prohibited.

---

### 8.3 Refresh Token Rotation

On each token refresh operation:

- The current refresh token is **invalidated**
- A new refresh token is **issued**

This prevents replay attacks on stolen refresh tokens.

---

### 8.4 Token Revocation

On logout, the following must be invalidated:

- Active session token
- Associated refresh token

---

### 8.5 Device-Based Sessions

Each device or client context must maintain an independent session with its own token pair.

**Example:**

```text
Chrome on Windows  →  Session A
iPhone Safari      →  Session B
MacBook Chrome     →  Session C
```

---

## 9. Session Management

### 9.1 Active Session Visibility

Authenticated users must be able to view all active sessions associated with their account. Each session entry must display:

- Device name
- Browser
- IP address
- Location _(if available)_
- Last active timestamp

**Example display:**

```text
Chrome on Windows — Last active: 2 mins ago
```

---

### 9.2 Single Device Logout

The system must support termination of the current session only, leaving all other sessions active.

---

### 9.3 All-Device Logout

The system must support invalidation of all active sessions simultaneously. This is the recommended action following a suspected account compromise.

---

### 9.4 Suspicious Session Detection _(Optional — V1+)_

If a login is detected from a geographically implausible location relative to the most recent session (e.g., India followed immediately by Germany), an alert must be dispatched to the account holder.

---

## 10. Forgot Password Flow

### 10.1 Reset Request

The user submits an email address. The system must always return the following response, regardless of whether the email exists in the system:

```text
If an account exists for this address, a reset email has been sent.
```

This prevents email enumeration via the password reset endpoint.

---

### 10.2 Reset Token

The reset email must contain a token with the following properties:

- Short expiry window
- One-time use
- Cryptographically signed

---

### 10.3 Password Reset Validation

Before accepting a new password, the system must verify that the submitted token is:

- Valid (correctly signed)
- Unused
- Not expired

---

### 10.4 Post-Reset Session Invalidation

Following a successful password reset, **all active sessions for the account must be invalidated**. This prevents continued access by an unauthorized party who triggered the reset.

---

## 11. Password Security

### 11.1 Password Hashing

Passwords must never be stored in plaintext. The following must be applied:

- **Algorithm:** Argon2id (preferred) or bcrypt (fallback)
- **Storage format:** Salted hash

---

### 11.2 Password History

The system must prevent reuse of the most recent **5 passwords** during a password change or reset operation.

---

### 11.3 Password Strength Indicator _(Frontend)_

The client must display a real-time password strength indicator:

```text
Weak  /  Medium  /  Strong
```

---

### 11.4 Password Breach Detection _(Optional — Advanced)_

Submitted passwords may optionally be checked against known-compromised password datasets (e.g., HaveIBeenPwned) prior to acceptance.

---

## 12. Rate Limiting

Rate limiting must be applied to all sensitive endpoints to prevent abuse.

| Endpoint                  | Limit                        | Reason                        |
| ------------------------- | ---------------------------- | ----------------------------- |
| Signup                    | Platform-defined threshold   | Prevent spam account creation |
| Login                     | 5 requests / minute / IP     | Prevent brute force attacks   |
| Forgot Password           | Platform-defined threshold   | Prevent email abuse           |
| OTP / Verification Resend | 1 request / minute / account | Prevent verification spam     |

---

## 13. Authorization (RBAC Implementation)

### 13.1 Permission Model

Authorization must be implemented at the **permission level**, not the role level alone.

**Example permissions:**

```text
PRODUCT_CREATE
PRODUCT_DELETE
ORDER_VIEW
USER_SUSPEND
```

A role is a named collection of permissions. Middleware checks resolve to permission checks, not role checks.

---

### 13.2 Middleware-Level Authorization

Every protected endpoint must declare the required permission. Middleware validates the authenticated user's permission set before the request reaches the handler.

**Example:**

```text
POST /products  →  requires PRODUCT_CREATE
```

---

### 13.3 Ownership Authorization

Customer-owned resources (e.g., orders) must be validated against the authenticated identity at the resource level.

**Non-compliant pattern:**

```text
GET /orders/123  (no ownership check)
```

**Compliant pattern:**

```text
order.userId === currentUser.id  (enforced server-side)
```

---

### 13.4 Resource-Level Authorization

Vendor-owned resources must enforce ownership even when the request is manually crafted.

**Example:**

A `PUT /products/999` request issued by Vendor A targeting a product owned by Vendor B must be rejected at the authorization layer, regardless of how the request was constructed.

---

## 14. Account States

The system must track the lifecycle state of each user account. Valid states:

| State                  | Description                           |
| ---------------------- | ------------------------------------- |
| `PENDING_VERIFICATION` | Registered but email not yet verified |
| `ACTIVE`               | Verified and in good standing         |
| `SUSPENDED`            | Temporarily blocked by admin action   |
| `DEACTIVATED`          | Self-deactivated by account holder    |
| `DELETED`              | Permanently removed                   |

Each state must affect login eligibility accordingly.

---

## 15. Audit Logging

All security-relevant events must be logged with actor, action, target, and timestamp.

**Required events:**

```text
LOGIN
LOGOUT
PASSWORD_CHANGE
EMAIL_CHANGE
ROLE_CHANGE
FAILED_LOGIN
```

Admin actions must also be logged.

**Example log entry:**

```json
{
  "actorId": "admin123",
  "action": "VENDOR_SUSPENDED",
  "targetId": "vendor789",
  "timestamp": "2025-01-01T10:00:00Z"
}
```

---

## 16. Security Headers & Transport

The following security controls must be applied at the transport and API layer:

- HTTPS enforced on all endpoints
- Cookies must use the `Secure` flag
- Cookies must use the `SameSite` attribute
- Content Security Policy (CSP) headers must be configured
- HTTP security headers must be applied via Helmet (or equivalent)

---

## 17. API Standards

### 17.1 Versioning

All authentication endpoints must be versioned:

```text
/api/v1/auth/login
/api/v1/auth/signup
```

---

### 17.2 Standardized Error Codes

All error responses must follow a consistent structure:

```json
{
  "code": "INVALID_CREDENTIALS",
  "message": "Invalid email or password"
}
```

Human-readable messages must not expose internal state or resource existence.

---

## 18. Database Schema

The following tables are required to support this module:

| Table                       | Purpose                                         |
| --------------------------- | ----------------------------------------------- |
| `users`                     | Core identity records                           |
| `roles`                     | Role definitions                                |
| `permissions`               | Permission definitions                          |
| `sessions`                  | Active session records                          |
| `refresh_tokens`            | Issued refresh token store                      |
| `auth_providers`            | Per-user provider linkage (email, Google, etc.) |
| `password_reset_tokens`     | Active reset tokens                             |
| `email_verification_tokens` | Active verification tokens                      |
| `audit_logs`                | Security event log                              |

---

End of Specification — Authentication & Authorization Module, V1
