# Test Suite

This directory contains tests for the voucher management application.

## Setup

Install dependencies:

```bash
npm install
```

## Running Tests

Run all tests:
```bash
npm test
```

Run tests in watch mode:
```bash
npm test -- --watch
```

Run tests with UI:
```bash
npm run test:ui
```

Run tests with coverage:
```bash
npm run test:coverage
```

## Test Files

- `validation.test.js` - Tests for validation utilities (toNumber, validate, calcUsed, etc.)
- `csv.test.js` - Tests for CSV parsing and export functionality
- `storage.test.js` - Tests for localStorage operations
- `voucher-crud.test.js` - Tests for add, edit, and delete voucher operations

## Test Coverage

The test suite covers:
- ✅ Number parsing and formatting
- ✅ Voucher validation logic
- ✅ CSV parsing with edge cases (quotes, commas, newlines)
- ✅ CSV export functionality
- ✅ LocalStorage operations (save, load, clear)
- ✅ Voucher CRUD operations (add, edit, delete)
- ✅ Data persistence and integrity
- ✅ Error handling

