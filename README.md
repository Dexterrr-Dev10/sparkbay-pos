# SparkBay POS — Car Wash & Detailing Studio Desktop POS

Offline-first Windows desktop POS built with **Electron**, **React**, **TypeScript**, **Tailwind CSS**, and built-in **SQLite (`node:sqlite`)**.

## Key Features

- **POS Register (`F1`)**: Vehicle-tier pricing (`Hatchback`, `Sedan`, `SUV / MUV`, `Truck / Luxury`), searchable Indian Car Brands & Models directory, `+ New Service` permanent catalog creator, `+ Custom` line items, employee assignment, `Key Tag #` & pre-wash inspection tags, `%` / `₹` discounts, and 1-click **`Remove GST` / `+ Add GST`**.
- **Live Bay Queue (`F2`)**: Real-time bay occupancy strip with active bay timers, 4-stage Kanban board (`Waiting Queue`, `In Wash Bay`, `Detailing / Coating`, `Ready for Pickup`), inline Bay & Staff reassignment, and 1-click WhatsApp/clipboard customer pickup alerts.
- **Invoices, Expenses & Reports (`F3`)**: Shift & date filtering, CGST/SGST summaries, daily petty cash expense ledger, **Net Cash in Drawer** tracking, CSV export, refunds, and printable 80mm thermal + A4 invoices.
- **Customers CRM (`F4`)**: Customer & vehicle directory, repeat/VIP tracking, service history, and 1-click **`New Ticket`** / **`Repeat Wash`**.
- **Inventory & Stock (`F5`)**: Chemical, coating, pad, and retail stock ledger, low-stock alerts, stock-in/use adjustments, and recent movement history.
- **Catalog, Employees & Studio Settings (`F6` / `F7`)**: Service pricing manager, bay configuration, staff roster, shop name/address/GSTIN/UPI VPA settings, Day-Shift rollover (`Start New Day`), and Light/Dark frosted glass UI.
- **Offline UPI QR Checkout**: Cash change calculator, card reference, split payments, and offline scannable `upi://pay` QR codes.

## Development & Packaging

```powershell
npm install
npm run typecheck
npm test
npm run dev       # Electron + Vite dev mode
npm run build     # Build Electron main/preload + React bundle
npm run dist:win  # Build Windows NSIS Setup & Portable .exe under release/
```
