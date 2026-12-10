/* eslint-disable */
/**
 * Generated `api` utility. Offline placeholder — `npx convex dev` regenerates
 * this file from the deployed functions.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 * @module
 */
import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as users from "../users.js";
import type * as tools from "../tools.js";
import type * as listings from "../listings.js";
import type * as borrowRequests from "../borrowRequests.js";
import type * as notifications from "../notifications.js";

declare const fullApi: ApiFromModules<{
  users: typeof users;
  tools: typeof tools;
  listings: typeof listings;
  borrowRequests: typeof borrowRequests;
  notifications: typeof notifications;
}>;

export declare const api: FilterApi<typeof fullApi, FunctionReference<any, "public">>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;
