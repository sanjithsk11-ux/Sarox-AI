# SAROX AI

SAROX AI is an educational finance website with interactive calculators, a username-and-password account system, a moderated community chat, daily streaks, and an AI-powered finance learning assistant.

## Live website

https://sanjithsk11-ux.github.io/Sarox-AI/

## Features

- Loan EMI, compound interest, SIP, simple interest and savings-goal calculators.
- Username-and-password registration and sign-in (no email or Google sign-in UI).
- Username rules: 3–16 characters, letters and numbers only, at least 3 letters, no spaces or symbols, and blocked-word moderation.
- Account recovery using a one-time recovery code.
- Authenticated AI chat with saved conversations.
- Moderated global chat, message reporting and daily streak check-ins.

## Deployment

The static website is published with GitHub Pages from the `main` branch using the workflow in `.github/workflows/deploy.yml`.

## Backend

Authentication, database storage, community features and AI requests are hosted in the connected Supabase project. The Edge Functions use server-side secrets; never place service-role keys or the OpenAI API key in browser code or commit them to this repository.

## Important

SAROX AI provides educational information and estimates, not banking, brokerage, lending or personalized investment-advice services. It does not connect to bank accounts or process payments. Never enter passwords, OTPs, card details or bank credentials into chat messages.
