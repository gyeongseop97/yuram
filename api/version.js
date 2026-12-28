import {handleVersionRequest} from "../server/site-support.mjs";

export default {fetch(request){return handleVersionRequest(request);}};
