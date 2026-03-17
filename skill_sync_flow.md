# Skill Sync - Freelance Platform Workflow

Skill Sync is a robust, bidirectional platform connecting clients with talented freelancers. The flowchart below visually represents the entire user lifecycle and process logic.

```mermaid
flowchart TD
    A([User Registration]) --> B{Choose Role}
    B -->|Client| C[Create Profile]
    B -->|Freelancer| D[Create Profile]
    
    C --> |Verification| C1(Verify Email ID & Status)
    D --> |Verification| D1(Verify Email ID & Status)
    
    C1 --> E[Client Dashboard]
    D1 --> F[Freelancer Dashboard]

    subgraph Project Discovery & Bidding
        E --> G[Post a New Project]
        G --> H((Global Job Market))
        F --> I[Browse Open Projects]
        I --> H
        H --> J[Freelancer Submits Bid]
        J --> K[Client Reviews Proposals]
    end

    subgraph Active Work & Tracking
        K --> L{Accept Bid?}
        L -->|No| K
        L -->|Yes| M[Hire Freelancer]
        M --> N(Project Status -> In Progress)
        N --> O[Ongoing Projects Tab]
        
        O -.-> P[Client's Ongoing Section]
        O -.-> Q[Freelancer's Ongoing Section]
        
        Q --> R[Submit Work / Delivery]
    end

    subgraph Finalization & Reviews
        R --> S[Client's Action Required]
        S --> T[Mark Received & Rate]
        T --> U[Submit 1-5 Star Review & Comments]
        U --> V(Project Status -> Completed)
    end
    
    V --> W([Success! Review mapped to Freelancer Profile])
    
    %% Colors and Styling
    classDef client fill:#e0f2fe,stroke:#0ea5e9,stroke-width:2px;
    classDef freelancer fill:#fdf4ff,stroke:#d946ef,stroke-width:2px;
    classDef system fill:#f1f5f9,stroke:#64748b,stroke-width:2px;
    classDef actions fill:#f0fdf4,stroke:#22c55e,stroke-width:2px;
    
    class C,E,G,K,L,M,P,S,T client;
    class D,F,I,J,Q,R freelancer;
    class A,H,N,O,V,U system;
    class W actions;
```

## How It Works:
1. **Onboarding & Verification:** Users register as Clients or Freelancers, complete their profile details, and verify their identity cleanly via email links.
2. **Project Marketplace:** Clients post projects containing budgets and timelines, immediately feeding into the public marketplace (Global Job Market).
3. **Bidding Ecosystem:** Freelancers browse matching jobs, submit financial/time bids along with project proposals, triggering realtime updates for the client.
4. **Hiring/Ongoing Status:** The Client selects their preferred proposal. The system updates the freelancer, assigns them the gig, and moves the status to `"In Progress"`.
5. **Dashboard Collaboration:** The project drops into both users' 'Ongoing Projects' section. The Freelancer gets a "Submit Work" button to trigger deliverables to the client.
6. **Closing Out & Client Reviews:** The Client gets notified to review the submission. Through the dashboard, they use the "Mark Received & Rate" feature to leave a review, effectively closing the contract.
7. **Profile Growth:** Excellent reviews attach to the freelancer's public page permanently, helping them auto-win future jobs!
