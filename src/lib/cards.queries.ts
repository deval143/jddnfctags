import { queryOptions } from "@tanstack/react-query";
import { listMyCards } from "./cards.functions";

export const myCardsOptions = () => queryOptions({ queryKey: ["my-cards"], queryFn: () => listMyCards() });