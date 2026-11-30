<div align="center">

<img src="docs/assets/banner.svg" alt="SmartResource - built by Laukik" width="100%" />

<br/>

<img src="docs/assets/logo.png" alt="SmartResource logo" width="120" />

**AI-assisted resource allocation and volunteer dispatch for NGOs and disaster response teams**

![Node](https://img.shields.io/badge/node-22-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/react-19-61DAFB?logo=react&logoColor=black)
![Firebase](https://img.shields.io/badge/firebase-auth%20%2B%20firestore-FFCA28?logo=firebase&logoColor=black)
![AI](https://img.shields.io/badge/AI-Gemini-4285F4?logo=google&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)

</div>
---

## Overview

When a community faces a flood, an earthquake or a food shortage, requests for help arrive as scattered messages in several languages. Coordinators read them one at a time, judge urgency by hand and phone volunteers individually. Time is lost, and the most critical cases can be missed.

SmartResource brings those requests into one place. It reads each report, ranks it by urgency, shows it on a live map and offers it to the most suitable available volunteer. Coordinators see the whole picture and keep control of every decision.

> SmartResource is a coordination tool, not an emergency service. In an emergency, contact your local emergency number.

## How it works

1. **Collect.** Reports come in from a web form, WhatsApp, a chatbot or a voice assistant.
2. **Understand.** AI identifies the type of need, its severity, how many people are affected and where.
3. **Prioritise.** Each request receives a priority score so the most urgent work is visible first.
4. **Match.** The system suggests the best available volunteer based on skills, distance and reliability.
5. **Dispatch.** The volunteer receives the request on WhatsApp and can accept, decline or confirm completion with a photo. If there is no answer, the request moves to the next volunteer.
6. **Review.** Coordinators follow progress on dashboards and analytics.

## Key capabilities

- **Multi-channel intake** across web, WhatsApp and voice
- **AI triage** that works across languages, with a fallback so the service keeps running if the AI is unavailable
- **Live map** of incidents, volunteers and risk areas
- **Automated volunteer dispatch** with acceptance tracking and automatic hand-over
- **Field Intelligence** for finding nearby facilities and summarising local conditions
- **Voice Copilot** for hands-free reporting
- **Predictive view** of areas where demand may rise
- **Analytics** on response times, acceptance rates and workload
- **Role-based access** for administrators, operators and viewers

## Screenshots

<table>
  <tr>
    <td align="center"><b>Landing</b><br/><img src="docs/screenshots/landing.png" width="420" alt="Landing page" /></td>
    <td align="center"><b>Live map</b><br/><img src="docs/screenshots/map-view.png" width="420" alt="Live map" /></td>
  </tr>
  <tr>
    <td align="center"><b>Field Intelligence</b><br/><img src="docs/screenshots/field-intelligence.png" width="420" alt="Field Intelligence" /></td>
    <td align="center"><b>Voice Copilot</b><br/><img src="docs/screenshots/voice-copilot.png" width="420" alt="Voice Copilot" /></td>
  </tr>
</table>

## Technology

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS, Leaflet |
| Backend | Node.js, Express, WebSocket |
| Data and identity | Firebase Authentication, Cloud Firestore, Cloud Storage |
| AI | Google Gemini |
| Messaging | Twilio WhatsApp |
| Delivery | Docker, GitHub Actions |

## Getting started

Requirements: Node.js 22 or newer and a Firebase project.

```bash
npm install
# create a .env file with your own configuration values
npm run dev
```

To build and run for production:

```bash
npm run build
npm start
```

A `Dockerfile` is included for container deployment.

## Status

SmartResource is under active development and is being prepared for a pilot with a partner organisation.

## License

Released under the [MIT License](LICENSE).

<div align="center">

<sub>Designed and built by <b>Laukik</b></sub>

</div>
