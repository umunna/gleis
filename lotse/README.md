# Lotse

Lotse takes a traveller's trip problem through to an outcome: a new route, the compensation owed with the claim prepared, a stay if needed, and the people waiting told.

Work in this folder. The repo root still holds the older Delay Rescue prototype.

## Start

```bash
cd lotse
cp .env.example .env
npm install
npm start          # app and server at http://localhost:3000
npm test           # money rules and the confirmation gate
```

Keys, live voice (Mazed Percept-1), real phone calls and deploying: see `SETUP.md`. Without keys everything still runs: an offline brain, simulated calls, all clearly labelled.
