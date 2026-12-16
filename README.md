```mermaid
flowchart LR
    User[User / Developer]

    subgraph Frontend[React Web Application]
        UI[Dashboard, Projects, Analytics]
        Auth[Registration and Login]
    end

    subgraph Backend[SpecterAPI Backend]
        API[REST API]
        JWT[JWT Authentication]
        ProjectScope[Project Ownership Checks]
        Ingestion[Monitoring Ingestion]
        Analytics[Analytics and Endpoint Insights]
        Cleanup[Retention Cleanup]
    end

    subgraph Storage[Data Layer]
        Prisma[Prisma ORM]
        PostgreSQL[(PostgreSQL)]
    end

    subgraph Monitored[Monitored Application]
        Sample[Sample Express API]
        SDK[SpecterAPI Express SDK]
        Discovery[Route Discovery]
        Buffer[Event Buffer, Batching, Retries]
    end

    User --> UI
    User --> Auth
    UI -->|HTTPS / JSON + JWT| API
    Auth -->|Register / Login| API
    API --> JWT
    API --> ProjectScope
    API --> Analytics
    API --> Prisma
    Ingestion --> Prisma
    Cleanup --> Prisma
    Prisma --> PostgreSQL

    Sample --> SDK
    SDK --> Discovery
    SDK --> Buffer
    Discovery -->|Endpoint metadata + API key| Ingestion
    Buffer -->|Aggregated request events + API key| Ingestion
    Analytics -->|Project-scoped results| UI
```
