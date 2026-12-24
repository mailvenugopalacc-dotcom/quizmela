/** Runs the stand-in model on its own, for browser tests: prints its address and stays up. */
import { aiStub } from "./aistub";

const stub = await aiStub();
console.log(stub.url);
