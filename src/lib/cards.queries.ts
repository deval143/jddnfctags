import { queryOptions } from "@tanstack/react-query";
import { listMyCards } from "./cards.functions";

export const myCardsOptions = () => queryOptions({ queryKey: ["my-cards"], queryFn: () => listMyCards() });
import { listMyOrders } from "./orders.functions";
export const myOrdersOptions = () => queryOptions({ queryKey: ["my-orders"], queryFn: () => listMyOrders() });
