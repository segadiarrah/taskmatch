import { accountMessages } from "./account";
import { clientMessages } from "./client";
import { developerMessages } from "./developer";
import { fieldLabels } from "./fields";
import { paymentMessages } from "./payments";
import type { ServerMessages } from "./types";
import { workerMessages } from "./worker";

/** Each journey owns one file, so its sentences change in one place. */
export const serverMessages: ServerMessages = {
  ...accountMessages, ...paymentMessages, ...workerMessages, ...clientMessages, ...developerMessages,
};
export { fieldLabels };
