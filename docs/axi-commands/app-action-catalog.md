# The app action catalog

`infinitary-app-axi state` lists the app action names, and `state --action <name>` reads one action's value format and who may act.
`infinitary-app-axi change` points to that catalog instead of listing its action names in the command schema.
Command preflight still checks the name against the catalog before any command on the line runs.
