import type { LedgerEntry } from "../helpers/firstmateLedger";

export default [
  {
    rule: "the change command points to the existing state catalog for its action names",
    home: { tool: "app_change", parameter: "action" },
    says: "Catalog action name; list them with app_state, or read one with its --action.",
  },
] satisfies LedgerEntry[];
