# Vouchers Management App

A web application for managing vouchers from CSV files.

## Project Structure

```
vouchers/
├── index.html          # Main HTML file
├── css/
│   └── styles.css     # All CSS styles
├── js/
│   ├── main.js        # Main application logic and event handlers
│   ├── validation.js  # Validation and data normalization utilities
│   ├── csv.js         # CSV parsing and export functions
│   ├── storage.js     # LocalStorage management for voucher overrides
│   ├── ui.js          # UI rendering and dialog management
│   └── utils.js       # Utility re-exports (convenience module)
├── test/
│   ├── validation.test.js  # Tests for validation utilities
│   ├── csv.test.js         # Tests for CSV operations
│   ├── storage.test.js     # Tests for storage operations
│   ├── voucher-crud.test.js # Tests for CRUD operations
│   ├── setup.js            # Test setup and mocks
│   └── README.md           # Test documentation
├── package.json       # Node.js dependencies and scripts
├── vitest.config.js  # Vitest configuration
└── README.md          # This file
```

## Features

- Upload CSV files with voucher data
- Track original and current amounts
- Calculate used amounts automatically
- Filter and search vouchers
- Edit voucher usage through a dialog interface
- Add, edit, and delete vouchers
- Export updated data back to CSV
- Persistent storage of changes in browser localStorage

## Testing

The project includes a comprehensive test suite using Vitest.

### Setup

Install dependencies:
```bash
npm install
```

### Run Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm test -- --watch

# Run tests with UI
npm run test:ui

# Run tests with coverage
npm run test:coverage
```

See `test/README.md` for more details about the test suite.

## Running the App

**Important:** Due to browser security restrictions (CORS), you cannot open `index.html` directly from the file system when using ES6 modules. You need to run a local web server.

### Quick Start

**Option 1: Using Python (Recommended)**
```bash
# Windows
start-server.bat

# Mac/Linux
chmod +x start-server.sh
./start-server.sh

# Or manually:
python server.py
# or
python3 server.py
```

**Option 2: Using Node.js**
```bash
npx http-server -p 8000
```

**Option 3: Using PHP**
```bash
php -S localhost:8000
```

The server will automatically open the app in your browser at `http://localhost:8000/index.html`

### Usage

1. Once the server is running, the app should open automatically in your browser
2. Upload a CSV file with the required headers:
   - `תיאור` (Description)
   - `סכום נוכחי` (Current Amount)
   - `סכום מקורי` (Original Amount)
   - `הודעה מלאה` (Full Message)
3. Click on any row to edit the voucher usage
4. Use the search and filter options to find specific vouchers
5. Export your updated data using the export button

## Technical Details

- Pure JavaScript (ES6 modules)
- No build process required
- **Requires a local web server** (cannot use `file://` protocol due to CORS restrictions)
- Works in modern browsers that support ES6 modules
- Uses localStorage for persistence
- RTL (right-to-left) layout for Hebrew text

## Troubleshooting

### CORS Error
If you see a CORS error, it means you're trying to open the HTML file directly. Use one of the server options above instead.

### Module Import Errors
Make sure you're accessing the app through `http://localhost:8000` (or your chosen port), not via `file://` protocol.

