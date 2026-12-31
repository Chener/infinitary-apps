# Offer private sites for proxy answers

A public website can need the same Allow card as a private site when a proxy app supplies a stand-in address.
The one home of the rule is the `private-site-allow` line in `src/shared/actions.ts`, read through `app_state` under Integrations.
The fixed context does not grow.

- Kept: offer a site named by the captain or a crewmate for all computers, with only the captain's Allow click adding it. The offer now includes a proxy app's stand-in answer.
- Kept: pass a name or suffix, never an address. Any page may reach the site over https or http, and a card's plain http link opens too.
- Dropped: the promise that a local program stays out of reach. The guard still refuses direct connections to loopback, link-local and cloud metadata addresses, but a proxy can connect to a local program after the guard checks the stand-in address.
