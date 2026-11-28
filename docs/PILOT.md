# Pilot plan: does this actually help?

Until a pilot runs, the honest claim is "built and tested". This plan turns "useful" into a
number someone else can check. It is designed to fit a student timeline: 2 weeks, one partner
group, and no money beyond the Twilio sandbox (free).

## Question
Does WhatsApp intake plus automatic volunteer offers shorten the time from someone asking for
help to a volunteer committing to help, compared with how the group does it today?

## Partner
One group that already coordinates volunteers by phone or WhatsApp groups, for example:
- a college NSS or NCC unit
- a local food bank or community kitchen
- a residents' welfare association
- an NGO chapter

You need 5 to 15 volunteers and a realistic flow of 20 or more requests over 2 weeks. Get
written consent from the partner and the volunteers. Tell reporters that a tool logs requests.

## Week 0: baseline (do not skip)
Before the app is switched on, record how requests are handled today. For each request write
down the time it arrived, the time a volunteer said "I'll go", and the time it was done.
Use a shared sheet with the columns `received_at, committed_at, done_at, notes`.
Aim for at least 10 requests. Without a baseline, any number from the pilot means nothing.

## Weeks 1 to 2: the app
1. Deploy (see `RUNBOOK.md`). Set `NOTIFY_MODE=twilio` and the Twilio sandbox.
2. Each volunteer joins the sandbox and the coordinator adds their number on the Volunteers page.
3. The partner shares the WhatsApp number with the people they serve. The coordinator keeps the
   dashboard open.
4. Coordinators may still step in, and every manual step is recorded anyway.

## What to measure
All of this comes from `GET /metrics/summary` and `GET /metrics/requests.csv` (no personal data):

| Metric | Field | Compare with baseline |
|---|---|---|
| Time to volunteer committing | `median_minutes_to_accept` | `committed_at - received_at` |
| Time to done | `median_minutes_to_resolve` | `done_at - received_at` |
| Share of requests closed | `resolution_rate_pct` | done / received |
| Offers needing a handover | `requests_needing_handover` | (no baseline) |
| Volunteer acceptance rate | `/dispatch/stats` `acceptance_rate_pct` | (no baseline) |
| Extraction errors | coordinator marks wrong type/urgency in a sheet | (no baseline) |

Also ask the coordinator and 3 volunteers 3 questions at the end:
1. What got easier?
2. What got harder or annoying?
3. Would you keep using it, and why or why not?

## Reporting rules
- Report medians with the number of requests: "median 6 min to accept (n=24) vs 38 min baseline (n=12)".
- Report the failures too: wrong categories, volunteers who never replied, any message that went missing.
- Don't extrapolate. Two weeks with one group does not show the tool "reduces response time for NGOs".
  The honest claim is "in a 2-week pilot with <group>, median time to volunteer commitment fell from X to Y min (n=…)".
- Keep the raw CSV so anyone can recompute the numbers.

## Ethics and safety
- This is not an emergency service. Every reply to a reporter should keep saying that, and the
  partner must keep their usual emergency route (112, ambulance) for life-threatening cases.
- Delete the pilot database or anonymise it when the pilot ends, as agreed with the partner.
