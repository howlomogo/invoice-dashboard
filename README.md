# Invoice Dashboard

A React, TypeScript, and Vite dashboard for browsing and managing invoice data.

## Features

- Search, sort, filter, and paginate invoices; filter state is reflected in the URL.
- View revenue and invoice-status metrics.
- Create and edit invoices, update paid or refunded status, and add internal notes.
- Persist demo invoice data and changes in browser `localStorage`.

## Getting started

Install dependencies and start the development server:

```sh
npm install
npm run dev
```

Vite prints the local URL when the server starts.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm test` | Run the Vitest test suite once |
| `npm run lint` | Run ESLint |
| `npm run build` | Type-check and create a production build |
| `npm run preview` | Preview the production build locally |

The tests use Vitest, jsdom, and React Testing Library.
