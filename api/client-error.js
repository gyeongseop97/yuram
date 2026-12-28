import {handleClientErrorRequest} from "../server/site-support.mjs";

export default {fetch(request){return handleClientErrorRequest(request);}};
