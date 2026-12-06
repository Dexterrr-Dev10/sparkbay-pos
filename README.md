# SparkBay POS — Car Wash & Detailing Studio Desktop POS

**SparkBay POS** is an offline-first Windows desktop Point of Sale & studio bay management application engineered for car washes, detailing bays, and automotive spas. Built with **Electron**, **React**, **TypeScript**, **Tailwind CSS**, and embedded **SQLite (`node:sqlite`)**, it pairs a clean **Light Frosted Glass / Midnight Dark Smoked Glass** interface with fast keyboard-driven billing and local persistence.

> **[Download Windows Installers (`v1.0.0`)](https://github.com/Dexterrr-Dev10/sparkbay-pos/releases/tag/v1.0.0)** — Includes both the NSIS Setup Wizard (`SparkBay-POS-Setup-1.0.0.exe`) and standalone Portable build (`SparkBay-POS-Portable-1.0.0.exe`). Runs 100% offline with zero external database setup required.

---

## App Showcase & Screenshots

### 1. Frosted Glass POS Register (`F1`) — 1-Click GST & Indian Car Directory
Quickly build job tickets by vehicle size (`Hatchback`, `Sedan`, `SUV / MUV`, `Truck / Luxury`) or searchable Indian car brand/model, assign staff, log pre-wash inspection tags + key tag numbers, apply `%` / `₹` discounts, and toggle **GST on or off per bill in 1 click**.

![SparkBay POS Register — Clean Light Frosted Glass UI](docs/screenshots/pos-register-light.png)

### 2. Instant Offline UPI QR, Cash & Split-Payment Checkout
Generate live, scannable `upi://pay` QR codes completely offline using your studio's UPI ID, compute cash change due on the fly, record card references, or split payments across **Cash + UPI** before printing 80mm thermal or A4 invoices.

![SparkBay POS Checkout — Instant Offline UPI QR Modal](docs/screenshots/checkout-upi-qr.png)

### 3. Dark Smoked Glass Live Bay Queue (`F2`) & 1-Click Pickup Alerts
Track every active wash bay with live occupancy strips and timers across a 4-stage Kanban board (**Waiting Queue**, **In Wash Bay**, **Detailing / Coating**, **Ready for Pickup**), reassign bays/technicians inline, and send customer pickup notifications via **WhatsApp (`WA`)** or clipboard copy.

![SparkBay POS Live Bay Queue — Dark Smoked Glass UI](docs/screenshots/bay-queue-dark.png)

### 4. Customers CRM & 1-Click Repeat Wash (`F4`)
Automatically index customers, mobile numbers, and vehicle plates, track lifetime spend and repeat/VIP visits, inspect past invoices, and start a **`New Ticket`** or **`Repeat Wash`** directly from service history.

![SparkBay POS Customers CRM & Service History](docs/screenshots/customers-crm.png)

### 5. Chemical, Coating & Retail Stock Ledger (`F5`)
Monitor ceramic coating kits, compounds, microfiber towels, and retail add-ons with low-stock warnings, stock-in / consumption actions, SKU valuations, and a chronological movement log.

![SparkBay POS Inventory & Chemicals Stock Ledger](docs/screenshots/inventory-ledger.png)

---

## Highlighted Features

| Area | Capabilities |
| :--- | :--- |
| **Smart Billing & GST Toggle** | Per-ticket **`Remove GST` / `+ Add GST`** button, studio-wide GST Inclusive vs Exclusive / Bill-of-Supply toggle, automatic CGST + SGST calculation, `%` or `₹` discounts, `+ New Service` permanent catalog creation, and `+ Custom` ad-hoc items |
| **Vehicle & Intake Workflow** | Automatic vehicle-tier pricing (`Hatchback`, `Sedan`, `SUV / MUV`, `Truck / Luxury`), searchable Indian Car Brands & Models directory, **Key Tag `#`**, and pre-wash inspection pills (`Scratches Noted`, `Dent Noted`, `Windshield Chip`, `Valuables Cleared`, `Mats & Boot OK`) |
| **Payments & Printing** | Offline `upi://pay` QR generation, Cash change calculator, Card ref, Cash + UPI Split Pay, partial/full refunds, and clean **80mm thermal** & **A4 GST / Bill-of-Supply** receipts |
| **Live Bay Dispatch** | Real-time active bay timers, 4-column Kanban workflow, inline bay/staff switching, unpaid-only filter, and 1-click **WhatsApp (`WA`)** or clipboard pickup alerts |
| **Invoices, Expenses & Drawer** | Date & shift filtering, daily petty cash expense tracker (`Tea`, `Supplies`, `Advance`, `Utilities`), real-time **Net Cash in Drawer** audit, **Start New Day** shift rollover, and CSV export |
| **Desktop Polish** | Light Frosted Glass & Dark Smoked Glass themes, zero-dependency built-in SQLite (`node:sqlite`), global keyboard shortcuts, and standalone Windows `.exe` packaging |

---

## Keyboard Shortcuts

- **`F1`** — POS Register
- **`F2`** — Live Bay Queue
- **`F3`** — Invoices, Petty Cash Expenses & Reports
- **`F4`** — Customers CRM & Service History
- **`F5`** — Inventory & Stock Ledger
- **`F6`** — Catalog & Staff Setup
- **`F7`** — Studio Settings, Bays & Theme

---

## Development & Building from Source

```powershell
# Install dependencies
npm install

# Run TypeScript check and test suite
npm run typecheck
npm test

# Launch Electron + Vite in dev mode
npm run dev

# Build production Electron + React bundles
npm run build

# Package Windows Setup Installer & Portable .exe into release/
npm run dist:win
```

## Tech Stack

- **Desktop Shell & Storage**: Electron (`BrowserWindow`, IPC handlers, built-in `node:sqlite`)
- **Frontend UI**: React, TypeScript, Tailwind CSS, Lucide Icons
- **Utilities**: `qrcode` (offline UPI QR generation), Electron Builder (`NSIS` + `Portable` targets)
