# GlassTown (Daylight)

An open-source, event-sourced multi-agent simulation engine with a live 3D browser observatory — built 100% in TypeScript for $0, 24/7 deployment on **Cloudflare Pages + Workers + D1**.

## World & Cast

- **Company**: **Daylight** — a fast-moving consumer app company.
- **3 Zones + Neutral Spots**:
  - **Greenview Apartments (West)**: Regular society where engineers, designers, HR, and the office assistant live.
  - **Daylight HQ (Center)**: Glass office with corner office, open floor, meeting room, and pantry.
  - **Crestwood Villas (East)**: Gated villas where top leadership lives.
  - **Corner Coffee Stall & Green Park**: Neutral outdoor hangout spots.
- **10 Employees**: Alex (CEO), Claire (VP Eng), Julian (Head of Product), Sam (HR), Nora (Senior Backend), Maya (Senior Designer), Tessa (QA Lead), Daniel (Mid Engineer), Leo (Junior Frontend), Ben (Office Assistant).

## Monorepo Structure

- `packages/sim` (`@glasstown/sim`): Deterministic event-sourced simulation kernel (clock, day/night cycle, dynamic weather, 10-employee state & pair-by-pair trust graph).
- `apps/worker` (`@glasstown/worker`): Cloudflare Worker + D1 SQLite event log + 1-minute Cron Trigger.
- `apps/web` (`@glasstown/web`): React + Vite + Tailwind + React Three Fiber 3D isometric observatory.

## Quick Start

```bash
pnpm install
pnpm test        # Run simulation unit tests
pnpm build       # Typecheck & build all packages
pnpm dev:web     # Start the 3D Observatory locally
```
