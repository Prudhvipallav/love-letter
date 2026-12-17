import { onRequest as __api_card__id__js_onRequest } from "/home/user/love-letter/functions/api/card/[id].js"
import { onRequestPost as __api_links_js_onRequestPost } from "/home/user/love-letter/functions/api/links.js"
import { onRequestPost as __api_stats_js_onRequestPost } from "/home/user/love-letter/functions/api/stats.js"
import { onRequestGet as __l__id__js_onRequestGet } from "/home/user/love-letter/functions/l/[id].js"

export const routes = [
    {
      routePath: "/api/card/:id",
      mountPath: "/api/card",
      method: "",
      middlewares: [],
      modules: [__api_card__id__js_onRequest],
    },
  {
      routePath: "/api/links",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_links_js_onRequestPost],
    },
  {
      routePath: "/api/stats",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_stats_js_onRequestPost],
    },
  {
      routePath: "/l/:id",
      mountPath: "/l",
      method: "GET",
      middlewares: [],
      modules: [__l__id__js_onRequestGet],
    },
  ]