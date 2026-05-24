# User Profile System — Product Requirements Specification

**Version:** 1.0 (V1)
**Scope:** Identity, Preferences, Address Management, Privacy, and Account Metadata

---

## 1. Module Overview

The User Profile System serves as the centralized layer through which a user's identity, contact information, address book, preferences, privacy controls, and account metadata are managed. It is not a simple CRUD interface — it functions as a user identity and logistics layer that downstream modules (checkout, notifications, security) depend on.

The module manages the following responsibility domains:

1. Personal information
2. Contact information and verification
3. Address management
4. Account preferences
5. Communication preferences
6. Privacy settings
7. Profile media
8. Security-sensitive profile operations
9. Activity and account metadata

---

## 2. Profile Architecture

The user profile is organized into the following logical hierarchy:

```text
Account
├── Personal Information
├── Contact Information
├── Address Book
├── Security
├── Preferences
└── Account Status
```

The profile must be accessible from the primary navigation (profile icon → My Account) and from the platform settings area.

---

## 3. Personal Information

### 3.1 Full Name

The system must support structured name storage with the following fields:

| Field         | Required |
| ------------- | -------- |
| `firstName`   | Yes      |
| `middleName`  | No       |
| `lastName`    | Yes      |
| `displayName` | No       |

Different downstream contexts require different name representations. Invoices require a legal full name; display contexts may use a short name; support interactions may use a formal salutation. Structured name fields enable this without redundant data entry.

**Validation requirements:**

- No field may be left empty where marked required
- A maximum character limit must be enforced
- Input must be sanitized to prevent script injection
- Unicode characters must be supported (e.g., `José`, `李明`)

---

### 3.2 Username _(Optional — Recommended)_

A username provides a unique public identity on the platform, used in reviews, seller interactions, and potential future referral systems.

**Format rules:**

- Must be globally unique
- Must be normalized to lowercase
- Permitted characters: `a–z`, `0–9`, `_`

**Reserved usernames** (must be blocked from registration):

```text
admin, support, root, system
```

**Real-time availability check:**

The system must validate username availability in real time during input, returning a clear available / taken status before form submission.

**Change rate limiting:**

Username changes must be rate-limited. A maximum of **2 changes per calendar month** per account is permitted.

---

### 3.3 Date of Birth _(Optional)_

**Validation requirements:**

- Future dates must be rejected
- A configurable minimum age threshold must be enforced

---

### 3.4 Gender _(Optional)_

Collected for personalization purposes only. The following values must be supported:

```text
Male / Female / Non-binary / Prefer not to say / Custom
```

This field must remain optional at all times.

---

### 3.5 Bio / About Me _(Optional)_

A short free-text description field.

- Maximum length: 150–250 characters
- Intended for future use in social commerce and public profile contexts

---

## 4. Contact Information Management

### 4.1 Email Address

#### Primary Email

The system must allow the account holder to view the current primary email and its verification status.

**States:**

```text
Verified ✓
Not verified
```

#### Email Verification

Verification must be triggered at signup and available for re-initiation via a resend action.

- Resend cooldown: **60 seconds** between requests

#### Email Change Flow

Email changes are security-sensitive operations. The following sequence must be enforced:

```text
1. New email entered
2. Password re-verification required
3. OTP dispatched to the new email address
4. OTP confirmed → change applied
```

This sequence prevents account takeover via email substitution.

#### Constraints

- Blacklisted email domains must be rejected
- All emails must be normalized: lowercase, leading/trailing whitespace removed

---

### 4.2 Phone Number

#### Features

- Add a phone number
- Update an existing phone number
- Verify phone number via OTP

**Verification states:**

```text
Verified / Unverified
```

#### OTP Verification Flow

```text
1. Phone number entered
2. OTP dispatched via SMS
3. OTP confirmed → number marked verified
```

**Security requirements:**

- OTP must have a defined expiry window
- Resend requests must be rate-limited
- Brute-force OTP attempts must be blocked

#### Storage Format

Phone numbers must be stored with explicit country code:

```text
countryCode: +91
phoneNumber: 9876543210
```

Storing phone numbers without country codes is not permitted.

---

### 4.3 Recovery Contacts

Verified email addresses and phone numbers may be designated as recovery contacts for account access recovery scenarios. Priority rules for recovery contact selection must be defined.

---

## 5. Profile Photo / Avatar

### 5.1 Upload

**Supported formats:** `jpg`, `jpeg`, `png`, `webp`

**Upload methods:**

- File selection (gallery)
- Camera capture (mobile clients)

**Validation:**

- Maximum file size: 5 MB
- Executable files and non-image MIME types must be rejected

### 5.2 Processing

Prior to storage, uploaded images must be:

- **Resized / compressed** — to reduce bandwidth and storage costs
- **Cropped** — the client must provide zoom, crop, and rotate controls before final upload

### 5.3 Storage

Avatar files must be stored in a cloud object store (S3 or equivalent CDN). The stored value on the user record must be the CDN URL. Local filesystem storage is not permitted.

### 5.4 Fallback Avatar

If no avatar has been uploaded, the system must generate an initial-based fallback avatar (e.g., `GD` for Goutam Dogri).

---

## 6. Address Management

Address management is a first-class module. The checkout flow depends on it directly. Multiple saved addresses must be supported per account.

---

### 6.1 Address List

Each address entry must display:

- Address label (e.g., Home, Office)
- Recipient name
- Contact phone number
- Full formatted address
- Default badge (where applicable)

**Available actions per entry:**

```text
Edit / Delete / Set as Default
```

---

### 6.2 Add Address

The address creation form must collect the following fields:

| Field                 | Required | Notes                                        |
| --------------------- | -------- | -------------------------------------------- |
| Address Label         | Yes      | Home / Office / Hostel / Other / Custom      |
| Recipient Name        | Yes      | May differ from account holder               |
| Contact Phone         | Yes      | Delivery contact number                      |
| House / Flat Number   | Yes      | —                                            |
| Building Name         | No       | —                                            |
| Street / Road         | Yes      | —                                            |
| Landmark              | No       | Improves delivery success rate               |
| Area / Locality       | Yes      | —                                            |
| City                  | Yes      | —                                            |
| State                 | Yes      | Must be a controlled dropdown, not free text |
| Country               | Yes      | Default: India                               |
| Pincode / ZIP         | Yes      | Format-validated (India: 6 digits)           |
| Delivery Instructions | No       | E.g., "Call before delivery"                 |

---

### 6.3 Address Validation

The following validations must be applied on address submission:

- All mandatory fields must be present and non-empty
- Pincode format must be validated per country rules
- Character limits must be enforced on all text fields
- Inputs must be sanitized to prevent injection

**Serviceability check** _(optional — V1+):_

Pincode must be checked against a deliverable region list. Unserviceable pincodes must return an appropriate message before the address is saved.

---

### 6.4 Edit Address

The edit form must be pre-populated with all existing field values. Any field may be modified and saved.

---

### 6.5 Delete Address

**Constraint:** The default address may not be deleted unless at least one other saved address exists.

A confirmation modal must be presented before deletion is executed.

---

### 6.6 Default Address

Exactly one address may be designated as the default at any time. The default address is auto-populated at checkout.

If the default address is deleted, the system must automatically promote another saved address to default status.

---

### 6.7 Address Type Enum

Each address must be assigned one of the following types:

```text
HOME / OFFICE / OTHER
```

---

## 7. Account Preferences

### 7.1 Language Preference

The system must store a `preferredLanguage` value per account. Supported values at V1:

```text
English / Hindi / Bengali
```

### 7.2 Currency Preference

A `preferredCurrency` field must be stored per account to support future multi-currency contexts.

### 7.3 Timezone

Timezone must be auto-detected on first login and stored. Used for notification scheduling and timestamp display.

### 7.4 Theme Preference

Supported values:

```text
Light / Dark / System
```

---

## 8. Communication Preferences

The system must provide per-channel, per-category notification controls.

### 8.1 Email Notifications

| Category           | Toggleable                         |
| ------------------ | ---------------------------------- |
| Order updates      | Yes                                |
| Promotional offers | Yes                                |
| Security alerts    | Yes (recommended: non-disableable) |
| Newsletter         | Yes                                |

### 8.2 Push Notifications

Global push notification toggle must be supported, with granular category-level controls.

### 8.3 SMS Notifications

Delivery update SMS must be controllable via a dedicated toggle.

---

## 9. Privacy Settings

### 9.1 Profile Visibility

A `profileVisibility` field must be stored per account to support future public/private profile controls.

**Values:** `public` / `private`

### 9.2 Data Export

A mechanism for requesting a full account data export must be available. This is deferred to a post-V1 release but the data model must accommodate it.

### 9.3 Account Deletion

Account deletion must be implemented as a **soft delete** with a cooldown window to allow for recovery.

**Deletion flow:**

```text
1. Password re-entry required
2. Deletion intent confirmed
3. Cooldown period begins (account marked PENDING_DELETION)
4. Permanent deletion executed after cooldown
```

---

## 10. Security-Sensitive Profile Operations

### 10.1 Re-authentication Requirement

Before applying changes to any of the following fields, the system must require re-authentication via password re-entry or OTP:

- Email address
- Phone number
- Password

### 10.2 Audit Logging

All profile modifications must be logged with the following minimum fields:

```json
{
  "action": "EMAIL_CHANGED",
  "userId": "123",
  "ip": "x.x.x.x",
  "timestamp": "2025-01-01T10:00:00Z"
}
```

Logged events must include, at minimum: `EMAIL_CHANGED`, `PHONE_CHANGED`, `PASSWORD_CHANGED`, `AVATAR_UPDATED`, `ADDRESS_ADDED`, `ADDRESS_DELETED`.

---

## 11. Account Metadata

The following timestamps must be tracked internally per account:

| Field                  | Description                      |
| ---------------------- | -------------------------------- |
| `accountCreatedAt`     | Initial registration timestamp   |
| `lastLoginAt`          | Most recent successful login     |
| `lastProfileUpdatedAt` | Most recent profile modification |
| `emailVerifiedAt`      | Timestamp of email verification  |
| `phoneVerifiedAt`      | Timestamp of phone verification  |

These fields are not exposed directly in the profile UI but are available for security, analytics, and audit purposes.

---

## 12. Profile Completeness Score _(Optional — V1+)_

A computed completeness score may be surfaced to encourage full profile setup.

**Example scoring model:**

| Action                | Score Contribution |
| --------------------- | ------------------ |
| Avatar uploaded       | +10%               |
| Phone number verified | +20%               |
| Address added         | +20%               |
| _(additional fields)_ | _configurable_     |

The score must be computed dynamically, not stored as a static value.

---

## 13. Edge Cases

The following scenarios must be explicitly handled in the implementation:

| Scenario                                                       | Required Handling                                                                                |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Phone deleted while OTP verification is pending                | OTP flow must be terminated; number must be cleared                                              |
| Email changed during an active checkout session                | Checkout session must remain bound to the pre-change email until completion                      |
| Address deleted while an order referencing it is in processing | The order must retain a snapshot of the address at time of placement; deletion must be permitted |
| Duplicate address submission                                   | Duplicate detection must warn before saving identical address entries                            |
| Unsupported pincode submitted                                  | Serviceability check must return a clear error before the address is persisted                   |
| Concurrent profile edits across multiple sessions              | Last-write-wins with conflict detection, or optimistic locking must be applied                   |
| Avatar upload failure mid-process                              | The prior avatar must remain intact; partial uploads must be rolled back                         |

---

End of Specification — User Profile System, V1
