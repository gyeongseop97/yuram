import {handleClientErrorListRequest} from "../server/site-support.mjs";

export default {fetch(request){return handleClientErrorListRequest(request);}};
