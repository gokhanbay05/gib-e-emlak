# GİB e-Emlak

A full-stack real estate operations and marketplace platform built by a 4-person team. The business analysis and requirements specification follows the methodology taught during a workshop series with Business Analysis and Scrum leads from the Turkish Revenue Administration (GİB), to whom the final documentation and working prototype were presented.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-emlak.yilmaz.wtf-4a558c?style=flat-square)](https://emlak.yilmaz.wtf)
[![Backend](https://img.shields.io/badge/Backend-FastAPI%20%2B%20PostgreSQL%2016-009688?style=flat-square)](./backend)
[![Frontend](https://img.shields.io/badge/Frontend-React%2019%20%2B%20TypeScript-3178c6?style=flat-square)](./frontend)

---

## Business Analysis Documentation

The main deliverable of this project is a complete 9-module Business Analysis and Software Requirements document, paired with a live application that implements every documented rule and workflow:

- **Full Business Analysis & Requirements Specification (9 Modules, 23 Use Cases, TR):** [Read Online via GitHub Pages](https://gokhanbay05.github.io/gib-e-emlak/analysis/) · [HTML Source](./docs/analysis/index.html)
- **Project Summary, MoSCoW Scope & Metrics (TR):** [docs/ba/PROJE_OZETI.md](./docs/ba/PROJE_OZETI.md)
- **Requirements Traceability Matrix (TR):** [Markdown](./docs/ba/IZLENEBILIRLIK_MATRISI.md) · [CSV](./docs/ba/izlenebilirlik_matrisi.csv)

---

## End-to-End Business Workflow

```mermaid
flowchart TD
    A["Agency / Advisor"] --> A1["Office Registration & TTBS Verification"]
    A1 --> A2["Customer CRM & Sell-Request Review"]

    B["Property Owner"] --> B0["Individual Login"]
    B0 --> B1["4-Step Sell / Rent Request"]
    B1 --> D1{"Request Approved?"}
    A2 --> D1
    D1 -->|No| B2["Rejection Notice"]
    D1 -->|Yes| A3["Pre-Listing Chat, Portfolio Entry & Publication"]
    A2 -->|Direct Listing| A3

    C["Visitor / Buyer / Renter"] --> C2["Multi-Filter Search, Map View & Smart Search"]
    A3 -->|Active Listings| C2
    C2 --> C3["Property Detail & A4 Info Sheet"]
    C3 --> C1["Individual Login"]
    C1 --> C4["Showing Appointment Request"]
    C4 --> D2{"Slot Available?"}
    D2 -->|No| C5["Select Alternative Slot"]
    D2 -->|Yes| A4["Advisor Approval, In-App Chat & Star Rating"]
    A4 --> A5["Agency Analytics & CSV / PDF Reports"]
```

---

## Key Capabilities

- **Agency Onboarding & Team Management:** Corporate registration with TTBS authorization verification, email verification, account lockout protection, advisor role management, and safe advisor removal with automatic portfolio handover.
- **Customer CRM & Demand Matching:** Multi-role customer records (*Buyer, Seller, Renter, Landlord*), KVKK-compliant T.C. ID masking, Turkish character-insensitive search, and customer-to-portfolio matching suggestions.
- **Portfolio & Sell-Request Workflow:** Owner-linked property records, dynamic listing forms based on property type, Draft and Active publishing states, and a 4-step owner sell/rent request wizard with pre-listing chat.
- **Marketplace, Map & Smart Search:** Public storefront for active listings, clustered MapLibre map with price markers, natural-language Turkish smart search, individual favorites, and printable A4 property info sheets.
- **Appointment Calendar, Chat & Analytics:** Advisor working hours and manual slot blocking, conflict-free appointment approval, online cancellation rules, in-app messaging, completed-appointment ratings, and agency analytics with CSV and PDF export.

---

## Application Screenshots

| Storefront & Smart Search | Interactive Price-Marker Map |
| :---: | :---: |
| ![Storefront](./docs/screenshots/07_marketplace_search.jpg) | ![Map View](./docs/screenshots/08_marketplace_map.jpg) |
| **Property Detail** | **Agency Portfolio Management** |
| ![Property Detail](./docs/screenshots/09_property_detail.jpg) | ![Portfolio](./docs/screenshots/05_properties_portfolio.jpg) |
| **Customer CRM & KVKK Masking** | **Customer-Property Matching** |
| ![Customer CRM](./docs/screenshots/03_customers_crm.jpg) | ![AI Match](./docs/screenshots/04_customers_ai_match.jpg) |
| **Appointment Calendar** | **Agency Analytics & Reports** |
| ![Calendar](./docs/screenshots/10_calendar_schedule.jpg) | ![Reports](./docs/screenshots/12_reports_analytics.jpg) |

---

## Project Structure

```text
gib-e-emlak/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app & router setup
│   │   ├── core/            # Config, DB, JWT auth & validators
│   │   ├── constants/       # Domain enums & presets
│   │   ├── models/          # 10 SQLAlchemy relational models
│   │   ├── schemas/         # Pydantic v2 schemas
│   │   ├── routers/         # 69 REST API endpoints
│   │   ├── services/        # Business logic, AI & print services
│   │   └── seed/            # Migrations & seed package
│   └── tests/               # Pytest unit & API contract tests
├── frontend/
│   └── src/
│       ├── api/             # HTTP client modules
│       ├── components/      # Shared UI, navbar, map & chat
│       ├── features/        # 11 domain feature packages
│       ├── hooks/           # Session, theme & router hooks
│       ├── lib/             # District index & helper utilities
│       ├── pages/           # Route page components
│       ├── types/           # TypeScript interfaces
│       └── utils/           # Zod validation & formatters
└── docs/
    ├── analysis/            # Full 9-module BA specification (HTML)
    ├── ba/                  # Project summary & traceability matrix
    └── screenshots/         # UI screenshots
```

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, MapLibre GL (`react-map-gl`, `use-supercluster`), Zod, Framer Motion, Lucide React
- **Backend:** Python 3.12+, FastAPI, SQLAlchemy 2.0, Pydantic v2, PyJWT, bcrypt
- **Database & Deployment:** PostgreSQL 16, Docker, Docker Compose, Nginx, GitHub Actions
- **Testing:** Pytest, FastAPI TestClient, TypeScript strict build (`tsc -b && vite build`)

---

## Getting Started

### Option 1: Docker Compose

```bash
git clone https://github.com/gokhanbay05/gib-e-emlak.git
cd gib-e-emlak
docker compose up --build -d
```

- **Frontend:** `http://localhost:5173`
- **API Docs (Swagger):** `http://localhost:8000/docs`
- **Health Check:** `http://localhost:8000/api/health`

### Option 2: Local Development

1. Start PostgreSQL:
   ```bash
   docker compose up -d postgres
   ```
2. Start Backend:
   ```bash
   cd backend
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```
3. Start Frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### Tests & Seed Reset

```bash
# Backend tests
cd backend && pytest -v

# Reset demo seed data
cd backend && python -m app.seed --reset

# Frontend type-check and production build
cd frontend && npm run build
```

---

## Demo Accounts

All seeded corporate accounts use the password **`123456`**:

| Email | Role | Agency (City) |
| :--- | :--- | :--- |
| `selim@baskentvizyon.com.tr` | Agency Founder | Başkent Vizyon Gayrimenkul A.Ş. (Ankara) |
| `aysun@baskentvizyon.com.tr` | Real Estate Advisor | Başkent Vizyon Gayrimenkul A.Ş. (Ankara) |
| `ayse@bogaziciprestij.com.tr` | Agency Founder | Boğaziçi Prestij Emlak Danışmanlık (İstanbul) |
| `kerem@egekiyi.com.tr` | Agency Founder | EgeKıyı Gayrimenkul Yatırım (İzmir) |
