import { nanoid } from "nanoid";

export const newId = (): string => nanoid(10);

export const newSeed = (): number => Math.floor(Math.random() * 2 ** 31);
