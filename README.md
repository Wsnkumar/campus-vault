# VIET – Campus Vault


## Requirements
- Node.js 18.18+ (Node 20 LTS recommended)
- npm

## Install and run
1. Open this folder in VS Code.
2. In terminal run `npm install`.
3. Copy `server/.env.example` to `server/.env` and configure the admin username and password.
4. Terminal 1: `npm run dev:api`
5. Terminal 2: `npm run dev`
6. Open the Vite URL (normally http://localhost:5173).

If the page is blank, check the browser Console (F12). This version includes a render-error screen to show React errors instead of a silent blank page.


## New features
- VIET – Campus Vault branding.
- View and Download actions for uploaded documents (PDFs open in a new browser tab when supported).
- Results block on the dashboard with 1st–4th Year and 1st/2nd Semester selection.
- BS&H and Management departments are included.

## Results website links (no PDF upload)

1. Start the API and Vite frontend in two terminals (`npm run dev:api` and `npm run dev`).
2. Sign in through Admin Portal.
3. In **Add Results Website Link**, choose department, year, semester and regulation.
4. Enter a link title and the official results website URL (must begin with `https://` or `http://`), then select **Save Result Link**.
5. Students can open the Results section on the Dashboard, choose a year and semester, and select **View** to open the official website in a new tab.

Result links are stored in `server/data/results.json`. Keep this folder on persistent storage when deploying the API.
