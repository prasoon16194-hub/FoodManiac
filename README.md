# FoodManiac
Online food ordering system built with React, Express and MySQL.

**Live demo:**(https://maniacfood.netlify.app/)

## Features
Menu with categories and search, cart, guest checkout, customer accounts, order history, order tracking,
admin dashboard (order status, menu and stock management, daily sales, low-stock flag).

## Logins
The Login page has Customer, Partner restaurant and Admin tabs. New restaurants need admin approval.

## Run locally
1. Install Node 18+ and MySQL (XAMPP works). Create a database named `foodmaniac`.
2. Copy `.env.example` to `.env` and set the values.
3. `npm install`, then `npm start`, then open http://localhost:3000

Tables and sample dishes are created on first start. The admin account comes from `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

## Deploy on Netlify
1. Create a hosted MySQL-compatible database. Put its URL in your local `.env` with `DB_SSL=true` and run `npm start` once to create the tables and admin.
2. Import the GitHub repository in Netlify.
3. Add `DATABASE_URL`, `SESSION_SECRET`, `DB_SSL=true`, `NODE_ENV=production`, then deploy.

## Deploy elsewhere
Create a hosted MySQL database, then a Node web service from this repository.
Build command `npm install`, start command `npm start`.
Set `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `NODE_ENV=production`, and `DB_SSL=true` if the database requires SSL.
