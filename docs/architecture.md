# Architecture & Data Model

## System Topology

```mermaid
flowchart TB
    subgraph Client ["Web Client (React 19 + Vite + PWA)"]
      UI[Pages & Interview Room]
      RTK[Redux Toolkit Store]
      STT[Web Speech / MediaRecorder]
      CAM[Local Camera WebRTC Preview]
      PDF[jsPDF Scorecard Export]
    end

    subgraph Server ["Express 5 API (Node 22 + TypeScript)"]
      MW[Helmet + CORS + Sanitize + Rate Limit + CSRF + JWT]
      CTRL[Controllers]
      AI[LLMProvider + Zod Repair + RAG Service]
      RES[Resume Parser: pdfjs-dist + Tesseract OCR + Mammoth]
      CODE[Code Sandbox: Judge0 / Node VM]
      BILL[Credit Ledger + Razorpay HMAC + Webhook]
    end

    subgraph Storage ["Persistence & External Providers"]
      DB[(MongoDB / Atlas)]
      OR[OpenRouter LLM API]
      FB[Firebase Auth]
      RZP[Razorpay Checkout & Webhooks]
      J0[Judge0 CE]
    end

    UI --> RTK --> MW --> CTRL
    CTRL --> AI --> OR
    CTRL --> AI --> DB
    CTRL --> RES
    CTRL --> CODE --> J0
    CTRL --> BILL --> RZP
    MW --> FB
    CTRL --> DB
```

## Database Entity-Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ INTERVIEW : starts
    USER ||--o{ PAYMENT : initiates
    USER ||--o{ CREDIT_LEDGER : records
    USER ||--o{ REFRESH_TOKEN : holds
    USER ||--o{ USER_BADGE : earns
    USER ||--o{ SHARE_LINK : creates
    USER ||--o{ AUDIT_LOG : triggers
    USER ||--o{ LLM_USAGE_LOG : generates
    INTERVIEW ||--o{ SHARE_LINK : exposes
    BADGE ||--o{ USER_BADGE : defines
    USER ||--o| REFERRAL : referred_by

    USER {
      ObjectId _id PK
      string email UK
      string role
      number credits
      number streakCount
      string referralCode UK
      date deletedAt
    }
    INTERVIEW {
      ObjectId _id PK
      ObjectId userId FK
      string mode
      string status
      number finalScore
      string readinessBand
      array questions
    }
    PAYMENT {
      ObjectId _id PK
      ObjectId userId FK
      string razorpayOrderId UK
      string razorpayPaymentId UK
      number amountInr
      number credits
      string status
    }
    CREDIT_LEDGER {
      ObjectId _id PK
      ObjectId userId FK
      number delta
      number balanceAfter
      string reason
      string refId
    }
    KNOWLEDGE_CHUNK {
      ObjectId _id PK
      string topic
      string title
      array keyPoints
      array embedding
    }
```
