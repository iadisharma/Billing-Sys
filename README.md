# Billing & Inventory System 🛒

Hey there! Welcome to the repo for my desktop billing and inventory management app. I built this specifically because a lot of retail stores need a fast, reliable, offline-first system that doesn't randomly stop working when the internet goes down. 

It's designed to be installed as a standalone Windows `.exe` and runs entirely on the local machine with an embedded SQLite database. (Though I'm planning to add an optional cloud-sync feature down the road for multi-store setups).

## What it actually does

*   **Fast POS Billing:** Barcode scanner support, quick item search, and keyboard shortcuts so cashiers don't have to use the mouse much.
*   **Inventory Management:** Tracks stock levels, gives low-stock alerts, and handles manual stock adjustments.
*   **Purchases & GRN:** Manage purchase orders and receive goods directly into inventory.
*   **GST Ready:** Built-in support for Indian GST calculations (CGST/SGST/IGST).
*   **Reporting:** Generates daily sales, item-wise reports, and stock valuation.
*   **Local DB:** Uses SQLite so all your data stays on your hard drive. 

## Tech Stack 🛠️

I wanted the app to feel snappy like a native desktop app but be built with modern web tech.

*   **Desktop Shell:** Electron
*   **Frontend:** React 18 (with Vite for crazy fast builds)
*   **Database:** SQLite 3 (via better-sqlite3)
*   **State:** Zustand 
*   **Styling:** Vanilla CSS (keeping it simple and clean)

## Getting Started

If you want to spin this up locally and mess around with the code, here's how:

1. Clone the repo
2. Make sure you have Node.js installed (v18+ recommended)
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the dev server (spins up both Vite and Electron):
   ```bash
   npm run dev
   ```

## Building the EXE

To package the app into a Windows installer:

```bash
npm run build:win
```
The installer will be generated in the `dist` or `build` folder.

## Roadmap 🚀

- [ ] Finish the core POS UI and cart logic
- [ ] Connect the SQLite database to the React frontend via IPC
- [ ] Implement user authentication and roles (Admin/Cashier)
- [ ] Add PDF invoice generation and thermal printer support
- [ ] Phase 2: Add cloud sync capabilities

---

*Feel free to poke around the code or open an issue if you spot something weird!*
