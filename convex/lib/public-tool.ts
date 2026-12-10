import type { Doc } from "../_generated/dataModel";

export type PublicTool = {
  _id: Doc<"tools">["_id"];
  name: string;
  category: string;
};

/**
 * The only shape anonymous clients can receive. Keep this projection narrow:
 * adding ownerId or description here would leak owner details.
 */
export function toPublicTool(tool: Doc<"tools">): PublicTool {
  return { _id: tool._id, name: tool.name, category: tool.category };
}
