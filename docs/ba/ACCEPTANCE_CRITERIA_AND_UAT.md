# Acceptance Criteria (Gherkin) & UAT Sign-Off Matrix — GİB e-Emlak Platform

**Document Type:** Behavior-Driven Acceptance Criteria & User Acceptance Testing (UAT) Sign-Off  
**Scope:** 18 End-to-End Scenarios Across All 9 Modules (`M1: UYE`..`M9: RPR`)  
**Traceability:** Linked directly to `BR-*`, `FR-*`, `NFR-*`, and `UC-*` identifiers in [`REQUIREMENTS_TRACEABILITY_MATRIX.md`](./REQUIREMENTS_TRACEABILITY_MATRIX.md)

---

## 1. Gherkin Acceptance Criteria

### Module 1 (`UYE`) — Membership, Authentication & Account Security

#### `AC-01` · TTBS 7-Digit License Validation & Duplicate Prevention (`BR-UYE-101`, `FR-UYE-103.1`, `FR-UYE-103.2`)
```gherkin
Feature: Corporate Agency Registration & TTBS License Verification

  Scenario: Reject invalid or duplicate TTBS license numbers during agency onboarding
    Given an unauthenticated visitor is on the "Corporate Real Estate Agency" registration tab
    When the visitor submits a 7-digit TTBS license number with an invalid provincial plate prefix (outside 01-81) or one already registered to another agency
    Then the system calls POST /api/verify/ttbs and rejects the license validation
    And the corporate registration cannot be completed until an active, unique 7-digit TTBS license is verified
    And the KVKK explicit consent checkbox must be checked before the account and 6-digit email verification code are issued
```

#### `AC-02` · 5-Attempt Brute-Force Lockout & Counter Reset (`BR-UYE-102`, `FR-UYE-107`, `NFR-UYE-101`)
```gherkin
Feature: Account Lockout Security on Consecutive Failed Logins

  Scenario: Temporarily lock account for 15 minutes after 5 consecutive wrong passwords
    Given a verified user account exists in the system with a securely hashed password
    When the user submits an incorrect password 5 consecutive times on POST /api/auth/login
    Then the system locks the account for 15 minutes and sets locked_until
    And subsequent login attempts during the lockout window are rejected with the remaining wait time
    And once the lockout expires and the user logs in with the correct password, failed_login_attempts resets to 0
```

---

### Module 2 (`OFS`) — Agency Profile & Advisor Management

#### `AC-03` · Two-Step Advisor Removal with Automatic Founder Asset Handover (`BR-OFS-201`, `BR-OFS-202`, `FR-OFS-205.1`, `FR-OFS-205.2`, `NFR-OFS-202`)
```gherkin
Feature: Advisor Roster Removal & Portfolio Continuity

  Scenario: Founder removes an advisor via two-step confirmation without orphaning assets
    Given an Agency Founder is logged in and viewing the "Advisors & Delegation" panel
    And Advisor B is assigned to active properties, upcoming appointments, and customer chat threads
    When the Founder clicks "Remove Advisor" for Advisor B
    Then the system displays a two-step confirmation ("Confirm Removal" / "Cancel") without deleting immediately
    When the Founder clicks "Confirm Removal"
    Then all properties, appointments, and chat threads assigned to Advisor B are atomically reassigned to the Agency Founder
    And Advisor B's account is removed from the agency roster
    And the Founder is strictly prevented from deleting their own Founder account
```

#### `AC-04` · Read-Only Corporate Profile for Standard Advisors & Immutable Tax/TTBS Fields (`BR-OFS-203`, `FR-OFS-201`, `FR-OFS-206`)
```gherkin
Feature: Agency Profile RBAC & Immutable Regulatory Credentials

  Scenario: Standard advisor cannot edit agency details and Founder cannot alter TTBS/Tax fields
    Given a standard Real Estate Advisor without office management delegation opens the Agency Profile screen
    Then all corporate profile inputs and the "Save Changes" button are disabled (read-only)
    When the Agency Founder opens the same screen
    Then corporate name, contact phones, address, description, and logo are editable
    And TTBS License No, Tax Office, and Tax ID remain strictly read-only
```

---

### Module 3 (`MUS`) — Customer CRM & Demand Matching

#### `AC-05` · KVKK TCKN Validation, Masking & Owner-Delete Protection (`BR-MUS-301`, `BR-MUS-302`, `BR-MUS-303`, `NFR-MUS-301`)
```gherkin
Feature: KVKK-Compliant Customer CRM & Referential Deletion Rules

  Scenario: Mask valid 11-digit TCKN in CRM tables and block deletion of property owners
    Given an advisor registers a customer with a valid 11-digit TCKN (non-zero start, even final digit)
    When the advisor views the CRM customer table
    Then the TCKN is rendered in masked format (e.g., "145******12")
    When the advisor attempts to delete a Seller customer who owns 1 or more registered properties
    Then the system blocks deletion and displays a property-ownership protection error
    When the advisor deletes a customer who owns 0 properties but has historical appointments
    Then the customer record is deleted and their past appointments are preserved with customer_id set to NULL
```

#### `AC-06` · Buyer/Tenant Demand Profile Budget Guardrail & Scored Matching (`BR-MUS-304`, `FR-MUS-305`, `FR-MUS-306`)
```gherkin
Feature: Customer Demand Profiling & Portfolio Matching

  Scenario: Reject inverted budget range and return scored active listings for valid criteria
    Given an advisor is editing demand criteria for a Buyer customer
    When the advisor enters min_budget greater than max_budget
    Then the system rejects the save with a budget-range validation error
    When the advisor enters a valid budget range, city, district, and property type and triggers "Match Listings"
    Then GET /api/customers/{customer_id}/matches returns only matching AKTIF listings ranked by match score and reasons
```

---

### Module 4 (`PRT`) — Property Portfolio & Listing Lifecycle

#### `AC-07` · Net m² ≤ Gross m² Technical Consistency & Arsa Dynamic Form (`BR-PRT-403`, `FR-PRT-405`, `FR-PRT-407`)
```gherkin
Feature: Technical Field Validation & Property-Type-Aware Form Behavior

  Scenario: Enforce area/floor consistency and disable residential fields for land (Arsa)
    Given an advisor opens the New Property Listing form
    When the advisor selects property_type "Arsa"
    Then the "Room Count" selector and residential indoor/outdoor feature checkboxes are disabled
    When the advisor selects "Daire" and enters net_sqm greater than gross_sqm (or floor_number > building_floors)
    Then the system rejects submission with a physical consistency validation error
```

#### `AC-08` · Draft vs. Active Photo & Owner-TCKN Rules (`BR-PRT-401`, `BR-PRT-402`, `FR-PRT-403.1`, `FR-PRT-403.2`)
```gherkin
Feature: Draft Flexibility vs. Active Publication Gate

  Scenario: Allow 0 photos in Draft but enforce 1-20 photos and verified owner TCKN for Active
    Given an advisor selects a registered Seller customer as the property owner
    When the advisor saves a listing as "TASLAK" (Draft) with 0 photos and a 5+ character title
    Then the system saves the draft listing and excludes it from the public marketplace storefront
    When the advisor attempts to publish the listing as "AKTIF" with 0 photos or an unverified owner TCKN
    Then the system blocks publication until 1 to 20 valid photos (≤ 5 MB each) and a verified 11-digit owner TCKN are present
```

#### `AC-09` · Listing Status Transition Integrity & Advisor Allocation Lock (`BR-PRT-404`, `BR-PRT-405`, `FR-PRT-406`, `FR-PRT-408`)
```gherkin
Feature: Listing Lifecycle Transitions & Advisor Lock

  Scenario: Prevent cross-type closures and lock advisor allocation for standard advisors
    Given a standard advisor opens an edit form for an agency listing
    Then the Responsible Advisor field is locked to the advisor's own name
    When the advisor attempts to transition a "Satılık" (For Sale) listing to "KIRALANDI" (Rented)
    Then PATCH /api/properties/{property_id}/status rejects the invalid status transition
    When the listing is legitimately closed as "SATILDI" (Sold)
    Then the listing is removed from the public storefront and status_changed_at is recorded
```

---

### Module 5 (`BSV`) — Property Sell & Lease Request Workflow

#### `AC-10` · Sell/Lease Request Approval, Pre-Listing Chat & One-Click Listing Conversion (`BR-BSV-501`, `BR-BSV-503`, `BR-BSV-504`, `FR-BSV-506`, `FR-BSV-508`)
```gherkin
Feature: Seller/Landlord Mandate Intake & Conversion Pipeline

  Scenario: Approve incoming sell request, open pre-listing chat, and convert to portfolio listing
    Given an authenticated individual customer submits a valid sell request with 11-digit TCKN to an authorized agency
    When an agency advisor approves the request via POST /api/agencies/{agency_id}/sell-requests/{customer_id}/approve
    Then the request status becomes "APPROVED" and an in-app chat thread is automatically opened before any listing exists
    And attempting to reject the already-approved request is blocked
    When the advisor clicks "Prepare Listing" and publishes the pre-filled property
    Then the request is linked to the new property_id and removed from the pending incoming requests queue
```

---

### Module 6 (`ARM`) — Marketplace Search, Map, AI Smart Search & A4 Print Sheet

#### `AC-11` · Strict City Enforcement in Turkish Natural-Language AI Smart Search (`BR-ARM-602`, `FR-ARM-604`, `FR-ARM-605`)
```gherkin
Feature: Deterministic Strict City Filtering in AI Smart Search

  Scenario: Never leak out-of-city listings when a city is named in the query
    Given the marketplace contains active listings in both Ankara and İstanbul
    When a user submits a 10-300 character Turkish query specifying "Ankara" with criteria that have no Ankara matches
    Then POST /api/properties/ai-recommend extracts structured removable filter chips including "Ankara"
    And the system returns 0 listings with an empty-state message rather than suggesting listings from İstanbul or other cities
```

#### `AC-12` · Individual-Only Favorites & Branded A4 Corporate Print Sheet (`BR-ARM-601`, `BR-ARM-603`, `BR-ARM-604`, `FR-ARM-607`, `FR-ARM-608`)
```gherkin
Feature: Marketplace Visibility, Individual Favorites & A4 Print Output

  Scenario: Restrict favorites to logged-in individuals and include TTBS license on A4 print sheets
    Given an unauthenticated visitor views an active property detail page
    When the visitor clicks the Favorite heart icon
    Then the system prompts the visitor to log in and does not create a favorite record
    When an authenticated individual customer favorites the same active listing twice
    Then the system enforces uniqueness so the listing appears at most once in their favorites
    When any user opens the A4 Property Info Sheet (single or bulk)
    Then the rendered A4 layout includes the authorized agency name, verified TTBS license number, advisor details, and technical table
```

---

### Module 7 (`RND`) — Appointment Scheduling & Calendar Management

#### `AC-13` · Concurrency-Locked Approval & Automatic `DUSTU` for Competing Requests (`BR-RND-701`, `BR-RND-702`, `NFR-RND-701`)
```gherkin
Feature: Conflict-Free Appointment Approval & Pending Cap

  Scenario: Approve one slot under lock and automatically drop competing pending requests
    Given Customer A and Customer B both submit "ONAY_BEKLIYOR" viewing requests for the same advisor and time slot
    And Customer A has fewer than 3 pending requests at that agency (a 4th pending request is blocked)
    When the advisor approves Customer A's request via POST /api/appointments/{id}/approve
    Then Customer A's appointment transitions to "AKTIF" under a serialized concurrency lock
    And Customer B's competing pending request automatically transitions to "DUSTU" (Dropped)
    And no overlapping second active appointment can be approved for that advisor in the same time range
```

#### `AC-14` · Agency Working Hours, Automatic Lunch Break & Recurring Blocked Slots (`BR-RND-704`, `FR-RND-706`)
```gherkin
Feature: Working Hours, Lunch Break & Advisor Slot Blocking

  Scenario: Block appointments during configured lunch breaks and recurring manual blocks
    Given an agency configures working hours (09:00-18:00) with an automatic lunch break (12:00-13:00)
    And an advisor blocks a 1-hour afternoon slot repeating weekly up to 14 occurrences
    Then customers cannot request appointments overlapping the lunch break or blocked slots
    And attempting to configure more than 14 recurrences or work_end_hour <= work_start_hour is rejected
```

#### `AC-15` · 6-Hour Online Cancellation Cutoff & Past-Only Advisor Meeting Notes (`BR-RND-703`, `BR-RND-705`, `FR-RND-707`, `FR-RND-708`)
```gherkin
Feature: Appointment Cancellation Cutoff & Internal Advisor Notes

  Scenario: Block online cancellation within 6 hours and restrict internal notes to past/completed visits
    Given an "AKTIF" appointment is scheduled to start in 3 hours
    When the customer or advisor attempts to cancel via POST /api/appointments/{id}/cancel
    Then the system rejects the cancellation with the 6-hour online cutoff warning
    When an advisor attempts to add internal meeting_notes to a future appointment
    Then the system rejects the update
    When the appointment is past or marked "TAMAMLANDI" and the advisor saves a ≤ 1000-character internal note
    Then the note is saved for agency staff only and never exposed to the customer
```

---

### Module 8 (`ILT`) — In-App Messaging & Agency Rating

#### `AC-16` · Role-Scoped Messaging & Clickable Listing Header Navigation (`BR-ILT-801`, `BR-ILT-803`, `FR-ILT-803`, `NFR-ILT-801`)
```gherkin
Feature: Controlled In-App Messaging & Listing Navigation

  Scenario: Isolate chat threads to authorized participants and navigate from header to listing
    Given a buyer has an appointment chat thread linked to an active property
    When the buyer sends a non-empty message
    Then the thread moves to the top of the conversation list with an updated timestamp
    And clicking the listing title in the chat header navigates directly to that property's detail page
    When an unrelated third-party user or rival agency attempts to read or post to the thread
    Then the system denies access
```

#### `AC-17` · Completed-Only One-Time 1–5 Star Agency Reviews (`BR-ILT-802`, `FR-ILT-805`, `FR-ILT-806`, `NFR-ILT-802`)
```gherkin
Feature: Verified Customer-Only Agency Ratings

  Scenario: Allow exactly one 1-5 star review per completed appointment by the attending customer
    Given an individual customer has an appointment with status "TAMAMLANDI"
    When the customer submits a 5-star rating and review comment via POST /api/reviews
    Then the review is published on the agency storefront and updates the agency's average score
    When the customer attempts to submit a second review for the same appointment, or rate a non-completed appointment
    Then the system rejects the request
    And corporate advisor accounts are strictly blocked from submitting agency reviews
```

---

### Module 9 (`RPR`) — Business Reporting & Analytics

#### `AC-18` · 12-Month Bounded Reporting, Zero-Division Safety & Synchronized CSV/PDF Export (`BR-RPR-901`, `BR-RPR-902`, `BR-RPR-903`, `FR-RPR-901`, `FR-RPR-906`, `FR-RPR-907`)
```gherkin
Feature: Bounded Agency Analytics & Export Consistency

  Scenario: Enforce 12-month maximum range, safe zero metrics, and filtered exports
    Given an agency user opens the Reports dashboard (defaulting to the last 6 months)
    When the user selects a date range exceeding 12 months or sets start_date > end_date
    Then the system displays a date-range validation warning and disables CSV/PDF export
    When the user selects a valid historical range with 0 transactions
    Then all KPI cards and conversion percentages render cleanly as "0" or "%0" without division errors
    When the user exports Excel (CSV) or A4 PDF on a valid range
    Then the exported file matches the exact active date filter and preserves Turkish UTF-8 characters
```

---

## 2. UAT Sign-Off Matrix (`UAT-01`..`UAT-18`)

| UAT ID | Module | Linked Use Case | Scenario Summary | Expected Outcome | Status |
| :-: | :-: | :-: | :--- | :--- | :--- |
| `UAT-01` | M1: UYE | `UC-UYE-101` | Corporate onboarding with 7-digit TTBS validation, uniqueness check, and KVKK consent | Invalid/duplicate TTBS blocked; valid license + KVKK creates agency & sends 6-digit code | Passed — Automated / Live Verified |
| `UAT-02` | M1: UYE | `UC-UYE-103` | 5 consecutive wrong password attempts trigger 15-min lockout; reset on valid login | Account locked for 15 min on 5th failure; counter resets upon valid post-lockout login | Passed — Automated / Live Verified |
| `UAT-03` | M2: OFS | `UC-OFS-202` | Founder removes advisor via 2-step confirmation with asset handover | Listings, appointments & chats atomically reassigned to Founder; Founder self-delete blocked | Passed — Automated / Live Verified |
| `UAT-04` | M2: OFS | `UC-OFS-201` | Standard advisor read-only profile & immutable TTBS/Tax fields for Founder | Standard advisor inputs disabled; Founder edits profile while TTBS/Tax remain read-only | Passed — Automated / Live Verified |
| `UAT-05` | M3: MUS | `UC-MUS-301`, `UC-MUS-303` | TCKN validation, KVKK table masking (`145******12`), and owner-delete protection | Masked TCKN in CRM tables; property owner deletion blocked; unencumbered delete anonymizes history | Passed — Automated / Live Verified |
| `UAT-06` | M3: MUS | `UC-MUS-302` | Buyer/tenant demand profile budget validation and scored portfolio matching | `min_budget > max_budget` rejected; valid profile returns scored active listings | Passed — Automated / Live Verified |
| `UAT-07` | M4: PRT | `UC-PRT-401`, `UC-PRT-402` | `Net m² ≤ Brüt m²` consistency check and `Arsa` dynamic form behavior | `Arsa` disables rooms/residential features; `net_sqm > gross_sqm` rejected | Passed — Automated / Live Verified |
| `UAT-08` | M4: PRT | `UC-PRT-401`, `UC-PRT-402` | Draft (`0` photos / unverified TCKN) vs. Active (`1–20` photos + verified TCKN) gate | Draft saves without photos & stays hidden; Active blocks without 1–20 photos & verified TCKN | Passed — Automated / Live Verified |
| `UAT-09` | M4: PRT | `UC-PRT-403` | Advisor allocation lock and listing status transition rules | Standard advisor locked to self; `Satılık → KIRALANDI` blocked; closed listings exit storefront | Passed — Automated / Live Verified |
| `UAT-10` | M5: BSV | `UC-BSV-501`, `UC-BSV-502` | Sell/lease request approval, auto pre-listing chat, and listing conversion | Approval opens pre-listing chat; duplicate/inverted transitions blocked; conversion clears queue | Passed — Automated / Live Verified |
| `UAT-11` | M6: ARM | `UC-ARM-602` | Strict city enforcement in Turkish natural-language AI Smart Search | City-scoped query returns 0 out-of-city listings; removable chips dynamically adjust results | Passed — Automated / Live Verified |
| `UAT-12` | M6: ARM | `UC-ARM-603` | Individual-only unique favorites and TTBS-branded single/bulk A4 print sheets | Visitor redirected to login; duplicate favorite prevented; A4 sheet renders agency & TTBS No | Passed — Automated / Live Verified |
| `UAT-13` | M7: RND | `UC-RND-701` | Max 3 pending cap, concurrency-locked approval, and auto-`DUSTU` on competing slots | 4th pending blocked; 1 active slot approved under lock; competing pending auto-set to `DUSTU` | Passed — Automated / Live Verified |
| `UAT-14` | M7: RND | `UC-RND-702` | Agency working hours, automatic lunch break, and recurring slot blocks (≤ 14) | Lunch break and blocked slots unavailable for booking; `> 14` recurrences rejected | Passed — Automated / Live Verified |
| `UAT-15` | M7: RND | `UC-RND-703` | 6-hour online cancellation cutoff and advisor-only internal notes on past visits | Cancellation `< 6h` rejected; future notes blocked; past notes hidden from customers | Passed — Automated / Live Verified |
| `UAT-16` | M8: ILT | `UC-ILT-801` | Role-scoped appointment & sell-request messaging with clickable listing header | Third-party access denied; empty messages blocked; header click opens linked listing detail | Passed — Automated / Live Verified |
| `UAT-17` | M8: ILT | `UC-ILT-802` | One-time 1–5 star customer reviews exclusively after `TAMAMLANDI` appointments | Duplicate, non-completed, and advisor-submitted reviews blocked; valid review updates agency score | Passed — Automated / Live Verified |
| `UAT-18` | M9: RPR | `UC-RPR-901`, `UC-RPR-902` | 12-month reporting cap, zero-division safety, and UTF-8 CSV / A4 PDF exports | `> 12` months or inverted range blocked; empty periods show `0`/`%0`; exports match active filter | Passed — Automated / Live Verified |
