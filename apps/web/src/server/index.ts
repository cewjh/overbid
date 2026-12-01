import { DurableObject } from "cloudflare:workers";
import { routePartykitRequest } from "partyserver";
import { GameRoomDO } from "./do/GameRoomDO.js";

export { GameRoomDO };

export class MatchmakerDO extends DurableObject<Env> {
  override async fetch(): Promise<Response> {
    return new Response("MatchmakerDO stub", { status: 200 });
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const partyRes = await routePartykitRequest(request, env);
    if (partyRes) return partyRes;
    return new Response("ok", { status: 200 });
  },
};
