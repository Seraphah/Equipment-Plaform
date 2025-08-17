# Equipment Trading Platform

Equipment trading platform with manual payment processing and future monetization layer.

## Architecture

This monorepo is organized into bounded contexts following domain-driven design:

- **Identity & Access Context** - Authentication, user management, tenant isolation
- **Catalog Context** - Equipment database, media management, content moderation
- **Valuation Context** - Pricing engine, data acquisition, quality validation
- **Distribution Context** - Marketplace integration, search & discovery
- **Sales Context** - Workflow state machine, manual payment processing
- **Foundation Context** - Storage, communications, event bus, telemetry

## Development

```bash
# Install dependencies
pnpm install

# Start all services in development
pnpm dev

# Run tests across all contexts
pnpm test

# Build all packages
pnpm build

# Lint and type check
pnpm lint
pnpm typecheck
```

## Workspace Structure

```
contexts/
├── identity-access/    # Authentication & Security
├── catalog/           # Equipment Database & Media
├── valuation/         # Pricing Engine & Data Quality
├── distribution/      # Marketplace & Search
├── sales/            # Workflow & Manual Payments
└── foundation/       # Event Bus & Telemetry

shared/               # Cross-domain utilities
```

## Guidelines

- Complexity budget: < 10 cyclomatic complexity per function
- ESM modules throughout
- Event-driven communication between contexts
- Manual payment processing for trust in high-value transactions