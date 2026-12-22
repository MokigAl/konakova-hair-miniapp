import test from "node:test";
import assert from "node:assert/strict";
import {createApiClient} from "../src/lib/api-client.js";

test("API client joins the base URL and merges Telegram and request headers", async () => {
  let captured;
  const request = createApiClient({
    baseUrl: "/api",
    getHeaders: () => ({"x-telegram-init-data":"signed-init-data"}),
    fetchImpl: async (url, options) => {
      captured = {url, options};
      return {ok:true, json:async()=>({profile:"ready"})};
    },
  });
  const result = await request("/me", {headers:{"content-type":"application/json"}});
  assert.deepEqual(result, {profile:"ready"});
  assert.equal(captured.url, "/api/me");
  assert.equal(captured.options.headers["x-telegram-init-data"], "signed-init-data");
  assert.equal(captured.options.headers["content-type"], "application/json");
});

test("API client reports server errors using the API error message", async () => {
  const request = createApiClient({fetchImpl:async()=>({ok:false,json:async()=>({error:"Доступ запрещён"})})});
  await assert.rejects(request("/admin"), {message:"Доступ запрещён"});
});

test("API client tolerates a non-JSON response body", async () => {
  const request = createApiClient({fetchImpl:async()=>({ok:true,json:async()=>{throw new Error("invalid json")}})});
  assert.deepEqual(await request("/health"), {});
});
