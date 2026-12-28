# SAROX

SAROX is an educational finance website with interactive calculators and an AI-powered finance learning assistant. Users can create an account, sign in, ask finance questions, and save their latest conversation.

## Live website

https://sanjithsk11-ux.github.io/finox-ai/

## Features

- Loan EMI, compound interest, SIP, simple interest and savings-goal calculators.
- Email/password account registration and sign-in.
- Authenticated AI chat powered by the SAROX assistant backend.
- Saved conversations associated with the signed-in account.

## Deployment

The static website is published with GitHub Pages from the `main` branch using the workflow in `.github/workflows/deploy.yml`.

## Backend

Authentication, database storage and the `finox-chat` Supabase Edge Function are hosted in the connected Supabase project. The Edge Function uses the server-side `OPENAI_API_KEY` secret; never place that secret in browser code or commit it to this repository.

## Important

SAROX provides educational information and estimates, not banking, brokerage, lending or personalized investment-advice services. It does not connect to bank accounts or process payments. Never enter passwords, OTPs, card details or bank credentials.
