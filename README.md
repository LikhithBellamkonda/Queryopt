# QueryOpt — Database Query Optimization Simulator

An interactive web application for visualizing and analyzing how **Dynamic Programming (DP)** optimizes multi-table relational join ordering. Built for exploring cost-based query optimization, subproblem memoization, join tree reconstruction, and algorithmic complexity in database management systems.

## Features

- **Overview Dashboard**: Live summary of the active query schema, valid candidate plan count, optimal estimated cost, baseline savings, and quick module navigation.
- **Query & Schema Configuration**:
  - Six built-in test cases (2-table, 3-table, 4-table, 5-table, skewed selectivity, and disconnected invalid join graph).
  - Live SQL parser supporting `FROM`, `JOIN ... ON`, and `WHERE` equi-join predicates.
  - Interactive table selection, row cardinality editing, join edge selectivity controls, and real-time join graph visualization.
- **DP Execution Studio**:
  - Step-by-step interactive trace through initialization, subset generation ($|S| = 2 \dots n$), candidate cost evaluation, memoization, and backtracking plan reconstruction.
  - Playback controls (`Previous Step`, `Next Step`, `Auto Play` / `Pause`, speed selector, scrubber, `Reset`, and `Jump to Final Result`).
- **DP Memoization Table**: Full inspection of `Best[S]`, estimated output cardinalities, subproblem reuse counts, and candidate transition formulas.
- **Join Tree Visualizer**: Non-overlapping execution tree rendering comparing the optimal DP plan against any alternative valid join order, color-coded for base relations, intermediate joins, optimal plans, and alternatives.
- **Cost Comparison Dashboard**: Quantitative comparison of the optimal DP plan against the SQL declaration baseline and worst valid join order, including step-by-step intermediate cardinality growth.
- **Algorithm & Complexity Analysis**: Live proofs of optimal substructure and overlapping subproblems grounded in the current query, documented cost formulas, and $O(n \cdot 2^n)$ vs. $O(n!)$ scaling comparisons.

## Dynamic Programming Formulation

For any connected subset of relations $S$, the left-deep join ordering recurrence is:

- **Base Case**: $\text{Best}[\{R\}] = 0$
- **Recurrence**:
  $$\text{Best}[S] = \min_{R \in S} \Big(\text{Best}[S \setminus \{R\}] + \text{JoinCost}\big(\text{Best}[S \setminus \{R\}], R\big)\Big)$$
- **Cardinality Estimation**: $|L \bowtie R| = \max\big(1, \text{round}(|L| \times |R| \times \prod f)\big)$

Supported physical join cost models (block size $P = 20$ rows/block):
- **Nested-Loop Join (Default)**: $B(L) + B(L) \times B(R) + B(O)$
- **Grace Hash Join**: $3 \times (B(L) + B(R)) + B(O)$
- **Sort-Merge Join**: $B(L)\log_2 B(L) + B(R)\log_2 B(R) + B(L) + B(R) + B(O)$

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Build Tool**: Vite

## Getting Started

### Prerequisites

- Node.js 20+ and npm

### Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Production Build & Type Check

```bash
npm run lint
npm run build
```

## Deployment on Vercel

The repository includes a preconfigured `vercel.json` for static Vite SPA hosting with fallback routing. No backend server or environment variables are required.

1. Push the repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com).
3. Vercel detects Vite via `vercel.json`, runs `npm run build`, and serves `dist/`.
