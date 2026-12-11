# GİB e-Emlak — Real Estate Operations & Marketplace Platform

> An end-to-end real estate management and marketplace platform designed and documented in alignment with **Turkish Revenue Administration (GİB)** enterprise business analysis standards, delivered collaboratively by a 4-person team and presented to a panel of **GİB Business Analysis, Scrum, and Product experts**.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-emlak.yilmaz.wtf-4a558c?style=flat-square)](https://emlak.yilmaz.wtf)
[![BA Specification](https://img.shields.io/badge/BA%20Specification-9%20Modules%20%7C%2023%20Use%20Cases-2e7d32?style=flat-square)](./docs/analysis/index.html)
[![Backend](https://img.shields.io/badge/Backend-FastAPI%20%7C%20PostgreSQL%2016-009688?style=flat-square)](./backend)
[![Frontend](https://img.shields.io/badge/Frontend-React%2019%20%7C%20TypeScript-3178c6?style=flat-square)](./frontend)
[![Tests](https://img.shields.io/badge/Backend%20Tests-89%20Pytest%20Checks-1565c0?style=flat-square)](./backend/tests)

---

## 📋 Business Analysis & Product Artifacts

This repository pairs **enterprise-grade Business Analysis documentation** with a **live full-stack prototype** that validates every functional requirement, business rule, and edge case in practice:

| Artifact | Audience | Contents | Link |
| :--- | :--- | :--- | :--- |
| **Executive Case Study, MoSCoW & KPIs** | Product Managers, POs, Stakeholders | Problem statement, 4-role RBAC overview, Phase 1 vs. Phase 2 MoSCoW scope decisions, operational KPIs | [`docs/ba/EXECUTIVE_CASE_STUDY.md`](./docs/ba/EXECUTIVE_CASE_STUDY.md) |
| **Requirements Traceability Matrix (RTM)** | Business Analysts, QA, Delivery Leads | Full mapping: `9 Epics → 22 User Stories → FR/NFR → Business Rules → 23 Use Cases → 69 API Endpoints → Tests` | [`Markdown`](./docs/ba/REQUIREMENTS_TRACEABILITY_MATRIX.md) · [`Excel CSV`](./docs/ba/requirements_traceability_matrix.csv) |
| **Gherkin Acceptance Criteria & UAT** | Business Analysts, QA Engineers | `Given / When / Then` acceptance scenarios across all 9 modules + 18-case UAT sign-off matrix | [`docs/ba/ACCEPTANCE_CRITERIA_AND_UAT.md`](./docs/ba/ACCEPTANCE_CRITERIA_AND_UAT.md) |
| **Full Enterprise BA & SRS Specification (TR)** | Enterprise BA / GİB Template Reviewers | Complete 9-module Turkish BRD/SRS document (23 Use Cases, ER Diagram, RBAC Matrix, A4 Print-Ready HTML) | [`docs/analysis/index.html`](./docs/analysis/index.html) |

---

## 🔄 End-to-End Business Workflow

```mermaid
flowchart TD
    A["Agency / Advisor"] --> A1["7-Digit TTBS Verification & Agency Registration"]
    A1 --> A2["CRM Customer Entry & Sell-Request Review"]

    B["Property Owner"] --> B1["4-Step Sell / Rent Request Wizard"]
    B1 --> D1{"Request Approved?"}
    A2 --> D1
    D1 -->|No| B2["Rejection Notice Sent"]
    D1 -->|Yes| A3["Pre-Listing Chat, Portfolio Entry & Publication"]
    A2 -->|Direct Listing| A3

    C["Buyer / Renter / Visitor"] --> C1["Individual Registration & Email Verification"]
    C1 --> C2["Multi-Filter Search, Map View & Smart Search"]
    A3 -->|Active Listings Published| C2
    C2 --> C3["Property Detail & A4 Printable Info Sheet"]
    C3 --> C4["Showing Appointment Request"]
    C4 --> D2{"Slot Available?"}
    D2 -->|No| C5["Select Alternative Slot"]
    D2 -->|Yes| A4["Advisor Approval, In-App Chat & 1-5 Star Review"]
    A4 --> A5["Agency Analytics & Excel / A4 PDF Reports"]
```

---

## 🚀 Key Capabilities & Enforced Business Rules

- **Regulatory Onboarding & Account Security (`UYE`, `OFS`):** 7-digit TTBS authorization number verification (plate code `01–81`, uniqueness check), KVKK consent timestamping, 6-digit email verification, 5-attempt/15-minute account lockout, and two-step advisor removal with automatic portfolio/appointment/chat handover to the agency founder.
- **KVKK-Compliant Customer CRM & Demand Matching (`MUS`):** Multi-role customer tagging (*Buyer, Seller, Renter, Landlord*), Turkish character-insensitive search, 11-digit T.C. Identity validation & masked list views (`145******12`), deletion guard on customers with linked properties, and scored demand-to-portfolio matching.
- **Owner-Linked Portfolio & Dynamic Listing Rules (`PRT`, `BSV`):** Mandatory verified owner binding ("no orphan listings"), Draft vs. Active publishing gates (1–20 photos for Active, 0 allowed for Draft), `Net m² <= Gross m²` and floor bounds checks, dynamic form adaptation for Land (`Arsa`) and Commercial (`İşyeri`), plus a 4-step owner sell/rent request wizard with pre-listing chat and one-click listing conversion.
- **Search, Interactive Map, Smart Search & A4 Info Sheets (`ARM`):** Multi-filter storefront showing only `Active` listings, clustered MapLibre map with price markers, natural-language Turkish Smart Search with strict city filtering, individual-customer favorites, and A4 print-ready agency letterhead info sheets (single & bulk).
- **Conflict-Free Appointment Calendar, Chat & Analytics (`RND`, `ILT`, `RPR`):** Agency working-hours and break enforcement, manual single/recurring slot blocking (up to 14 occurrences), advisory-locked approval that automatically drops (`DUSTU`) competing pending requests, 6-hour online cancellation cutoff, post-meeting private advisor notes (max 1,000 chars), context-linked in-app chat, completed-only 1–5 star reviews, and 12-month agency analytics with CSV & A4 PDF export.

---

## 📸 Application Screenshots

| Storefront & Smart Search | Interactive Price-Marker Map |
| :---: | :---: |
| ![Storefront](./docs/screenshots/07_marketplace_search.jpg) | ![Map View](./docs/screenshots/08_marketplace_map.jpg) |
| **Property Detail & A4 Info Sheet** | **Agency Portfolio Management** |
| ![Property Detail](./docs/screenshots/09_property_detail.jpg) | ![Portfolio](./docs/screenshots/05_properties_portfolio.jpg) |
| **Customer CRM & KVKK Masking** | **AI Customer-Property Matching** |
| ![Customer CRM](./docs/screenshots/03_customers_crm.jpg) | ![AI Match](./docs/screenshots/04_customers_ai_match.jpg) |
| **Appointment Calendar & Working Hours** | **Agency Analytics & CSV/PDF Reports** |
| ![Calendar](./docs/screenshots/10_calendar_schedule.jpg) | ![Reports](./docs/screenshots/12_reports_analytics.jpg) |

---

## 🏗️ Modular Project Architecture

```text
gib-e-emlak/
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI bootstrap, CORS, static uploads & router mounts
│   │   ├── core/                  # Config, DB session, JWT security, Turkish/TC/TTBS validators, mailer
│   │   ├── constants/             # Domain enums, labels & feature presets
│   │   ├── models/                # 10 SQLAlchemy 2.0 relational entities
│   │   ├── schemas/               # Pydantic v2 request/response contracts
│   │   ├── routers/               # Thin HTTP routers (69 REST endpoints across 10 domains)
│   │   ├── services/              # Cohesive domain services (serializers, validators, AI, print, booking)
│   │   └── seed/                  # Modular schema migrations & clean seed package (`python -m app.seed`)
│   └── tests/                     # Automated Pytest suite (validators, business rules, 69-route contracts)
├── frontend/
│   └── src/
│       ├── App.tsx & AppRoutes.tsx
│       ├── api/                   # Domain-aligned HTTP client modules
│       ├── components/            # Core UI atoms, layout, navbar, map, chat, gallery & modals
│       ├── features/              # 11 modular domain feature packages (hooks, modals, forms, analytics)
│       ├── hooks/                 # Session, theme, router & engagement notification hooks
│       ├── lib/                   # Advisor registry, district index & AI summary helpers
│       ├── pages/                 # Thin page orchestrators
│       ├── types/                 # Domain-split TypeScript interfaces
│       └── utils/                 # Modular Zod validation schemas, formatters & print launcher
└── docs/
    ├── ba/                        # English BA/Product artifacts (Case Study, RTM, Gherkin UAT)
    ├── analysis/                  # Full 9-module Turkish Enterprise BA & SRS specification (HTML)
    └── screenshots/               # Application UI evidence
```

---

## 🛠️ Tech Stack

- **Frontend:** React 19, TypeScript, Vite, MapLibre GL (`react-map-gl`, `use-supercluster`), Zod, Framer Motion, Lucide React
- **Backend:** Python 3.12+, FastAPI, SQLAlchemy 2.0, Pydantic v2, PyJWT, bcrypt
- **Database & Infra:** PostgreSQL 16, Docker & Docker Compose, Nginx, GitHub Actions CI/CD
- **Testing:** Pytest, FastAPI TestClient, TypeScript strict build (`tsc -b && vite build`)

---

## ⚙️ Getting Started

### Option 1: Docker Compose (Recommended)

```bash
git clone https://github.com/gokhanbay05/gib-e-emlak.git
cd gib-e-emlak
docker compose up --build -d
```

- **Frontend:** `http://localhost:5173`
- **API & Swagger Docs:** `http://localhost:8000/docs`
- **Health Check:** `http://localhost:8000/api/health`

### Option 2: Local Development

1. **Start PostgreSQL:**
   ```bash
   docker compose up -d postgres
   ```
2. **Backend:**
   ```bash
   cd backend
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```
3. **Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### Running Automated Tests & Resetting Seed Data

```bash
# Backend unit, business-rule & API contract tests
cd backend && pytest -v

# Reset database to clean baseline seed data (3 agencies, 18 listings)
cd backend && python -m app.seed --reset

# Frontend strict type-check & production build
cd frontend && npm run build
```

---

## 🔑 Demo Accounts (Seed Data)

All seeded corporate accounts share the test password **`123456`**:

| Email | Role | Agency (City) |
| :--- | :--- | :--- |
| `selim@baskentvizyon.com.tr` | Agency Founder / Manager | Başkent Vizyon Gayrimenkul A.Ş. (Ankara — TTBS: `0600482`) |
| `aysun@baskentvizyon.com.tr` | Real Estate Advisor | Başkent Vizyon Gayrimenkul A.Ş. (Ankara) |
| `ayse@bogaziciprestij.com.tr` | Agency Founder / Manager | Boğaziçi Prestij Emlak Danışmanlık (İstanbul — TTBS: `3401925`) |
| `kerem@egekiyi.com.tr` | Agency Founder / Manager | EgeKıyı Gayrimenkul Yatırım (İzmir — TTBS: `3504819`) |

---

## 🤝 Collaboration Context

Built collaboratively by a **4-person team** and presented to **Turkish Revenue Administration (GİB)** Business Analysis, Scrum, and Product Management experts as an end-to-end business analysis and working prototype case study.
