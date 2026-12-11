# Executive Business Analysis Case Study — GİB e-Emlak Platform

**Document Type:** Enterprise Business Analysis & Product Management Case Study  
**Platform Scope:** 9 Operational & Marketplace Modules · 10 Relational Entities · 69 REST API Operations  
**Regulatory Alignment:** Turkish Ministry of Trade TTBS (Real Estate Trade Authorization), NVİ Identity Verification, KVKK (Law No. 6698 on Personal Data Protection)

---

## 1. Executive Summary & Context

**GİB e-Emlak** is a 9-module real estate operations and marketplace platform designed and documented in alignment with Turkish Revenue Administration (GİB) enterprise business analysis standards, delivered by a 4-person team and presented to a panel of GİB Business Analysis, Scrum, and Product experts.

The platform unifies two tightly coupled domains into a single multi-tenant architecture:

1. **Agency Operations Suite (Multi-Tenant Back Office):** Strict `agency_id` tenant isolation enables licensed real estate agencies to manage corporate profiles, advisor rosters and delegation, KVKK-compliant customer CRM records, property portfolios, incoming seller/landlord mandates, conflict-free appointment calendars, controlled in-app messaging, and executive reporting with Excel (CSV) and A4 PDF exports.
2. **Public Real Estate Marketplace (Shared Storefront):** Prospective buyers, tenants, and property owners browse verified active listings via multi-criteria filters, interactive price-pin maps, and Turkish natural-language smart search, generate A4 corporate property information sheets, request showings, submit property sell/lease mandates, and rate completed agency visits.

---

## 2. Problem Statement & Business Objectives

### Core Industry Pain Points Addressed

| Pain Point | Operational & Regulatory Impact | Platform Mitigation |
| :--- | :--- | :--- |
| **Unauthorized Agencies & Unverified Listings** | Unlicensed intermediaries publish duplicate or fraudulent listings without owner consent, eroding market trust. | Mandatory 7-digit TTBS license validation (`BR-UYE-101`), strict owner-linked listings (`BR-PRT-401`), and TCKN verification prior to publication. |
| **Double-Booked Showings & Schedule Chaos** | Informal phone scheduling causes overlapping appointments, missed showings, and unmanaged lunch/off-hour requests. | Concurrency-locked approval workflow (`NFR-RND-701`), automatic `DUSTU` transition for competing pending slots (`BR-RND-702`), working-hour/break enforcement (`BR-RND-704`), and a 6-hour online cancellation cutoff (`BR-RND-703`). |
| **KVKK PII Exposure** | Plain-text display of 11-digit Turkish National IDs (TCKN) in shared CRM tables creates legal compliance risk. | Automated TCKN masking (`145******12`) across list views (`NFR-MUS-301`), timestamped KVKK consent capture (`BR-UYE-103`), and anonymized appointment retention on customer deletion (`BR-MUS-303`). |
| **Fragmented CRM, Lead Intake & Portfolio Loss** | Advisor departures orphan active listings and chats; seller leads arrive unstructured over ad-hoc channels. | Atomic 2-step advisor removal with automatic asset handover to the Agency Founder (`BR-OFS-202`) and a structured sell/lease intake wizard with pre-listing chat (`BR-BSV-504`, `BR-ILT-801`). |
| **Lack of Actionable Agency Analytics** | Agencies lack visibility into conversion funnels, peak showing hours, and advisor productivity. | Real-time 12-month bounded analytics dashboard with hourly density charts, advisor KPIs, and UTF-8 CSV / A4 PDF exports (`BR-RPR-901`..`BR-RPR-903`). |

### Strategic Business Objectives

- **BO-1 (Regulatory Compliance):** Enforce 100% TTBS license verification for corporate onboarding and 100% owner-TCKN validation for active listings.
- **BO-2 (Operational Integrity):** Eliminate double-booked advisor slots and prevent orphaned portfolios or unlinked listings through relational and transactional guardrails.
- **BO-3 (Data Privacy & Security):** Comply with KVKK data minimization and masking standards while securing authentication via 5-attempt/15-minute lockout and one-way password hashing.
- **BO-4 (Conversion & Transparency):** Streamline buyer-to-viewing and seller-to-listing funnels while building verified trust through completed-appointment-only 1–5 star agency reviews.

---

## 3. Stakeholder Map & 4-Role RBAC Summary

### Platform User Roles (RBAC)

| Role | Scope & Core Capabilities | Key Restrictions |
| :--- | :--- | :--- |
| **Visitor** *(Unauthenticated)* | Browse active listings, apply storefront filters, switch List/Map views, run Smart Search, inspect agency storefronts, print A4 property info sheets. | Cannot favorite listings (`BR-ARM-603`), book appointments, submit sell/lease requests (`BR-BSV-501`), message, or access back-office modules. |
| **Individual Customer** *(Buyer / Tenant / Seller / Landlord)* | Manage profile & favorites, submit sell/lease requests (`UC-BSV-501`), book/cancel viewing appointments (`UC-RND-701`), message assigned advisors (`UC-ILT-801`), submit 1–5 star reviews after completed visits (`UC-ILT-802`). | Max 3 pending appointments per agency (`BR-RND-701`); cannot view internal advisor meeting notes (`FR-RND-708`); cannot access agency CRM/reports. |
| **Real Estate Advisor** *(Standard Corporate User)* | Manage own agency's CRM & demand matching, create/edit listings assigned to self, process sell/lease requests, manage personal blocked slots & appointments, view reports & chat. | Read-only access to corporate profile & advisor roster (`FR-OFS-206`); cannot assign listings to other advisors (`BR-PRT-404`); cannot rate agencies (`NFR-ILT-802`). |
| **Agency Founder / Authorized Manager** *(Elevated Corporate User)* | All Advisor capabilities plus corporate profile updates (`UC-OFS-201`), advisor onboarding, office-management delegation, cross-advisor listing allocation (`BR-PRT-404`), and Founder-only 2-step advisor removal with asset handover (`BR-OFS-201`, `BR-OFS-202`). | Cannot modify read-only TTBS/Tax ID credentials (`BR-OFS-203`); Founder cannot delete own account (`BR-OFS-201`); strict tenant isolation (`NFR-OFS-201`). |

### External Regulatory & System Interfaces

- **TTBS (Ministry of Trade Real Estate Trade Information System):** 7-digit license format, provincial plate code (`01–81`), active status, and platform-wide uniqueness check (`POST /api/verify/ttbs`).
- **NVİ (Identity Verification Rules):** 11-digit TCKN structural validation (non-zero start, even final digit, non-repeating digits) and KVKK masking (`POST /api/verify/tc`).
- **KVKK (Law No. 6698 Compliance):** Explicit consent capture with timestamp (`kvkk_accepted_at`), masked PII rendering in tables, owner-deletion protection, and anonymized history preservation.
- **Turkish Location Hierarchy Service:** Cascading Province → District → Neighborhood master data (`/api/locations/*`).

---

## 4. MoSCoW Prioritization Matrix

To maximize delivery predictability for Phase 1 while preserving architectural extensibility, all candidate capabilities were prioritized using the MoSCoW framework:

| Priority | Capabilities Included | Strategic Rationale |
| :--- | :--- | :--- |
| **Must Have** *(Phase 1 Core)* | • TTBS-verified agency registration, individual registration, 5-attempt/15-min lockout, KVKK consent (`UYE`)<br>• Multi-tenant agency profile, advisor management & Founder handover (`OFS`)<br>• Multi-role CRM, TCKN validation/masking, owner-delete protection (`MUS`)<br>• Owner-linked portfolio CRUD, Draft vs. Active validation, Arsa dynamic form, status transition rules (`PRT`)<br>• Authenticated sell/lease request wizard & approval-to-listing pipeline (`BSV`)<br>• Public storefront filtering, interactive map, A4 corporate print sheets (`ARM`)<br>• Concurrency-locked appointment scheduling, auto-`DUSTU`, working hours/breaks, 6-hour cancellation rule (`RND`)<br>• Role-scoped in-app messaging & completed-only 1–5 star reviews (`ILT`)<br>• 12-month agency analytics dashboard with CSV & A4 PDF export (`RPR`) | Forms the non-negotiable regulatory, operational, and end-to-end marketplace backbone required for compliant agency operations and verified customer journeys. |
| **Should Have** *(Phase 1 Value-Add)* | • Scored CRM buyer/tenant demand-to-portfolio matching (`FR-MUS-306`)<br>• Rule-based Turkish natural-language Smart Search with strict city enforcement & removable filter chips (`FR-ARM-604`, `FR-ARM-605`)<br>• Pre-listing seller-to-advisor chat immediately upon request approval (`FR-ILT-802`)<br>• Bulk A4 print sheet generation from portfolio list (`FR-ARM-608`)<br>• Recurring advisor slot blocking up to 14 occurrences (`FR-RND-706`) | Substantially improves advisor productivity and buyer discovery speed without introducing external third-party runtime dependencies. |
| **Could Have** *(Phase 1 Polish)* | • Quick Customer Add shortcut inside the property creation modal (`FR-MUS-309`)<br>• Clickable listing title navigation inside chat headers (`FR-ILT-803`)<br>• Rating prompt dismissal ("Don't show again") (`FR-ILT-805`)<br>• In-place modal preview for report rows (`FR-RPR-905`) | Low-cost UX refinements that reduce navigation friction and improve day-to-day adoption. |
| **Won't Have / Phase 2** *(Explicitly Scoped Out)* | • **e-Devlet / EİDS Live Integration:** Requires official public-sector production credentials and legal protocol onboarding.<br>• **Live LLM Integration:** Replaced in Phase 1 by deterministic Turkish NLP parsing to guarantee zero-hallucination strict city filtering (`BR-ARM-602`) and zero token cost.<br>• **Advanced Storefront Filters** *(building age, heating type, furnished, credit eligibility)*: Stored on the data model and shown on detail pages, deferred from storefront search bar to keep Phase 1 search UX focused.<br>• **Central Admin Audit Panel:** Phase 1 operates as self-service multi-tenant agencies; platform-wide super-admin governance is slated for Phase 2.<br>• **Personalized A4 Info Sheet:** Phase 1 delivers standardized agency-branded A4 sheets; customer-tailored cover letters/branding are deferred.<br>• **Map POI Layer** *(schools, metro, hospitals)*: Requires commercial GIS/POI tile licensing.<br>• **SMS / Push Notifications:** Phase 1 uses email and in-app notifications; SMS gateway and mobile push infrastructure are planned for Phase 2. | Deliberate scope discipline protected Phase 1 delivery quality, prevented external API/licensing blockers, and kept every shipped workflow 100% deterministic and verifiable. |

---

## 5. Product & Operational KPIs / Success Metrics

| KPI Name | Formula / Operational Definition | Target | Linked Module / Rule |
| :--- | :--- | :--- | :--- |
| **Regulatory Listing Compliance Rate** | `(Active Listings with Verified Owner TCKN & TTBS Agency) / Total Active Listings × 100` | `100%` | `M1 (UYE)`, `M4 (PRT)` · `BR-UYE-101`, `BR-PRT-401` |
| **Double-Booking Incident Rate** | `(Overlapping Active Appointments per Advisor) / Total Approved Appointments × 100` | `0%` | `M7 (RND)` · `BR-RND-702`, `NFR-RND-701` |
| **Sell-Request-to-Listing Conversion Rate** | `(Approved Sell/Lease Requests Converted to Active Listings) / Total Submitted Requests × 100` | `≥ 45%` | `M5 (BSV)` · `FR-BSV-508`, `BR-BSV-504` |
| **Appointment Completion Rate** | `Completed Appointments / (Completed + Cancelled + Dropped) × 100` | `≥ 70%` | `M7 (RND)`, `M9 (RPR)` · `FR-RPR-902` |
| **Smart Search Strict City Precision** | `(Smart Search Queries Returning Zero Out-of-City Listings) / Total City-Scoped Queries × 100` | `100%` | `M6 (ARM)` · `FR-ARM-605`, `BR-ARM-602` |
| **Advisor Handover Data Integrity** | `(Reassigned Listings + Appointments + Threads) / Total Removed Advisor Assets × 100` | `100%` | `M2 (OFS)` · `BR-OFS-202`, `NFR-OFS-202` |
| **Verified Review Submission Rate** | `(Completed Appointments Rated by Customers) / Total Completed Appointments × 100` | `≥ 35%` | `M8 (ILT)` · `FR-ILT-805`, `BR-ILT-802` |
| **KVKK TCKN Masking Coverage** | `(CRM Table Views Masking Middle 6 Digits of TCKN) / Total CRM Table Views × 100` | `100%` | `M3 (MUS)` · `NFR-MUS-301`, `BR-MUS-301` |
| **Auth Screen Load Performance** | `95th Percentile Render Time for Login & Registration Forms (Desktop & Mobile)` | `≤ 2.0 s` | `M1 (UYE)` · `NFR-UYE-103` |

---

## 6. 9-Module Scope Overview

| # | Code | Module Name | Epic | Core Operational Responsibility |
| :-: | :-: | :--- | :-: | :--- |
| 1 | **UYE** | Membership, Authentication & Account Security | `EPIC-01` | Corporate TTBS onboarding, individual registration, email verification, lockout security, password reset |
| 2 | **OFS** | Agency & Advisor Management | `EPIC-02` | Corporate profile editing, advisor onboarding, management delegation, 2-step removal with Founder handover |
| 3 | **MUS** | Customer CRM & Demand Matching | `EPIC-03` | Multi-role customer directory, TCKN validation & KVKK masking, scored buyer/tenant portfolio matching |
| 4 | **PRT** | Property Portfolio & Listing Lifecycle | `EPIC-04` | Owner-linked listings, Draft vs. Active rules, `Arsa` dynamic form, advisor lock, valid status transitions |
| 5 | **BSV** | Property Sell & Lease Request Workflow | `EPIC-05` | Authenticated owner intake wizard, agency approval/rejection, pre-listing chat, one-click listing conversion |
| 6 | **ARM** | Marketplace Search, Map, Smart Search & Print | `EPIC-06` | Multi-filter storefront, interactive price-pin map, Turkish natural-language search, favorites, A4 print sheets |
| 7 | **RND** | Appointment Scheduling & Calendar Management | `EPIC-07` | Viewing requests (max 3 pending), concurrency-locked approval, auto-`DUSTU`, breaks/blocks, 6-hour cancellation |
| 8 | **ILT** | In-App Messaging & Agency Rating | `EPIC-08` | Controlled appointment & sell-request chat threads, clickable listing headers, completed-only 1–5 star reviews |
| 9 | **RPR** | Business Reporting & Analytics | `EPIC-09` | 12-month bounded KPI cards, hourly density, advisor leaderboard, UTF-8 CSV & branded A4 PDF exports |

---

## 7. 10-Entity Relational Data Model Summary

The PostgreSQL 16 relational schema enforces referential integrity across 10 core tables (`agencies`, `users`, `customers`, `properties`, `appointments`, `blocked_slots`, `favorites`, `chat_threads`, `chat_messages`, `agency_reviews`):

```mermaid
erDiagram
    AGENCIES ||--o{ USERS : "employs"
    AGENCIES ||--o{ CUSTOMERS : "manages"
    AGENCIES ||--o{ PROPERTIES : "lists"
    AGENCIES ||--o{ APPOINTMENTS : "schedules"
    AGENCIES ||--o{ BLOCKED_SLOTS : "blocks"
    AGENCIES ||--o{ CHAT_THREADS : "hosts"
    AGENCIES ||--o{ AGENCY_REVIEWS : "receives"

    CUSTOMERS ||--o{ PROPERTIES : "owns (RESTRICT)"
    CUSTOMERS ||--o{ APPOINTMENTS : "books (SET NULL)"
    CUSTOMERS ||--o{ CHAT_THREADS : "participates"
    CUSTOMERS ||--o| USERS : "linked account"

    PROPERTIES ||--o{ APPOINTMENTS : "shown in"
    PROPERTIES ||--o{ FAVORITES : "saved in"
    PROPERTIES ||--o{ CHAT_THREADS : "referenced by"

    USERS ||--o{ FAVORITES : "saves"
    USERS ||--o{ AGENCY_REVIEWS : "authors"

    APPOINTMENTS ||--o| AGENCY_REVIEWS : "unlocks (1:1)"
    APPOINTMENTS ||--o{ CHAT_THREADS : "opens"

    CHAT_THREADS ||--o{ CHAT_MESSAGES : "contains"
```

### Key Relational Guardrails

- **`properties.owner_customer_id → customers.id (ON DELETE RESTRICT)`:** Physically enforces `BR-MUS-302` and `BR-PRT-401` so no property can exist without a registered owner and no owner with active/historical properties can be deleted.
- **`appointments.customer_id → customers.id (ON DELETE SET NULL)`:** Supports `BR-MUS-303` by preserving anonymized agency appointment records when an unencumbered customer is deleted under KVKK.
- **`favorites (UNIQUE user_id, property_id)`:** Enforces `BR-ARM-603` so an individual customer can favorite a listing at most once.
- **`agency_reviews.appointment_id (UNIQUE)`:** Enforces `BR-ILT-802` so each completed appointment can generate at most one 1–5 star review.
- **`agencies.ttbs_document_no (UNIQUE)` & `users.email (UNIQUE)`:** Enforce `BR-UYE-101` and `BR-OFS-204` at the database constraint layer.
