# Image editing and thumbnail models

Date: 2026-12-04

## Context

The scope asks for background removal and replacement, outfit change, plain-language edits, upscaling, retouching and AI-enhanced thumbnails, on an 8 GB M2 with almost no free disk.

## Decision

- Background removal runs locally with Apple Vision (`tools/vision/remove-bg.swift`, built with `pnpm tools:build`). Free and private.
- Generative edits (new scenes, outfit try-on, retouch, plain-language edits, thumbnail enhancement) use FLUX.2 klein-9b on Cloudflare Workers AI (about $0.015 an image). Local diffusion models would not fit in 8 GB alongside the app.
- Claude turns a plain-language request into one operation, so simple asks (brightness, background colour, enlarge) run locally instead of through FLUX.
- Enlarging uses FFmpeg Lanczos plus sharpening, not an AI upscaler (Workers AI has none).
- Every edit adds a version; undo removes the latest. Originals are copied in as PNG (images are small), unlike footage.
- Thumbnails: FFmpeg extracts 8 frames from the final render, Claude picks 3 and writes headlines, and an ASS template applies the brand font, colours and logo.

## Consequences

- AI edits need a Cloudflare account; everything else works offline.
- FLUX takes reference images under 512 px, so AI edits come back at up to 1920 px rather than the original resolution.
- Google Ads campaigns are Search campaigns with responsive search ads, or YouTube video campaigns (Demand Gen) that play an edit already published to YouTube. Demand Gen needs the brand logo and a business name of up to 25 characters.
